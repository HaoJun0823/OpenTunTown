import type {HitActor} from './PhysicalHit.js';
import {advanceGauge} from './BattleMath.js';
import {setOriginalBattleVariant,clearOrdinaryReturnRegisters,type BattleActionActor} from './OriginalBattleAction.js';
import {ORIGINAL_DEFEND,ORIGINAL_REST,ORIGINAL_STANCE_MASK,type OriginalStance} from './OriginalStance.js';
export interface OriginalIdleScanEvent{
 slot:number;clock:number;hpBefore:number;hpAfter:number;
 gaugeBefore:number;gaugeAfter:number;stanceCleared:boolean;
}
/** 31C75 increments 8FF7 on main scan entry; 31E2A resets
 * after a completed scan, not before the 50th callback. */
export function originalMainScanClock(previous:number){
 if(!Number.isInteger(previous)||previous<0||previous>255)throw new Error('Invalid original 8FF7 scan counter');
 const clock=(previous+1)&255;
 return {clock,after:clock>=50?0:clock};
}
/** 337BA..33804 confirmation write set. Caller owns the selected
 * party menu; this does not simulate the original input loop. */
export function chooseOriginalStance<T extends HitActor>(source:T,pose:BattleActionActor,stance:OriginalStance){
 if(!['defend','rest'].includes(stance)||pose.slot>=5||pose.slot<0||pose.type===3||
    !(pose.flags&0x80000000)||pose.flags&0x10600004||pose.phaseWord>>>16||
    source.gauge!==999||source.flags&4||source.hp!==pose.hp||source.maxHp!==pose.maxHp||
    (source.flags&ORIGINAL_STANCE_MASK)||(pose.flags&ORIGINAL_STANCE_MASK))
   throw new Error('Original phase17 confirmation requires ready idle party actor');
 const bit=stance==='defend'?ORIGINAL_DEFEND:ORIGINAL_REST;
 const a=structuredClone(pose),actor={...source,gauge:0,flags:(source.flags|bit)>>>0};
 clearOrdinaryReturnRegisters(a);a.flags=(a.flags|bit)>>>0;
 setOriginalBattleVariant(a,8);
 if(a.savedAnimation)a.savedAnimation=(a.animation|0x80000)>>>0;
 return {actor,pose:a};
}
/** 31CE2..31DFD, post-dispatch. 31D76 writes current HP only;
 * the pending HP and trailing bar registers are separate. */
export function advanceOriginalIdleRegisters<T extends HitActor>(source:T,pose:BattleActionActor,rate:number,cap:number,clock:number){
 if(![rate,cap,clock,source.gauge,source.hp,source.maxHp,source.actionParameter].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff)||clock>255||!source.nativeHpReset&&source.hp>source.maxHp)
   throw new Error('Invalid original idle post-dispatch registers');
 const actor={...source},a=structuredClone(pose);
 if(pose.phaseWord>>>16||pose.type===3||!(pose.flags&0x80000000)||pose.flags&0x00600004)
   return {actor,pose:a};
 const stance=pose.flags&ORIGINAL_STANCE_MASK;
 if(stance&ORIGINAL_REST&&clock>=50)
   actor.hp=Math.min(actor.maxHp,(actor.hp+((actor.actionParameter&65535)>>>2)+1)>>>0);
 actor.gauge=advanceGauge(actor.gauge,cap,rate);
 let stanceCleared=false;
 if(source.gauge<cap&&actor.gauge>=cap&&stance){
   actor.flags=(actor.flags&~ORIGINAL_STANCE_MASK)>>>0;
   a.flags=(a.flags&~ORIGINAL_STANCE_MASK)>>>0;
   setOriginalBattleVariant(a,2);
   if(a.savedAnimation)a.savedAnimation=(a.animation|0x20000)>>>0;
   stanceCleared=true;
 }
 a.hp=actor.hp;
 const event:OriginalIdleScanEvent={slot:a.slot,clock,hpBefore:source.hp,hpAfter:actor.hp,gaugeBefore:source.gauge,gaugeAfter:actor.gauge,stanceCleared};
 return {actor,pose:a,event};
}
