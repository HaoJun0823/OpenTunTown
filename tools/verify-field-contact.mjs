/** Reproduce batch60 with your own CHS and batch59 field-road-explore V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-field-contact.mjs <CHS/TunTown> <explore-59.json> [ready-60.json] [roll-60.json] [retreat-boundary-60.json]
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
import {createFieldBattle} from '../.lsk-check/src/compat/campaign/save/FieldEncounter.js';
import {replayOrdinaryPrefix} from '../.lsk-check/src/core/battle/OrdinaryBattleJournal.js';
import {performance} from 'node:perf_hooks';
const t=performance.now(),run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);assert(post.canStartField60);
const before=post.state,old=post.status;
const oldReport=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-59.json',import.meta.url),'utf8')).realCampaign.final;
assert.deepEqual(before,oldReport.state);assert.deepEqual(JSON.parse(JSON.stringify(old)),oldReport.status);
const rejected=[];
function snapshot(s){return {...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()};}
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snapshot(post.snapshot);
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,q);assert.deepEqual(snapshot(post.snapshot),s);rejected.push(label);
}
reject('actions before original request',()=>post.appendFieldActions60([{kind:'party',source:'P2',target:'E0'}]));
post.startField60();
const init=post.status.field60.actors;
assert.deepEqual(init.actors.map(a=>[a.slot,a.cursor.frame.spriteId,a.cursor.frame.footprintWidth,a.delayWord]),[[57,1084,3,771],[59,1063,3,771],[60,1056,3,771],[63,1056,3,771]]);
assert.deepEqual(post.state,before);
reject('duplicate activation',()=>post.startField60());
reject('invalid scheduler budget',()=>post.waitField60(4097));
post.waitField60(60);
assert.equal(post.status.field60.actors.sweeps,60);
const g=loadGrid(post.snapshot.world.entry(300)),position=slot=>offsetToTile(g,post.snapshot.world.entry(300).entities.prefixValues[slot]);
assert.deepEqual(position(57),{x:159,y:15});
assert.deepEqual(post.status.field60.actors.actors.map(a=>a.variant),[0,2,2,0]);
assert.deepEqual(post.status.field60.actors.actors.map(a=>a.cursor.frame.spriteId),[1084,1067,1060,1056]);
for(let i=0;i<10;i++)post.move(4);
const ready=run.exportCheckpoint,readyStatus=post.status,readyState=post.state,readyBattle=post.fieldBattle60;
assert.equal(ready.operations.length,3497);assert.equal(readyStatus.sceneId,300);
assert.deepEqual(readyStatus.player,{x:168,y:20,direction:4,animation:23});
assert.deepEqual(readyStatus.field60.encounter,{kind:'battle',encounterId:15,returnScript:0xdf0,special:false,sceneId:300});
assert.deepEqual(readyStatus.field60.actors.contact,{slot:57,reference:905,kind:'proximity',candidate:{x:165,y:18},lead:{x:168,y:20},pc:12,sweep:100});
assert.equal(readyStatus.field60.actors.actors[0].moves,25);
assert.equal(readyStatus.trace.at(-1).offset,0xfe6);
assert.deepEqual(readyBattle.status.enemies.map(e=>[e.entityId,e.hp,!!e.formationBack]),[[6000,33,false],[6001,26,true],[6002,26,true]]);
assert.deepEqual(readyBattle.status.party.filter(a=>a.active).map(a=>[a.entityId,a.hp,a.mp,a.actionParameter]),[[435,28,10,5],[1,31,15,5]]);
assert.deepEqual({...readyState,audio:before.audio},before);
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(ready,null,2));
reject('movement while battle suspended',()=>post.move(4));
reject('scheduler while battle suspended',()=>post.waitField60(4));
reject('invalid first actor',()=>post.appendFieldActions60([{kind:'skill',source:'P0',target:'E0',skillId:8}]));
reject('empty action journal',()=>post.appendFieldActions60([]));
post.guideRollField60();
const rolled=run.exportCheckpoint,roll=post.fieldBattle60;
assert.equal(rolled.operations.length,3498);assert.equal(roll.status.actions,5);
assert.deepEqual(roll.actions.filter(a=>a.partySkillUse).map(a=>[a.partySkillUse.skillId,a.partySkillUse.mpBefore,a.partySkillUse.mpAfter,a.result.power,a.result.amount]),[[8,10,0,15,18]]);
assert.deepEqual(roll.status.enemies.map(e=>e.hp),[1,26,26]);
assert.deepEqual(roll.status.party.filter(a=>a.active).map(a=>[a.hp,a.mp]),[[24,0],[29,15]]);
assert.equal(roll.status.rngCursor,3800);assert.equal(roll.actions.filter(a=>a.result.trace.includes('324CF protected source: halve')).length,2);
assert.deepEqual(post.state,readyState);
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(rolled,null,2));
reject('duplicate guided roll',()=>post.guideRollField60());
for(const target of ['E0','E1','E1'])post.actField60('party',target);
const stopped=run.exportCheckpoint,boundary=post.fieldBattle60,status=post.status,sc=post.snapshot;
assert.equal(stopped.operations.length,3501);assert.equal(boundary.status.actions,8);
assert.deepEqual(boundary.status.enemies.map(e=>e.hp),[0,8,26]);assert.equal(boundary.next.ready.enemy,'E1');
assert.deepEqual(boundary.actions.slice(5).map(a=>[a.source,a.target,a.result.amount]),[['P2','E0',14],['P0','E1',5],['P2','E1',13]]);
assert(!boundary.actions[6].result.trace.some(s=>s.includes('protected target')));
reject('unsupported original retreat is transactional',()=>post.actField60('enemy'));
reject('cannot substitute forced party attack for enemy',()=>post.actField60('party','E1'));
const rt=createFieldBattle(post.fieldEncounter,status.equipment,status.skillSlots,res);
replayOrdinaryPrefix(rt,status.field60.commands,items);rt.advance(10000);
const blocked=rt.actEnemy(items);assert.equal(blocked.kind,'blocked');assert.equal(blocked.blocked.actor,'E1');assert.equal(blocked.blocked.decision.kind,'retreat');
assert.equal(blocked.blocked.decision.nextCursor,3844);
assert.deepEqual(post.state,readyState);assert.equal(boundary.status.outcome,0);assert.equal(boundary.status.rngCursor,3836);
if(process.argv[6])fs.writeFileSync(process.argv[6],JSON.stringify(stopped,null,2));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(stopped),res);
assert.deepEqual(restored.exportCheckpoint,stopped);assert.deepEqual(restored.state,readyState);assert.deepEqual(restored.postBattleTwo.status,status);
assert.deepEqual(restored.postBattleTwo.fieldBattle60,boundary);assert.deepEqual(snapshot(restored.sceneSnapshot),snapshot(sc));
const restoredRoll=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(rolled),res);
assert.deepEqual(restoredRoll.exportCheckpoint,rolled);assert.deepEqual(restoredRoll.postBattleTwo.fieldBattle60,roll);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,initialActors:init,ready:{status:readyStatus,state:readyState,operations:ready.operations.length,battle:readyBattle},roll:{battle:roll,operations:rolled.operations.length,roundtrip:true},final:{status,state:readyState,battle:boundary,blocked,operations:stopped.operations.length,roundtrip:true},elapsedMs:performance.now()-t},null,2));
