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


const b=res.restoreCheckpoint(fs.readFileSync(process.argv[3],'utf8'));
for(const id of [300,306,222,202,201,476]){
 const e=b.committedWorld.world.entry(id),raw=res.loadMap(e).grid,g=markInitialOccupancy(raw,e),regions=readSceneTriggers(res.catalog,e,g);
 let unmatched=0,rawUnmatched=0,first;
 for(let i=0;i<g.cells.length;i++){
   if(!(g.cells[i]&0x10000000))continue;
   const x=i%g.width,y=Math.floor(i/g.width);
   if(regions.some(r=>containsTile(r,x,y)))continue;
   unmatched++;if(raw.cells[i]&0x10000000)rawUnmatched++;
   first??={x,y,offset:g.dataOffset+4*i};
 }
 const at=id===300?offsetToTile(g,16168):undefined;
 console.log(JSON.stringify({id,regions:regions.length,unmatched,rawUnmatched,first,priorCell:at,priorWord:at?raw.cells[at.y*g.width+at.x]:undefined}));
}
