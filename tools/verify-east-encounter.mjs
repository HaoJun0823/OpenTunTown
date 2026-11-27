/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-east-encounter.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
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












const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-63.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,old.state);assert.deepEqual(json(post.status),old.status);
const rejected=[],hits=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot),b=post.fieldBattle60;
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,q);
 assert.deepEqual(snap(post.snapshot),s);assert.deepEqual(post.fieldBattle60,b);rejected.push(label);
}
function compare(index){assert.deepEqual(run.exportCheckpoint,JSON.parse(fs.readFileSync(process.argv[index],'utf8')));}
assert.equal(catalog.entry(306).entities.records[36].field08,3);
assert.equal(post.snapshot.world.entry(306).entities.records[36].field08,22);
assert.equal(post.snapshot.world.entry(306).entities.records[36].field12,20);
reject('old exploration boundary remains closed',()=>post.move(4));
reject('cannot commit without original encounter',()=>post.commitEast64());
post.startEast64();
const initial=post.status.field60.actors;
assert.equal(initial.actors[0].cursor.frame.spriteId,1070);
assert.equal(initial.actors[0].cursor.frame.footprintWidth,3);
reject('duplicate activation',()=>post.startEast64());
const route=post.routeEast64;assert.equal(route.length,99);
let steps=0;for(const d of route){
 if(post.status.field60.encounter)break;
 post.move(d);steps++;
 if(post.status.trace.length)hits.push({player:post.status.player,trace:post.status.trace});
}
assert.equal(steps,95);assert.equal(post.status.field60.actors.sweeps,380);
assert.equal(post.status.field60.actors.actors[0].moves,91);
assert.deepEqual(post.status.player,{x:34,y:21,direction:4,animation:23});
assert.deepEqual(post.status.field60.actors.contact,{slot:36,reference:910,kind:'proximity',candidate:{x:31,y:19},lead:{x:34,y:21},pc:6,sweep:380});
assert.deepEqual(post.status.field60.encounter,{kind:'battle',encounterId:18,returnScript:0xdf0,special:false,sceneId:306});
assert.equal(post.status.east63.calls,1733);
compare(4);
const ready={status:post.status,state:post.state,battle:post.fieldBattle60,operations:run.exportCheckpoint.operations.length};
assert.deepEqual(ready.battle.status.enemies.map(a=>[a.entityId,a.hp,!!a.formationBack]),[[6000,35,false],[6001,35,false],[6002,35,true],[6003,35,true],[6004,35,true]]);
reject('no movement while battle suspended',()=>post.move(4));
reject('no world wait while battle suspended',()=>post.waitEast63(180));
reject('no manufacture while battle suspended',()=>post.manufacture(2,1));
reject('premature victory',()=>post.commitEast64());
post.guideWinField61();const battle=post.fieldBattle60;
assert.equal(battle.status.actions,45);assert.equal(battle.status.outcome,2);
assert.equal(battle.status.rngCursor,5052);
assert.deepEqual(battle.status.party.filter(a=>a.active).map(a=>[a.entityId,a.hp,a.mp]),[[435,28,0],[1,19,0]]);
assert.equal(battle.actions.filter(a=>a.partyItemUse?.itemId===331).length,3);
assert.deepEqual(battle.actions.filter(a=>a.stockUse?.itemId===311).map(a=>[a.source,a.stockUse.actionId,a.stockUse.before,a.stockUse.after,a.result.amount]),[['E0',25,1,0,11]]);
assert.deepEqual(post.state,ready.state);compare(5);
reject('cannot use old ORC16/17 victory commit for ORC18',()=>post.commitField62());
post.commitEast64();compare(6);
const final=post.status,state=post.state,saved=run.exportCheckpoint,world=snap(post.snapshot);
assert.equal(saved.operations.length,3816);
assert.equal(state.money,273);assert.equal(state.battle.creativePoints,40);
assert.equal(state.battle.completed.length,8);
assert.deepEqual(state.battle.slots.filter(a=>a.active).map(a=>[a.entityId,a.level,a.experience,a.hp,a.maxHp,a.mp,a.maxMp]),[[435,6,60,37,37,13,13],[1,6,60,45,45,19,19]]);
assert.deepEqual(state.inventory,[{id:323,count:1},{id:331,count:9}]);
assert.equal(final.east64Won.consumedBandages,3);
assert.deepEqual(final.east64Won.settlement.reward,{money:34,totalExperience:25,experiencePerSurvivor:12,creativePoints:5,survivors:2});
assert(final.skillSlots[4].includes(10));assert.equal(final.trace.at(-1).offset,0x11c8);
assert(final.trace.some(t=>t.offset===0x11c4&&t.opcode===0x46));assert(final.trace.some(t=>t.offset===0x11c6&&t.opcode===0x48));
assert.deepEqual(post.snapshot.world.entry(306).entities.records.slice(35,40).map(r=>r.field08),[3,3,3,3,3]);
assert.equal(final.field60.actors.actors.length,0);assert.equal(post.fieldBattle60,undefined);
reject('duplicate victory commit',()=>post.commitEast64());
reject('post battle exploration boundary',()=>post.move(4));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(saved),res);
assert.deepEqual(restored.exportCheckpoint,saved);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,final);assert.deepEqual(snap(restored.sceneSnapshot),world);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,initial,route:route.slice(0,steps),hits,ready,battle,final:{operations:saved.operations.length,status:final,state,roundtrip:true}},null,2));
