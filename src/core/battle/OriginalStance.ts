export const ORIGINAL_DEFEND=0x40000;
export const ORIGINAL_REST=0x20000;
export const ORIGINAL_STANCE_MASK=ORIGINAL_DEFEND|ORIGINAL_REST;
export const ORIGINAL_NUMERIC_FLAGS=0x8000001c|ORIGINAL_STANCE_MASK;
export type OriginalStance='defend'|'rest';

/** 32533..3257B after formation, before random bonus. MP
 * recovery bypasses this block. Miss bypasses the damage path. */
export function applyOriginalStanceAmount(amount:number,flags:number){
 if(![amount,flags].every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff))throw new Error('Invalid original stance damage registers');
 let value=amount,after=flags;
 if(flags&ORIGINAL_DEFEND){
   value=(value-(value>>>2))>>>0;if(value&0x80000000)value=0;
 }
 if(flags&ORIGINAL_REST){
   after=(after&~ORIGINAL_STANCE_MASK)>>>0;
   value=(value+(value>>>1))>>>0;
 }
 return {amount:value,flags:after};
}
