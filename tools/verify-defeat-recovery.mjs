import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {SM_BASE} from '../.lsk-check/src/core/save/DosSave.js';
import {projectDefeatCleanup,DEFEAT_CLEARED_SLOT_FIELDS} from '../.lsk-check/src/compat/campaign/save/DefeatRestoreCleanup.js';
import {readWorldRecoveryClock,tickWorldRecovery,projectHourAdvanceLoop} from '../.lsk-check/src/core/time/WorldRecoveryClock.js';
const original=new Uint8Array(fs.readFileSync(path.join(process.argv[2],'SAVE/SM0.SAV')));
const before=original.slice(),post=original.slice();
const offset=a=>a-SM_BASE;
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const get=(b,a)=>view(b).getUint32(offset(a),true);
const set=(b,a,n)=>view(b).setUint32(offset(a),n,true);
const captured=[0x01000004,4,0,0,0x01000004];
// Actual file is not a second battle runtime image. These are test vectors.
for(let i=0;i<5;i++){
 const o=i*4;set(post,0x5cef9+o,3);
 set(post,0x61d19+o,i===0||i===4?0:1);
 set(post,0x64f19+o,0x12000001);set(post,0x67179+o,0x34000002);
 for(const f of DEFEAT_CLEARED_SLOT_FIELDS){
   if(f!==0x5fdd9)set(post,f+o,123);
 }
}
set(post,0x6d7c9,320);
const r=projectDefeatCleanup(original,post,23728,captured);
assert.equal(r.report.complete,false);assert.equal(r.report.leadPositionKnown,false);
assert.deepEqual(r.report.followerPositions.map(x=>x.anchorLane),[0,1,3,4]);
for(let i=0;i<5;i++){
 const o=i*4;
 for(const f of DEFEAT_CLEARED_SLOT_FIELDS)assert.equal(get(r.bytes,f+o),0);
 assert.equal(get(r.bytes,0x64f19+o),1);assert.equal(get(r.bytes,0x67179+o),2);
 assert.equal(get(r.bytes,0x61d19+o),get(post,0x61d19+o));
 assert.equal(get(r.bytes,0x62cb9+o),get(post,0x62cb9+o));
 if(i<4)assert.equal(get(r.bytes,0x5bc39+o),23728);
}
assert.equal(get(r.bytes,0x6d7c9),320);
assert.equal(get(r.bytes,0x5a8c1),get(post,0x5a8c1));
assert.deepEqual(original,before);
const c=readWorldRecoveryClock(original),party=Array.from({length:5},()=>({hp:5,maxHp:21,mp:3,maxMp:5}));
const drain=tickWorldRecovery({...c,hour:20,minute:29,subtick:16,control:c.control&~4},party,63);
assert.deepEqual(drain.pulse.slotAmounts,[16,8,4,2,1]);
const loop=projectHourAdvanceLoop({...c,hour:20,control:c.control|4},party,1);
assert.deepEqual(loop.hours,[21,22,23,24,0,1,2,3,4,5,6]);assert.deepEqual(loop.party,party);
console.log(JSON.stringify({policy:'Original SM0 layout and synthetic post-47 field vectors, not actual DOS post-defeat memory. No game file written. No lead placement, map or helper calls simulated.',restore:r.report,clock:{original:c,drain,loop},immutable:true},null,2));
