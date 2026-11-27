import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {BattleRuntime,alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {initialBattleProgress,projectProgressSave} from '../.lsk-check/src/core/battle/WebBattleProgress.js';
import {readDosState} from '../.lsk-check/src/core/save/DosSave.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
import {fingerprint,makeCheckpoint,restoreCheckpoint} from '../.lsk-check/src/core/save/WebCheckpoint.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const orc=read('ORC.EXE'),sm=read('SAVE/SM0.SAV'),cat=new BattleCatalog(orc),save=readDosState(sm),stream=readRandomStream(read('TunTown.EXE'));
const items=new ItemCatalog(read('MAPZ.EXE')),scenes=new SceneCatalog(read('MAPA.EXE')),animations=new AnimationCatalog(read('MAPZ.EXE')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const source='ORC:'+fingerprint(orc)+'|RNG:'+fingerprint(stream)+'|SM:'+fingerprint(sm);
const world=new SceneWorld(scenes),seed={...createScriptState(1000),battle:initialBattleProgress(save,source)};
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const vm=new ScriptVM(chapters,{chapter:2,kind:'offset',value:0x384a},seed,{sceneChapter:1,verifiedVictoryCommit:true,
  scene:{world,entryId:78,currentEntity:34,previewPlayerId:1,playerDirection:2,animations,
    validateFrame:f=>new SpriteArchive(wsk.decode(f.spriteId)).frame(f.frameIndex)}});
const request=vm.run();assert.equal(request.kind,'battle');
const rt=new BattleRuntime(cat,cat.encounter(1),world.entry(78),projectProgressSave(save,source,seed.battle,items),stream);
for(let i=0;i<100&&!rt.snapshot.outcome&&!rt.snapshot.blocked;i++){
  rt.advance(10000);const snap=rt.snapshot;
  if(snap.ready.party)rt.attackParty(snap.enemies.find(alive).key);
  else assert.equal(rt.actEnemy(items).kind,'action');
  rt.complete();
}
const receipt=rt.settlement();assert.equal(receipt.outcome,2);assert.equal(receipt.actions,10);
assert.throws(()=>vm.resumeVerifiedVictory({...request},receipt));
assert.throws(()=>vm.resumeVerifiedVictory(request,{...receipt,initialCursor:4}));
assert.equal(vm.run(),request);
let event=vm.resumeVerifiedVictory(request,receipt);const dialogues=[];
while(event.kind==='dialogue'){dialogues.push(event.text);event=vm.advance();}
assert.equal(event.kind,'end',JSON.stringify(event));assert.equal(event.previewOnly,undefined);
const state=event.state,snap=vm.sceneSnapshot;
assert.equal(state.money,1020);assert(state.flags.includes(525));assert.equal(state.battle.creativePoints,3);
assert.equal(state.battle.rngCursor,156);assert.deepEqual(state.battle.completed,['78/1']);
assert.deepEqual(state.battle.slots.filter(s=>s.active).map(s=>[s.entityId,s.hp,s.experience,s.level]),[[435,12,2,1],[1,19,2,1]]);
assert.equal(snap.playerAnimation,23);assert.deepEqual(world.changedHeaders,[]);assert.equal(seed.money,1000);assert.equal(seed.battle.rngCursor,0);
const entry=snap.world.entry(78);assert.equal(entry.entities.records[34].field08,3);assert.equal(entry.entities.records[35].field08,3);
assert.equal(entry.entities.records[34].field16,world.entry(78).entities.records[34].field16);
assert.equal(entry.entities.records[35].field16,world.entry(78).entities.records[35].field16);
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'offset',value:0x384a},state,{sceneChapter:1,verifiedVictoryCommit:true,scene:{world:snap.world,entryId:78}}));
const cp=makeCheckpoint('test-original-MAPA',snap.world,78,{x:1,y:1,direction:2,animation:23},state);
assert.equal(cp.version,2);
const restored=restoreCheckpoint(JSON.stringify(cp),'test-original-MAPA',scenes);
assert.deepEqual(restored.state,state);
assert.throws(()=>projectProgressSave(save,'wrong-source',restored.state.battle,items));
const second=new BattleRuntime(cat,cat.encounter(141),scenes.entry(692),projectProgressSave(save,source,restored.state.battle,items),stream);
assert.equal(second.initialCursor,156);
assert.deepEqual(second.snapshot.party.filter(s=>s.active).map(s=>[s.entityId,s.hp,s.effectMarker&65535]),[[435,12,2],[1,19,2]]);
console.log(JSON.stringify({policy:'Manually bound CHNA2+384A victory, native Web subset only; no DOS save mutation or natural trigger claim',
  seed:seed.battle,receipt,dialogues,trace:vm.trace,state,scene:{id:78,header:entry.headerOffset,changedHeaders:snap.world.changedHeaders,types:[entry.entities.records[34].field08,entry.entities.records[35].field08],restoredAnimations:[entry.entities.records[34].field16,entry.entities.records[35].field16]},checkpointVersion:cp.version,
  wrongCursorRejected:true,staleRequestRejected:true,duplicateCommitRejected:true,wrongSourceRejected:true,
  secondBattle:{scene:692,encounter:141,initialCursor:second.initialCursor,party:second.snapshot.party.filter(s=>s.active).map(s=>({id:s.entityId,hp:s.hp,experience:s.effectMarker&65535}))}},null,2));
