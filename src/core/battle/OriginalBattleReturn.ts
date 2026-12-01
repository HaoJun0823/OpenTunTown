import {OriginalRandom,type RandomDraw} from './OriginalRandom.js';

export interface OriginalReturnRegisters{
 /** 10A59 and F159 (full GF ID/variant word). */
 savedAnimation:number;animationWord:number;
 /** 10419, FDD9 and 132F9. */
 targetLocks:number;flags:number;gauge:number;
}
export interface OriginalReturnPlan{
 registers:OriginalReturnRegisters;
 kind:'saved-animation'|'unchanged'|'target-locked'|'animation-interrupted'|'area-locked'|'idle'|'path-reaction';
 draws:RandomDraw[];nextCursor:number;
}
function checked(input:OriginalReturnRegisters){
 if(Object.values(input).some(n=>!Number.isSafeInteger(n)||n<0||n>0xffffffff))
   throw new Error('Invalid original action return registers');
 return {...input};
}
/** 30D6F..30D88 is a complete function, ending in RET.
 * Only replace a nonzero 10A59 with the newly written F159.
 * It never changes gauge or consumes a random word. */
export function planOriginalBattleReturn(input:OriginalReturnRegisters,random:OriginalRandom):OriginalReturnPlan{
 const registers=checked(input),saved=!!registers.savedAnimation;
 if(saved)registers.savedAnimation=registers.animationWord;
 return {registers,kind:saved?'saved-animation':'unchanged',draws:[],nextCursor:random.cursor};
}
/** Independent 30D89..30E5B entry, called from the five-party
 * scan at 30C68, NOT from ordinary action return. Retain the
 * exact bit27/26 guards and unsigned gauge shift. The caller
 * must own the path side effect before committing a reaction. */
export function planOriginalPartyReaction(input:OriginalReturnRegisters,random:OriginalRandom):OriginalReturnPlan{
 const registers=checked(input),draws:RandomDraw[]=[];
 const result=(kind:OriginalReturnPlan['kind']):OriginalReturnPlan=>({
   registers,kind,draws,nextCursor:draws.at(-1)?.nextCursor??random.cursor});
 if(registers.targetLocks)return result('target-locked');
 if(registers.flags&0x08000000)return result('animation-interrupted');
 if(registers.flags&0x04000000)return result('area-locked');
 registers.flags=(registers.flags&0xfff9ffff)>>>0;
 registers.gauge>>>=1;
 const roll=random.fork().draw(63);draws.push(roll);
 return result(roll.remainder===2?'path-reaction':'idle');
}
