/**
 * Original CHNA70 @21221 writes 901B countdown and 901F
 * CHNA reference before common 1FADD. 1FAC8 clears both
 * for the ordinary 1F entry. 30285..30377 belongs to the
 * OUTER 3012C loop, after 31C75/2FBC1 and not to an inner
 * GF draw, timer wait, or action-global callback.
 */
export interface OriginalBattleInterlude{counter:number;reference:number}
export function createOriginalBattleInterlude(counter:number,reference:number):OriginalBattleInterlude{
 if(![counter,reference].every(n=>Number.isInteger(n)&&n>=0&&n<=65535))
   throw new Error('Invalid original timed battle registers');
 return {counter,reference};
}
/** On the boundary where DEC produces 1, INC restores 2.
 * The freeze/scan owner must run now, or retry next OUTER
 * callback. Count 1 decrements to 0 without firing. */
export function advanceOriginalBattleInterlude(s:Readonly<OriginalBattleInterlude>){
 const state=createOriginalBattleInterlude(s.counter,s.reference);
 if(!state.counter)return {state,kind:'idle' as const};
 state.counter--;
 if(state.counter!==1)return {state,kind:'countdown' as const};
 state.counter++;
 return {state,kind:'interlude-required' as const,reference:state.reference};
}
/** 302AB..30303 scans original slots in physical order.
 * EBX is a separate inherited register: its bit19 is tested
 * each iteration, NOT the currently scanned EBP slot.
 * Partial earlier bit26 writes survive a later busy actor.
 * The caller must explicitly supply verified EBX flags.
 * This pure contract does not claim to own the outer scheduler.
 */
export function planOriginalInterludeFreeze<T extends {slot:number;flags:number}>(source:readonly T[],inheritedFlags:number){
 if(!Number.isInteger(inheritedFlags)||inheritedFlags<0||inheritedFlags>0xffffffff||
   source.some((r,i)=>!Number.isInteger(r.slot)||r.slot<0||r.slot>=200||i>0&&r.slot<=source[i-1].slot||
     !Number.isInteger(r.flags)||r.flags<0||r.flags>0xffffffff))throw new Error('Invalid original interlude scan bank');
 const rows=source.map(r=>({...r})),marked:number[]=[];
 for(const r of rows){
   if(inheritedFlags&0x80000||!(r.flags&0x80000000))continue;
   if(r.flags&0x10200000)return {kind:'deferred' as const,rows,marked,blockingSlot:r.slot};
   r.flags=(r.flags|0x4000000)>>>0;marked.push(r.slot);
 }
 return {kind:'script-required' as const,rows,marked};
}
/** 3034E clears bit26 on every still-active slot after the
 * nested CHNA call. Counter becomes zero; reference retained
 * until an ordinary 1F resets both dwords. */
export function finishOriginalInterlude<T extends {slot:number;flags:number}>(s:Readonly<OriginalBattleInterlude>,rows:readonly T[]){
 const state=createOriginalBattleInterlude(s.counter,s.reference);
 if(state.counter!==2)throw new Error('Original interlude completion requires owned due callback');
 return {state:{...state,counter:0},rows:rows.map(r=>({...r,flags:r.flags&0x80000000?(r.flags&0xfbffffff)>>>0:r.flags}))};
}
