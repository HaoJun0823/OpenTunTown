/** Reproduce batch54 with your own CHS files and batch53 equipped V4 sample.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-umbrella-rematch.mjs <CHS/TunTown> <equipped-53.json> [ready-54.json] [victory-54.json]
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
const res={source:sample.source,catalog,grid:loadGrid(catalog.entry(202)),loadGrid,wideExploration:true,baseApproach:true,baseReturn:true,baseExit:true,plot247:true,
 npcInteraction:true,discoveryInteraction:true,equipmentInteraction:true,animations,items,battleCatalog,growth:battleCatalog.growth(),chapters,program:new RiceBehaviorProgram(read('MAPW.EXE')),
 randomStream:readRandomStream(read('TunTown.EXE')),development:new PdaDevelopmentCatalog(read('TunTown.EXE'),items),combination:new PdaCombinationCatalog(read('MAPZ.EXE'),items),
 validateFrame:f=>new SpriteArchive(wsk.decode(f.spriteId)).frame(f.frameIndex)};



const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);assert(post.canStartReturn54);
const rejected=[];
function reject(name,fn){
 const before=run.exportCheckpoint,state=post.state,status=post.status,edits=post.snapshot.world.exportEdits();
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,before);assert.deepEqual(post.state,state);
 assert.deepEqual(post.status,status);assert.deepEqual(post.snapshot.world.exportEdits(),edits);rejected.push(name);
}
reject('remote battle',()=>post.guideRematch54());
post.startReturn54();reject('duplicate return',()=>post.startReturn54());
reject('unequip upgraded weapon in scoped return',()=>post.equip(4,0,6));
const segments=[];
for(let stage=0;stage<12&&!post.canFightRematch54;stage++){
 const from=post.status.sceneId,route=post.routeToLab;assert(route.length>0);
 for(const d of route)post.move(d);
 segments.push({from,to:post.status.sceneId,steps:route.length,player:post.status.player,trace:post.status.trace});
 console.error('RETURN',from,post.status.sceneId,route.length,JSON.stringify(post.status.player));
}
assert(post.canFightRematch54);const before=post.state,ready=run.exportCheckpoint,readyStatus=post.status;
assert.deepEqual(segments.map(s=>s.to),[495,485,481,479,477,202,202]);
assert.deepEqual(segments.map(s=>s.steps),[27,114,59,60,62,97,175]);
assert.equal(ready.operations.length,2368);assert.equal(readyStatus.trace.at(-1).offset,0x5225);
assert(!before.flags.includes(517));assert.equal(readyStatus.equipment[4][0],155);
assert.deepEqual(before.recordIds,[68]);assert.equal(post.snapshot.world.entry(202).entities.prefixValues[53],23560);
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(ready,null,2));
reject('empty battle proof',()=>post.finishRematch54([]));
reject('wrong initial actor',()=>post.finishRematch54([{kind:'party',source:'P0',target:'E0'}]));
reject('walk during battle',()=>post.move(4));reject('equip during battle',()=>post.equip(4,0,6));
post.guideRematch54();const final=run.exportCheckpoint,end=post.state,status=post.status;
assert(status.rematchDone);assert.equal(status.rematchDone.actions,33);
assert.equal(status.rematchDone.consumedBandages,4);assert.equal(status.trace.at(-1).offset,0x550a);
assert(status.trace.some(t=>t.offset===0x522b&&t.opcode===0x46));assert(status.trace.some(t=>t.offset===0x522d&&t.opcode===0x48));
assert(status.trace.some(t=>t.offset===0x5504&&t.opcode===0xb));
assert(end.flags.includes(517));assert.equal(end.money,170);assert.equal(end.battle.creativePoints,14);assert.equal(end.battle.rngCursor,1984);
assert.deepEqual(end.battle.completed,['202/1','202/2','202/2@517']);
assert.equal(end.battle.slots[0].hp,23);assert.equal(end.battle.slots[4].hp,18);
assert.equal(end.inventory.find(i=>i.id===331)?.count,6);
assert.equal(post.snapshot.world.entry(476).entities.records[8].field08,16);
assert.equal(post.snapshot.world.entry(476).entities.records[8].field14,196);
assert.equal(post.snapshot.world.entry(202).entities.prefixValues[0],22672);
assert(post.snapshot.world.entry(202).entities.records.slice(52,54).every(r=>r.field08===3));
reject('repeat reward',()=>post.guideRematch54());
assert.equal(final.operations.length,2369);
assert.equal(final.operations.at(-1).commands.length,33);
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(final,null,2));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(final),res);
assert.deepEqual(restored.exportCheckpoint,final);assert.deepEqual(restored.state,end);
assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(restored.sceneSnapshot.world.exportEdits(),run.sceneSnapshot.world.exportEdits());
assert.deepEqual(restored.sceneSnapshot.world.exportHuntMusic(),run.sceneSnapshot.world.exportHuntMusic());
console.log(JSON.stringify({segments,ready:{status:readyStatus,state:before,operations:ready.operations.length},
 final:{status,state:end,operations:final.operations.length,commands:final.operations.at(-1).commands,roundtrip:true},rejected},null,2));
