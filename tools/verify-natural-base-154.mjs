import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};


import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {probeOriginalField} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';
let b=res.restoreCheckpoint(fs.readFileSync(process.argv[3],'utf8'));
const moves=[],scripts=[],initial=b.frameCount;
assert.equal(b.phase,'field');
assert.equal(b.committedWorld.entryId,202);
assert.equal(initial,1532);
assert.equal(b.committedWorld.leader.offset,24156);
assert.equal(b.committedWorld.randomCursor,164);
assert.equal(b.committedScript.money,520);
assert.deepEqual(b.committedScript.recordIds,[62]);
assert(b.committedScript.flags.includes(525)&&!b.committedScript.flags.includes(504));
const partyBefore=structuredClone(b.committedWorld.chnaParty),inventoryBefore=structuredClone(b.committedScript.inventory);
let zeroPoseFrames=0,movieFrames=0;
function current(){
 const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);
 return {w,e,g,p:offsetToTile(g,w.leader.offset)};
}
function point(){const {w,p}=current();return {scene:w.entryId,p,frame:b.frameCount,phase:b.phase,reason:b.reason};}
function action(d){
 const start=point(),n=b.completedScripts.length;
 b.tick(d);
 const kinds={};
 let count=0;
 while(b.phase==='script'&&count++<8000){
   const ev=b.event;kinds[ev.kind]=(kinds[ev.kind]??0)+1;
   if(ev.kind==='movie')movieFrames++;
   if(b.displayWorld.leader?.width===0&&b.displayWorld.leader?.height===0)zeroPoseFrames++;
   if(ev.kind==='battle')break;
   b.advance(ev.kind==='choice'?0:undefined);
 }
 const after=point(),completed=b.completedScripts.slice(n);
 moves.push({d,start,after,kinds,completed});
 if(completed.length||b.phase!=='field'||start.scene!==after.scene){
   scripts.push(...completed);
   console.log('input',JSON.stringify({d,start,after,kinds,completed,trace:b.trace.slice(-3)}));
 }
 if(b.phase==='stopped')throw Error(b.reason);
 return after;
}
function route(kind,target){
 const {w,e,g,p}=current(),regions=readSceneTriggers(res.catalog,e,g),r=regions.find(r=>r.action.kind===kind&&(kind==='portal'?r.action.entryId:r.action.scriptId)===target);
 assert(r,JSON.stringify({kind,target,scene:e.id}));
 const queue=[{...p,dirs:[]}],seen=new Set([p.x+','+p.y]);
 for(let i=0;i<queue.length;i++){
   const q=queue[i];
   const c=firstRegionCell(g,q.x,q.y,w.leader.width,w.leader.height);
   if(c&&containsTile(r,c.x,c.y))return q.dirs;
   for(const [d,dx,dy] of [[6,1,0],[4,-1,0],[0,0,-1],[2,0,1]]){
     const x=q.x+dx,y=q.y+dy,k=x+','+y;
     if(seen.has(k)||!probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8)).allowed)continue;
     seen.add(k);queue.push({x,y,dirs:[...q.dirs,d]});
   }
 }
 throw Error('No route '+JSON.stringify({point:point(),region:r,foot:[w.leader.width,w.leader.height]}));
}
function go(kind,target){
 const start=point(),sc=start.scene;
 for(let n=0;n<20;n++){
   const dirs=route(kind,target);
   console.log('route',JSON.stringify({start:point(),kind,target,length:dirs.length}));
   if(!dirs.length){action(6);return;}
   let interrupted=false;
   for(const [i,d] of dirs.entries()){
     const before=point();
    
     const q=action(d);
     if(q.scene!==sc||q.phase!=='field')return;
     if(kind==='script'&&moves.at(-1).completed.some(s=>s.reference===target))return;
     if(q.p.x===before.p.x&&q.p.y===before.p.y){interrupted=true;break;}
   }
   if(!interrupted)break;
 }
}
console.log('start',JSON.stringify({point:point(),flags:b.committedScript.flags,records:b.committedScript.recordIds,party:b.committedWorld.chnaParty.count}));
go('portal',201);
assert.equal(b.committedWorld.entryId,201);
assert.equal(b.phase,'field');
if(!b.checkpointAvailable)action(undefined);
go('script',197);
assert.equal(b.phase,'field',b.reason);
assert.equal(b.committedWorld.entryId,511);
assert.deepEqual(point().p,{x:11,y:22});
assert.equal(b.frameCount,1636);
assert.equal(movieFrames,471);assert(zeroPoseFrames>0);
assert.deepEqual(b.committedScript.recordIds,[63]);
assert(b.committedScript.flags.includes(504)&&!b.committedScript.flags.includes(525));
assert([42,52,157,158].every(f=>b.committedScript.flags.includes(f)));
assert.equal(b.committedScript.money,520);
assert.deepEqual(b.committedScript.inventory,inventoryBefore);
assert.equal(b.committedWorld.chnaParty.count,partyBefore.count);
const expectedSlots=partyBefore.slots.map((slot,i)=>({...slot,hp:[0,4].includes(i)?Math.min(slot.maxHp,slot.hp+1):slot.hp}));
assert.deepEqual(b.committedWorld.chnaParty.slots,expectedSlots);
const end=point(),scriptCount=scripts.length,steps=moves.length;
if(!b.checkpointAvailable)action(undefined);
assert.equal(b.phase,'field',b.reason);
assert(b.checkpointAvailable);
const text=b.exportCheckpoint(),restored=res.restoreCheckpoint(text);
assert.equal(restored.exportCheckpoint(),text);
const report={batch:154,scope:'Natural post-first-victory route through original street and road region197 into base511. No injected flags, actors, stats, or script cursor. Local checkpoint generated by the original natural verifier.',
 start:initial,end,flags:b.committedScript.flags,records:b.committedScript.recordIds,frames:end.frame-initial,
 scriptCount,steps,movieFrames,zeroPoseFrames,money:b.committedScript.money,
 randomCursor:b.committedWorld.randomCursor,partyProfilesPreserved:true,clockRecoveryHp:1,inventoryPreserved:true,
 checkpoint:{roundtrip:true,frame:b.frameCount,scene:b.committedWorld.entryId},completeScripts:scripts};
fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');
if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(process.argv[4]+'.checkpoint',text);
console.log(JSON.stringify({...report,completeScripts:undefined}));
