import {BattleActionScriptSession} from './BattleActionScriptSession.js';
import {OriginalBattleActionOwner} from './OriginalBattleActionOwner.js';
import {BATTLE_TARGET_PARTY,BATTLE_TARGET_ENEMIES,OriginalBattleActionRuntime,type BattleActionActor,type BattleActionState} from './OriginalBattleAction.js';
import type {ActionDefinition} from './BattleCatalog.js';
import type {RuntimeActor} from './BattleRuntime.js';
import {OriginalRandom} from './OriginalRandom.js';
import type {HitActor,HitCounters,HitResult} from './PhysicalHit.js';
import {originalCombatSlots} from './OriginalCombatSlots.js';
import type {BattleStatusEffect,BattleStatusEvent,EffectStats} from './BattleEffectPool.js';
import type {ChapterScripts} from '../script/ChapterScripts.js';
import type {ScriptState} from '../script/ScriptVM.js';
import type {AnimationFrame,AnimationSound} from '../scene/Animation.js';
import type {ChnaPaletteState} from '../scene/ChnaPalette.js';

/** Explicit phase15 action-body context from the formal battle owner.
 * Geometry/GF seeds are supplied from the original map and ORC table.
 * Numerical roster, selection, inventory and RNG belong only to
 * BattleRuntime. No host may supply a completed damage result. */
export interface Phase15StockContext{
 runtime:OriginalBattleActionRuntime;
 chapters:ReadonlyMap<number,ChapterScripts>;
 sceneId:number;sceneChapter:number;activeChapter?:number;
 script:ScriptState;
 seed:(actor:RuntimeActor)=>BattleActionActor;
 /** Real loaded map records, before the five-slot battle swaps. */
 records?:readonly {field00:number;field08:number}[];
 partyDirection:number;enemyDirection:number;partyAnchor:number;enemyAnchor:number;
 screenOrigin:{x:number;y:number};
 palette?:ChnaPaletteState;
 sampleInfo?:(id:number)=>{dataBytes:number};
 randomStream:Uint8Array;
 /** Stage the already migrated battle MAPW sweep. Commit the staged
  * world only after the stock transaction is accepted. */
 mapFrame?:(cursor:number)=>number;
}
export interface Phase15EffectBank{
 effects:readonly BattleStatusEffect<string>[];
 tick:number;
 base:(key:string)=>EffectStats;
}
export interface Phase15EffectCommit{
 effects:BattleStatusEffect<string>[];
 events:BattleStatusEvent<string>[];
 profiles:{key:string;actor:HitActor;gaugeRate:number}[];
}
export interface Phase15StockExecution{
 actionId:number;callbacks:number;frames:AnimationFrame[];sounds:AnimationSound[];
 state:BattleActionState;script:ScriptState;
}
export const nativeCombatSlot=(a:RuntimeActor)=>a.side==='party'?a.slot:a.sceneEntityIndex!;
/** Strip temporary native slot/key/formation metadata before crossing
 * the numeric boundary. Enemy.slot is the ORC ordinal, NOT live slot. */
