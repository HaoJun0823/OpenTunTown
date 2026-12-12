// Reopen every genuine continuation checkpoint twice and compare subsequent
// idle field frames. Stop at identical script waits instead of advancing
// a new quest or modifying any saved game. Checkpoints stay local.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const [dir,prefix,output,index]=process.argv.slice(2);
assert(dir&&prefix&&output);
const expected=JSON.parse(fs.readFileSync(index??new URL('../docs/validation/natural-current-continuation-305.json',import.meta.url),'utf8')).checkpoints;
assert(expected.length>0&&new Set(expected.map(e=>e.stage)).size===expected.length);
const hash=b=>createHash('sha256').update(b).digest('hex');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const rows=[];
for(const e of expected){
 const stage=e.stage;assert.equal(path.basename(e.filename),e.filename);
 const text=fs.readFileSync(path.join(prefix,e.filename),'utf8'),p=JSON.parse(text).payload;
 assert.equal(hash(text),e.checkpointSha256);assert.equal(p.frames,e.frame);assert.equal(p.state.entryId,e.scene);assert.equal(p.state.randomCursor,e.rng);assert.equal(p.script.money,e.money);
 const a=res.restoreCheckpoint(text,true),b=res.restoreCheckpoint(text,true);
 assert.equal(a.exportCheckpoint(),text);assert.equal(b.exportCheckpoint(),text);
 const raster=s=>hash(renderOriginalGameFrame(res,s.displayWorld,undefined,s.screenText).rgba);
 const rgba=raster(a);assert.equal(rgba,raster(b));let replay=0;
 for(let i=0;i<8;i++){
   a.tick();b.tick();assert.equal(a.phase,b.phase);assert.notEqual(a.phase,'stopped',a.reason);
   assert.equal(a.frameCount,b.frameCount);assert.deepEqual(a.event,b.event);assert.deepEqual(a.events,b.events);
   assert.equal(raster(a),raster(b));assert.equal(a.checkpointAvailable,b.checkpointAvailable);
   if(!a.checkpointAvailable)break;
   assert.equal(a.exportCheckpoint(),b.exportCheckpoint());replay++;
 }
 const row={stage,scene:p.state.entryId,frame:p.frames,checkpoint:hash(text),rgba,replay,afterReplay:a.phase,roundtrip:true};
 rows.push(row);console.log(JSON.stringify(row));
}
fs.writeFileSync(output,JSON.stringify({scope:'Independent core reload of actual natural continuation checkpoints; eight idle frames or first shared script wait.',rows},null,2)+'\n');
