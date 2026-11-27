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







import {guideBaiMeiVictory} from '../.lsk-check/src/compat/campaign/save/BaiMeiVictory.js';
import {replayBaiMeiActions} from '../.lsk-check/src/compat/campaign/save/BaiMeiDefeat.js';
const run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
assert.deepEqual(run.exportCheckpoint,sample);assert(post.canStartRetry58);
const rejected=[];
function reject(label,fn){
 const checkpoint=run.exportCheckpoint,state=post.state,status=post.status,world=post.snapshot.world.exportEdits();
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,checkpoint);assert.deepEqual(post.state,state);
 assert.deepEqual(post.status,status);assert.deepEqual(post.snapshot.world.exportEdits(),world);rejected.push(label);
}
reject('retry victory before reaching original battle',()=>post.guideRetryVictory58());
reject('movement before explicit retry',()=>post.move(4));
post.startRetry58();reject('duplicate retry start',()=>post.startRetry58());
const quote=post.pda.products.find(q=>q.product.row===2);assert(quote.repeated);assert.equal(quote.price,0);
const prevMoney=post.state.money;reject('production exceeding original history cap',()=>post.manufacture(2,99));
post.manufacture(2,24);
assert.equal(post.state.money,prevMoney);assert.deepEqual(post.state.inventory,[{id:323,count:1},{id:331,count:24}]);
const route=post.routeToDuel56;assert.equal(route.length,33);
for(const d of route)post.move(d);
assert(post.canWinRetry58);const ready=run.exportCheckpoint,readyStatus=post.status,entering=post.state;
assert.equal(ready.operations.length,3401);assert.equal(readyStatus.sceneId,222);
assert.deepEqual(readyStatus.player,{x:67,y:26,direction:4,animation:23});
assert.deepEqual(readyStatus.duelLines,['小子，你還不死心啊？','我想可能是我\n武器還不熟，\n我們再比一次吧！']);
assert(readyStatus.trace.some(t=>t.offset===0x75d8));assert.equal(readyStatus.trace.at(-1).offset,0x767a);
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(ready,null,2));
const guide=guideBaiMeiVictory(post.previewDuel56(),res),actual=replayBaiMeiActions(post.previewDuel56(),guide.commands,res);
assert.equal(actual.settlement.outcome,2);assert.equal(actual.settlement.actions,98);
assert.deepEqual(actual.settlement.reward,{money:35,totalExperience:28,experiencePerSurvivor:14,creativePoints:10,survivors:2});
assert.deepEqual(actual.status.enemies.map(e=>e.hp),[0,0,0]);
assert.deepEqual(actual.status.party.filter(a=>a.active).map(a=>[a.hp,a.mp]),[[17,2],[16,3]]);
assert.deepEqual(actual.actions.filter(a=>a.partySkillUse).map(a=>[a.partySkillUse.skillId,a.partySkillUse.mpBefore,a.partySkillUse.mpAfter,a.result.amount]),[[11,7,2,10],[9,8,3,11]]);
reject('incomplete numeric victory',()=>post.finishRetryVictory58(guide.commands.slice(0,-1)));
const bad=structuredClone(guide.commands);bad[0].skillId=8;reject('substitute unpayable skill',()=>post.finishRetryVictory58(bad));
reject('ordinary movement during duel',()=>post.move(4));
post.finishRetryVictory58(guide.commands);
const final=run.exportCheckpoint,status=post.status,state=post.state,world=post.snapshot.world;
assert.equal(final.operations.length,3402);assert(status.duelWon);assert.equal(status.duelWon.actions,98);
assert.equal(status.duelWon.consumedBandages,24);
assert(state.flags.includes(521)&&state.flags.includes(522));
assert.deepEqual(state.recordIds,[63]);assert.equal(state.money,205);assert.equal(state.battle.creativePoints,24);assert.equal(state.battle.rngCursor,3704);
assert.deepEqual(state.inventory,[{id:323,count:1}]);
assert.deepEqual(state.battle.completed,['202/1','202/2','202/2@517','222/4']);
assert.deepEqual(state.battle.slots.filter(s=>s.active).map(s=>[s.level,s.experience,s.hp,s.mp]),[[5,32,28,10],[5,32,31,15]]);
assert.deepEqual(status.player,{x:63,y:24,direction:4,animation:23});assert.equal(status.followerOffset,30072);
assert.equal(status.trace.at(-1).offset,0x7884);
assert(status.trace.some(t=>t.offset===0x7728&&t.opcode===0x46));assert(status.trace.some(t=>t.offset===0x772a&&t.opcode===0x48));
assert(status.trace.some(t=>t.offset===0x7836&&t.opcode===0xb));
assert.deepEqual(world.entry(222).entities.records.slice(34,37).map(r=>r.field08),[3,3,3]);
const remote=[];
for(const [selector,ids] of [[600,[6001,6003,6004,6007]],[602,[6001]]]){
 const header=world.catalog.headerForSelector(selector),entry=world.catalog.entryForHeader(header),records=world.entry(entry.id).entities.records;
 for(const id of ids){const rows=records.filter(r=>r.field00===id);assert(rows.length>0);assert(rows.some(r=>r.field08===22));remote.push({selector,header,id});}
}
reject('duplicate victory',()=>post.finishRetryVictory58(guide.commands));
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(final,null,2));
console.error('VICTORY',final.operations.length,JSON.stringify(state.battle.slots.filter(s=>s.active)));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(final),res);
assert.deepEqual(restored.exportCheckpoint,final);assert.deepEqual(restored.state,state);
assert.deepEqual(restored.postBattleTwo.status,status);
assert.deepEqual(restored.sceneSnapshot.world.exportEdits(),world.exportEdits());
console.log(JSON.stringify({ready:{status:readyStatus,state:entering,operations:ready.operations.length},numeric:actual,final:{status,state,operations:final.operations.length,roundtrip:true,remote},rejected},null,2));
