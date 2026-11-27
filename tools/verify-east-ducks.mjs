/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-east-ducks.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-64.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],hits=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot);
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,q);
 assert.deepEqual(snap(post.snapshot),s);rejected.push(label);
}
reject('old boundary still closed',()=>post.move(4));
reject('cannot talk before activation',()=>post.talkDuck65(19));
post.startEast65();
const initial=post.status.east65,initialState=post.state,initialCp=run.exportCheckpoint,initialMap=snap(post.snapshot);
assert.deepEqual(initial.actors.map(a=>[a.slot,a.cursor.frame.spriteId,a.cursor.frame.frameIndex]),[[19,413,0],[20,413,0],[21,413,0],[22,413,0],[25,413,0],[26,413,0],[27,413,0],[28,413,0]]);
assert.deepEqual(post.state,old.state);
reject('duplicate activation',()=>post.startEast65());
reject('invalid world wait',()=>post.waitEast63(0));
reject('too many world updates',()=>post.waitEast63(3601));
reject('remote duck interaction',()=>post.talkDuck65(19));
const balloon=post.balloonPreview65;
assert.deepEqual(balloon.commands,[{kind:'enemy',source:'E3',target:'P0'},{kind:'skill',source:'P2',target:'FALL',skillId:10}]);
assert.deepEqual(balloon.action.partySkillUse,{skillId:10,name:'炸氣球',actionId:8,mpBefore:19,mpAfter:7});
assert.deepEqual(balloon.action.areaHits.map(h=>[h.target,h.result.amount,h.result.random.length]),[['E0',8,1],['E1',11,1],['E2',6,1],['E3',8,1],['E4',6,1]]);
assert.equal(balloon.after.rngCursor,5128);
assert.deepEqual(balloon.after.enemies.map(a=>a.hp),[27,24,29,27,29]);
assert.deepEqual(post.balloonPreview65,balloon);assert.deepEqual(post.state,initialState);assert.deepEqual(run.exportCheckpoint,initialCp);assert.deepEqual(snap(post.snapshot),initialMap);
for(let i=0;i<7;i++){assert.equal(post.nearbyDucks65.length,0);post.waitEast63(4);}
assert.equal(post.status.east65.sweeps,28);assert.deepEqual(post.nearbyDucks65,[19]);
assert.deepEqual(post.status.east65.actors.map(a=>[a.moves,a.searches,a.failedSearches]),Array.from({length:8},()=>[27,1,0]));
const p=offsetToTile(loadGrid(post.snapshot.world.entry(306)),post.snapshot.world.entry(306).entities.prefixValues[19]);
assert.deepEqual(p,{x:33,y:20});
reject('wrong original actor slot',()=>post.talkDuck65(23));
post.talkDuck65(19);assert(post.state.flags.includes(802));assert.equal(post.status.trace.at(-1).offset,0x4b5a);
const first={status:post.status,state:post.state};
post.talkDuck65(19);assert(post.state.flags.includes(803));assert.equal(post.status.trace.at(-1).offset,0x4b96);
assert.equal(post.status.east65Lines.length,2);
assert.deepEqual(post.state.battle,initialState.battle);
assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[4],'utf8')));
const talk={status:post.status,state:post.state,operations:run.exportCheckpoint.operations.length};
reject('third dialogue branch not reviewed',()=>post.talkDuck65(19));
const directions=[];
for(let i=0;i<30;i++){
 const route=post.routeEast65;assert(route.length);directions.push(route[0]);post.move(route[0]);
 if(post.status.trace.length)hits.push({player:post.status.player,trace:post.status.trace});
}
assert.deepEqual(directions,Array(30).fill(4));
assert.deepEqual(post.status.player,{x:4,y:21,direction:4,animation:23});
assert.equal(post.routeEast65.length,0);assert.equal(post.status.east65.sweeps,148);
assert.equal(post.status.east63.calls,old.status.east63.calls+58);
assert.equal(run.exportCheckpoint.operations.length,3856);
assert(hits.some(h=>h.trace.at(-1).offset===0xd48));
assert(hits.some(h=>h.trace.at(-1).offset===0x89f3));
assert.equal(post.state.money,273);assert.deepEqual(post.state.battle,initialState.battle);
assert.deepEqual(post.state.inventory,initialState.inventory);
const saved=run.exportCheckpoint,state=post.state,status=post.status,world=snap(post.snapshot);
fs.writeFileSync(process.argv[5],JSON.stringify(saved,null,2));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(snap(restored.sceneSnapshot),world);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,initial,balloon,first,talk,directions,hits,final:{operations:saved.operations.length,state,status,roundtrip:true}},null,2));
