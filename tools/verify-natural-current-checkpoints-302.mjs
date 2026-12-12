// Reopen every genuine prefix checkpoint twice and compare subsequent
// idle field frames. Stop at identical script waits instead of advancing
// a new quest or modifying any saved game. Checkpoints stay local.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const [dir,prefix,output]=process.argv.slice(2);
assert(dir&&prefix&&output);
const hash=b=>createHash('sha256').update(b).digest('hex');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const rows=[];
for(const stage of ['opening','base','items','supply','street','plot']){
 const text=fs.readFileSync(path.join(prefix,stage+'.json.checkpoint'),'utf8'),p=JSON.parse(text).payload;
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
fs.writeFileSync(output,JSON.stringify({scope:'Independent core reload of six actual natural prefix checkpoints; eight idle frames or first shared script wait.',rows},null,2)+'\n');
