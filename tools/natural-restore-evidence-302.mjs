// Must be called after the owning script has committed and before the next
// field tick clears OriginalGameSession.events. No state is changed here.
import assert from 'node:assert/strict';
export function naturalRestoreEvidence(session,waits,encounter,returnInfo){
 const result=session.postRestoreUpdateResult;
 assert.equal(waits,1,'Expected one restored-map acknowledgement');
 assert.equal(session.phase,'field');
 assert.equal(result?.kind,'applied');
 assert.equal(result.encounter,encounter);
 // ORC2 is separately required to take the observed no-candidate path.
 // A failure after candidate construction must not be treated as absence.
 assert.equal(result.returnCandidate,encounter===2?undefined:'applied');
 if(encounter===2)assert.deepEqual(returnInfo,{evacuatedSlots:[],hasPreview:false,stages:0,frames:0,hasRestoration:false},'ORC2 has no registered return actors; do not accept a rejected candidate');
 const rows=session.events.filter(e=>e.kind==='post-restore-map-sweep').map(e=>e.summary);
 assert.equal(rows.length,20);
 assert.deepEqual(rows.map(r=>r.tick),Array.from({length:20},(_,i)=>i+1));
 for(let i=1;i<rows.length;i++)assert.equal(rows[i].rngBefore,rows[i-1].rngAfter,'RNG continuity between restored sweeps');
 return {result,waits,...(returnInfo?{returnInfo}:{}),sweeps:rows.length,rngBefore:rows[0].rngBefore,rngAfter:rows.at(-1).rngAfter,
   visited:rows.reduce((n,r)=>n+r.visited,0),dispatched:rows.reduce((n,r)=>n+r.dispatched,0),
   moves:rows.flatMap(r=>r.events).filter(e=>e.kind==='move').length,
   draws:rows.flatMap(r=>r.events).filter(e=>e.kind==='frame').length,
   sounds:rows.flatMap(r=>r.events).filter(e=>e.kind==='sound').length};
}
