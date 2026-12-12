import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {copyOriginalPathPool,resetOriginalPathPool,writeOriginalPathBuffer,freeOriginalPathBuffer,readOriginalPathLegs,commitOriginalPathStep,originalPoolFree} from '../.lsk-check/src/core/scene/OriginalPathPool.js';
const [dir,out]=process.argv.slice(2);
assert(dir&&out,'Usage: node tools/audit-natural-path-pool-313.mjs REPLAY_DIR REPORT');
assert(!fs.existsSync(out),'Output must be new');
const index=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(index.batch,313);
const checkpoints=[{stage:'seed',filename:'scene105-seed.checkpoint',checkpointSha256:index.seedSha256},...index.checkpoints];
const rows=[];
for(const c of checkpoints){
 const bytes=fs.readFileSync(path.join(dir,c.filename));
 assert.equal(sha256(bytes),c.checkpointSha256);
 const source=JSON.parse(bytes).payload.state.pathPool;
 assert(source&&typeof source==='object');
 const before=JSON.stringify(source),copy=copyOriginalPathPool(source),reset=resetOriginalPathPool(source);
 assert.deepEqual(copy,structuredClone(source));
 assert.notEqual(copy,source);assert.notEqual(reset,source);
 let buffers=0,residualBytes=0,busy=0,released=0;
 for(const [k,b] of Object.entries(source)){
   if(!b)continue;
   buffers++;busy+=Number(b.busy);released+=Number(!b.busy);
   assert.notEqual(copy[k],b);assert.notEqual(reset[k],b);
   assert.deepEqual(reset[k],{...b,busy:false});
   if(b.bytes){
     assert.equal(b.bytes.length,500);
     residualBytes+=b.bytes.length;
     assert.notEqual(copy[k].bytes,b.bytes);assert.notEqual(reset[k].bytes,b.bytes);
     // Mutate both detached copies, including the last residual byte.
     copy[k].bytes[499]^=255;
     reset[k].bytes[499]^=127;
   }
   copy[k].cursor=(b.cursor+1)%500;
   reset[k].cursor=(b.cursor+2)%500;
   copy[k].busy=!b.busy;
 }
 assert.equal(JSON.stringify(source),before,'Detached edits leaked into source');
 const isolated=resetOriginalPathPool(source),slot=originalPoolFree(isolated);
 assert.equal(slot,0);
 // Actual pool, independent allocator exercise: no change to natural saves.
 writeOriginalPathBuffer(isolated,slot,[6,2,255]);
 const legs=readOriginalPathLegs(isolated,slot);
 assert.deepEqual(legs,{kind:'move',directions:[6,2],cursor:2});
 commitOriginalPathStep(isolated,slot,legs);assert.deepEqual(readOriginalPathLegs(isolated,slot),{kind:'end'});
 freeOriginalPathBuffer(isolated,slot);
 assert.equal(isolated[slot].busy,false);assert.equal(isolated[slot].cursor,2);
 assert.equal(isolated[slot].bytes.length,500);
 assert.equal(JSON.stringify(source),before);
 rows.push({stage:c.stage,checkpointSha256:c.checkpointSha256,buffers,busy,released,residualBytes,copyEqualsStructuredClone:true,resetPreservesBytesAndCursor:true,detachedMutations:true,independentReallocation:true});
}
fs.writeFileSync(out,JSON.stringify({batch:313,scope:'Actual saved path pools; independent copy/reset/allocation diagnostics only, not DOS parity or a benchmark',rows},null,2)+'\n',{flag:'wx'});
console.log('Verified path-pool clone/reset isolation on',rows.length,'actual checkpoints.');
