/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-east-residence.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-65.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],portals=[],steps=[],duckTalks=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,q);assert.deepEqual(snap(post.snapshot),s);rejected.push(label);
}
reject('old portal phase not enabled',()=>post.talkHermit66());
reject('old third duck branch blocked',()=>post.talkDuck65(26));
post.startEast66();reject('duplicate residence activation',()=>post.startEast66());
reject('remote hermit interaction',()=>post.talkHermit66());
reject('invalid duck slot',()=>post.talkDuck65(23));
const prior=post.state,party=prior.battle;
function step(direction){
 const from=post.status.sceneId,hiddenBefore=post.residenceHidden66,sweepsBefore=post.status.east65.sweeps,oldFollower=post.snapshot.recruitedFollower;
 const oldOffset=post.status.followerOffset,oldTicks=post.status.updates;
 post.move(direction);
 const to=post.status.sceneId,e=post.snapshot.world.entry(to),hidden=post.residenceHidden66;
 const q={direction,from,to,player:post.status.player,hidden,followerType:e.entities.records[0].field08,followerOffset:post.status.followerOffset,duckSweeps:post.status.east65.sweeps};
 steps.push(q);
 assert.equal(e.entities.records[0].field00,435);assert.equal(q.followerType,hidden?3:17);
 assert.deepEqual(post.snapshot.recruitedFollower.profile,oldFollower.profile);
 assert.deepEqual(post.state.battle,party);
 if(hiddenBefore&&hidden)assert.equal(post.status.updates,oldTicks);
 if(hiddenBefore&&hidden&&from===to)assert.equal(post.status.followerOffset,oldOffset);
 if(hidden)assert.equal(post.status.east65.sweeps,sweepsBefore);
 if(from!==to){
   portals.push(q);assert.equal(post.snapshot.world.entry(from).entities.records[0].field00,0);
   assert.equal(post.snapshot.world.entry(from).entities.records[0].field08,3);
 }
}
while(!post.canTalkHermit66&&steps.length<120){
 if(post.nearbyDucks65.length){
   const slot=post.nearbyDucks65[0];post.talkDuck65(slot);
   duckTalks.push({slot,trace:post.status.trace,lines:post.status.east65Lines});
 }
 const route=post.routeResidence66;assert(route.length);step(route[0]);
}
assert.equal(steps.length,63);assert.equal(post.status.sceneId,320);
assert.deepEqual(post.status.player,{x:27,y:21,direction:0,animation:23});
assert.deepEqual(duckTalks.map(d=>[d.slot,d.trace.at(-1).offset]),[[26,0x4bca],[26,0x4bf0]]);
assert(post.state.flags.includes(804));assert(post.state.flags.includes(805));
assert.equal(post.status.east65.sweeps,240);
reject('no fifth duck conversation',()=>post.talkDuck65(26));
post.talkHermit66();
assert.equal(post.status.hermit66Lines.length,12);assert.equal(post.status.trace.at(-1).offset,0x60b3);
assert.equal(post.status.trace.filter(t=>t.opcode===0x56).length,4);
assert(post.state.flags.includes(913));assert.deepEqual(post.state.battle,party);
assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[4],'utf8')));
const hermit={status:post.status,state:post.state,operations:run.exportCheckpoint.operations.length};
reject('first hermit conversation cannot be repeated',()=>post.talkHermit66());
reject('invalid indoor direction',()=>post.move(1));
while(post.residenceHidden66&&steps.length<180){const route=post.routeResidenceExit66;assert(route.length);step(route[0]);}
assert.equal(steps.length,103);
assert.deepEqual(portals.map(p=>[p.from,p.to,p.followerType]),[[306,312,3],[312,320,3],[320,322,3],[322,318,17]]);
assert.equal(post.status.sceneId,318);assert.deepEqual(post.status.player,{x:26,y:19,direction:2,animation:23});
assert.equal(post.status.east65.sweeps,244);assert.equal(post.status.east63.calls,old.status.east63.calls+103);
assert.deepEqual(post.state.battle,prior.battle);assert.deepEqual(post.state.inventory,prior.inventory);assert.equal(post.state.money,prior.money);
assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[5],'utf8')));
const saved=run.exportCheckpoint,status=post.status,state=post.state,world=snap(post.snapshot);
assert.equal(saved.operations.length,3963);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(snap(restored.sceneSnapshot),world);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,duckTalks,steps,portals,hermit,final:{operations:saved.operations.length,status,state,roundtrip:true}},null,2));
