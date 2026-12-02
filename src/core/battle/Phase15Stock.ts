import {ORIGINAL_NUMERIC_FLAGS} from './OriginalStance.js';
import {originalHitBarInputs} from './OriginalBattleHud.js';
import {originalHitNumberInputs} from './OriginalHitNumbers.js';
import type {OriginalImpactSlot} from './OriginalImpact.js';
import {BattleActionScriptSession} from './BattleActionScriptSession.js';
import {OriginalBattleActionOwner} from './OriginalBattleActionOwner.js';
import {BATTLE_TARGET_PARTY,BATTLE_TARGET_ENEMIES,OriginalBattleActionRuntime,type BattleActionActor,type BattleActionState} from './OriginalBattleAction.js';
import type {ActionDefinition} from './BattleCatalog.js';
import {setOriginalBattleVariant,type OriginalPartyCarry} from './OriginalBattleAction.js';
import type {RuntimeActor} from './BattleRuntime.js';
import {OriginalRandom} from './OriginalRandom.js';
import {preparePhysicalAttack,supportsScriptedPhysicalAttack,type PhysicalPreparation,type HitActor,type HitCounters,type HitResult} from './PhysicalHit.js';
import {originalCombatSlots,acquireOriginalTransientSlot} from './OriginalCombatSlots.js';
import {advanceOriginalHitDisplay,originalHitDisplayPending,type OriginalHitDisplayMode} from './OriginalHitDisplay.js';
import {nativeEffectLocks,type BattleStatusEffect,type BattleStatusEvent,type EffectStats} from './BattleEffectPool.js';
import type {ChapterScripts} from '../script/ChapterScripts.js';
import {cloneScriptState,type ScriptState} from '../script/ScriptVM.js';
import type {AnimationFrame,AnimationSound,BattleTintRegisters} from '../scene/Animation.js';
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
 tint?:BattleTintRegisters;
 /** Explicit continuous GF owner. Reject action returns which
  * cannot be retained as an idle ordinary combat bank. */
 continuousFrames?:boolean;
 nativeHitDisplay?:OriginalHitDisplayMode;
 /** Stage selected phase16 GF entry before numeric AI commit. */
 prepareDelay?:(actor:RuntimeActor)=>void;
 prepareRetreat?:(actor:RuntimeActor,cursor:number)=>{plan:import('./EnemyWithdrawal.js').RetreatPlan;nextCursor:number};
 soundBudget?:number;
 videoFillBudget?:number;
 hitPoseBudget?:number;
 impactBudget?:number;
 impacts?:readonly OriginalImpactSlot[];
 sampleInfo?:(id:number)=>{dataBytes:number};
 randomStream:Uint8Array;
 /** Explicit expanded native stock entry for phase11 as well. */
 includePhase11?:boolean;
 /** Explicit original ordinary attack route; old numeric APIs retained. */
 includePhysical?:boolean;
 /** Explicit normal attack selected by enemy AI, not a stock cast. */
 scriptedNormalAttack?:true;
 followers?:number;
 /** Stage the already migrated battle MAPW sweep. Commit the staged
  * world only after the stock transaction is accepted. */
 mapFrame?:(cursor:number,script:Pick<ScriptState,'flags'|'variables'>)=>number|{
   cursor:number;flags:number[];variables:number[];
 };
 /** Optional presentation observer, runs on the staged action
  * draft after each owned global frame. No numeric writes. */
 captureView?:(state:BattleActionState,sounds:readonly AnimationSound[],globalFrame:boolean)=>void;
}
export interface Phase15EffectBank{
 effects:readonly BattleStatusEffect<string>[];
 tick:number;
 base:(key:string)=>EffectStats;
}
export interface Phase15EffectCommit{
 effects:BattleStatusEffect<string>[];
 events:BattleStatusEvent<string>[];
 profiles:{key:string;actor:HitActor;gaugeRate:number;entityType?:number;cancelDelay?:true;clearStockIndex3?:true}[];
}
export interface Phase15StockExecution{
 actionId:number;callbacks:number;frames:AnimationFrame[];sounds:AnimationSound[];
 /** Historical journal field is named phase15; phase identifies
  * the actual entry. Phase11 uses an anonymous reserved slot. */
 phase?:1|11|15;
 carry?:OriginalPartyCarry;
 physical?:{preparation:PhysicalPreparation;approach:number;home:number;phases:number[];
   movementSteps:number;hitCursor:number;returnPosition:number};
 temporary?:{slot:number;poolSlot:number;animation:number;draws:number;hitMarkers:number;released:true};
 state:BattleActionState;script:ScriptState;
}
/** 3312C / 3317C: exactly two original impact/target combinations. */
export function originalPhase11TargetReset(impact:number,targetId:number):{clearStock:boolean}|undefined{
 if(impact===1455&&targetId===560)return {clearStock:true};
 if(impact===1359&&targetId===364)return {clearStock:false};
 return undefined;
}
export const nativeCombatSlot=(a:RuntimeActor)=>a.side==='party'?a.slot:a.sceneEntityIndex!;
/** Strip temporary native slot/key/formation metadata before crossing
 * the numeric boundary. Enemy.slot is the ORC ordinal, NOT live slot. */
