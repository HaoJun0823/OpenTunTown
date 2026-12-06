import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const [dir,input,out]=process.argv.slice(2);
assert(dir&&input&&out,'Usage: verify-local-checkpoint.mjs <game> <checkpoint> <report>');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):e.isFile()?[path.join(d,e.name)]:[]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));

import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
const parsed=JSON.parse(fs.readFileSync(input,'utf8')),names=Array.isArray(parsed)?parsed:[input];
const hash=v=>createHash('sha256').update(v).digest('hex');
function snapshot(name){
 const text=fs.readFileSync(name,'utf8'),s=res.restoreCheckpoint(text),w=s.displayWorld;
 const saved=s.exportCheckpoint();
 assert.equal(hash(saved),hash(text));
 const raw=hash(renderOriginalGameFrame(res,w).rgba);
 const modern=hash(renderOriginalGameFrame(res,w,undefined,[],true,undefined,undefined,'subtle').rgba);
 assert.equal(s.exportCheckpoint(),saved);
 return {scene:w.entryId,frame:s.frameCount,checkpoint:hash(saved),native:raw,subtle:modern};
}
function checkBounds(){
 const stats=res.displayCacheStats();
 for(const x of Object.values(stats))assert(x.bytes<=x.maxBytes&&x.entries<=x.maxEntries);
 return stats;
}
function mapDigest(m){
 const h=createHash('sha256');
 for(const v of [m.tiles.pixels,m.tiles.palette6,m.tiles.metadata,m.grid.cells,m.background?.cells,m.foreground?.cells,m.lookup]){
   if(v)h.update(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));
 }
 h.update(JSON.stringify([m.grid.width,m.grid.height,m.overlays,m.foregroundOverlays,m.shiftX,m.shiftY,m.scrollStepX,m.scrollStepY]));
 return h.digest('hex');
}
const baseline=names.map(snapshot),headers=new Map(),maps=[];
for(const id of res.catalog.ids){
 const e=res.catalog.entry(id);if(headers.has(e.headerOffset))continue;headers.set(e.headerOffset,id);
 const m=res.loadMap(e);maps.push({id,header:e.headerOffset,sha256:mapDigest(m)});checkBounds();
}
assert.equal(maps.length,621);
const afterSweep=checkBounds();assert(afterSweep.maps.evictions>0);
for(const row of maps.slice().reverse()){
 assert.equal(mapDigest(res.loadMap(res.catalog.entry(row.id))),row.sha256);checkBounds();
}
const afterSecondSweep=checkBounds();
const after=names.map(snapshot);assert.deepEqual(after,baseline);
res.resetDisplayResources();const empty=checkBounds();assert(Object.values(empty).every(x=>x.entries===0&&x.bytes===0));
const reset=names.map(snapshot);assert.deepEqual(reset,baseline);
const report={scope:'Actual original decoded map eviction and re-decode, archived raster/checkpoint equality. Retained cache budgets are not total process memory limits.',
 headers:maps.length,mapPasses:2,checkpointRenders:baseline.length*3,rows:baseline,afterSweep,afterSecondSweep,afterReset:checkBounds(),resetEmpty:empty};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({headers:report.headers,checkpointRenders:report.checkpointRenders,afterSecondSweep,afterReset:report.afterReset}));
