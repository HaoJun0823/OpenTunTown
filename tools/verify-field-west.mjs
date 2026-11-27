/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-field-west.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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
import {performance} from 'node:perf_hooks';
const t=performance.now(),run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-61.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],hits=[],milestones={};
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot),b=post.fieldBattle60;
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,q);
 assert.deepEqual(snap(post.snapshot),s);assert.deepEqual(post.fieldBattle60,b);rejected.push(label);
}
function record(name,index){
 const expected=JSON.parse(fs.readFileSync(process.argv[index],'utf8'));
 assert.deepEqual(run.exportCheckpoint,expected);
 milestones[name]={operations:expected.operations.length,status:json(post.status),state:post.state,battle:post.fieldBattle60};
}
function walk(route,stop=true){
 let count=0;for(const d of route){if(stop&&post.status.field60?.encounter)break;
 post.move(d);count++;if(post.status.trace.length)hits.push({scene:post.status.sceneId,player:post.status.player,trace:post.status.trace});}
 return count;
}
reject('old west boundary remains closed',()=>post.move(4));
reject('cannot activate far west before ORC16',()=>post.advanceField62West());
post.startField62();reject('duplicate activation',()=>post.startField62());
assert.equal(walk(post.routeField62),57);
record('ready16',4);assert.equal(post.status.field60.encounter.encounterId,16);
assert.equal(post.status.field60.actors.contact.slot,60);
assert.deepEqual(post.status.player,{x:94,y:19,direction:0,animation:23});
reject('cannot commit before numeric victory',()=>post.commitField62());
reject('no walking during battle',()=>post.move(4));
post.guideWinField61();assert.equal(post.fieldBattle60.status.actions,13);
post.commitField62();record('victory16',5);
assert.equal(post.state.money,224);assert.equal(post.state.battle.rngCursor,4104);
assert.deepEqual(post.status.field62Wins[0].settlement.reward,{money:10,totalExperience:10,experiencePerSurvivor:5,creativePoints:3,survivors:2});
assert.equal(walk(post.routeField62),42);record('west',6);
reject('old far-west boundary',()=>post.move(4));
post.advanceField62West();reject('duplicate far-west activation',()=>post.advanceField62West());
assert.equal(walk(post.routeField62),19);record('ready17',7);
assert.equal(post.status.field60.encounter.encounterId,17);
assert.equal(post.status.field60.actors.contact.kind,'lead-bump');
assert.equal(post.status.field60.actors.actors[0].path.index,3);
assert(post.state.flags.includes(319));assert.deepEqual(post.status.player,{x:35,y:20,direction:4,animation:23});
post.guideWinField61();assert.equal(post.fieldBattle60.status.actions,23);
post.commitField62();record('victory17',8);
assert.equal(post.state.money,239);assert.equal(post.state.battle.rngCursor,4440);
assert.deepEqual(post.status.field62Wins[1].settlement.reward,{money:15,totalExperience:15,experiencePerSurvivor:7,creativePoints:4,survivors:2});
assert.equal(post.status.field60.actors.actors.length,0);
reject('duplicate victory commit',()=>post.commitField62());
assert.equal(walk(post.routeExitField62,false),39);record('arrival',9);
assert.equal(post.status.sceneId,306);assert.deepEqual(post.status.player,{x:146,y:20,direction:4,animation:23});
assert.equal(post.state.battle.completed.length,7);
assert.deepEqual(post.state.battle.slots.filter(a=>a.active).map(a=>[a.entityId,a.hp,a.mp,a.experience]),[[435,18,0,48],[1,6,15,48]]);
assert.equal(post.state.battle.creativePoints,35);
assert(hits.some(h=>h.trace.at(-1).chapter===13&&h.trace.at(-1).offset===0xd50));
assert(hits.some(h=>h.trace.at(-1).offset===0x117c));
assert(hits.some(h=>h.trace.at(-1).offset===0x11a0));
assert(hits.some(h=>h.trace.at(-1).offset===0x8a6f));
reject('unreviewed next scene movement',()=>post.move(4));
reject('no active contact scheduler in next scene',()=>post.waitField60(4));
const saved=run.exportCheckpoint,world=snap(post.snapshot);
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,post.state);
assert.deepEqual(restored.postBattleTwo.status,post.status);assert.deepEqual(snap(restored.sceneSnapshot),world);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,hits,milestones,final:{operations:saved.operations.length,status:post.status,state:post.state,roundtrip:true},elapsedMs:performance.now()-t},null,2));
