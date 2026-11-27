/** Original insertion scans until the first 0 or 6 (@21167/@34385).
 * Unlike DOS, reject a full bounded list rather than writing past it. */
export function insertSkillSlot(slots:readonly number[],itemId:number):number[]{
  if(!slots.length||slots.length>64||slots.some(n=>!Number.isSafeInteger(n)||n<0||n>65534)||
    !Number.isSafeInteger(itemId)||itemId<1||itemId===6||itemId>65534)throw new Error('Invalid skill list or item ID');
  const i=slots.findIndex(n=>n===0||n===6);
  if(i<0)throw new Error('No free original skill slot');
  const next=slots.slice();next[i]=itemId;return next;
}
