/**
 * Original live selector banks (@1FEC2, @1FA1B, @1FA3C).
 * The independent party table A73D/A741 is NOT the resident SM roster.
 * The original map bank includes hidden and zero-ID records, in slot order.
 * A miss returns slot190; the caller decides whether to skip, diagnose or
 * consume that scratch slot. Never manufacture a visible actor.
 */
export const ORIGINAL_LOOKUP_SCRATCH_SLOT=190;
export type OriginalActorSelection=
  |{bank:'map'|'independent';slot:number;miss:false}
  |{bank:'map';slot:190;miss:true};
type IdRecord={field00:number};
function wordId(id:number){
  if(!Number.isInteger(id)||id<0||id>65535)throw new Error('Invalid original entity selector word');
  return id;
}
export function lookupOriginalMap(records:readonly IdRecord[],id:number,restoredSlot4?:IdRecord):OriginalActorSelection{
  wordId(id);
  if(records.length>ORIGINAL_LOOKUP_SCRATCH_SLOT)throw new Error('Original live table overlaps reserved lookup scratch');
  for(let i=0;i<records.length;i++){
    const r=i===4&&restoredSlot4?restoredSlot4:records[i];
    if(r.field00===id)return {bank:'map',slot:i,miss:false};
  }
  return {bank:'map',slot:ORIGINAL_LOOKUP_SCRATCH_SLOT,miss:true};
}
export function lookupOriginalPartyFirst(independentIds:readonly number[],records:readonly IdRecord[],id:number,restoredSlot4?:IdRecord):OriginalActorSelection{
  wordId(id);
  const slot=independentIds.indexOf(id);
  if(slot>=0)return {bank:'independent',slot,miss:false};
  return lookupOriginalMap(records,id,restoredSlot4);
}
/** Initialized subset of the native reserved scratch columns. A position
 * of zero is a raw register value, not a valid decoded map anchor. */
export interface OriginalLookupScratch{
  position:number;target:number;screenX:number;offsetX:number;
  direction:number;previousDirection:number;animation:number;
  /** Additional raw columns required for bounded scratch mutation.
   * Older read-only seeds may omit these fields. */
  screenY?:number;footprint?:number;type?:number;occupancy?:number;
  behavior?:number;behaviorPc?:number;pathDescriptor?:number;animationCursor?:number;flags?:number;
}
