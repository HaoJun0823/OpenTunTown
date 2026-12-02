import {BATTLE_TARGET_PARTY,BATTLE_TARGET_ENEMIES,BATTLE_TARGET_NONE,OriginalBattleActionRuntime,clearOrdinaryReturnRegisters,type BattleActionActor,type BattleActionState} from './OriginalBattleAction.js';
import type {BattleActionOwners} from './BattleActionScriptSession.js';
import type {ActionDefinition} from './BattleCatalog.js';
import {resolveStockHitSequence} from './StockHitSequence.js';
import {planBattleEffectAllocation,seedNativeEffect} from './BattleEffectPool.js';
import {syncOriginalEffectSlots} from './OriginalCombatSlots.js';
import {supportsStockHit,supportsScriptedPhysicalAttack,resolvePreparedPhysicalHit,type HitActor} from './PhysicalHit.js';
import {applyOriginalHitReaction} from './OriginalHitReaction.js';
import {originalImpactAnimation,type OriginalImpactPresentation} from './OriginalImpact.js';
import {OriginalRandom} from './OriginalRandom.js';

import {ORIGINAL_NUMERIC_FLAGS as NUMERIC_FLAGS} from './OriginalStance.js';
const HIT_MARKER=0x20000000;
const profile=(s:BattleActionState,a:BattleActionActor)=>{
 const p=s.numeric?.profiles.find(x=>x.slot===a.slot);
 if(!p||p.actor.hp!==a.hp||p.actor.maxHp!==a.maxHp)
   throw new Error('Original action numeric profile/actor mismatch');
 return p;
};
function actor(s:BattleActionState,slot:number){
 const a=s.actors.find(x=>x.slot===slot);
 if(!a||!a.id&&!(s.transientEffect?.slot===slot&&s.currentSlot===slot&&a.type===12))
   throw new Error('Original target slot not bound');
 return a;
}
function enemySlots(s:BattleActionState){
 if(!s.enemySlots||new Set(s.enemySlots).size!==s.enemySlots.length||
    s.enemySlots.some(slot=>!Number.isInteger(slot)||slot<5||slot>=200||!s.actors.some(a=>a.slot===slot&&a.id)))
   throw new Error('Original ordered enemy target bank not bound');
 return s.enemySlots;
}
/** @332B8: ABCD scans slots 0..4; FALL scans the encounter's
 * ordered 8ABC list, NOT all map residents or sorted enemy IDs.
 * Area excludes bit2, bit19, type3 and bit21 independently.
 * 332EE/33374 test 0x80000, not the pending HP bit3.
 * A direct target retains the original single-row callback.
 */
export function originalBattleHitTargets(s:BattleActionState):number[]{
 const allParty=s.targetSlot===BATTLE_TARGET_PARTY,allEnemies=s.targetSlot===BATTLE_TARGET_ENEMIES;
 if(!allParty&&!allEnemies)return [actor(s,s.targetSlot).slot];
 const slots=allParty?s.actors.filter(a=>a.slot<5).map(a=>a.slot).sort((a,b)=>a-b):enemySlots(s);
 return slots.filter(slot=>{
   const a=actor(s,slot);
   return a.type!==3&&!(a.flags&0x280004);
 });
}
/** @33B3F bounded cleanup. Special bit27 hands off to phase21
 * (not a successful phase-zero return). The area release clears
 * bit26 only on active, non-80000h slots; a direct target decrements
 * its own seeded 10419 reference count, saturating at zero.
 * Target sentinel and CLEAR bit28 paths leave locks untouched.
 * A set bit28 is consumed before releasing the actual lock bank.
 */
