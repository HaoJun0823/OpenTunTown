import {readOriginalLeData} from '../resource/OriginalLeData.js';
/** 21A7D scans original ID table 52398, finds corresponding GF
 * dword at 52420, and resets EE39. Use the supplied executable's
 * table, never hard-code actor->GF IDs. The table span is the
 * difference of the two original bases, including FFFF sentinel. */
export function readPartyBattleAnimations(exe:Uint8Array):ReadonlyMap<number,number>{
 const length=0x52420-0x52398;
 const ids=new DataView(readOriginalLeData(exe,0x52398,length).buffer);
 const gf=new DataView(readOriginalLeData(exe,0x52420,length).buffer),out=new Map<number,number>();
 for(let offset=0;offset<length;offset+=4){
   const id=ids.getUint32(offset,true),animation=gf.getUint32(offset,true);
   if(id===65535)return out;
   if(!id||id>65534||!animation||animation>65535||out.has(id))
     throw new Error('Invalid native party battle GF table');
   out.set(id,animation);
 }
 throw new Error('Missing native party battle GF sentinel');
}
