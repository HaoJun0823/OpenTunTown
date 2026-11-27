/** @2106E..210E7: find party actor (leader slot4 first), then
 * scan the original five equipment rows in increasing order. A hit
 * replaces the ID without a bag exchange; a miss branches.
 * Web V4 represents the four normal equipment rows only. The exact
 * CHNA1/199 weapon removal is supported, not arbitrary 61 calls. */
export function removeEquippedUmbrella(equipment:readonly (readonly number[])[]){
 if(equipment.length!==5||equipment.some(row=>row.length!==4||row.some(id=>!Number.isSafeInteger(id)||id<1||id>0xfffe)))
   throw new Error('Invalid four-row Web equipment matrix');
 const next=equipment.map(row=>row.slice()),slot=next[4].indexOf(151);
 if(slot<0)return {equipment:next,matched:false as const};
 if(slot!==0||next[4].lastIndexOf(151)!==slot)throw new Error('Original umbrella must be in the hero weapon slot');
 next[4][slot]=6;
 return {equipment:next,matched:true as const};
}