export function numericHitProfile(a:HitActor):HitActor{
 const {name,hp,maxHp,shownHp,previousHp,attack,defense,actionId,actionParameter,effectMask,evadeWord,gauge,flags,effectMarker,statusBits,statusGuard,mp,maxMp,hpDisplayWord,hitDisplayAmount,nativeHpReset}=a;
 return {name,hp,maxHp,shownHp,previousHp,attack,defense,actionId,actionParameter,effectMask,evadeWord,gauge,flags,effectMarker,
   ...(statusBits===undefined?{}:{statusBits}),...(statusGuard===undefined?{}:{statusGuard}),...(mp===undefined?{}:{mp,maxMp}),
   ...(nativeHpReset?{nativeHpReset}:{}),...(hpDisplayWord===undefined?{}:{hpDisplayWord}),...(hitDisplayAmount===undefined?{}:{hitDisplayAmount})};
}
/** Retain actual GF PC, AH/AL, motion registers, frame and direction
 * across transactions. Numeric HP/flags/type have one owner.
 * Position-changing persistent scripts and nonzero phases need the
 * full scheduler instead of being silently reset to an idle seed. */
export function rebindOriginalIdleActor(previous:BattleActionActor,a:RuntimeActor,effectLocks=0):BattleActionActor{
 if(previous.slot!==nativeCombatSlot(a)||previous.id!==a.entityId||
    (!a.nativeExit&&previous.home!==a.positionOffset)||previous.position!==a.positionOffset||
    (previous.phaseWord>>>16)!==(a.nativeExit?10:a.delayUpdates?16:0)||(previous.targetLocks??0)!==effectLocks||
    !!(previous.flags&0x200000)!==!!a.nativeExit||
    previous.flags&0x14000000||
    previous.type!==a.entityType&&(![0,17].includes(previous.type)||![0,17].includes(a.entityType)))
   throw new Error('Original continuous GF idle carrier mismatch');
 if(previous.frame.tileOffsetX||previous.frame.tileOffsetY)
   throw new Error('Original continuous idle tile displacement needs live geometry owner');
 const q=structuredClone(previous);
 // Numeric combat columns are authoritative; retain only the
 // animation/action register subset outside the numeric flag mask.
 q.hp=a.hp;q.maxHp=a.maxHp;q.type=a.entityType;
 if(a.nativeHpReset)q.nativeHpReset=true;
 q.flags=((q.flags&~ORIGINAL_NUMERIC_FLAGS)|(a.flags&ORIGINAL_NUMERIC_FLAGS))>>>0;
 return q;
}
export interface OriginalActionBoundary{
 actionId:number;phase:1|11|15|19|20|21;callback:number;
 kind:'global-frame'|'script-continuation'|'timer'|'release';
 globalUpdates:number;opcode?:number;ticks?:number;
}
export interface OriginalStockResult{
 source:HitActor;hits:{target:string;result:HitResult}[];random:OriginalRandom;counters:HitCounters;
 execution:Phase15StockExecution;effectCommit?:Phase15EffectCommit;
}
export function drainOriginalAction<T>(steps:Generator<OriginalActionBoundary,T,void>):T{
 for(let q=steps.next();;q=steps.next())if(q.done)return q.value;
}
/** One owned original continuation at a time. All mutable
 * state remains in this isolated transaction until its return. */
