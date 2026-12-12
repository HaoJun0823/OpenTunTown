/** Verify frozen Batch310 artifacts, without replaying game code. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
const [dir,ledgerPath]=process.argv.slice(2);
assert(dir,'Usage: node tools/verify-natural-current-310.mjs OUTPUT_DIR [FROZEN_LEDGER]');
const root=path.resolve(dir),ledger=JSON.parse(fs.readFileSync(ledgerPath??new URL('../docs/validation/natural-current-continuation-310.json',import.meta.url),'utf8'));
const hash=p=>sha256(fs.readFileSync(p));
assert.equal(ledger.batch,310);assert.equal(ledger.playerBuild,307);
assert.equal(hash(path.join(root,'scene306-seed.checkpoint')),ledger.seedSha256);
assert.equal(hash(path.join(root,'scene307-seed.checkpoint')),ledger.forkSeedSha256);
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'index.json'),'utf8')),ledger);
const labels=new Set(),stages=new Set();
let prev=ledger.seedSha256;
for(const s of ledger.stages){
 assert(/^[a-z0-9-]+$/.test(s.stage)&&!stages.has(s.stage));stages.add(s.stage);
 assert.equal(s.seedSha256,prev);
 const report=path.join(root,s.stage+'.json'),q=JSON.parse(fs.readFileSync(report,'utf8'));
 assert.equal(hash(report),s.reportSha256);assert.equal(q.seedSha256,s.seedSha256);
 assert.equal(q.phase,s.phase);assert(!q.error);
 const rows=ledger.checkpoints.filter(c=>c.stage.startsWith(s.stage+'/'));
 assert.equal(rows.length,s.checkpointCount);assert.equal(rows.length,q.checkpoints.length);
 for(let i=0;i<rows.length;i++){
  const c=rows[i],r=q.checkpoints[i];
  assert.equal(c.stage,s.stage+'/'+r.label);assert(!labels.has(c.stage));labels.add(c.stage);
  assert.equal(c.filename,s.stage+'.json.'+r.label+'.checkpoint');
  assert.equal(path.basename(c.filename),c.filename);
  const file=path.join(root,c.filename),p=JSON.parse(fs.readFileSync(file,'utf8')).payload;
  assert.equal(hash(file),c.checkpointSha256);assert.equal(c.checkpointSha256,r.sha256);
  assert.equal(p.frames,c.frame);assert.equal(p.state.entryId,c.scene);assert.equal(p.state.randomCursor,c.rng);assert.equal(p.script.money,c.money);
 }
 prev=rows.at(-1).checkpointSha256;
}
assert.equal(labels.size,ledger.checkpoints.length);
assert.deepEqual([...stages],['materials','capture','reward','guess','combine','rematch']);
console.log('Frozen artifact bytes match:',stages.size,'stages,',labels.size,'checkpoints. No replay performed.');
