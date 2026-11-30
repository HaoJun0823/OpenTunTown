import type {BattleActionActor} from './OriginalBattleAction.js';
import type {HitActor} from './PhysicalHit.js';
import type {OriginalHitDisplayMode} from './OriginalHitDisplay.js';

export interface OriginalHitBarInput{
 slot:number;x:number;y:number;timer:number;hp:number;previousHp:number;maxHp:number;
}
export interface OriginalStatusInput{slot:number;bits:number}
export interface OriginalBarGlyph{frameIndex:number;x:number;y:number;right?:number}
/** 13173..13234 consumes the PRE-increment display timer.
 * Recovery and miss use the number branch even in bar mode.
 * Draw only; all HP/timer updates remain in OriginalHitDisplay. */
export function originalHitBarInputs(actors:readonly BattleActionActor[],profiles:readonly {slot:number;actor:HitActor}[],mode:OriginalHitDisplayMode):OriginalHitBarInput[]{
 if(mode!=='bars')return [];
 const out:OriginalHitBarInput[]=[];
 for(const {slot,actor:a} of profiles){
   if(!(a.flags&8)||a.flags&16||a.hpDisplayWord===undefined)continue;
   const p=actors.find(x=>x.slot===slot);
   if(!p||p.screenX===undefined||p.screenY===undefined||p.type===3)continue;
   out.push({slot,x:(p.screenX|0)+p.frame.offsetX,y:(p.screenY|0)+p.frame.offsetY,
     timer:a.hpDisplayWord,hp:a.hp,previousHp:a.previousHp,maxHp:a.maxHp});
 }
 return out.sort((a,b)=>a.slot-b.slot);
}
/** 1340C: unsigned 30*HP/maxHP, zero divisor => zero.
 * The native painter draws background 83/84, then 82 and 81
 * with an exclusive right clipping register, not a scaled image.
 * Its unsigned right-limit comparison skips limits outside 320. */
export function originalHitBarGlyphs(a:OriginalHitBarInput):OriginalBarGlyph[]{
 if(![a.x,a.y,a.timer,a.hp,a.previousHp,a.maxHp].every(Number.isSafeInteger)||
   [a.timer,a.hp,a.previousHp,a.maxHp].some(n=>n<0||n>0xffffffff)||
   a.hp>a.maxHp||a.previousHp>a.maxHp)throw new Error('Invalid native bar registers');
 const step=a.timer>>>16,y=a.y+((a.timer<<16)>>16),x=a.x;
 const out:OriginalBarGlyph[]=[{frameIndex:step>=7&&!(step&1)?0x84:0x83,x,y}];
 for(const [hp,frameIndex] of [[a.previousHp,0x82],[a.hp,0x81]]){
   const right=(x+1+(a.maxHp?Math.floor((Math.imul(30,hp)>>>0)/a.maxHp):0))>>>0;
   if(right<=320)out.push({frameIndex,x:x+1,y:y+1,right});
 }
 return out;
}
/** 12B34..12BB0: battle-only icon mask, ascending bit order.
 * Eight-pixel advance occurs only for set bits; the base image
 * and GF offsets do not move. The original MENU bank has 12
 * backed entries starting at 184h, not 32 valid sprite frames. */
export function originalStatusInputs(profiles:readonly {slot:number;actor:HitActor}[]):OriginalStatusInput[]{
 return profiles.filter(p=>!!p.actor.statusBits).map(p=>({slot:p.slot,bits:p.actor.statusBits!>>>0})).sort((a,b)=>a.slot-b.slot);
}
export function originalStatusGlyphs(bits:number,x:number,y:number){
 if(![bits,x,y].every(Number.isSafeInteger)||bits<0||bits>0xffffffff)throw new Error('Invalid native status projection');
 const glyphs:{frameIndex:number;x:number;y:number}[]=[];
 let left=x+20;
 for(let bit=0;bit<32;bit++)if((bits>>>bit)&1){glyphs.push({frameIndex:0x184+bit,x:left,y});left+=8;}
 return glyphs;
}
