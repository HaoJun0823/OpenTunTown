/** Reproduce batch59 with your own CHS files and batch58 victory V4 sample.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-reviewed-road.mjs <CHS/TunTown> <victory-58.json> [arrival-59.json] [explore-59.json]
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








import {RiceBehaviorRehearsal} from '../.lsk-check/src/compat/campaign/scene/RiceBehaviorRehearsal.js';
import {V4_OPERATION_LIMIT} from '../.lsk-check/src/compat/campaign/save/PostBattleTwoCampaign.js';
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);assert(post.canStartField59);assert.equal(V4_OPERATION_LIMIT,8192);
function snapshot(s){return {...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()};}
const before=post.state,old=post.status;
const makeLoop=()=>{const r=new RiceBehaviorRehearsal(post.snapshot,post.state,res.program,loadGrid(post.snapshot.world.entry(222)),animations,res.validateFrame,true,true);r.exploreCell({x:62,y:24,direction:4});return r;};
const fast=makeLoop(),slow=makeLoop(),cycleChecks=[];
for(const budget of [0,1,2,17,89,12000]){
 const current=slow.status.tick;
 for(let n=0;n<budget&&slow.status.cycles<1;n++)slow.advance();
 fast.advanceToCycle(1,budget);
 assert.deepEqual(fast.status,slow.status);assert.deepEqual(snapshot(fast.sceneSnapshot),snapshot(slow.sceneSnapshot));
 cycleChecks.push({budget,advanced:slow.status.tick-current,tick:slow.status.tick,cycles:slow.status.cycles});
}
assert.equal(fast.status.cycles,1);assert.throws(()=>fast.advanceToCycle(-1,5));assert.throws(()=>fast.advanceToCycle(1,65537));
const rejected=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,ss=post.status,scene=snapshot(post.snapshot);
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,ss);assert.deepEqual(snapshot(post.snapshot),scene);rejected.push(label);
}
reject('move before explicit authorization',()=>post.move(4));
post.startField59();reject('duplicate start',()=>post.startField59());reject('unknown direction',()=>post.move(7));reject('outside approved area',()=>post.move(6));
const segments=[],eventTrace=[];
for(let n=0;n<2;n++){
 const from=post.status.sceneId,route=post.routeToField59;
 assert.equal(route.length,[63,19][n]);
 for(const d of route){post.move(d);if(post.status.trace.length)eventTrace.push({scene:post.status.sceneId,player:post.status.player,trace:post.status.trace});}
 segments.push({from,to:post.status.sceneId,steps:route.length,player:post.status.player,operations:run.exportCheckpoint.operations.length});
 if(n===0){
   assert.equal(post.status.sceneId,300);assert.deepEqual(post.status.player,{x:196,y:19,direction:4,animation:23});
   assert.equal(run.exportCheckpoint.operations.length,3466);
   if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(run.exportCheckpoint,null,2));
 }
}
const final=run.exportCheckpoint,st=post.state,status=post.status,sc=post.snapshot;
assert.equal(final.operations.length,3485);assert.equal(status.sceneId,300);assert.deepEqual(status.player,{x:178,y:20,direction:2,animation:23});
assert.equal(status.followerOffset,16712);assert.equal(status.transfers,old.transfers+1);
assert.equal(status.walked,old.walked+82);assert.deepEqual({...st,audio:before.audio},before);
assert.deepEqual(status.equipment,old.equipment);assert.deepEqual(status.skillSlots,old.skillSlots);
assert.deepEqual(sc.world.entry(300).entities.records.filter(r=>[6001,6003,6004,6007].includes(r.field00)).map(r=>[r.field00,r.field08]),[[6001,22],[6003,22],[6004,22],[6007,22]]);
reject('do not cross unmigrated enemy boundary',()=>post.move(4));
reject('do not access unrelated roadmap operations',()=>post.crossRoad(true));
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(final,null,2));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(final),res);
assert.deepEqual(restored.exportCheckpoint,final);assert.deepEqual(restored.state,st);assert.deepEqual(restored.postBattleTwo.status,status);
assert.deepEqual(snapshot(restored.postBattleTwo.snapshot),snapshot(sc));
const signRun=restored.postBattleTwo;
const seen=[];for(let n=0;n<10;n++){signRun.move(6);if(signRun.status.trace.length)seen.push(signRun.status.trace);}
assert(seen.some(t=>t.at(-1).offset===0xf0a0));assert(signRun.state.flags.includes(724));assert(signRun.snapshot.captions?.some(c=>c.entityId===316));
for(let n=0;n<10;n++)signRun.move(4);
assert(!signRun.state.flags.includes(724));assert(!signRun.snapshot.captions?.some(c=>c.entityId===316));
console.log(JSON.stringify({cycleChecks,rejected,segments,eventTrace,signReentry:true,final:{status,state:st,operations:final.operations.length,roundtrip:true}},null,2));
