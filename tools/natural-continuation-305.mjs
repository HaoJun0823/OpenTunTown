/** Read-only evidence for the actual host victory acknowledgement. No state
 * injection, no fallback counted as a successful candidate. Capture before
 * the next field tick replaces the host event list. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const sha256=value=>createHash('sha256').update(value).digest('hex');
export function returnAvailability(session,evacuatedSlots){
 const q=session.victoryReturnPreview,p=q?.preview;
 return {evacuatedSlots:[...evacuatedSlots],hasPreview:!!p,stages:p?.stages.length??0,frames:p?.frames.length??0,
 ...(q?.reason?{previewReason:q.reason}:{}),...(p?.compoundReason?{compoundReason:p.compoundReason}:{}),
 ...(p?.compound?.restorationReason?{restorationReason:p.compound.restorationReason}:{}),hasRestoration:!!p?.compound?.restoration};
}
export function restoredEvidence(session,owner){
 assert.equal(owner.waits,1,'Exactly one restored-map acknowledgement required');
 assert.equal(session.phase,'field');
 const result=session.postRestoreUpdateResult,info=owner.returnInfo;
 assert.equal(result?.kind,'applied');assert.equal(result.encounter,owner.encounter);
 assert.equal(result.scene,owner.scene);assert(info);
 assert.deepEqual(info.evacuatedSlots,owner.evacuatedSlots);
 if(info.evacuatedSlots.length===0){
   assert.deepEqual(info,{evacuatedSlots:[],hasPreview:false,stages:0,frames:0,hasRestoration:false},'No actors is not a rejected projection');
   assert.equal(result.returnCandidate,undefined);
 }else{
   assert.equal(result.returnCandidate,'applied','Nonempty return must be applied, not fallback');
   assert(info.hasRestoration,'Missing candidate restoration evidence');
 }
 const rows=session.events.filter(e=>e.kind==='post-restore-map-sweep').map(e=>e.summary);
 assert.equal(rows.length,20);assert.deepEqual(rows.map(r=>r.tick),Array.from({length:20},(_,i)=>i+1));
 for(let i=1;i<rows.length;i++)assert.equal(rows[i].rngBefore,rows[i-1].rngAfter,'Restored sweep RNG discontinuity');
 return {result,waits:owner.waits,returnInfo:info,sweeps:rows.length,rngBefore:rows[0].rngBefore,rngAfter:rows.at(-1).rngAfter,
  visited:rows.reduce((n,r)=>n+r.visited,0),dispatched:rows.reduce((n,r)=>n+r.dispatched,0),
  moves:rows.flatMap(r=>r.events).filter(e=>e.kind==='move').length,draws:rows.flatMap(r=>r.events).filter(e=>e.kind==='frame').length,
  sounds:rows.flatMap(r=>r.events).filter(e=>e.kind==='sound').length};
}
