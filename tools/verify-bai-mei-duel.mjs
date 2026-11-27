/** Reproduce batch56 with your own CHS files and batch55 training V4 sample.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-bai-mei-duel.mjs <CHS/TunTown> <trained-55.json> [road-56.json] [duel-ready-56.json]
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





import {alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);assert(post.canStartDuel56);
const rejected=[];
function reject(name,fn){
 const before=run.exportCheckpoint,state=post.state,status=post.status,edits=post.snapshot.world.exportEdits();
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,before);assert.deepEqual(post.state,state);
 assert.deepEqual(post.status,status);assert.deepEqual(post.snapshot.world.exportEdits(),edits);rejected.push(name);
}
reject('remote duel preview',()=>post.previewDuel56());
post.startDuel56();reject('duplicate stage start',()=>post.startDuel56());
const segments=[];
for(let i=0;i<8&&!post.canCrossDuelRoad;i++){
 const from=post.status.sceneId,route=post.routeToDuel56;assert(route.length>0);
 for(const d of route)post.move(d);
 segments.push({from,to:post.status.sceneId,steps:route.length,player:post.status.player});
 console.error('ROUTE',from,post.status.sceneId,route.length);
}
assert.deepEqual(segments.map(s=>s.steps),[60,62,97,230]);
assert(post.canCrossDuelRoad);
post.crossRoad(false);
const road=run.exportCheckpoint;
assert.equal(road.operations.length,3115);
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(road,null,2));
const route=post.routeToDuel56;assert.equal(route.length,236);
for(const d of route)post.move(d);
assert(post.canPreviewDuel56);
const ready=run.exportCheckpoint,readyStatus=post.status,state=post.state,world=post.snapshot.world.exportEdits();
assert.equal(ready.operations.length,3351);
assert.equal(readyStatus.sceneId,222);assert.deepEqual(readyStatus.player,{x:67,y:26,direction:4,animation:23});
assert.equal(readyStatus.trace.at(-1).offset,0x767a);assert.deepEqual(readyStatus.duelLines,['怎麼樣？\n差不多可以決鬥了吧？','是的，我準備好了。']);
assert(!state.flags.includes(521)&&!state.flags.includes(522));assert.deepEqual(state.recordIds,[68]);
assert.equal(state.battle.slots[0].mp,7);assert.equal(state.battle.slots[0].maxMp,7);
assert.deepEqual(readyStatus.skillSlots[0],[11,8,0,0,0,0,0,0,0,0]);assert.equal(readyStatus.equipment[4][0],155);
reject('move during suspended duel',()=>post.move(4));
reject('equipment during suspended duel',()=>post.equip(4,0,6));
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(ready,null,2));
const initial=post.previewDuel56().snapshot;
assert.deepEqual(initial.enemies.map(e=>[e.entityId,e.hp,e.sceneEntityIndex]),[[562,45,34],[558,60,35],[545,40,36]]);
assert.equal(initial.rngCursor,2016);
function reachRice(rt){
 const actions=[];
 for(let i=0;i<24;i++){
   rt.advance(10000);const s=rt.snapshot;
   if(s.ready.party==='P0')return actions;
   if(s.ready.party){
     const a=rt.attackParty(s.enemies.find(alive).key);actions.push(a);rt.complete();
   }else if(s.ready.enemy){
     const a=rt.actEnemy(items);if(a.kind!=='action')throw new Error('Original AI blocked before Rice: '+JSON.stringify(a));
     actions.push(a.action);rt.complete();
   }else throw new Error('No eligible action');
 }
 throw new Error('Rice did not become ready');
}
const real=post.previewDuel56(),realActions=reachRice(real),before=real.snapshot;
assert.equal(before.party[0].mp,7);
assert.throws(()=>real.useRiceRoll(items,'E1'),/MP不足/);
assert.deepEqual(real.snapshot,before);
const practice=post.previewDuel56(true),practiceInitial=practice.snapshot,practiceActions=reachRice(practice),practiceBefore=practice.snapshot;
assert.equal(practiceBefore.party[0].mp,10);
assert.equal(practiceBefore.party[0].actionParameter,5);
const target=practiceBefore.enemies.find(e=>e.entityId===558);
assert(target&&alive(target));
const roll=practice.useRiceRoll(items,target.key);
assert.deepEqual(roll.partySkillUse,{skillId:8,name:'大米滾蛋',actionId:5,mpBefore:10,mpAfter:0});
assert.equal(roll.result.power,15);assert.equal(roll.result.afterDefense,15);assert.equal(roll.result.kind,'damage');
assert.equal(roll.result.random.length,1);assert.equal(roll.result.random[0].divisor,4);
assert.equal(roll.result.amount,16+roll.result.random[0].remainder);
assert.equal(practice.snapshot.party[0].mp,0);
assert.deepEqual(practice.snapshot.inventory,practiceBefore.inventory);
assert.equal(practice.snapshot.enemies[1].shownHp,target.hp-roll.result.amount);
practice.complete();const after=practice.snapshot;
assert.equal(after.enemies[1].hp,target.hp-roll.result.amount);assert.equal(after.party[0].mp,0);
assert.deepEqual(run.exportCheckpoint,ready);assert.deepEqual(post.state,state);assert.deepEqual(post.snapshot.world.exportEdits(),world);
console.error('ROLL',JSON.stringify({realMP:7,practiceMP:10,amount:roll.result.amount,before:target.hp,after:after.enemies[1].hp}));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(ready),res);
assert.deepEqual(restored.exportCheckpoint,ready);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,readyStatus);assert.deepEqual(restored.sceneSnapshot.world.exportEdits(),world);
assert.deepEqual(restored.postBattleTwo.previewDuel56().snapshot,initial);
console.log(JSON.stringify({segments,roadOperations:road.operations.length,ready:{status:readyStatus,state,operations:ready.operations.length,roundtrip:true},
 initial,real:{actions:realActions,before,mpRejectionUnchanged:true},practice:{initial:practiceInitial,actions:practiceActions,before:practiceBefore,roll,after,unchangedCampaign:true},rejected},null,2));
