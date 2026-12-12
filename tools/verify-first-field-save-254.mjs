import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const rows=process.argv.slice(2,4).map(f=>{
 const q=JSON.parse(fs.readFileSync(f,'utf8')),b=fs.readFileSync(f+'.checkpoint');
 const save=q.resultPlayback.firstFieldSave,p=JSON.parse(b.toString('utf8')).payload;
 assert(save?.captured&&save.paused&&q.sameExportAfterReload);
 assert.equal(q.checkpointSha256,hash(b));assert.equal(save.position.frames,p.frames);
 assert.equal(save.position.scene,p.state.entryId);assert.equal(save.position.phase,'field');
 assert.equal(q.battleOutcome,2);assert(!q.pageErrors.length&&!q.networkRequests.length);
 return {mode:q.resultPlayback.mode,position:save.position,sha256:hash(b),bytes:b.length,buffer:b};
});
assert.equal(rows[0].mode,'complete');assert.equal(rows[1].mode,'skip');
assert(rows[0].buffer.equals(rows[1].buffer),'First eligible field checkpoints differ');
const report={scope:'Two actual browser victory paths captured by the normal pause control at the first eligible ordinary checkpoint.',byteExact:true,witnesses:rows.map(({buffer,...q})=>q)};
fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
