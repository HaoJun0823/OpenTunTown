/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-resident-runtime.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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

















import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-68.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],portals=[],steps=[],waits=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);
 assert.deepEqual(post.status,q);assert.deepEqual(snap(post.snapshot),s);rejected.push(label);
}
reject('old scope does not open pig shed',()=>post.routePortal67(310));
reject('old resident branch is already complete',()=>post.talkResident67('hansen'));
assert(post.canStartEast69);post.startEast69();
reject('duplicate activation',()=>post.startEast69());
reject('unreviewed western portal',()=>post.routePortal67(308));
reject('invalid wait count',()=>post.waitEast63(0));
reject('unbounded wait',()=>post.waitEast63(3601));
const original=post.state;
function stats(){
 return post.status.east69.actors.map(a=>{const e=post.snapshot.world.entry(a.scene),r=e.entities.records[a.slot];return {
 id:a.id,scene:a.scene,slot:a.slot,pc:a.pc,delay:a.delay,updates:a.updates,moves:a.moves,searches:a.searches,
 failed:a.failed,blocked:a.blocked,branches:a.branches,transfers:a.transfers,
 type:r.field08,tile:offsetToTile(loadGrid(e),e.entities.prefixValues[a.slot])
 };});
}
function step(d){
 const before=post.status,from=before.sceneId,hiddenBefore=post.residenceHidden66,profile=post.snapshot.recruitedFollower.profile;
 post.move(d);const q=post.status,to=q.sceneId,e=post.snapshot.world.entry(to),hidden=post.residenceHidden66;
 assert.equal(e.entities.records[0].field00,435);assert.equal(e.entities.records[0].field08,hidden?3:17);
 assert.deepEqual(post.snapshot.recruitedFollower.profile,profile);assert.deepEqual(post.state.battle,original.battle);
 if(hiddenBefore&&hidden){assert.equal(q.updates,before.updates);assert.equal(q.east65.sweeps,before.east65.sweeps);}
 const item={from,to,d,player:q.player,hidden,duckSweeps:q.east65.sweeps};steps.push(item);
 if(from!==to){portals.push(item);assert.equal(post.snapshot.world.entry(from).entities.records[0].field00,0);}
}
function go(dest){
 for(let i=0,n=0;i<300&&post.status.sceneId!==dest;){
   let r;
   try{r=post.routePortal67(dest);}
   catch(e){
     assert.equal(e.message,'No route within reviewed original road policies');
     assert(!post.residenceHidden66);assert(n++<60);wait(4);continue;
   }
   assert(r.length);step(r[0]);i++;
 }
 assert.equal(post.status.sceneId,dest);
}
function wait(calls){
 const before=post.status;post.waitEast63(calls);
 assert.equal(post.status.east63.calls,before.east63.calls+calls);
 assert.equal(post.status.east69.sweeps,before.east69.sweeps+calls);
 assert.deepEqual(post.state.battle,original.battle);
 if(post.residenceHidden66)assert.equal(post.status.east65.sweeps,before.east65.sweeps);
 waits.push({calls,scene:post.status.sceneId,stats:stats(),transfers:post.status.east69.transfers});
}
function compare(i){assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[i],'utf8')));}
go(310);compare(4);
const pig={operations:run.exportCheckpoint.operations.length,status:post.status,state:post.state};
assert.equal(post.snapshot.world.entry(310).entities.records[9].field14,458);
assert.equal(post.snapshot.world.entry(310).entities.records[10].field14,458);
assert.deepEqual(stats().map(a=>a.updates),[0,0]);
reject('unreviewed direct shed exit',()=>post.routePortal67(313));
go(316);go(311);go(361);
const initial=stats();
assert.deepEqual(initial.map(a=>[a.tile.x,a.tile.y,a.pc]),[[14,19,6],[14,19,6]]);
wait(28);compare(5);
const separated={operations:run.exportCheckpoint.operations.length,status:post.status,state:post.state,actors:stats()};
assert.deepEqual(separated.actors.map(a=>[a.tile.x,a.tile.y,a.moves]),[[7,20,7],[10,19,5]]);
// Both actual programs use shared header selectors, not MAPA entry indexes.
assert.equal(catalog.headerForSelector(660),130838);assert.equal(catalog.headerForSelector(606),120752);
assert.deepEqual(post.routeObservation69,[2]);step(2);
for(let i=0;i<6;i++)wait(60);
compare(6);
assert.deepEqual(post.status.east69.transfers,[{id:1034,from:361,to:311,pc:46,sweep:516},{id:1035,from:361,to:311,pc:42,sweep:688}]);
const migrated={operations:run.exportCheckpoint.operations.length,status:post.status,state:post.state,actors:stats()};
assert.deepEqual(migrated.actors.map(a=>[a.scene,a.type,a.slot,a.pc,a.tile.x,a.tile.y,a.moves]),[[311,0,10,46,8,8,34],[311,0,11,42,8,8,76]]);
for(const [source,dest] of [[9,10],[10,11]]){
 const a=post.snapshot.world.entry(361).entities.records[source],b=post.snapshot.world.entry(311).entities.records[dest];
 assert.equal(a.field08,3);
 for(const k of ['field11','field12','field14','field16','field18','field20'])assert.equal(a[k],b[k]);
 assert.equal(b.field08,0);assert.equal(post.snapshot.world.entry(311).entities.prefixValues[dest],1328);
}
assert.equal(post.snapshot.explicitFrames.some(f=>f.target===9||f.target===10),false);
go(362);
assert.deepEqual(stats().map(a=>a.pc),[52,48]);
go(313);compare(7);
assert.deepEqual(stats().map(a=>[a.scene,a.tile.x,a.tile.y,a.moves,a.pc]),[[311,13,23,55,60],[311,13,23,97,56]]);
assert.equal(steps.length,114);assert.equal(portals.length,6);
assert.deepEqual(portals.map(p=>[p.from,p.to]),[[313,310],[310,316],[316,311],[311,361],[361,362],[362,313]]);
assert.equal(post.status.east63.calls,old.status.east63.calls+114+396);
assert.equal(post.state.money,273);assert.deepEqual(post.state,original);
assert.equal(post.status.sceneId,313);assert.deepEqual(post.status.player,{x:96,y:19,direction:2,animation:23});
const saved=run.exportCheckpoint,status=post.status,state=post.state,world=snap(post.snapshot);
assert.equal(saved.operations.length,4513);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(snap(restored.sceneSnapshot),world);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,portals,steps,waits,pig,initial,separated,migrated,final:{operations:saved.operations.length,status,state,stats:stats(),roundtrip:true}},null,2));
