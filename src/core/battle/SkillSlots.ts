/** Original insertion scans until the first 0 or 6 (@21167/@34385).
 * Unlike DOS, reject a full bounded list rather than writing past it. */
function writeSkillSlot(slots:readonly number[],itemId:number,minimum:number):number[]{
  if(!slots.length||slots.length>64||slots.some(n=>!Number.isSafeInteger(n)||n<0||n>65534)||
    !Number.isSafeInteger(itemId)||itemId<minimum||itemId===6||itemId>65534)throw new Error('Invalid skill list or item ID');
  const i=slots.findIndex(n=>n===0||n===6);
  if(i<0)throw new Error('No free original skill slot');
  const next=slots.slice();next[i]=itemId;return next;
}

export function insertSkillSlot(slots:readonly number[],itemId:number):number[]{
  return writeSkillSlot(slots,itemId,1);
}
/** @34385..343AA: growth rows skip 6, but write 0 to the first
 * 0/6 slot. This is not an explicit skill acquisition request. */
export function insertGrowthSkillSlot(slots:readonly number[],itemId:number):number[]{
  return writeSkillSlot(slots,itemId,0);
}

/** @212AD..212F4: locate the first exact skill, shift subsequent
 * dwords until 0 or 6, then write 0 to the vacated final entry.
 * A miss or a missing terminator would read past the original row;
 * do not emulate unrelated memory in the bounded projection. */
export function removeSkillSlot(slots:readonly number[],itemId:number):number[]{
 if(!slots.length||slots.length>64||slots.some(n=>!Number.isSafeInteger(n)||n<0||n>65534)||
    !Number.isSafeInteger(itemId)||itemId<1||itemId===6||itemId>65534)throw new Error('Invalid skill list or removal ID');
 const i=slots.indexOf(itemId);
 if(i<0)throw new Error('Original skill removal ID not in bounded row');
 const next=slots.slice();
 for(let j=i;j+1<next.length;j++){
   const n=next[j+1];
   if(n===0||n===6){next[j]=0;return next;}
   next[j]=n;
 }
 throw new Error('Original skill removal requires terminating 0/6 in row');
}
