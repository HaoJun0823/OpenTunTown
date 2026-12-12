import {test} from 'node:test';
import assert from 'node:assert/strict';
import {naturalRestoreEvidence} from './natural-restore-evidence-302.mjs';
const emptyReturn={evacuatedSlots:[],hasPreview:false,stages:0,frames:0,hasRestoration:false};
function session(encounter=14){return {phase:'field',postRestoreUpdateResult:{kind:'applied',scene:202,encounter,...(encounter===2?{}:{returnCandidate:'applied'})},events:Array.from({length:20},(_,i)=>({kind:'post-restore-map-sweep',summary:{tick:i+1,rngBefore:i,rngAfter:i+1,visited:11,dispatched:1,events:[{kind:'move'},{kind:'frame'}]}}))};}
test('verified candidate and exact 20 events',()=>{const r=naturalRestoreEvidence(session(),1,14);assert.equal(r.sweeps,20);assert.equal(r.visited,220);assert.equal(r.rngAfter,20);assert.equal(r.moves,20);assert.equal(r.draws,20);});
test('ORC2 without registered return actors',()=>assert.deepEqual(naturalRestoreEvidence(session(2),1,2,emptyReturn).returnInfo,emptyReturn));
test('candidate failure cannot count as no candidate',()=>{const s=session(2);s.postRestoreUpdateResult.returnCandidate='fallback';assert.throws(()=>naturalRestoreEvidence(s,1,2,emptyReturn));});
test('nonempty or rejected return is not absence',()=>{assert.throws(()=>naturalRestoreEvidence(session(2),1,2,{...emptyReturn,evacuatedSlots:[9]}));assert.throws(()=>naturalRestoreEvidence(session(2),1,2,{...emptyReturn,previewReason:'unknown GF'}));});
test('missing or duplicated wait/updates rejected',()=>{assert.throws(()=>naturalRestoreEvidence(session(),2,14));const s=session();s.events.pop();assert.throws(()=>naturalRestoreEvidence(s,1,14));});
test('RNG discontinuity rejected',()=>{const s=session();s.events[10].summary.rngBefore=33;assert.throws(()=>naturalRestoreEvidence(s,1,14));});
