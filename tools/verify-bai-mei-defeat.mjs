/** Reproduce batch57 with your own CHS files and batch56 duel-ready V4 sample.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-bai-mei-defeat.mjs <CHS/TunTown> <duel-ready-56.json> [defeat-draft-57.json] [recovered-57.json]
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






import {guideBaiMeiDefeat,replayBaiMeiActions} from '../.lsk-check/src/compat/campaign/save/BaiMeiDefeat.js';
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);assert(post.canDefeatDuel57);
const entering=post.state,ready=post.status,rejected=[];
const enemyEntry=structuredClone(post.snapshot.world.entry(222).entities.records.slice(34,37));
function reject(label,fn){
 const checkpoint=run.exportCheckpoint,state=post.state,status=post.status,world=post.snapshot.world.exportEdits();
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,checkpoint);assert.deepEqual(post.state,state);
 assert.deepEqual(post.status,status);assert.deepEqual(post.snapshot.world.exportEdits(),world);rejected.push(label);
}
const guide=guideBaiMeiDefeat(post.previewDuel56(),res);
const actual=replayBaiMeiActions(post.previewDuel56(),guide.commands,res);
assert.equal(actual.settlement.outcome,1);assert.equal(actual.settlement.actions,35);
assert.deepEqual(actual.status.enemies.map(e=>e.hp),[27,60,0]);assert.equal(actual.status.rngCursor,2480);
assert.deepEqual(actual.settlement.inventoryAfter,[{id:323,count:1}]);
const meteors=actual.actions.filter(a=>a.stockUse?.itemId===23);
assert.equal(meteors.length,2);
assert.deepEqual(meteors.map(a=>a.areaHits.map(h=>[h.target,h.result.amount])),[[['P0',7],['P2',9]],[['P0',11],['P2',7]]]);
assert(meteors.every(a=>a.target==='ABCD'&&a.targetDraw===undefined));
reject('empty journal',()=>post.finishDuelDefeat57([]));
reject('truncated journal',()=>post.finishDuelDefeat57(guide.commands.slice(0,-1)));
const bad=structuredClone(guide.commands);bad[0].source='P4';
reject('changed actor',()=>post.finishDuelDefeat57(bad));
reject('recovery without actual defeat',()=>post.recoverDuel57());
post.finishDuelDefeat57(guide.commands);const loss=post.status,lossCheckpoint=run.exportCheckpoint;
assert.equal(lossCheckpoint.operations.length,3352);assert.deepEqual(post.state,entering);
assert(loss.duelLoss.flags.includes(522));assert(!post.state.flags.includes(522));
assert.deepEqual(loss.duelLoss.slots.filter(s=>s.active).map(s=>s.hp),[0,0]);
assert.deepEqual(loss.duelLoss.leadTile,{x:98,y:24});assert.deepEqual(loss.duelLoss.retreatTile,{x:98,y:25});
assert.equal(loss.duelLoss.pathSweeps,41);assert.equal(loss.duelLoss.consumedBandages,6);
assert.equal(loss.trace.at(-1).offset,0x7932);
assert(loss.trace.some(t=>t.offset===0x7914&&t.opcode===0x25));
assert(loss.trace.some(t=>t.offset===0x792c&&t.opcode===0x0b));
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(lossCheckpoint,null,2));
reject('duplicate result',()=>post.finishDuelDefeat57(guide.commands));
reject('commit zero HP',()=>post.recoverDuel57());
reject('ordinary movement during recovery',()=>post.move(4));
let pulseCount=0;while(post.canPulseDuel57&&pulseCount<30){post.pulseDuel57();pulseCount++;}
assert.equal(pulseCount,13);assert.equal(post.status.duelLoss.clockCalls,2340);
assert.deepEqual(post.state,entering);
assert(post.canRecoverDuel57);post.recoverDuel57();
const end=post.state,finalStatus=post.status,final=run.exportCheckpoint;
assert.equal(final.operations.length,3366);assert(end.flags.includes(522)&&!end.flags.includes(521));
assert.deepEqual(end.battle.completed,entering.battle.completed);assert.equal(end.money,170);
assert.equal(end.battle.creativePoints,14);assert.equal(end.battle.rngCursor,2480);
assert.deepEqual(end.inventory,[{id:323,count:1}]);assert.deepEqual(end.recordIds,[68]);
assert.deepEqual(end.battle.slots.filter(s=>s.active).map(s=>[s.hp,s.mp,s.level,s.experience]),[[23,7,3,18],[25,8,3,18]]);
assert.deepEqual(finalStatus.player,{x:98,y:24,direction:4,animation:23});
assert.equal(finalStatus.followerOffset,31508);assert(finalStatus.duelLoss.recovered);
assert.deepEqual(post.snapshot.world.entry(222).entities.records.slice(34,37),enemyEntry);
assert.deepEqual(enemyEntry.map(r=>[r.field00,r.field08]),[[562,0],[558,2],[545,2]]);
reject('duplicate recovery commit',()=>post.recoverDuel57());
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(final,null,2));
console.error('RECOVERED',final.operations.length,JSON.stringify(finalStatus.player),JSON.stringify(end.battle.slots.filter(s=>s.active)));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(final),res);
assert.deepEqual(restored.exportCheckpoint,final);
assert.deepEqual(restored.state,end);assert.deepEqual(restored.postBattleTwo.status,finalStatus);
assert.deepEqual(restored.sceneSnapshot.world.exportEdits(),run.sceneSnapshot.world.exportEdits());
console.log(JSON.stringify({entering:{status:ready,state:entering,operations:sample.operations.length},numeric:{actions:actual.actions,settlement:actual.settlement,status:actual.status},loss:{status:loss,operations:lossCheckpoint.operations.length},final:{state:end,status:finalStatus,operations:final.operations.length,roundtrip:true},rejected},null,2));
