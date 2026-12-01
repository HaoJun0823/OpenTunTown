import {clearOrdinaryReturnRegisters,setOriginalBattleVariant,type BattleActionActor} from './OriginalBattleAction.js';
import {planOriginalBattleReturn,type OriginalReturnPlan} from './OriginalBattleReturn.js';
import type {HitResult} from './PhysicalHit.js';
import type {ActionDefinition} from './BattleCatalog.js';
import type {OriginalRandom} from './OriginalRandom.js';

export interface OriginalHitPoseEvent{
 kind:'reaction'|'restore'|'death'|'revival';slot:number;
 before:number;after:number;saved:number;savedBefore?:number;flags:number;
 returnPlan?:OriginalReturnPlan;
}
export const originalAnimationWord=(a:BattleActionActor)=>(a.animation|(a.variant<<16))>>>0;
/** 32152/321FD/322F3. Bounded serial combat slot owner.
 * A lethal hit cancels an idle/delay phase before the 30D6F return.
 * 30D6F only updates a nonzero saved word, with no RNG draw.
 * 321EA then starts variant5 once, saving the full F159 word.
 * Repeated hits do not reset that interrupted animation. */
export function applyOriginalHitReaction(target:BattleActionActor,sourceSlot:number,action:ActionDefinition,
 hit:HitResult,random:OriginalRandom):{actor:BattleActionActor;events:OriginalHitPoseEvent[];cancelDelay:boolean}{
 const a=structuredClone(target),events:OriginalHitPoseEvent[]=[];
 if(a.savedAnimation===undefined||a.targetLocks===undefined)
   throw new Error('Original hit animation registers not seeded');
 const before=originalAnimationWord(a);
 const event=(kind:OriginalHitPoseEvent['kind'],word=before,returnPlan?:OriginalReturnPlan)=>{
   events.push({kind,slot:a.slot,before:word,after:originalAnimationWord(a),saved:a.savedAnimation!,flags:a.flags,...(returnPlan?{returnPlan}:{})});
 };
 // 9A1A bit0 skips HP subtraction but goes to 321EA and
 // variant5. Bit1 (selector4) only requests the hit effect.
 const statusReaction=hit.kind==='noop'&&hit.status&&hit.status.kind!=='source-inhibited'&&
   'selector' in hit.status&&[2,3,5,6,11,12].includes(hit.status.selector);
 let cancelDelay=false,react=hit.kind==='damage'&&hit.amount!==0||!!statusReaction;
 if(hit.kind==='heal'&&hit.resource!=='mp'&&action.flags&0x00100000){
   setOriginalBattleVariant(a,2);event('revival');return {actor:a,events,cancelDelay};
 }
 if(hit.lethal){
   const phase=a.phaseWord>>>16;
   if(![0,16].includes(phase)||a.flags&0x10000000||a.actionBits&0x08000000)
     throw new Error('Original lethal hit requires active action cancellation owner');
   cancelDelay=phase===16;
   clearOrdinaryReturnRegisters(a);
   if(!(a.flags&0x00400000)){
     setOriginalBattleVariant(a,6);
     const plan=planOriginalBattleReturn({savedAnimation:a.savedAnimation,animationWord:originalAnimationWord(a),
       targetLocks:a.targetLocks,flags:a.flags,gauge:hit.target.gauge},random);
     a.savedAnimation=plan.registers.savedAnimation;
     event('death',before,plan);
   }else event('death');
 }
 if(react&&sourceSlot!==a.slot&&!a.savedAnimation){
   const prior=originalAnimationWord(a);
   a.savedAnimation=prior;a.flags=(a.flags|0x08000000)>>>0;
   setOriginalBattleVariant(a,5);event('reaction',prior);
 }
 return {actor:a,events,cancelDelay};
}