export function originalBattleReturnCleanup(source:BattleActionState,action:ActionDefinition):BattleActionState{
 const s=structuredClone(source),a=actor(s,s.currentSlot);
 if(a.actionBits&0x08000000){
   // 33B3F returns before any lock release while 17179 bit27
   // is set. Only the explicitly owned native carry can resume
   // phase21. Other special returns remain unsupported.
   const c=s.partyCarry;
   if(!c||c.slot!==a.slot||c.stage!=='body'||!(a.actionBits&0x04000000))
     throw new Error('Original special phase21 cleanup not migrated');
   a.phaseWord=((a.phaseWord&65535)|(21<<16))>>>0;c.stage='return';
   return s;
 }
 clearOrdinaryReturnRegisters(a);
 if(s.targetSlot===BATTLE_TARGET_NONE||s.targetSlot===65535||!(a.flags&0x10000000))return s;
 a.flags=(a.flags&0xefffffff)>>>0;
 if(action.flags&0x00080000||s.targetSlot===BATTLE_TARGET_PARTY||s.targetSlot===BATTLE_TARGET_ENEMIES){
   for(const t of s.actors)if(t.flags&0x80000000&&!(t.flags&0x80000))t.flags=(t.flags&0xfbffffff)>>>0;
 }else{
   const t=actor(s,s.targetSlot);
   if(t.targetLocks===undefined||!Number.isInteger(t.targetLocks)||t.targetLocks<0||t.targetLocks>0xffffffff)
     throw new Error('Original target lock counter not seeded');
   if(t.targetLocks)t.targetLocks--;
 }
 return s;
}
/** A real bounded consumer for phase15 script callbacks. Not the
 * entire DOS battle scheduler: 2FBC1 global MAPW/render/input/audio
 * effects are not present in this isolated combat-only projection.
 * The frame hook executes the actual 2FC56 GF sweep, journals its
 * frames/sounds, and increments a local update count. No fake HP
 * settlement, gauge update, or second copy of an already resolved hit.
 */
