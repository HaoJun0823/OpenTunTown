import {OriginalRandom,type RandomDraw} from './OriginalRandom.js';

export interface OriginalReturnRegisters{
 /** 10A59 and F159 (full GF ID/variant word). */
 savedAnimation:number;animationWord:number;
 /** 10419, FDD9 and 132F9. */
 targetLocks:number;flags:number;gauge:number;
}
export interface OriginalReturnPlan{
 registers:OriginalReturnRegisters;
 kind:'saved-animation'|'target-locked'|'pending-hp'|'defeated'|'idle'|'path-reaction';
 draws:RandomDraw[];nextCursor:number;
}
/** @30D6F..30DD4. The caller owns the native animation/target
 * path service for the mod63==2 branch (30DDA..30E5B).
 * Never consume that branch as an ordinary successful return.
 * Read/write all guards in native order; draw from a fork. */
export function planOriginalBattleReturn(input:OriginalReturnRegisters,random:OriginalRandom):OriginalReturnPlan{
 if(Object.values(input).some(n=>!Number.isSafeInteger(n)||n<0||n>0xffffffff))
   throw new Error('Invalid original action return registers');
 const registers={...input},draws:RandomDraw[]=[];
 const result=(kind:OriginalReturnPlan['kind']):OriginalReturnPlan=>({
   registers,kind,draws,nextCursor:draws.at(-1)?.nextCursor??random.cursor});
 if(registers.savedAnimation){registers.savedAnimation=registers.animationWord;return result('saved-animation');}
 if(registers.targetLocks)return result('target-locked');
 if(registers.flags&8)return result('pending-hp');
 if(registers.flags&4)return result('defeated');
 registers.flags=(registers.flags&0xfff9ffff)>>>0;
 registers.gauge>>>=1;
 const roll=random.fork().draw(63);draws.push(roll);
 return result(roll.remainder===2?'path-reaction':'idle');
}
