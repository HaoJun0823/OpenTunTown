/** Reproduce batch52 with your own CHS files and batch51 wire V4 sample.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-road-radio.mjs <CHS/TunTown> <wire-51.json> [radio-52.json] [return-52.json]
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
assert.deepEqual(run.exportCheckpoint,sample);
assert.equal(post.status.huntResult,'success');assert(post.canStartRoad52);
assert(!post.state.flags.includes(509));assert(!post.state.flags.includes(524));
post.startRoad52();
assert.throws(()=>post.startRoad52());
const west=post.routeToRoad;
for(const d of west)post.move(d);
post.crossRoad(false);
const results=[];
for(const [ref,end,flag,offset,lines] of [[248,0x5da4,509,29240,31],[250,0x7386,524,28020,50]]){
 const route=post.routeToRoadPlot;
 for(const d of route)post.move(d);
 const s=post.status;
 assert(post.state.flags.includes(flag));assert.equal(s.trace.at(-1).offset,end);
 assert.equal(s.followerOffset,offset);
 results.push({ref,steps:route.length,events:s.roadEvents,dialogues:s.roadLines,trace:s.trace,player:s.player,followerOffset:s.followerOffset});
}
assert.deepEqual(post.state.recordIds,[64,68]);assert(post.state.flags.includes(510)&&post.state.flags.includes(524));
assert(!post.state.flags.includes(514)&&!post.state.flags.includes(516));
assert.equal(post.state.inventory.find(x=>x.id===92)?.count,1);
assert.equal(post.snapshot.world.entry(493).entities.records[7].field14,199);
assert.equal(post.snapshot.world.entry(222).entities.records[0].field12,381);
assert.equal(post.snapshot.world.entry(222).entities.records[4].field00,0);
const radio=run.exportCheckpoint,radioState=post.state,radioStatus=post.status;
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(radio,null,2));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(radio),res);
assert.deepEqual(restored.exportCheckpoint,radio);assert.deepEqual(restored.state,radioState);
assert.deepEqual(restored.postBattleTwo.status,radioStatus);
assert.deepEqual(restored.sceneSnapshot.world.exportEdits(),run.sceneSnapshot.world.exportEdits());
assert.deepEqual(restored.sceneSnapshot.world.exportHuntMusic(),run.sceneSnapshot.world.exportHuntMusic());
const east=post.routeToRoadReturn;for(const d of east)post.move(d);post.crossRoad(true);
assert.equal(post.status.sceneId,223);assert.deepEqual(post.status.player,{x:1,y:25,direction:6,animation:23});
assert.deepEqual(post.state.recordIds,[64,68]);assert(post.state.flags.includes(524));
const returned=run.exportCheckpoint;
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(returned,null,2));
console.log(JSON.stringify({west:west.length,plots:results,radio:{operations:radio.operations.length,status:radioStatus,state:radioState,roundtrip:true},
 return:{steps:east.length,operations:returned.operations.length,status:post.status,state:post.state}},null,2));
