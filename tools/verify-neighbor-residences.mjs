/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-neighbor-residences.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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















const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-66.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],portals=[],steps=[],waits=[],talks=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);
 assert.deepEqual(post.status,q);assert.deepEqual(snap(post.snapshot),s);rejected.push(label);
}
reject('old residence phase remains closed',()=>post.routePortal67(309));
reject('old resident interaction remains closed',()=>post.talkResident67('farmer'));
assert(post.canStartEast67);post.startEast67();
reject('duplicate activation',()=>post.startEast67());
reject('remote farmer conversation',()=>post.talkResident67('farmer'));
reject('unreviewed Hansen residence',()=>post.routePortal67(311));
const original=post.state;
function step(d){
 const before=post.status,from=before.sceneId,hiddenBefore=post.residenceHidden66,oldProfile=post.snapshot.recruitedFollower.profile;
 post.move(d);const q=post.status,to=q.sceneId,e=post.snapshot.world.entry(to),hidden=post.residenceHidden66;
 assert.equal(e.entities.records[0].field00,435);assert.equal(e.entities.records[0].field08,hidden?3:17);
 assert.deepEqual(post.snapshot.recruitedFollower.profile,oldProfile);
 assert.deepEqual(post.state.battle,original.battle);
 assert.deepEqual(post.state.inventory,original.inventory);
 if(hiddenBefore&&hidden){assert.equal(q.updates,before.updates);assert.equal(q.east65.sweeps,before.east65.sweeps);}
 if(hiddenBefore&&hidden&&from===to)assert.equal(q.followerOffset,before.followerOffset);
 const log={from,to,d,player:q.player,hidden,followerType:e.entities.records[0].field08,duckSweeps:q.east65.sweeps};
 steps.push(log);
 if(from!==to){
   portals.push(log);
   assert.equal(post.snapshot.world.entry(from).entities.records[0].field00,0);
   assert.equal(post.snapshot.world.entry(from).entities.records[0].field08,3);
 }
}
function go(dest){
 for(let i=0,n=0;i<300&&post.status.sceneId!==dest;){
   let route;try{route=post.routePortal67(dest);}
   catch(e){
     assert.equal(e.message,'No route within reviewed original road policies');
     assert(!post.residenceHidden66);assert(n++<60);
     waits.push({scene:post.status.sceneId,at:post.status.player});post.waitEast63(4);continue;
   }
   assert(route.length);step(route[0]);i++;
 }
 assert.equal(post.status.sceneId,dest);
}
function talk(key,end,flags){
 for(let i=0;i<100&&!post.canTalkResident67(key);i++){const r=post.routeResident67(key);assert(r.length);step(r[0]);}
 assert(post.canTalkResident67(key));const before=post.state,world=snap(post.snapshot);
 post.talkResident67(key);
 const expected={...before,flags:[...new Set([...before.flags,...flags])].sort((a,b)=>a-b)};
 assert.deepEqual(post.state,expected);assert.deepEqual(snap(post.snapshot),world);
 assert.equal(post.status.trace.at(-1).chapter,4);assert.equal(post.status.trace.at(-1).offset,end);
 const record=post.status.east67Talks.at(-1);assert.equal(record.key,key);assert.equal(record.lines.length,3);
 talks.push({key,player:post.status.player,trace:post.status.trace,lines:record.lines});
}
function compare(i){assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[i],'utf8')));}
go(312);go(319);go(321);go(320);talk('hermit',0x6163,[]);
reject('duplicate hermit branch',()=>post.talkResident67('hermit'));
go(322);go(318);compare(4);
const hermit={operations:run.exportCheckpoint.operations.length,state:post.state,status:post.status};
go(309);
reject('remote wife conversation',()=>post.talkResident67('wife'));
reject('unreviewed farmer side-room',()=>post.routePortal67(359));
talk('farmer',0x77f7,[892,948]);talk('wife',0x8046,[895,298]);compare(5);
reject('duplicate farmer dialogue',()=>post.talkResident67('farmer'));
reject('duplicate wife dialogue',()=>post.talkResident67('wife'));
const farm={operations:run.exportCheckpoint.operations.length,state:post.state,status:post.status};
go(317);compare(6);
assert.equal(steps.length,210);assert.equal(waits.length,16);assert.equal(portals.length,8);
assert.deepEqual(portals.map(p=>[p.from,p.to,p.followerType]),[[318,312,3],[312,319,3],[319,321,3],[321,320,3],[320,322,3],[322,318,17],[318,309,3],[309,317,17]]);
assert.equal(post.status.east65.sweeps,772);assert.equal(post.status.east63.calls,old.status.east63.calls+210+64);
assert.equal(post.status.sceneId,317);assert.deepEqual(post.status.player,{x:132,y:19,direction:2,animation:23});
assert.deepEqual(post.state.battle,original.battle);assert.deepEqual(post.state.inventory,original.inventory);
assert.equal(post.state.money,original.money);
assert.deepEqual(post.state.flags.filter(f=>!original.flags.includes(f)),[298,702,892,895,948]);
const saved=run.exportCheckpoint,status=post.status,state=post.state,world=snap(post.snapshot);
assert.equal(saved.operations.length,4193);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(snap(restored.sceneSnapshot),world);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,portals,steps,waits,talks,hermit,farm,final:{operations:saved.operations.length,state,status,roundtrip:true}},null,2));
