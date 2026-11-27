/** Reproduce batch53 with your own CHS files and batch52 radio-return V4 sample.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-lab-umbrella.mjs <CHS/TunTown> <radio-return-52.json> [arrival-53.json] [umbrella-53.json] [equipped-53.json]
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


import {runUmbrellaUpgrade} from '../.lsk-check/src/compat/campaign/save/UmbrellaUpgrade.js';
import {projectEquipmentExchange} from '../.lsk-check/src/core/item/EquipmentExchange.js';
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);assert(post.canStartLab53);
const rejected=[];
function reject(name,fn){
 const before=run.exportCheckpoint;assert.throws(fn);assert.deepEqual(run.exportCheckpoint,before);rejected.push(name);
}
post.startLab53();reject('duplicate route activation',()=>post.startLab53());
reject('remote door',()=>post.openLabDoor());reject('remote A-Ji',()=>post.talkLab());reject('premature wait',()=>post.waitUmbrella(1));
const segments=[];
for(let stage=0;stage<12&&!post.canTalkLab;stage++){
 const from=post.status.sceneId;
 if(post.canOpenLabDoor){
   const p=post.status.player;post.openLabDoor();
   assert.deepEqual({...post.status.player,direction:p.direction},p);
   assert.equal(post.status.trace.at(-1).offset,0x72f9);
   assert.equal(post.snapshot.world.entry(484).entities.records[15].field08,3);
   segments.push({from,to:from,door:true,trace:post.status.trace,player:post.status.player});continue;
 }
 const route=post.routeToLab;assert(route.length>0);
 for(const d of route)post.move(d);
 segments.push({from,to:post.status.sceneId,steps:route.length,player:post.status.player});
}
assert(post.canTalkLab);assert.equal(post.status.sceneId,493);assert.deepEqual(post.status.player,{x:28,y:21,direction:2,animation:23});
assert.deepEqual(segments.map(s=>s.to),[201,476,478,480,484,484,484,493,493]);
assert.equal(segments.reduce((n,s)=>n+(s.steps??0),0),662);
const arrival=run.exportCheckpoint,arrived=post.status,eq=post.status.equipment,seed=post.state;
assert.equal(arrival.operations.length,1767);if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(arrival,null,2));
assert.equal(eq[4][0],151);
// Independent original bag branch on the actual arrived snapshot.
// A normal unequip puts the umbrella in inventory. The real 28 jump
// then skips 61, with the same consumed-material result. Do not commit.
const bag=projectEquipmentExchange(items,seed.inventory,seed.battle.slots[4].base,eq[4],1,0,6);
const bagEq=structuredClone(eq);bagEq[4]=bag.equipment;
const alternative=runUmbrellaUpgrade(post.snapshot,{...seed,inventory:bag.inventory},bagEq,undefined,res);
assert.equal(alternative.outcome,'started');assert(!alternative.trace.some(t=>t.opcode===0x61));
assert(!alternative.state.inventory.some(i=>[92,151].includes(i.id)));
assert.deepEqual(run.exportCheckpoint,arrival);
post.talkLab();
const first=post.status,started=post.state;
assert.equal(first.labOutcome,'started');assert(first.trace.some(t=>t.offset===0x2c98&&t.opcode===0x61));
assert.equal(first.trace.at(-1).offset,0x2d1c);assert.equal(first.equipment[4][0],6);
assert(started.flags.includes(514)&&!started.flags.includes(516));
assert.deepEqual(started.recordIds,[68,67]);assert(!started.inventory.some(i=>[92,151,155].includes(i.id)));
post.talkLab();const early=post.status;
assert.equal(early.labOutcome,'waiting');assert.equal(early.trace.at(-1).offset,0x2db8);
assert.deepEqual(post.state,started);
reject('negative wait',()=>post.waitUmbrella(-1));reject('oversized wait',()=>post.waitUmbrella(3601));
post.waitUmbrella(180);const partial=post.status;assert.equal(partial.umbrellaReady,false);
post.waitUmbrella(3600);const ready=post.status;
assert.deepEqual(ready.umbrellaClock,{hours:1,minutes:0,subtick:0});assert.equal(ready.umbrellaCalls,990);
reject('clock past threshold',()=>post.waitUmbrella(1));
post.talkLab();const completed=post.status,reward=run.exportCheckpoint,rewardState=post.state;
assert.equal(completed.labOutcome,'completed');assert.equal(completed.trace.at(-1).offset,0x30ef);
assert(rewardState.flags.includes(516)&&!rewardState.flags.includes(517));assert.deepEqual(rewardState.recordIds,[68]);
assert.equal(rewardState.inventory.find(i=>i.id===155)?.count,1);assert.equal(reward.operations.length,1772);
assert.equal(post.snapshot.world.entry(222).entities.prefixValues[36],32532);
assert.deepEqual(post.snapshot.world.entry(202).entities.prefixValues.slice(52,54),[21712,24520]);
reject('repeat completed dialogue',()=>post.talkLab());
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(reward,null,2));
post.equip(4,0,155);const equipped=run.exportCheckpoint;
const stats=post.equipmentOverview.find(a=>a.actor===4).stats;
assert.deepEqual(stats,[13,10,25]);assert.equal(post.status.equipment[4][0],155);
assert(!post.state.inventory.some(i=>i.id===155));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(equipped),res);
assert.deepEqual(restored.exportCheckpoint,equipped);assert.deepEqual(restored.state,run.state);
assert.deepEqual(restored.postBattleTwo.status,post.status);
assert.deepEqual(restored.sceneSnapshot.world.exportEdits(),run.sceneSnapshot.world.exportEdits());
assert.deepEqual(restored.sceneSnapshot.world.exportHuntMusic(),run.sceneSnapshot.world.exportHuntMusic());
if(process.argv[6])fs.writeFileSync(process.argv[6],JSON.stringify(equipped,null,2));
console.log(JSON.stringify({segments,arrival:{status:arrived,operations:arrival.operations.length},
 alternativeBagBranch:{trace:alternative.trace,unchanged:true},first,early,partial:partial.umbrellaClock,ready:{clock:ready.umbrellaClock,calls:ready.umbrellaCalls},
 reward:{status:completed,state:rewardState,operations:reward.operations.length},
 equipped:{status:post.status,state:post.state,stats,operations:equipped.operations.length,roundtrip:true},rejected},null,2));
