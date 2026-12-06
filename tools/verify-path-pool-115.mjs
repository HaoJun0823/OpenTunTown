/**
 * Shared native path buffers: original geometry and raw scratch probes.
 * Usage: npm run build:core && node tools/verify-path-pool-115.mjs <CHS-or-TunTown> <local-report.json>
 * Test diagnostics only: no natural campaign or branch coverage claim.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const [root,output]=process.argv.slice(2);
if(!root||!output)throw Error('Usage: audit-formal-world.mjs <resource directory> <local-report.json>');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(root).map(p=>({path:path.relative(root,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));

import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {planOriginalMarkedPath} from '../.lsk-check/src/core/scene/OriginalMarkedPath.js';
import {scriptFootprintAllowed} from '../.lsk-check/src/core/scene/CinematicPath.js';
import {writeOriginalPathBuffer,readOriginalPathStep,commitOriginalPathStep,originalPoolBusy,freeOriginalPathBuffer} from '../.lsk-check/src/core/scene/OriginalPathPool.js';
const res=new OriginalGameResources(files),rt=res.runtime,headers=new Map();
for(const id of res.catalog.ids){const e=res.catalog.entry(id);if(!headers.has(e.headerOffset))headers.set(e.headerOffset,id);}
const totals={headers:headers.size,passed:0,noTarget:0,failedSearch:0,steps:0,pairedSteps:0,zeroBytes:0},cases=[];
const deltas=[[2,1],[-2,-1],[1,-2],[-1,2],[0,3],[3,0],[0,-3],[-3,0]];
for(const [header,scene] of headers){
 const e=res.catalog.entry(scene),g=res.loadMap(e).grid,p=offsetToTile(g,e.spawnOffset);
 const at=(x,y)=>g.dataOffset+4*(y*g.width+x);
 let found=false,attempts=0;
 for(const [dx,dy] of deltas){
   const x=p.x+dx,y=p.y+dy;
   if(x<1||y<1||x>=g.width||y>=g.height)continue;
   const target=at(x,y);if(!scriptFootprintAllowed(g,target,1,1))continue;
   attempts++;
   const q=planOriginalMarkedPath(g,e.spawnOffset,target,1,1,true);
   if(!q.path)continue;
   const pool={};writeOriginalPathBuffer(pool,0,q.rawBytes);
   let position=e.spawnOffset,steps=[],ended=false;
   for(let i=0;i<500;i++){
     const s=readOriginalPathStep(pool,0,g,position);
     if(s.kind==='end'){ended=true;break;}
     steps.push({offset:s.offset,direction:s.direction,cells:s.cells});
     commitOriginalPathStep(pool,0,s);position=s.offset;
   }
   assert(ended);assert.equal(position,target);assert.deepEqual(steps,q.path.steps);
   assert.equal(pool[0].bytes.length,500);assert.equal(pool[0].busy,true);
   totals.passed++;totals.steps+=steps.length;totals.pairedSteps+=steps.filter(s=>s.cells.length===2).length;
   totals.zeroBytes+=q.rawBytes.filter(v=>v===0).length;
   cases.push({scene,header,result:'passed',start:e.spawnOffset,target,steps:steps.length,cursor:pool[0].cursor,rawLength:q.rawLength,shortcuts:q.shortcuts});
   found=true;break;
 }
 if(!found){const result=attempts?'failedSearch':'noTarget';totals[result]++;cases.push({scene,header,result});}
}
assert.equal(totals.passed+totals.noTarget+totals.failedSearch,headers.size);
const scratchCases=[];
const expectedRawFailure=new Map([
 [552,{kind:'raw-target-unreachable',originX:20,originY:26843545,maxDepth:499,minRawOffset:-79916,maxRawOffset:76,residualMemory:'unmodeled'}],
 [680,{kind:'raw-target-unreachable',originX:14,originY:26843495,maxDepth:499,minRawOffset:-79892,maxRawOffset:100,residualMemory:'unmodeled'}]
]);
for(const scene of [200,552,680]){
 const seed=res.seedRoom(scene).world,e=res.catalog.entry(scene),g=res.loadMap(e).grid;
 assert(Object.values(seed.lookupScratch).every(v=>v===0));
 const ids=new Set(e.entities.records.map(r=>r.field00));let missing=65534;while(ids.has(missing))missing--;
 const pristine=structuredClone(seed.lookupScratch),poolBefore=structuredClone(seed.pathPool);
 const bad=rt.chnaCommand(seed,5,0x52,[missing,e.spawnOffset&65535,e.spawnOffset>>>16]);
 const proof=expectedRawFailure.get(scene);
 if(proof){
   assert.equal(bad.kind,'advanced',bad.reason);
   assert.deepEqual(bad.events,[
     {kind:'path-search',slot:190,target:e.spawnOffset,found:false,attempts:null,proof},
     {kind:'place',slot:190,from:0,to:e.spawnOffset,reason:'search-failed'}
   ]);
   const p=offsetToTile(g,e.spawnOffset),s=bad.state.lookupScratch;
   assert.deepEqual(s,{...pristine,position:e.spawnOffset,target:e.spawnOffset,occupancy:e.spawnOffset,
     screenX:(p.x*8-(seed.viewportX??0))>>>0,screenY:(p.y*8-(seed.chnaCamera?.y??0)*8)>>>0,behaviorPc:4});
   assert.deepEqual(originalPoolBusy(bad.state.pathPool),[]);
   assert.deepEqual(bad.state.pathPool[0],{busy:false,cursor:0});
 }else{
   assert.equal(bad.kind,'blocked');assert.equal(bad.state,seed);assert(bad.reason.includes('raw search origin'));
   assert.deepEqual(bad.events,[]);
 }
 assert.deepEqual(seed.lookupScratch,pristine);assert.deepEqual(seed.pathPool,poolBefore);
 // Explicit fixture representing a full original pool, not a natural
 // campaign state. The 52 prescan goes directly to native placement.
 const s=structuredClone(seed.lookupScratch);
 for(let i=0;i<40;i++)writeOriginalPathBuffer(seed.pathPool,i,[255]);
 const placed=rt.chnaCommand(seed,5,0x52,[missing,e.spawnOffset&65535,e.spawnOffset>>>16]);
 assert.equal(placed.kind,'advanced',placed.reason);assert.equal(placed.state.lookupScratch.position,e.spawnOffset);
 assert.equal(placed.state.lookupScratch.target,0);assert.equal(placed.state.lookupScratch.behaviorPc,0);
 assert.deepEqual(seed.lookupScratch,s);assert.equal(originalPoolBusy(placed.state.pathPool).length,40);
 const p=offsetToTile(g,e.spawnOffset),x=p.x+2<g.width?p.x+2:p.x-2;
 const target=g.dataOffset+4*(p.y*g.width+x);
 freeOriginalPathBuffer(placed.state.pathPool,3);
 const searched=rt.chnaCommand(placed.state,5,0x52,[missing,target&65535,target>>>16]);
 assert.equal(searched.kind,'advanced',searched.reason);
 assert.equal(searched.state.lookupScratch.pathDescriptor,4<<8);
 assert.equal(searched.state.lookupScratch.target,target);
 let state=searched.state,count=0;
 while(!rt.chnaPathReached(state,missing)&&count++<10){
    const q=rt.chnaCommand(state,5,0x53,[missing]);assert.equal(q.kind,'advanced',q.reason);state=q.state;
 }
 assert(rt.chnaPathReached(state,missing));assert.equal(state.actors.length,seed.actors.length);
 const arrived=rt.chnaCommand(state,5,0x53,[missing]);assert.equal(arrived.kind,'advanced',arrived.reason);
 assert.equal(arrived.state.lookupScratch.pathDescriptor,4<<8);assert.equal(arrived.state.pathPool[3].busy,true);
 scratchCases.push({scene,origin:0,rawSearch:proof?{kind:'proven-failure',proof}:{kind:'blocked',reason:bad.reason},placed:e.spawnOffset,target,steps:count,descriptor:arrived.state.lookupScratch.pathDescriptor,cursor:arrived.state.pathPool[3].cursor,busy:originalPoolBusy(arrived.state.pathPool).length});
}
const report={scope:'One bounded 1x1 path from each original map-header spawn to a nearby candidate; replay raw bytes against the same marked planner projection (not independent DOS differential). Three actual EXE scratch seeds, two exact proven failure projections (residual memory unmodeled), one rejected unknown origin; explicit synthetic full-pool state and valid placement/search; no campaign progress.',totals,cases,scratchCases};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({totals,scratchCases},null,2));
