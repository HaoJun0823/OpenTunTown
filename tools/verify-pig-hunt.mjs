/** Reproduce batch51 with your own CHS files and batch50 V4 sample.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-pig-hunt.mjs <CHS/TunTown> <v4-hunt-50.json> [wire-51.json]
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
const fresh=()=>ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res);
const run=fresh(),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);
post.startHuntPatrol();
const rejects=[];
for(const [name,fn] of [['repeated activation',()=>post.startHuntPatrol()],['remote report',()=>post.reportHunt()],['negative wait',()=>post.waitHunt(-1)],['oversized wait',()=>post.waitHunt(3601)]]){
 const before=run.exportCheckpoint;assert.throws(fn);assert.deepEqual(run.exportCheckpoint,before);rejects.push(name);
}
let steps=0,captures=[],last=0;
while(post.status.huntRun.captured.length<7&&steps<650){
 const d=post.huntGuide();
 if(d)post.move(d.direction);else post.waitHunt(10);steps++;
 const q=post.status;
 if(q.huntRun.captured.length!==last){
  last=q.huntRun.captured.length;
  assert.equal(post.state.variables[4],last);assert.equal(post.state.inventory.find(i=>i.id===90).count,last);
  captures.push({slot:q.huntRun.captured.at(-1),step:steps,elapsed:q.huntClock,trace:q.trace});
 }
}
const caught=post.status;
assert.deepEqual(caught.huntRun.captured,[15,18,16,25,17,24,26]);assert.equal(steps,210);
assert.equal(post.huntPigs.length,0);assert.equal(post.state.flags.includes(788),true);
for(const d of post.routeToRoadReturn)post.move(d);post.crossRoad(true);
for(const d of post.routeToHunt)post.move(d);
const returned=post.status;assert(post.canReportHunt);post.reportHunt();
const completed=post.status;assert.equal(completed.huntResult,'success');
assert.equal(post.state.inventory.find(i=>i.id===92)?.count,1);
assert(!post.state.inventory.some(i=>i.id===90));assert(!post.state.recordIds.includes(65));
assert(post.state.flags.includes(511)&&post.state.flags.includes(307));assert(!post.state.flags.includes(524)&&!post.state.flags.includes(516));
const final=run.exportCheckpoint,restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(final),res);
assert.deepEqual(restored.exportCheckpoint,final);assert.deepEqual(restored.state,run.state);
assert.deepEqual(restored.postBattleTwo.status,completed);assert.deepEqual(restored.sceneSnapshot.world.exportEdits(),run.sceneSnapshot.world.exportEdits());
assert.deepEqual(restored.sceneSnapshot.world.exportHuntMusic(),run.sceneSnapshot.world.exportHuntMusic());
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(final,null,2));
assert.throws(()=>restored.postBattleTwo.replay({kind:'hunt51-report'}));assert.deepEqual(restored.exportCheckpoint,final);rejects.push('repeat report');
const expired=fresh(),other=expired.postBattleTwo;other.startHuntPatrol();
other.waitHunt(1000);const first=other.status.huntRun;assert.equal(first.transfers,2);
other.waitHunt(3600);const timeout=other.status;assert.equal(timeout.huntClock.hours,3);assert.equal(timeout.huntRun.sweeps,2970);
for(const d of other.routeToRoadReturn)other.move(d);other.crossRoad(true);for(const d of other.routeToHunt)other.move(d);other.reportHunt();
assert.equal(other.status.huntResult,'expired');assert(!other.state.inventory.some(i=>i.id===92));assert(!other.state.recordIds.includes(65));assert(!other.state.flags.includes(511));
console.log(JSON.stringify({steps,captures,caught:{clock:caught.huntClock,sweeps:caught.huntRun.sweeps},returned:returned.huntClock,
 completed:{state:post.state,trace:completed.trace,dialogues:completed.huntLines,operations:final.operations.length,roundtrip:true},rejected:rejects,
 timeout:{clock:timeout.huntClock,sweeps:timeout.huntRun.sweeps,transfers:timeout.huntRun.transfers,trace:other.status.trace,dialogues:other.status.huntLines}},null,2));