export function* iterateOriginalStock(context:Phase15StockContext,action:ActionDefinition,source:RuntimeActor,
 target:RuntimeActor|undefined,roster:readonly RuntimeActor[],random:OriginalRandom,counters:HitCounters,area:boolean,effectBank?:Phase15EffectBank,areaSide?:'party'|'enemy',carryItem?:number):
 Generator<OriginalActionBoundary,OriginalStockResult,void>{
 const physical=action.animation===1;
 const scriptedPhysical=context.scriptedNormalAttack===true;
 // 3200D clears FA before returning on zero power. A completed
 // phase15 body can therefore legitimately have no numeric hit.
 const scriptOnly=action.animation===15&&action.basePower===0&&
   context.continuousFrames===true&&!!effectBank&&source.side==='enemy'&&!area&&!scriptedPhysical&&carryItem===undefined;
 if(scriptedPhysical&&(!context.continuousFrames||!context.includePhysical||!effectBank||source.side!=='enemy'||area||source.actionId!==action.id||!supportsScriptedPhysicalAttack(action)))
   throw new Error('Original scripted normal attack needs the native enemy owner');
 if(carryItem!==undefined&&(!context.continuousFrames||source.side!=='party'||![11,15].includes(action.animation)||!effectBank))
   throw new Error('Original party consumable requires continuous native phase owner');
 if(!(physical&&context.includePhysical&&!area&&effectBank||scriptedPhysical||scriptOnly||[11,15].includes(action.animation)&&action.basePower)||
    action.flags&0x00020000&&!effectBank)
   throw new Error('Original stock action requires supported phase, power and status owner');
 if(action.animation===11&&(!context.includePhase11||!context.records||!effectBank))
   throw new Error('Original phase11 requires actual reserved effect bank and explicit owner');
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
 const selectedSide=areaSide??(source.side==='party'?'enemy':'party');
 if(areaSide&&(!area||!context.continuousFrames&&(action.animation!==11||source.side!=='party'||areaSide!=='party'||!(action.flags&0x02000000))))
   throw new Error('Original explicit area recovery selector not migrated');
 const targets=area?active.filter(a=>a.side===selectedSide&&!a.nativeExit&&!(a.flags&0x280004)): [target!];
 if(!targets.length)throw new Error('No original phase15 targets');
 caster.phaseWord=((caster.phaseWord&65535)|(action.animation<<16))>>>0;
 caster.target=targets[0].positionOffset;caster.actionWord=action.field06;
 if(context.continuousFrames)
   caster.targetActorSlot=area?(selectedSide==='party'?BATTLE_TARGET_PARTY:BATTLE_TARGET_ENEMIES):nativeCombatSlot(target!);
 let savedScreen={x:caster.screenX,y:caster.screenY};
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
 const liveSlots=context.records?originalCombatSlots(context.records,roster,effectBank?.effects??[],context.impacts??[]):undefined;
 let state:BattleActionState={actors,...(context.continuousFrames?{nativeEffectClock:true as const,nativeHitReactions:true as const,impacts:structuredClone([...(context.impacts??[])])}:{}),...(context.nativeHitDisplay?{nativeHitDisplay:context.nativeHitDisplay}:{}),...(liveSlots?{liveSlots}:{}),currentSlot,targetSlot:area?(selectedSide==='party'?BATTLE_TARGET_PARTY:BATTLE_TARGET_ENEMIES):nativeCombatSlot(target!),
   partyDirection:context.partyDirection,enemyDirection:context.enemyDirection,partyAnchor:context.partyAnchor,enemyAnchor:context.enemyAnchor,
   enemySlots:active.filter(a=>a.side==='enemy').map(nativeCombatSlot),
   screenOrigin:{...context.screenOrigin},palette:context.palette?structuredClone(context.palette):undefined,
   ...(context.tint?{tint:structuredClone(context.tint)}:{}),
   numeric:{rngCursor:random.cursor,counters:{...counters},hits:[],
     profiles:active.map(a=>({slot:nativeCombatSlot(a),actor:numericHitProfile(a),formationBack:a.formationBack,
       ...(effectBank?{gaugeRate:a.gaugeRate,effectBase:effectBank.base(a.key)}:{})})),
     ...(effectBank?{effectPool:{effects:effectBank.effects.map(e=>({...e,target:toSlot(e.target)})),events:[],tick:effectBank.tick}}:{})}};
 if(scriptedPhysical){
   // 356C5 adds the source low-word attack to the ORC power before
   // the script callback. No party critical draw or stock consumption.
   const prep=preparePhysicalAttack(source,action,random,counters,'direct',0,true);
   state.numeric!.physical={power:prep.power,doubled:prep.doubled};
   state.numeric!.rngCursor=prep.nextCursor;state.numeric!.counters={...prep.counters};
   state.numeric!.profiles.find(p=>p.slot===currentSlot)!.actor=numericHitProfile(prep.source);
 }
 const owner=new OriginalBattleActionOwner(context.runtime,action,context.randomStream),owners=owner.owners();
 let liveScript=cloneScriptState(context.script);
 const frame=(s:BattleActionState,script=liveScript)=>{
   const q=owner.frame(s);
   let registers:Pick<ScriptState,'flags'|'variables'>|undefined;
   if(context.mapFrame){
     const m=context.mapFrame(q.state.numeric!.rngCursor,script);
     if(typeof m==='number')q.state.numeric!.rngCursor=m;
     else{
       q.state.numeric!.rngCursor=m.cursor;
       liveScript=cloneScriptState({...script,flags:m.flags,variables:m.variables});
       registers={flags:liveScript.flags.slice(),variables:liveScript.variables.slice()};
     }
   }
   // 12203 is a global render pass, not one call per GF image.
   // Advance once after the owned world callback, including the
   // executing slot, and mirror only numeric HP/flags to GF.
   if(q.state.nativeHitDisplay){
     q.state.hitNumberInputs=originalHitNumberInputs(q.state.actors,q.state.numeric!.profiles,q.state.nativeHitDisplay);
     q.state.hitBarInputs=originalHitBarInputs(q.state.actors,q.state.numeric!.profiles,q.state.nativeHitDisplay);
   }
   if(q.state.nativeHitDisplay)for(const p of q.state.numeric!.profiles){
     if(!originalHitDisplayPending(p.actor))continue;
     const prior=p.actor,a=advanceOriginalHitDisplay(prior,q.state.nativeHitDisplay);
     const pose=q.state.actors.find(x=>x.slot===p.slot)!;
     p.actor=a;pose.hp=a.hp;pose.flags=((pose.flags&~0x18)|(a.flags&0x18))>>>0;
     (q.state.hitDisplayFrames??=[]).push({slot:p.slot,before:prior.hpDisplayWord!,after:a.hpDisplayWord!,
       hpBefore:prior.hp,hpAfter:a.hp,previousBefore:prior.previousHp,previousAfter:a.previousHp,
       targetHp:a.shownHp,flagsBefore:prior.flags,flagsAfter:a.flags});
   }
   return {...q,...(registers?{registers}:{})};
 };
 let capturedSounds=0;
 const capture=(s:BattleActionState,sounds:readonly AnimationSound[],globalFrame=true)=>{
   if(!context.captureView)return;
   if(sounds.length<capturedSounds)throw new Error('Original visual sound cursor reversed');
   context.captureView(s,sounds.slice(capturedSounds),globalFrame);capturedSounds=sounds.length;
 };
 let body:BattleActionState,script:ScriptState,presentation:{frames:AnimationFrame[];sounds:AnimationSound[]},callbacks=0;
 let temporary:Phase15StockExecution['temporary'],physicalJournal:Phase15StockExecution['physical'];
 const clearStockSlots=new Set<number>();
 const carryPresentation:{frames:AnimationFrame[];sounds:AnimationSound[]}={frames:[],sounds:[]};
 if(carryItem!==undefined){
   state=context.runtime.beginPartyCarry(state,carryItem,action.animation as 11|15);
   for(;callbacks<4096&&state.partyCarry!.stage==='approach';){
     const entry=state.actors.find(a=>a.slot===currentSlot)!.phaseWord>>>16;
     const step=context.runtime.partyCarryFrame(state);
     if(step.kind!=='advanced')throw new Error(step.kind==='blocked'?step.reason:'Original consumable approach cleanup unexpected');
     state=step.state;carryPresentation.frames.push(...step.frames);carryPresentation.sounds.push(...step.sounds);
     const next=frame(state);state=next.state;
     carryPresentation.frames.push(...next.frames);carryPresentation.sounds.push(...next.sounds);
     capture(state,carryPresentation.sounds);
     yield {actionId:action.id,phase:entry as 19|20,callback:++callbacks,kind:'global-frame',globalUpdates:state.frameUpdates??0};
   }
   if(state.partyCarry!.stage!=='body')throw new Error('Original consumable approach budget exhausted');
   const a=state.actors.find(a=>a.slot===currentSlot)!;
   savedScreen={x:a.screenX,y:a.screenY};
 }
 if(physical){
   const prep=preparePhysicalAttack(source,action,random,counters,source.side==='party'?'party':'direct',context.followers??0,true);
   state.numeric!.physical={power:prep.power,doubled:prep.doubled};
   state.numeric!.rngCursor=prep.nextCursor;state.numeric!.counters={...prep.counters};
   state.numeric!.profiles.find(p=>p.slot===currentSlot)!.actor=numericHitProfile(prep.source);
   caster.actionKind=action.id;
   caster.flags=(caster.flags&0x9fffffff)>>>0;
   let q=context.runtime.preparePhysical(state);
   const start=q.actors.find(a=>a.slot===currentSlot)!;
   const approach=start.target,home=start.home,phases=[1];
   let movementSteps=0,hitCursor:number|undefined,finished=false;
   presentation={frames:[],sounds:[]};
   const record=(step:{frames:AnimationFrame[];sounds:AnimationSound[]})=>{
     presentation.frames.push(...step.frames);presentation.sounds.push(...step.sounds);
   };
   for(;callbacks<4096;callbacks++){
     const before=q.actors.find(a=>a.slot===currentSlot)!,phase=before.phaseWord>>>16;
     const step=context.runtime.physicalFrame(q);
     if(step.kind==='blocked')throw new Error(step.reason);
     q=step.state;record(step);
     if(q.actors.find(a=>a.slot===currentSlot)!.position!==before.position)movementSteps++;
     if(phase===2){
       if(q.actors.find(a=>a.slot===currentSlot)!.flags&0x20000000){
         hitCursor=q.numeric!.rngCursor;q=owner.hit(q,presentation);
       }
       q=context.runtime.physicalAfterHit(q);
     }
     if(step.kind==='cleanup-required'){
       q=owner.cleanup(q);
       const last=context.runtime.physicalAfterCleanup(q);
       if(last.kind!=='advanced')throw new Error(last.kind==='blocked'?last.reason:'Original physical return draw failed');
       q=last.state;record(last);finished=true;
     }
     const nextPhase=q.actors.find(a=>a.slot===currentSlot)!.phaseWord>>>16;
     if(phases.at(-1)!==nextPhase)phases.push(nextPhase);
     const next=frame(q);q=next.state;record(next);capture(q,presentation.sounds);
     yield {actionId:action.id,phase:1,callback:callbacks+1,kind:'global-frame',globalUpdates:q.frameUpdates??0};
     if(finished){callbacks++;break;}
   }
   if(!finished||hitCursor===undefined||q.numeric!.hits.length!==1||
      q.actors.find(a=>a.slot===currentSlot)!.position!==home)
     throw new Error('Original physical phase1/2/3 did not complete at home with one hit');
   physicalJournal={preparation:prep,approach,home,phases,movementSteps,hitCursor,returnPosition:home};
   body=q;script=cloneScriptState(liveScript);
 }else if(action.animation===11){
   // 330D1/33296 allocate from the exact same twenty-slot bank as
   // 35CBE. Unknown stale registers are not used for a fake ID or
   // GF pose: the initial stream must establish its own geometry.
   if(source.actionParameter>>>16)throw new Error('Original phase11 highword special stock input not migrated');
   const s=structuredClone(state),slot=acquireOriginalTransientSlot(s.liveSlots!),poolSlot=slot.effectPoolSlot!;
   const a=s.actors.find(a=>a.slot===currentSlot)!;
   // The approach already owns global HP display frames. Snapshot the
   // caster at allocation, not the roster at the earlier selection.
   // 330D1 copies stock inputs; HP here is only the shared kernel's
   // validation carrier, and must agree with the live caster projection.
   const liveCaster=s.numeric!.profiles.find(p=>p.slot===currentSlot)?.actor;
   if(!liveCaster||liveCaster.hp!==a.hp||liveCaster.maxHp!==a.maxHp)
     throw new Error('Original phase11 live caster profile mismatch');
   const proxyProfile=numericHitProfile(liveCaster);
   if(s.partyCarry)setOriginalBattleVariant(a,0);
   const animation=action.field06&65535;
   if(!animation)throw new Error('Original phase11 has no effect GF');
   const proxy:BattleActionActor={slot:slot.slot,id:0,type:12,position:a.position,home:a.position,target:a.target,
     direction:a.direction,animation,variant:0,phaseWord:12<<16,movementWord:1,flags:0x80080004,
     hp:a.hp,maxHp:a.maxHp,frame:{spriteId:0,frameWord:0,frameIndex:0,flipX:false,offsetX:-999,offsetY:-999,
       footprintWidth:999,footprintHeight:999,tileOffsetX:0,tileOffsetY:0},
     actionKind:0,actionBits:0,actionWord:action.field06,screenX:0,screenY:0,targetActorSlot:s.targetSlot};
   // 3312C..331B1 compares the impact GF (3118B), not action id,
   // transient GF or story id. Direct target identity is the native live ID.
   // The pending/display columns are deliberately NOT reset here.
   if(!area&&target){
     const reset=originalPhase11TargetReset(action.field0e,target.entityId);
     if(reset){
       const targetSlot=nativeCombatSlot(target),p=s.numeric!.profiles.find(x=>x.slot===targetSlot)!,pose=s.actors.find(x=>x.slot===targetSlot)!;
       p.actor={...p.actor,hp:5,maxHp:5,nativeHpReset:true,...(reset.clearStock?{effectMask:(p.actor.effectMask&0x7fffffff)>>>0}:{})};
       pose.hp=5;pose.maxHp=5;pose.nativeHpReset=true;
       if(reset.clearStock){
         if(target.side!=='enemy'||target.stocks?.length!==7)throw new Error('Original phase11 special stock column not bound');
         clearStockSlots.add(targetSlot);
       }
     }
   }
   s.actors.push(proxy);s.currentSlot=proxy.slot;s.transientEffect={slot:proxy.slot,poolSlot,casterSlot:currentSlot};
   // Only the copied stock inputs participate in the shared kernel.
   // HP/attack/defense here are a validation carrier, not real
   // temporary-slot numeric HP. Never commit this anonymous profile.
   s.numeric!.profiles.push({slot:proxy.slot,actor:{...proxyProfile,flags:0x80000000,statusBits:0},formationBack:false});
   let q=s,draws=0,hitMarkers=0,finished=false;
   presentation=carryPresentation;
   for(;callbacks<4096;callbacks++){
     const step=context.runtime.phase11Frame(q);
     if(step.kind!=='advanced')throw new Error(step.kind==='blocked'?step.reason:'Unexpected phase11 continuation');
     q=step.state;presentation.frames.push(...step.frames);presentation.sounds.push(...step.sounds);draws+=step.frames.length;
     const e=q.actors.find(a=>a.slot===proxy.slot)!;
     if(e.flags&0x20000000){q=owner.hit(q,presentation);hitMarkers++;}
     if(q.actors.find(a=>a.slot===proxy.slot)!.flags&0x40000000){
       // 33252 releases type/GF/phase before restoring caster and
       // calling 33B3F/31E85. No extra numeric hit on return.
       finished=true;callbacks++;
       yield {actionId:action.id,phase:11,callback:callbacks,kind:'release',globalUpdates:q.frameUpdates??0};break;
     }
     const next=frame(q);q=next.state;
     presentation.frames.push(...next.frames);presentation.sounds.push(...next.sounds);capture(q,presentation.sounds);
     yield {actionId:action.id,phase:11,callback:callbacks+1,kind:'global-frame',globalUpdates:q.frameUpdates??0};
   }
   if(!finished)throw new Error('Original phase11 effect GF did not terminate');
   // Keep the actual source slot of each hit as explicit evidence
   // in temporary metadata; formal numeric keys refer to caster.
   q.numeric!.hits=q.numeric!.hits.map(h=>{
     if(h.source!==proxy.slot)throw new Error('Original phase11 hit source escaped temporary slot');
     return {...h,source:currentSlot};
   });
   q.numeric!.profiles=q.numeric!.profiles.filter(p=>p.slot!==proxy.slot);
   q.actors=q.actors.filter(a=>a.slot!==proxy.slot);
   q.liveSlots!.find(s=>s.slot===proxy.slot)!.type=3;
   q.currentSlot=currentSlot;delete q.transientEffect;
   temporary={slot:proxy.slot,poolSlot,animation,draws,hitMarkers,released:true};
   body=q;script=cloneScriptState(liveScript);
 }else{
   const session=new BattleActionScriptSession(context.runtime,action,context.chapters,state,liveScript,
     context.sceneId,context.sceneChapter,context.activeChapter,{...owners,requireBoundAnimations:true,sampleInfo:context.sampleInfo,frame,captureGlobalFrame:context.captureView?(s,sounds)=>capture(s,[...carryPresentation.sounds,...sounds]):undefined});
   let event=session.run();
   while((event.kind==='battle-action'||event.kind==='wait'&&!event.requiresWorldUpdate)&&callbacks<4096){
     const previous=event;callbacks++;event=session.advance();
     yield {actionId:action.id,phase:15,callback:callbacks,globalUpdates:session.globalUpdates,
       kind:previous.kind==='wait'?'timer':previous.request==='frame-required'?'global-frame':'script-continuation',
       ...(previous.kind==='wait'?{ticks:previous.ticks}:{opcode:previous.opcode})};
   }
   if(event.kind!=='end'||event.returnMode)
     throw new Error('Original phase15 action body did not finish: '+(event.kind==='stopped'?event.reason:event.kind));
   body=session.snapshot;script=session.scriptSnapshot;liveScript=cloneScriptState(script);
   const bodyPresentation=session.presentation;
   presentation={frames:[...carryPresentation.frames,...bodyPresentation.frames],sounds:[...carryPresentation.sounds,...bodyPresentation.sounds]};
 }
 // 335B6 saves BF59/C279 across the script call and restores
 // them before 33B3F and 31E85. 30D6F updates only a nonzero
 // saved GF word (no gauge/RNG side effect).
 // Restore the calling physical slot before the native cleanup.
 // Explicit writes to other represented physical slots are not undone.
 if(!physical){
   const caller=body.actors.find(a=>a.slot===currentSlot)!;
   if(savedScreen.x===undefined)delete caller.screenX;else caller.screenX=savedScreen.x;
   if(savedScreen.y===undefined)delete caller.screenY;else caller.screenY=savedScreen.y;
 }
 let done=physical?body:owner.cleanup(body);
 const finished=done.actors.find(a=>a.slot===currentSlot)!;
 if(!physical){
   finished.variant=2;finished.phaseWord=(finished.phaseWord&0xffff00ff)>>>0;delete finished.cursor;
   if(finished.savedAnimation)finished.savedAnimation=(finished.animation|0x20000)>>>0;
 }
 if(done.partyCarry){
   if(done.partyCarry.stage!=='return')throw new Error('Original consumable return not entered');
   for(;callbacks<4096&&done.partyCarry!.stage==='return';){
     const step=context.runtime.partyCarryFrame(done);
     if(step.kind==='blocked')throw new Error(step.reason);
     done=step.state;presentation.frames.push(...step.frames);presentation.sounds.push(...step.sounds);
     if(step.kind==='cleanup-required')done=owner.cleanup(done);
     const next=frame(done);done=next.state;
     presentation.frames.push(...next.frames);presentation.sounds.push(...next.sounds);
     capture(done,presentation.sounds);
     yield {actionId:action.id,phase:21,callback:++callbacks,kind:'global-frame',globalUpdates:done.frameUpdates??0};
   }
   const a=done.actors.find(a=>a.slot===currentSlot)!;
   const carry:OriginalPartyCarry|undefined=done.partyCarry;
   if(!carry||(carry.stage as string)!=='done'||a.position!==carry.origin||a.phaseWord>>>16||a.actionBits&0x0c000000)
     throw new Error('Original consumable return did not release at home');
 }
 // The carried return also owns global frames after the script
 // terminator. Keep its actual MAPW writes, not the earlier snapshot.
 if(done.partyCarry)script=cloneScriptState(liveScript);
 // A temporary explicit type edit must be restored before this
 // bounded outer return. Do not discard an unowned permanent edit.
 // The original CHNA type write may leave a follower as ordinary
 // type0 rather than its exploration type17. Both are already valid
 // numeric combat carriers; preserve this explicit write in the owner.
 // Other permanent changes (hidden, type7, scripted types) still need
 // their full lifecycle and occupancy services.
 const typeChanges=new Map<number,number>();
 for(const row of done.liveSlots??[]){
   if(row.owner==='effect')continue;
   const prior=liveSlots?.find(a=>a.slot===row.slot);
   if(row.type===prior?.type)continue;
   const carrier=ids.get(row.slot);
   // A script-presented resident follower is type2 at entry.
   // 33969 explicitly writes type0 on consumable return. Do not
   // allow new type2 writes into an unrelated combat row.
   const presentedReturn=carrier?.side==='party'&&prior?.type===2&&row.type===0;
   if(!effectBank||!carrier||!prior||(!presentedReturn&&(![0,17].includes(prior.type)||![0,17].includes(row.type))))
     throw new Error('Original phase15 persistent live type edit not migrated');
   typeChanges.set(row.slot,row.type);
 }
 const n=done.numeric!;
 if(!n.hits.length&&!scriptOnly)throw new Error('Original phase15 action produced no supported numeric hit');
 if(scriptOnly&&n.hits.length)throw new Error('Original zero-power body unexpectedly produced a numeric hit');
 const allowed=new Set(targets.map(nativeCombatSlot));
 if(n.hits.some(h=>h.source!==currentSlot||!allowed.has(h.target)))
   throw new Error('Original phase15 hit escaped selected target bank');
 if(context.continuousFrames){
   if(context.impactBudget!==undefined&&(done.impactEvents?.length??0)>context.impactBudget)
     throw new Error('Original impact journal budget exceeded');
   if(context.hitPoseBudget!==undefined&&(done.hitPoseEvents?.length??0)>context.hitPoseBudget)
     throw new Error('Original hit pose journal budget exceeded');
   if(context.videoFillBudget!==undefined&&(done.videoFills?.length??0)>context.videoFillBudget)
     throw new Error('Original video fill journal budget exceeded');
   if(context.soundBudget!==undefined&&presentation.sounds.length>context.soundBudget)
     throw new Error('Original GF sound journal budget exceeded');
   // Validate the next idle carrier BEFORE numerical commit.
   // 0/17 ordinary types already have an explicit commit contract.
   for(const p of n.profiles){
     const a=ids.get(p.slot)!,pose=done.actors.find(x=>x.slot===p.slot);
     if(!pose)throw new Error('Original continuous GF actor lost at action return');
     rebindOriginalIdleActor(pose,{...a,...p.actor,entityType:typeChanges.get(p.slot)??a.entityType,...(done.cancelledDelaySlots?.includes(p.slot)?{delayUpdates:undefined}:{})},
       nativeEffectLocks(n.effectPool?.effects??[],p.slot));
   }
 }
 capture(done,presentation.sounds,false);
 const final=n.profiles.find(p=>p.slot===currentSlot);
 if(!final)throw new Error('Original source profile lost');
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
   profiles:n.profiles.map(p=>({key:ids.get(p.slot)!.key,actor:numericHitProfile(p.actor),gaugeRate:p.gaugeRate!,
     ...(clearStockSlots.has(p.slot)?{clearStockIndex3:true as const}:{}),
     ...(typeChanges.has(p.slot)?{entityType:typeChanges.get(p.slot)!}:{}),
     ...(done.cancelledDelaySlots?.includes(p.slot)?{cancelDelay:true as const}:{})}))
 }:undefined;
 return {source:numericHitProfile(final.actor),hits:n.hits.map(h=>({target:ids.get(h.target)!.key,
   result:{...h.result,source:numericHitProfile(h.result.source),target:numericHitProfile(h.result.target)}})),
   random:random.fork(n.rngCursor),counters:n.counters,effectCommit,
   execution:{actionId:action.id,callbacks,...presentation,state:done,script,phase:action.animation as 1|11|15,...(done.partyCarry?{carry:structuredClone(done.partyCarry)}:{}),...(temporary?{temporary}:{}),...(physicalJournal?{physical:physicalJournal}:{})}};
}

/** Diagnostic and historical synchronous callers use the same
 * suspension points, merely drained without a host pause. */
export function executeOriginalStock(...args:Parameters<typeof iterateOriginalStock>):OriginalStockResult{
 return drainOriginalAction(iterateOriginalStock(...args));
}

/** Compatibility entry used by the original phase15-only probes. */
export function executePhase15Stock(...args:Parameters<typeof executeOriginalStock>){
 if(args[1].animation!==15)throw new Error('Original phase15 entry requires phase15');
 return executeOriginalStock(...args);
}