export function numericHitProfile(a:HitActor):HitActor{
 const {name,hp,maxHp,shownHp,previousHp,attack,defense,actionId,actionParameter,effectMask,evadeWord,gauge,flags,effectMarker,statusBits,statusGuard}=a;
 return {name,hp,maxHp,shownHp,previousHp,attack,defense,actionId,actionParameter,effectMask,evadeWord,gauge,flags,effectMarker,
   ...(statusBits===undefined?{}:{statusBits}),...(statusGuard===undefined?{}:{statusGuard})};
}
export function executePhase15Stock(context:Phase15StockContext,action:ActionDefinition,source:RuntimeActor,
 target:RuntimeActor|undefined,roster:readonly RuntimeActor[],random:OriginalRandom,counters:HitCounters,area:boolean,effectBank?:Phase15EffectBank):
 {source:HitActor;hits:{target:string;result:HitResult}[];random:OriginalRandom;counters:HitCounters;execution:Phase15StockExecution;effectCommit?:Phase15EffectCommit}{
 if(action.animation!==15||!action.basePower||action.flags&0x00020000&&!effectBank)
   throw new Error('Phase15 stock action requires supported positive-power shape and status owner');
 // Keep inactive/withdrawn slots out of the actor sweep; preserve
 // real defeated actors in the bank for native eligibility tests.
 const active=roster.filter(a=>a.active&&a.entityType!==3);
 const ids=new Map(active.map(a=>[nativeCombatSlot(a),a]));
 if(ids.size!==active.length||[...ids.keys()].some(k=>!Number.isInteger(k)||k<0||k>=200))
   throw new Error('Invalid original combat slot binding');
 if(!area&&(!target||!ids.has(nativeCombatSlot(target))))throw new Error('Original direct target not bound');
 const actors=active.map(a=>{
   const seed=context.seed(a),slot=nativeCombatSlot(a);
   if(seed.slot!==slot||seed.id!==a.entityId||seed.hp!==a.hp||seed.maxHp!==a.maxHp||seed.position!==a.positionOffset)
     throw new Error('Original combat seed does not match numeric roster');
   return {...seed,flags:(seed.flags|a.flags)>>>0};
 }).sort((a,b)=>a.slot-b.slot);
 const slotByKey=new Map(active.map(a=>[a.key,nativeCombatSlot(a)]));
 const toSlot=(key:string)=>{
   const slot=slotByKey.get(key);
   if(slot===undefined)throw new Error('Original active effect target not bound in phase15 actor bank');
   return slot;
 };
 const currentSlot=nativeCombatSlot(source),caster=actors.find(a=>a.slot===currentSlot);
 if(!caster)throw new Error('Original current combat slot not bound');
 const targets=area?active.filter(a=>a.side!==source.side&&!(a.flags&0x20000c)): [target!];
 if(!targets.length)throw new Error('No original phase15 targets');
 caster.phaseWord=((caster.phaseWord&65535)|(15<<16))>>>0;
 caster.target=targets[0].positionOffset;caster.actionWord=action.field06;
 const savedScreen={x:caster.screenX,y:caster.screenY};
 // 32D39..32D89 locks all eligible other actors for a serialized
 // action (80000h) or all-target action. 32E5A increments the
 // direct target lock instead. This bank has no concurrent selection.
 caster.flags=(caster.flags|0x10000000)>>>0;
 if(area||action.flags&0x80000){
   for(const a of actors)if(a.slot!==currentSlot&&a.flags&0x80000000&&!(a.flags&0x80000))
     a.flags=(a.flags|0x04000000)>>>0;
 }else{
   const t=actors.find(a=>a.slot===nativeCombatSlot(target!))!;
   t.targetLocks=(t.targetLocks??0)+1;
 }
 const liveSlots=context.records?originalCombatSlots(context.records,roster,effectBank?.effects??[]):undefined;
 const state:BattleActionState={actors,...(liveSlots?{liveSlots}:{}),currentSlot,targetSlot:area?(source.side==='enemy'?BATTLE_TARGET_PARTY:BATTLE_TARGET_ENEMIES):nativeCombatSlot(target!),
   partyDirection:context.partyDirection,enemyDirection:context.enemyDirection,partyAnchor:context.partyAnchor,enemyAnchor:context.enemyAnchor,
   enemySlots:active.filter(a=>a.side==='enemy').map(nativeCombatSlot),
   screenOrigin:{...context.screenOrigin},palette:context.palette?structuredClone(context.palette):undefined,
   numeric:{rngCursor:random.cursor,counters:{...counters},hits:[],
     profiles:active.map(a=>({slot:nativeCombatSlot(a),actor:numericHitProfile(a),formationBack:a.formationBack,
       ...(effectBank?{gaugeRate:a.gaugeRate,effectBase:effectBank.base(a.key)}:{})})),
     ...(effectBank?{effectPool:{effects:effectBank.effects.map(e=>({...e,target:toSlot(e.target)})),events:[],tick:effectBank.tick}}:{})}};
 const owner=new OriginalBattleActionOwner(context.runtime,action,context.randomStream),owners=owner.owners();
 const session=new BattleActionScriptSession(context.runtime,action,context.chapters,state,context.script,
   context.sceneId,context.sceneChapter,context.activeChapter,{...owners,requireBoundAnimations:true,sampleInfo:context.sampleInfo,
    frame:s=>{
      const q=owner.frame(s);
      if(context.mapFrame)q.state.numeric!.rngCursor=context.mapFrame(q.state.numeric!.rngCursor);
      return q;
    }});
 let event=session.run(),callbacks=0;
 while((event.kind==='battle-action'||event.kind==='wait'&&!event.requiresWorldUpdate)&&callbacks<4096){callbacks++;event=session.advance();}
 if(event.kind!=='end'||event.returnMode)
   throw new Error('Original phase15 action body did not finish: '+(event.kind==='stopped'?event.reason:event.kind));
 // 335B6 saves BF59/C279 across the script call and restores
 // them before 33B3F and 31E85. The final outer 30D6F scheduler
 // has not yet been installed; the host retains its explicit complete().
 const done=owner.cleanup(session.snapshot),finished=done.actors.find(a=>a.slot===currentSlot)!;
 if(savedScreen.x===undefined)delete finished.screenX;else finished.screenX=savedScreen.x;
 if(savedScreen.y===undefined)delete finished.screenY;else finished.screenY=savedScreen.y;
 finished.variant=2;finished.phaseWord=(finished.phaseWord&0xffff00ff)>>>0;delete finished.cursor;
 // A temporary explicit type edit must be restored before this
 // bounded outer return. Do not discard an unowned permanent edit.
 if(done.liveSlots?.some(s=>s.owner!=='effect'&&
    s.type!==liveSlots?.find(a=>a.slot===s.slot)?.type))
   throw new Error('Original phase15 persistent live type edit not migrated');
 const n=done.numeric!;
 if(!n.hits.length)throw new Error('Original phase15 action produced no supported numeric hit');
 const allowed=new Set(targets.map(nativeCombatSlot));
 if(n.hits.some(h=>h.source!==currentSlot||!allowed.has(h.target)))
   throw new Error('Original phase15 hit escaped selected target bank');
 const final=n.profiles.find(p=>p.slot===currentSlot);
 if(!final)throw new Error('Original source profile lost');
 const script=session.scriptSnapshot;
 // This bounded stock transaction owns flags/variables, but not
 // arbitrary money, inventory, records, audio or outcome mutations.
 const comparable=(s:ScriptState)=>({...s,flags:[],variables:[]});
 if(JSON.stringify(comparable(script))!==JSON.stringify(comparable(context.script)))
   throw new Error('Original phase15 script changed unowned persistent state');
 const effectCommit=n.effectPool?{
   effects:n.effectPool.effects.map(e=>({...e,target:ids.get(e.target)!.key})),
   events:n.effectPool.events.map(e=>{
     if(e.kind!=='allocated')throw new Error('Original action frame must not tick idle effect pool');
     return {...e,effect:{...e.effect,target:ids.get(e.effect.target)!.key}};
   }),
   profiles:n.profiles.map(p=>({key:ids.get(p.slot)!.key,actor:numericHitProfile(p.actor),gaugeRate:p.gaugeRate!}))
 }:undefined;
 return {source:numericHitProfile(final.actor),hits:n.hits.map(h=>({target:ids.get(h.target)!.key,
   result:{...h.result,source:numericHitProfile(h.result.source),target:numericHitProfile(h.result.target)}})),
   random:random.fork(n.rngCursor),counters:n.counters,effectCommit,
   execution:{actionId:action.id,callbacks,...session.presentation,state:done,script}};
}
