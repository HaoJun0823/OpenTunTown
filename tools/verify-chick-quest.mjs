/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-chick-quest.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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
import {pickOriginalActor} from '../.lsk-check/src/core/scene/OriginalActorPointer.js';
import {advanceChick,initialChickRun} from '../.lsk-check/src/compat/campaign/scene/ChickRuntime.js';
res.frameSize=res.validateFrame;
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-71.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],portals=[],steps=[],events=[];
function unchanged(fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 const result=fn();assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,q);assert.deepEqual(snap(post.snapshot),s);return result;
}
function reject(label,fn){unchanged(()=>assert.throws(fn));rejected.push(label);}
reject('old quest runtime remains closed',()=>post.clickChick72(60,155));
reject('old route remains closed',()=>post.routePortal67(306));
assert(post.canStartEast72);post.startEast72();
reject('duplicate quest stage',()=>post.startEast72());
reject('remote capture',()=>post.clickChick72(60,155));
reject('remote delivery',()=>post.deliverChick72(175,145));
const original=post.state;
function step(d){
 const before=post.status,from=before.sceneId,profile=post.snapshot.recruitedFollower.profile;
 post.move(d);const q=post.status,to=q.sceneId,e=post.snapshot.world.entry(to),hidden=post.residenceHidden66;
 assert.equal(e.entities.records[0].field00,435);assert.equal(e.entities.records[0].field08,hidden?3:17);
 assert.deepEqual(post.snapshot.recruitedFollower.profile,profile);assert.deepEqual(post.state.battle,original.battle);
 assert.equal(post.state.money,original.money);
 const item={from,to,d,player:q.player,hidden,followerType:e.entities.records[0].field08};steps.push(item);
 if(q.trace.length)events.push({from,to,trace:q.trace});
 if(from!==to){portals.push(item);assert.equal(post.snapshot.world.entry(from).entities.records[0].field00,0);}
}
function go(dest){
 for(let i=0;i<300&&post.status.sceneId!==dest;i++){const r=post.routePortal67(dest);assert(r.length);step(r[0]);}
 assert.equal(post.status.sceneId,dest);
}
function compare(i){assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[i],'utf8')));}
function chick(){
 const e=post.snapshot.world.entry(306),r=e.entities.records[15],g=loadGrid(e),{cursor,path,...stats}=post.status.east72;
 return {tile:offsetToTile(g,e.entities.prefixValues[15]),record:r,stats,box:post.chickBoxes72.find(b=>b.slot===15)};
}
go(306);assert.equal(steps.length,40);assert.deepEqual(post.status.player,{x:146,y:20,direction:4,animation:23});
const entry=chick();
assert.deepEqual(entry.tile,{x:139,y:21});assert.equal(entry.record.field08,0);assert.equal(entry.record.field14,33082);
assert.equal(entry.stats.sweeps,4);assert.equal(entry.stats.updates,0);
assert.equal(post.state.flags.includes(702),true);
assert(events.some(e=>e.from===328&&e.to===306&&e.trace.at(-1).offset===0x8a6f));
// An isolated original-resource flag-false branch exercises direct
// movement independently; never writes a forged flag to the campaign.
const direct=unchanged(()=>{
 const state={...post.state,flags:post.state.flags.filter(f=>f!==702)};
 const a=advanceChick(post.snapshot,state,loadGrid(post.snapshot.world.entry(306)),initialChickRun(),res,60);
 const r=a.snapshot.world.entry(306);
 assert(a.run.directMoves>0);assert.equal(a.run.searches,0);assert.equal(a.run.branches,0);
 const {cursor,path,...stats}=a.run;
 return {stats,tile:offsetToTile(loadGrid(r),r.entities.prefixValues[15]),pc:r.entities.records[15].field20};
});
post.waitEast63(28);
const moved=chick();
assert.deepEqual(moved.tile,{x:118,y:20});
assert.deepEqual(moved.stats,{sweeps:32,updates:24,moves:21,directMoves:0,searches:1,failed:0,blocked:0,branches:1,delayEdits:1,delay:0});
assert.deepEqual(moved.box,{slot:15,x:60,y:155,width:16,height:16});
assert.equal(pickOriginalActor(post.chickBoxes72,60,155),15);
reject('pointer misses actual moving chick',()=>post.clickChick72(20,20));
reject('out-of-range native coordinate',()=>post.clickChick72(320,155));
const captureWorld=post.snapshot.world.fork(),captureBefore=post.state,clock=post.status.east63,player=post.status.player;
captureWorld.editHeader(117892).records[15].field08=3;
post.clickChick72(60,155);
assert.deepEqual(post.state,{...captureBefore,flags:[...captureBefore.flags,703].sort((a,b)=>a-b),recordIds:[63,126],inventory:[...captureBefore.inventory,{id:120,count:1}]});
assert.deepEqual(post.snapshot.world.exportEdits(),captureWorld.exportEdits());
assert.deepEqual(post.status.player,player);assert.deepEqual(post.status.east63,clock);
assert.equal(post.status.trace.at(-1).offset,0x9071);
assert.equal(post.snapshot.explicitFrames.some(f=>f.target===15),false);
assert.equal(post.status.east72.path,undefined);assert.equal(post.chickPointer72,false);
reject('repeat capture after original entity hidden',()=>post.clickChick72(60,155));
compare(4);const captured={operations:run.exportCheckpoint.operations.length,state:post.state,status:post.status,record:post.snapshot.world.entry(306).entities.records[15]};
go(308);go(305);go(329);
assert(post.deliveryPointer72);
reject('wrong museum pointer for delivery',()=>post.deliverChick72(239,135));
const before=post.state,world=snap(post.snapshot),deliveryClock=post.status.east63;
post.deliverChick72(175,145);
assert.deepEqual(post.state,{...before,inventory:[...before.inventory.filter(i=>i.id!==120),{id:123,count:1}],recordIds:[63],audio:{...before.audio,current:before.audio.saved.slice()}});
assert.deepEqual(snap(post.snapshot),world);assert.deepEqual(post.status.east63,deliveryClock);
assert.equal(post.status.trace.at(-1).offset,0xd48);assert.equal(post.status.east72Reward.lines.length,3);
assert.deepEqual(post.status.east72Reward.audioCues.map(c=>c.kind),['music-release','channel-stop','channel-stop','channel-stop','channel-play']);
assert.equal(post.status.east72Reward.audioCues.at(-1).id,223);
reject('repeat reward',()=>post.deliverChick72(175,145));
compare(5);const reward={operations:run.exportCheckpoint.operations.length,state:post.state,status:post.status};
go(331);go(328);compare(6);
assert.equal(steps.length,127);assert.equal(portals.length,6);
assert.deepEqual(portals.map(p=>[p.from,p.to]),[[328,306],[306,308],[308,305],[305,329],[329,331],[331,328]]);
assert.equal(post.status.east63.calls,old.status.east63.calls+127+28);
assert.deepEqual(post.status.player,{x:39,y:17,direction:2,animation:23});assert.equal(post.status.sceneId,328);
assert.equal(post.residenceHidden66,false);assert.deepEqual(post.status.east72,captured.status.east72);
assert.deepEqual(post.state.recordIds,[63]);assert.deepEqual(post.state.inventory,[...original.inventory,{id:123,count:1}]);
assert.deepEqual(post.state.flags,[...original.flags,703].sort((a,b)=>a-b));
assert.deepEqual(post.state.battle,original.battle);
const saved=run.exportCheckpoint,state=post.state,status=post.status,finalWorld=snap(post.snapshot);
assert.equal(saved.operations.length,4820);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(snap(restored.sceneSnapshot),finalWorld);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,steps,portals,events,entry,moved,direct,captured,reward,final:{operations:saved.operations.length,state,status,roundtrip:true}},null,2));
