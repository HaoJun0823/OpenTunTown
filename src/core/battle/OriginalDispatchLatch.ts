/**
 * 31CC0 writes 8B2A immediately before a nonzero-phase main dispatch.
 * 31CDD and 2FC56 do not write it. 330D1's phase11 proxy is called
 * under its caster's outer dispatch; 33271 reloads that caster.
 * This slot-index representation is converted to the DOS byte offset
 * at the boundary. A completed serial action does not establish which native main
 * scan ran last, so it invalidates rather than reseeds the latch.
 */
export interface OriginalMainDispatch{slot:number;phase:number}
export type OriginalDispatchEvidence={slot:number;origin:'explicit-seed'|'main-scan'|'serial-host';phase?:number};
export function originalMainDispatch(slot:number,phase:number):OriginalMainDispatch{
 if(!Number.isInteger(slot)||slot<0||slot>=200||!Number.isInteger(phase)||phase<1||phase>65535)
   throw new Error('Invalid original 31CC0 phase dispatch');
 return {slot,phase};
}
export function originalDispatchOffset(slot:number){
 if(!Number.isInteger(slot)||slot<0||slot>=200)throw new Error('Invalid original 8B2A slot');
 return slot*4;
}
