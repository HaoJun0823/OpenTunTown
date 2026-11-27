import {SM_BASE,SM_LENGTH} from './DosSave.js';
import {calculateEquipment,type ItemCatalog,type StatTriplet} from '../item/ItemCatalog.js';
/** @348B6 -> @24CAB. Read the four original equipment columns and
 * base attributes, write only three calculated columns, effect mask,
 * ordinary action. No character growth, healing or animation remap. */
export function recomputeRestoredEquipment(input:Uint8Array,items:ItemCatalog){
 if(input.length!==SM_LENGTH)throw new Error('Invalid restored equipment SM span');
 const bytes=input.slice(),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const get=(a:number)=>v.getUint32(a-SM_BASE,true),set=(a:number,n:number)=>v.setUint32(a-SM_BASE,n>>>0,true);
 if(get(0x6e141)!==0x24242424)throw new Error('Missing SM terminator');
 const slots=Array.from({length:5},(_,slot)=>{
   const o=slot*4,base=[0x6d8d5,0x6d8e9,0x6d8fd].map(a=>get(a+o)) as StatTriplet;
   const equipment=Array.from({length:4},(_,i)=>get(0x6d94d+i*20+o));
   const result=calculateEquipment(items,base,equipment);
   for(const [i,a] of [0x6d911,0x6d925,0x6d939].entries())set(a+o,result.stats[i]);
   set(0x65559+o,result.effectMask);set(0x6d885+o,result.actionId);
   return {slot,base,equipment,...result};
 });
 return {bytes,slots,complete:false as const};
}
