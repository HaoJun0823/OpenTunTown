/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-pig-pointer-museum.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {ContinuousCampaign} from '../.lsk-check/src/compat/campaign/save/ContinuousCampaign.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {RiceBehaviorProgram} from '../.lsk-check/src/compat/campaign/scene/MapBehavior.js';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {PdaDevelopmentCatalog} from '../.lsk-check/src/core/item/PdaDevelopment.js';
import {PdaCombinationCatalog} from '../.lsk-check/src/core/item/PdaCombination.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const sample=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const cache=new Map(),loadGrid=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e).grid);return cache.get(e.headerOffset);};
const animations=new AnimationCatalog(read('MAPZ.EXE')),items=new ItemCatalog(read('MAPZ.EXE')),battleCatalog=new BattleCatalog(read('ORC.EXE'));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const checkedFrames=new Map(),groups=new Map();
const res={source:sample.source,catalog,grid:loadGrid(catalog.entry(202)),loadGrid,wideExploration:true,baseApproach:true,baseReturn:true,baseExit:true,plot247:true,
 npcInteraction:true,discoveryInteraction:true,equipmentInteraction:true,animations,items,battleCatalog,growth:battleCatalog.growth(),chapters,program:new RiceBehaviorProgram(read('MAPW.EXE')),
 randomStream:readRandomStream(read('TunTown.EXE')),development:new PdaDevelopmentCatalog(read('TunTown.EXE'),items),combination:new PdaCombinationCatalog(read('MAPZ.EXE'),items),
 trainingMovie:read('MVE/V0004.LSK'),validateFrame:f=>{const k=f.spriteId+':'+f.frameIndex;if(!checkedFrames.has(k)){if(!groups.has(f.spriteId))groups.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));checkedFrames.set(k,groups.get(f.spriteId).frame(f.frameIndex));}return checkedFrames.get(k);}};


















res.frameSize=res.validateFrame;
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-69.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],steps=[],waits=[],portals=[],events=[],talks=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);
 assert.deepEqual(post.status,q);assert.deepEqual(snap(post.snapshot),s);rejected.push(label);
}
reject('old mouse scope stays closed',()=>post.clickShed70(190,150));
reject('old eastern-road exit closed',()=>post.routePortal67(308));
assert(post.canStartEast70);post.startEast70();
reject('duplicate activation',()=>post.startEast70());
reject('remote pig pointer',()=>post.clickShed70(190,150));
const original=post.state;
function step(d){
 const before=post.status,from=before.sceneId,oldProfile=post.snapshot.recruitedFollower.profile;
 post.move(d);const q=post.status,to=q.sceneId,e=post.snapshot.world.entry(to),hidden=post.residenceHidden66;
 assert.equal(e.entities.records[0].field00,435);assert.equal(e.entities.records[0].field08,hidden?3:17);
 assert.deepEqual(post.snapshot.recruitedFollower.profile,oldProfile);assert.deepEqual(post.state.battle,original.battle);
 const item={from,to,d,player:q.player,hidden,duckSweeps:q.east65.sweeps};steps.push(item);
 if(q.trace.length)events.push({from,to,player:q.player,trace:q.trace});
 if(from!==to){portals.push(item);assert.equal(post.snapshot.world.entry(from).entities.records[0].field00,0);}
}
function go(dest){
 for(let i=0,n=0;i<300&&post.status.sceneId!==dest;){
   let r;try{r=post.routePortal67(dest);}
   catch(e){assert.equal(e.message,'No route within reviewed original road policies');assert(!post.residenceHidden66);assert(n++<60);
    waits.push({scene:post.status.sceneId,at:post.status.player,calls:4});post.waitEast63(4);continue;}
   assert(r.length);step(r[0]);i++;
 }
 assert.equal(post.status.sceneId,dest);
}
function compare(i){assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[i],'utf8')));}
go(310);
const boxes=post.shedBoxes70;
assert.deepEqual(boxes,[{slot:9,x:169,y:139,width:56,height:32},{slot:10,x:225,y:139,width:56,height:32}]);
assert.deepEqual(post.status.player,{x:20,y:23,direction:0,animation:23});
assert.deepEqual(post.snapshot.explicitFrames.filter(f=>f.target===9||f.target===10).map(f=>[f.target,f.cursor.frame.spriteId,f.cursor.frame.footprintWidth]),[[9,442,6],[10,442,6]]);
reject('pointer misses both original sprites',()=>post.clickShed70(20,20));
reject('invalid negative pointer',()=>post.clickShed70(-1,150));
reject('invalid native viewport',()=>post.clickShed70(320,150));
function click(x,y,slot,flag,count,end){
 const s=snap(post.snapshot),before=post.state,p=post.status.player,oldClock=post.status.east63;
 post.clickShed70(x,y);
 assert.deepEqual(snap(post.snapshot),s);assert.deepEqual(post.status.player,p);assert.deepEqual(post.status.east63,oldClock);
 assert.deepEqual(post.state,{...before,flags:[...before.flags,flag].sort((a,b)=>a-b)});
 assert.equal(post.status.trace.at(-1).offset,end);
 const record=post.status.pig70Talks.at(-1);assert.equal(record.slot,slot);assert.equal(record.lines.length,count);
 talks.push({record,trace:post.status.trace});
}
click(190,150,9,800,2,0x490a);
click(250,150,10,801,5,0x49bc);compare(4);
reject('unreviewed third dialogue',()=>post.clickShed70(190,150));
const pig={operations:run.exportCheckpoint.operations.length,status:post.status,state:post.state};
go(316);go(308);compare(5);
assert.equal(post.status.sceneId,308);assert.deepEqual(post.status.player,{x:1,y:18,direction:6,animation:23});
assert(events.some(e=>e.from===316&&e.to===308&&e.trace.at(-1).offset===0x8d81));
const field={operations:run.exportCheckpoint.operations.length,state:post.state,status:post.status};
go(305);compare(6);
assert.equal(steps.length,97);assert.equal(waits.length,4);assert.equal(portals.length,4);
assert.deepEqual(portals.map(p=>[p.from,p.to]),[[313,310],[310,316],[316,308],[308,305]]);
assert.equal(post.status.east63.calls,old.status.east63.calls+97+16);
assert.deepEqual(post.status.player,{x:33,y:20,direction:4,animation:23});
assert.equal(post.status.sceneId,305);assert(post.residenceHidden66);
assert.deepEqual(post.state,{...original,flags:[...original.flags,800,801].sort((a,b)=>a-b)});
reject('unreviewed museum exit',()=>post.routePortal67(328));
const saved=run.exportCheckpoint,state=post.state,status=post.status,world=snap(post.snapshot);
assert.equal(saved.operations.length,4617);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(snap(restored.sceneSnapshot),world);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,boxes,steps,waits,portals,events,talks,pig,field,final:{operations:saved.operations.length,status,state,roundtrip:true}},null,2));