export class OriginalBattleActionOwner{
 private readonly stream:Uint8Array;
 private readonly action:ActionDefinition;
 constructor(private readonly runtime:OriginalBattleActionRuntime,action:ActionDefinition,stream:Uint8Array){
   if(![1,11,15].includes(action.animation))throw new Error('Native action callback owner requires phase1/11/15');
   this.action={...action};this.stream=stream.slice();new OriginalRandom(this.stream);
 }
 frame(source:BattleActionState){
   const q=this.runtime.sweepOtherActors(source);
   if(q.kind!=='advanced')throw new Error(q.kind==='blocked'?q.reason:'Unexpected native actor sweep continuation');
   if(q.state.nativeEffectClock){
     const effects=q.state.numeric!.effectPool!.effects;
     // 2FC56 visits one shared appended slot bank, in physical
     // slot order, with a phase18 dispatch rather than a bare GF draw.
     for(let i=0;i<20;i++){
       const e=effects.find(e=>e.poolSlot===i);
       if(e){
         if(!e.native||q.state.impacts?.some(a=>a.poolSlot===i))throw new Error('Original type7/20 effect GF bank mismatch');
         const next=this.runtime.advanceEffectGF(e.native);e.native=next.registers;
         q.frames.push(...next.frames);q.sounds.push(...next.sounds);
       }else this.runtime.sweepImpact(q.state,i,q.frames,q.sounds);
     }
   }
   const count=q.state.frameUpdates??0;
   if(!Number.isSafeInteger(count)||count<0||count>=10000)throw new Error('Original action frame budget exceeded');
   q.state.frameUpdates=count+1;
   return {state:q.state,frames:q.frames,sounds:q.sounds};
 }
 hit(source:BattleActionState,presentation:OriginalImpactPresentation={frames:[],sounds:[]}):BattleActionState{
   const s=structuredClone(source),a=actor(s,s.currentSlot),n=s.numeric;
   if(!n||new Set(n.profiles.map(p=>p.slot)).size!==n.profiles.length||
     !Array.isArray(n.hits)||n.hits.length>=10000)throw new Error('Original action numeric bank required');
   if(!(a.flags&HIT_MARKER))throw new Error('Original FA marker already consumed or absent');
   const normalPhysical=this.action.animation===1||supportsScriptedPhysicalAttack(this.action);
   const physical=normalPhysical?n.physical:undefined;
   if(normalPhysical&&!physical)throw new Error('Original physical power not prepared');
   if(a.actionBits&0x10000000&&!physical)throw new Error('Original critical/special action power preparation not migrated');
   profile(s,a);const targets=originalBattleHitTargets(s);
   if(!targets.length)throw new Error('Original area hit has no eligible target callback');
   // @3200D consumes the FA bit before the zero-power RET.
   // The power here is the already selected stock ORC basePower,
   // not a normal attack calculation or precomputed pending result.
   a.flags=(a.flags&~HIT_MARKER)>>>0;
   if(!physical&&this.action.basePower===0)return s;
   const area=s.targetSlot===BATTLE_TARGET_PARTY||s.targetSlot===BATTLE_TARGET_ENEMIES;
   if(area!==!!(this.action.flags&0x10000000))throw new Error('Original stock target mode/flags mismatch');
   const normalized=area?{...this.action,flags:(this.action.flags&0xefffffff)>>>0}:this.action;
   if(!physical&&!supportsStockHit(normalized,true)||normalized.flags&0x00020000&&!n.effectPool)
     throw new Error('Original action numeric effect/phase23 owner not migrated');
   if(targets.some(t=>actor(s,t).type===3))throw new Error('Original direct target hidden');
   const toNumeric=(slot:number)=>{
     const a=actor(s,slot),p=profile(s,a);
     // 330D1 copies power/level/target/flags, not the caster's
     // formation, HP status or source status word. Bit2 marks the
     // temporary slot, not a defeated attacking combatant.
     const temporary=s.transientEffect?.slot===slot;
     return {...p.actor,slot,flags:(a.flags&NUMERIC_FLAGS&(temporary?~4:0xffffffff))>>>0,formationBack:temporary?false:p.formationBack??false};
   };
   const rng=new OriginalRandom(this.stream,n.rngCursor);
   const liveFront=(slot:number,updated:readonly (HitActor&{slot:number;formationBack:boolean})[])=>{
     const bank=slot<5?s.actors.filter(a=>a.slot<5).map(a=>a.slot):enemySlots(s);
     return bank.some(k=>{
       const t=actor(s,k),p=profile(s,t),d=updated.find(x=>x.slot===k);
       return t.type!==3&&!(t.flags&0x200000)&&!((d?.flags??t.flags)&4)&&!p.formationBack;
     });
   };
   const formation=(caster:ReturnType<typeof toNumeric>,t:ReturnType<typeof toNumeric>,draft:ReturnType<typeof toNumeric>[])=>({
     sourceProtected:caster.formationBack&&liveFront(caster.slot,draft),
     targetProtected:t.formationBack&&liveFront(t.slot,draft)});
   const impactPresentation:OriginalImpactPresentation={frames:[],sounds:[]};
   const updates=new Map<number,import('./BattleEffectPool.js').EffectStats>();
   const reserved=()=>[...(s.transientEffect?[s.transientEffect.poolSlot]:[]),...(s.impacts??[]).map(a=>a.poolSlot)];
   const allocateStatus=(hits:{target:number;result:import('./PhysicalHit.js').HitResult}[])=>{
     if(!n.effectPool)return;
     const plan=planBattleEffectAllocation(n.effectPool.effects,hits,slot=>{
       const p=profile(s,actor(s,slot));
       if(p.gaugeRate===undefined||!p.effectBase)throw new Error('Original effect target base registers not seeded');
       return {current:updates.get(slot)??{gaugeRate:p.gaugeRate,attack:p.actor.attack,evadeWord:p.actor.evadeWord},base:p.effectBase};
     },n.effectPool.tick,reserved());
     if(s.nativeEffectClock)for(const event of plan.events)if(event.kind==='allocated'){
       const e=plan.effects.find(e=>e.poolSlot===event.effect.poolSlot)!;
       e.native=seedNativeEffect(a.position);
       e.impactAnimation=hits.find(h=>h.target===e.target)?.result.doubled?0x441:normalized.field0e;
       event.effect.native=structuredClone(e.native);event.effect.impactAnimation=e.impactAnimation;
     }
     n.effectPool.effects=plan.effects;n.effectPool.events.push(...plan.events);
     if(s.liveSlots)syncOriginalEffectSlots(s.liveSlots,n.effectPool.effects);
     for(const u of plan.updates)updates.set(u.target,u.stats);
   };
   const poseHit=(index:number,result:import('./PhysicalHit.js').HitResult,rng:OriginalRandom)=>{
     if(!s.nativeHitReactions)return;
     const target=actor(s,targets[index]);
     if(s.impacts!==undefined){
       // 35929's type7 allocation precedes 3226D, per target;
       // do not batch all status allocations before all impacts.
       allocateStatus([{target:target.slot,result}]);
       const poolBase=s.liveSlots?.find(x=>x.effectPoolSlot===0)?.slot;
       if(poolBase===undefined||!n.effectPool)throw new Error('Original hit effect bank not bound');
       this.runtime.allocateImpact(s,originalImpactAnimation(normalized,result),a.slot,target,poolBase,
         [...n.effectPool.effects.map(e=>e.poolSlot),...(s.transientEffect?[s.transientEffect.poolSlot]:[])],
         impactPresentation.frames,impactPresentation.sounds);
     }
     const pose={...target,flags:((target.flags&~NUMERIC_FLAGS)|(result.target.flags&NUMERIC_FLAGS))>>>0};
     const q=applyOriginalHitReaction(pose,a.slot,normalized,result,rng);
     Object.assign(target,q.actor);
     if(!q.actor.cursor)delete target.cursor;
     if(q.cancelDelay)(s.cancelledDelaySlots??=[]).push(target.slot);
     (s.hitPoseEvents??=[]).push(...q.events);
     if(result.lethal)(s.videoFills??=[]).push({slot:target.slot,index:15,bytes:64000});
   };
   const q=physical?(()=>{
     if(area||targets.length!==1||n.hits.length)throw new Error('Original physical action requires one FA hit');
     const caster=toNumeric(a.slot),target=toNumeric(targets[0]);
     const result=resolvePreparedPhysicalHit(caster,target,normalized,rng,n.counters,physical,formation(caster,target,[target]),true);
     a.actionBits=(a.actionBits&0xefffffff)>>>0;
     const next=rng.fork(result.nextCursor);poseHit(0,result,next);
     return {source:result.source,targets:[result.target],hits:[{index:0,result}],random:next,counters:result.counters};
   })():resolveStockHitSequence(toNumeric(a.slot),targets.map(toNumeric),normalized,rng,n.counters,()=>true,
     (caster,t,draft)=>formation(caster,t,[...draft]),true,poseHit);
   const sync=(slot:number,value:HitActor)=>{
     const t=actor(s,slot),p=profile(s,t);
     // Preserve actual animation/phase/lock bits, update only the
     // numeric HP and combat-status subset owned by PhysicalHit.
     const {slot:ignoredSlot,formationBack:ignoredFormation,...numeric}=value as HitActor&{slot?:number;formationBack?:boolean};
     p.actor={...p.actor,...numeric};t.hp=value.hp;
     const mask=s.transientEffect?.slot===slot?NUMERIC_FLAGS&~4:NUMERIC_FLAGS;
     t.flags=((t.flags&~mask)|(value.flags&mask))>>>0;
   };
   sync(a.slot,q.source);
   for(const hit of q.hits){
     if(hit.result.status&&!n.effectPool)throw new Error('Original action status pool not seeded');
     const target=targets[hit.index];sync(target,hit.result.target);
     // 35A40 clears the caster's high phase word only on a
     // successful selector3 roll; it does not allocate type7.
     if(hit.result.status?.kind==='gauge-reduce'&&hit.result.status.roll)a.phaseWord&=65535;
     n.hits.push({source:a.slot,target,result:hit.result});
   }
   if(s.impacts===undefined)allocateStatus(q.hits.map(h=>({target:targets[h.index],result:h.result})));
   for(const [slot,stats] of updates){
     const p=profile(s,actor(s,slot));
     p.gaugeRate=stats.gaugeRate;p.actor.attack=stats.attack;p.actor.evadeWord=stats.evadeWord;
   }
   presentation.frames.push(...impactPresentation.frames);presentation.sounds.push(...impactPresentation.sounds);
   n.rngCursor=q.random.cursor;n.counters={...q.counters};
   return s;
 }
 timer(source:BattleActionState,ticks:number):BattleActionState{
   const s=structuredClone(source),prior=s.timerTicks??0;
   if(!Number.isSafeInteger(prior)||prior<0||!Number.isInteger(ticks)||ticks<0||ticks>65535||prior+ticks>1000000)
     throw new Error('Original phase15 timer budget exceeded');
   // 2DB6A clears/waits on the hardware timer only. A logical
   // acknowledgment must not advance the GF or idle effect pool.
   s.timerTicks=prior+ticks;return s;
 }
 cleanup(source:BattleActionState){return originalBattleReturnCleanup(source,this.action);}
 owners():BattleActionOwners{return {frame:s=>this.frame(s),hit:s=>{
   const presentation:OriginalImpactPresentation={frames:[],sounds:[]};
   return {state:this.hit(s,presentation),...presentation};
 },cleanup:s=>this.cleanup(s),timer:(s,ticks)=>this.timer(s,ticks)};}
}
