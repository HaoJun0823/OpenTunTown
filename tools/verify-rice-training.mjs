/** Reproduce batch55 with your own CHS files and batch54 victory V4 sample.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-rice-training.mjs <CHS/TunTown> <victory-54.json> [arrival-55.json] [trained-55.json]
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




import {MoviePlayback} from '../.lsk-check/src/core/graphics/MoviePlayback.js';
import {trainingArchiveIdentity} from '../.lsk-check/src/compat/campaign/save/RiceTraining.js';
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);assert(post.canStartTraining55);
const rejected=[];
function reject(name,fn){
 const before=run.exportCheckpoint,state=post.state,status=post.status,edits=post.snapshot.world.exportEdits();
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,before);assert.deepEqual(post.state,state);
 assert.deepEqual(post.status,status);assert.deepEqual(post.snapshot.world.exportEdits(),edits);rejected.push(name);
}
reject('remote training',()=>post.completeTraining55());
post.startTraining55();reject('duplicate route activation',()=>post.startTraining55());
const segments=[];
for(let stage=0;stage<6&&!post.canTalkTraining;stage++){
 const from=post.status.sceneId,route=post.routeToTraining;
 assert(route.length>0);
 for(const d of route)post.move(d);
 segments.push({from,to:post.status.sceneId,steps:route.length,player:post.status.player});
 console.error('ROUTE',from,post.status.sceneId,route.length);
}
assert(post.canTalkTraining);assert.deepEqual(segments.map(s=>s.steps),[175,95,23]);
assert.deepEqual(post.status.player,{x:24,y:21,direction:6,animation:23});assert.equal(post.status.sceneId,476);
const arrival=run.exportCheckpoint,arrived=post.status,before=post.state,world=post.snapshot.world.exportEdits();
assert.equal(arrival.operations.length,2663);
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(arrival,null,2));
const plan=post.prepareTraining55();
assert.equal(plan.movie,4);assert.equal(plan.frameCount,280);assert.equal(plan.dialogueCount,23);
assert.equal(plan.actions.filter(a=>a.kind==='frames').length,31);assert.equal(plan.actions.filter(a=>a.kind==='sample').length,9);
assert.equal(plan.prefixTrace.at(-1).offset,0x26b0);
assert.equal(plan.prefixTrace.filter(t=>t.opcode===0x18).length,13);
assert.deepEqual(run.exportCheckpoint,arrival);assert.deepEqual(post.state,before);assert.deepEqual(post.snapshot.world.exportEdits(),world);
const played=new MoviePlayback(plan,res.trainingMovie);
played.advance();reject('incomplete movie',()=>post.completeTraining55(played));
played.reset();
const frames=[],frameSummary={full:0,delta:0,written:0,skipped:0},events=[];
while(!played.status.complete){
 const ev=played.advance();
 if(ev.kind==='frame'){const f=ev.frame;frames.push(f.index);frameSummary[f.kind]++;frameSummary.written+=f.written;frameSummary.skipped+=f.skipped;}
 else events.push(ev);
}
assert.deepEqual(frames,Array.from({length:280},(_,i)=>i));assert.equal(frameSummary.delta,280);
assert.equal(frameSummary.written,308052);assert.equal(frameSummary.skipped,17611948);
reject('wrong movie identity',()=>post.completeTraining55(undefined,'bad'));
post.completeTraining55(played);const final=run.exportCheckpoint,status=post.status,end=post.state;
assert.equal(status.sceneId,481);assert.deepEqual(status.player,{x:55,y:16,direction:4,animation:23});
assert.deepEqual(status.skillSlots[0],[11,8,0,0,0,0,0,0,0,0]);assert.deepEqual(post.snapshot.recruitedFollower.skillSlots,status.skillSlots[0]);
assert.equal(status.trainingDone.frames,280);assert.equal(status.trainingDone.dialogues.length,23);
assert.equal(status.trace.at(-1).offset,0x2b30);assert(status.trace.some(t=>t.offset===0x2b26&&t.opcode===0x6a));
assert.equal(post.snapshot.world.entry(476).entities.records[8].field08,3);
assert.equal(post.snapshot.world.entry(476).entities.prefixValues[8],12484);
assert.equal(end.variables[0],13);assert.deepEqual(end.flags,before.flags);assert.deepEqual(end.recordIds,before.recordIds);
assert.deepEqual(end.inventory,before.inventory);assert.deepEqual(end.battle,before.battle);assert.equal(end.money,before.money);
assert.deepEqual(final.operations.at(-1),{kind:'training55-complete',archive:trainingArchiveIdentity(res.trainingMovie)});
assert.equal(final.operations.length,2664);reject('repeat skill grant',()=>post.completeTraining55(played));
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(final,null,2));
console.error('LEARNED',JSON.stringify(status.skillSlots[0]),status.sceneId,final.operations.length);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(final),res);
assert.deepEqual(restored.exportCheckpoint,final);assert.deepEqual(restored.state,end);
assert.deepEqual(restored.postBattleTwo.status,status);assert.deepEqual(restored.sceneSnapshot.world.exportEdits(),run.sceneSnapshot.world.exportEdits());
assert.deepEqual(restored.sceneSnapshot.world.exportHuntMusic(),run.sceneSnapshot.world.exportHuntMusic());
console.log(JSON.stringify({segments,arrival:{status:arrived,state:before,operations:arrival.operations.length},
 plan,frameSummary,movieEvents:events,final:{status,state:end,operations:final.operations.length,roundtrip:true},rejected},null,2));
