import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {probeOriginalField} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';


const rows=[],invalid=[],tested=new Set();
for(const id of res.catalog.ids){
 const e=res.catalog.entry(id);if(tested.has(e.headerOffset))continue;tested.add(e.headerOffset);
 const g=res.loadMap(e).grid;
 try{
  const r=readSceneTriggers(res.catalog,e,g);
  for(const q of r)if(q.left>q.right||q.top>q.bottom){
   // Mathematical impossibility under both raw inclusive comparisons.
   const raw=res.catalog.regionWords(e)[q.index];
   rows.push({scene:id,header:e.headerOffset,index:q.index,raw,rectangle:[q.left,q.top,q.right,q.bottom],action:q.action});
   assert(!containsTile(q,q.left,q.top));
   assert(!containsTile(q,q.right,q.bottom));
  }
 }catch(e){invalid.push({scene:id,error:String(e)});}
}
const audio=[];
for(const id of [203,305,329,328,306,353,8,202]){
 const b=res.diagnosticRoom(id),e=res.catalog.entry(id),words=[...e.musicIds,...e.musicParameters];
 assert.deepEqual(b.committedScript.audio,{current:words,saved:words});
 assert.deepEqual(b.committedWorld.chnaAudio,b.committedScript.audio);
 audio.push({scene:id,configuration:b.committedScript.audio});
 if(b.checkpointAvailable)assert.equal(res.restoreCheckpoint(b.exportCheckpoint()).exportCheckpoint(),b.exportCheckpoint());
}
const out={headers:tested.size,emptyRows:rows,invalid,audio};
fs.writeFileSync(process.argv[3],JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify({headers:tested.size,emptyRows:rows.length,invalid:invalid.length,audio:audio.length}));
