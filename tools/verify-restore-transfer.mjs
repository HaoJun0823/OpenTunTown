import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {projectBattleRestoreTransfer} from '../.lsk-check/src/core/save/BattleRestoreTransfer.js';
import {SM_BASE} from '../.lsk-check/src/core/save/DosSave.js';
const baseline=new Uint8Array(fs.readFileSync(path.join(process.argv[2],'SAVE/SM0.SAV'))),post=baseline.slice();
const v=new DataView(post.buffer),off=a=>a-SM_BASE;
const identity=projectBattleRestoreTransfer(baseline,baseline);
assert.deepEqual(identity.bytes,baseline);
assert.equal(identity.report.entityCount,88);assert.equal(identity.report.arrayCount,66);
assert.deepEqual(identity.report.retainedSlots,[17,18,19,28,32,33,34,35,36,37,38]);
assert.equal(identity.report.tailBytes,5930);
const read=(b,a)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(off(a),true);
const patches=[
  [0x61d19,7,'party HP'],[0x61d19+4*17,123,'marked entity HP'],
  [0x61d19+4*20,456,'unmarked entity HP'],[0x6ca1e,520,'money'],[0x6d7c9,156,'random cursor'],
  [0x5ac79,123,'camera X']
];
for(const [addr,value] of patches)v.setUint32(off(addr),value,true);
v.setUint32(off(0x5b609),4,true);v.setUint32(off(0x5a801),2,true);
const result=projectBattleRestoreTransfer(baseline,post);
assert.equal(read(result.bytes,0x5a801),4);
for(const [addr,value,label] of patches)assert.equal(read(result.bytes,addr),label==='unmarked entity HP'?read(baseline,addr):value,label);
assert.notEqual(read(baseline,0x6ca1e),520);
const bad=post.slice();new DataView(bad.buffer).setUint32(off(0x5fdd9+4*20),2,true);
assert.throws(()=>projectBattleRestoreTransfer(baseline,bad));
console.log(JSON.stringify({policy:'actual SM0 baseline + explicitly synthetic postbattle patches; only raw transfer before @34757, not a playable or exportable DOS save',
  identity:true,report:result.report,patches:patches.map(([address,value,label])=>({address:address.toString(16),label,before:read(baseline,address),syntheticPost:value,transferred:read(result.bytes,address)})),directionSourceToDestination:{from:"5b609",to:"5a801",transferred:4},layoutMismatchRejected:true},null,2));
