/**
 * Compatibility/diagnostic projection of native path descriptors.
 * The authoritative busy bytes, direction buffers and shared cursors
 * are in OriginalPathPool. Runtime never allocates from this view:
 * stale descriptors can alias a reallocated buffer. These helpers
 * remain useful for legacy isolated projection tests.
 */
import type {LeadPath} from './ErrandLeadPath.js';
export const ORIGINAL_PATH_POOL_SIZE=40;
export interface OriginalPathCarrier{
  path?:LeadPath;pathSlot?:number;stalePathSlot?:number;
}
function checkedSlot(n:number){
  if(!Number.isInteger(n)||n<0||n>=ORIGINAL_PATH_POOL_SIZE)throw new Error('Invalid original path pool index');
  return n;
}
export function validateOriginalPathCarrier(a:OriginalPathCarrier){
  if(!!a.path!==(a.pathSlot!==undefined))throw new Error('Original path descriptor/payload mismatch');
  if(a.pathSlot!==undefined)checkedSlot(a.pathSlot);
  if(a.stalePathSlot!==undefined){
    checkedSlot(a.stalePathSlot);
    if(a.pathSlot!==undefined)throw new Error('Original active and canceled path descriptors overlap');
  }
  if(a.path&&(!Number.isInteger(a.path.index)||a.path.index<0||a.path.index>a.path.steps.length))
    throw new Error('Original path cursor out of range');
}
export function originalBusyPathSlots(actors:readonly OriginalPathCarrier[],detached:readonly number[]=[]):Set<number>{
  const used=new Set<number>();
  const add=(n:number)=>{
    checkedSlot(n);
    if(used.has(n))throw new Error('Duplicate original busy path lease');
    used.add(n);
  };
  for(const a of actors){validateOriginalPathCarrier(a);if(a.pathSlot!==undefined)add(a.pathSlot);}
  for(const n of detached)add(n);
  return used;
}
export function originalFreePathSlot(actors:readonly OriginalPathCarrier[],detached:readonly number[]=[]):number|undefined{
  const used=originalBusyPathSlots(actors,detached);
  for(let i=0;i<ORIGINAL_PATH_POOL_SIZE;i++)if(!used.has(i))return i;
  return undefined;
}
/** @1D16C/@1E449: release pool and zero descriptor. */
export function clearOriginalPath(a:OriginalPathCarrier){
  delete a.path;delete a.pathSlot;delete a.stalePathSlot;
}
/** @1F833: frees busy byte but does not zero F479. The next search
 * overwrites the descriptor; reading a retained pointer requires raw
 * buffer alias semantics, not a fabricated empty/finished path. */
export function cancelOriginalPath(a:OriginalPathCarrier){
  validateOriginalPathCarrier(a);
  if(a.pathSlot!==undefined)a.stalePathSlot=a.pathSlot;
  delete a.path;delete a.pathSlot;
}
/** @20851: zero destination F479 without freeing its previous buffer. */
export function detachOriginalPath(a:OriginalPathCarrier,detached:readonly number[]=[]):number[]{
  validateOriginalPathCarrier(a);
  const result=detached.slice();
  if(a.pathSlot!==undefined)result.push(a.pathSlot);
  clearOriginalPath(a);
  return result;
}
