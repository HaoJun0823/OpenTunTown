import type {HitActor} from './PhysicalHit.js';
/** Native 12F27 has two display branches. The caller supplies the
 * original display configuration bit40, not a timing guess. */
export type OriginalHitDisplayMode='numbers'|'bars';
/** @13264 reads the low word from DS:210F. Eight native entries
 * from the reviewed executable; they are relative bar offsets. */
const BAR_OFFSETS=[0,11,0xfffd,0,0xffff,0,0xffff,0] as const;
export interface HitDisplayFrame{
 slot:number;before:number;after:number;hpBefore:number;hpAfter:number;
 previousBefore:number;previousAfter:number;targetHp:number;flagsBefore:number;flagsAfter:number;
}
/** One invocation of @12F27's register writes, not a millisecond
 * timer. Original @12203 visits each slot in the global render pass.
 * HP is committed at update 10 (number display) or 7 (bar display).
 * Recovery/miss display uses the number branch and never subtracts
 * HP a second time. 132BB changes the trailing bar, not current HP. */
export function advanceOriginalHitDisplay<T extends HitActor>(source:T,mode:OriginalHitDisplayMode):T{
 const a={...source};
 if(a.hpDisplayWord===undefined||!(a.flags&8))return a;
 if(!['numbers','bars'].includes(mode)||![a.hp,a.shownHp,a.previousHp,a.maxHp,a.hpDisplayWord,a.flags].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff)||
    !a.maxHp||!a.nativeHpReset&&[a.hp,a.shownHp,a.previousHp].some(n=>n>a.maxHp))
   throw new Error('Invalid original HP display registers');
 a.hpDisplayWord=(a.hpDisplayWord+0x10000)>>>0;
 const step=a.hpDisplayWord>>>16;
 if(mode==='numbers'||a.flags&0x10){
   if(!(a.flags&0x10)&&step===10){a.previousHp=a.hp;a.hp=a.shownHp;}
   if((step>>>1)>=15)a.flags=(a.flags&~0x18)>>>0;
 }else{
   if(step<=7)a.hpDisplayWord=((a.hpDisplayWord&0xffff0000)|BAR_OFFSETS[step])>>>0;
   if(step===7){a.previousHp=a.hp;a.hp=a.shownHp;}
   else if(a.previousHp<=a.shownHp)a.flags=(a.flags&~0x18)>>>0;
   else{
     const decrement=(((a.previousHp-a.hp)>>>0)>>>3)+1;
     a.previousHp=a.previousHp<decrement?a.hp:Math.max(a.hp,a.previousHp-decrement);
   }
 }
 return a;
}
export function originalHitDisplayPending(a:HitActor):boolean{
 return a.hpDisplayWord!==undefined&&!!(a.flags&8);
}
