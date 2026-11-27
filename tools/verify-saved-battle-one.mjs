import {projectSavedEncounterActors} from '../.lsk-check/src/core/save/SavedEncounterActors.js';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {BattleRuntime,alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {initialBattleProgress,projectProgressSave} from '../.lsk-check/src/core/battle/WebBattleProgress.js';
import {readDosState,readDosPair} from '../.lsk-check/src/core/save/DosSave.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {readSceneTriggers,enteredTriggers} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
import {fingerprint,makeCheckpoint,restoreCheckpoint} from '../.lsk-check/src/core/save/WebCheckpoint.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const orc=read('ORC.EXE'),sm=read('SAVE/SM0.SAV'),cat=new BattleCatalog(orc),save=readDosState(sm),stream=readRandomStream(read('TunTown.EXE'));
const items=new ItemCatalog(read('MAPZ.EXE')),original=new SceneCatalog(read('MAPA.EXE')),pair=readDosPair(sm,read('SAVE/MA0.SAV'),original),scenes=pair.catalog,animations=new AnimationCatalog(read('MAPZ.EXE')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const source='ORC:'+fingerprint(orc)+'|RNG:'+fingerprint(stream)+'|SM:'+fingerprint(sm);
const maps=new LskArchive(read('MAP/SMMAP.LSK')),beforeWorld=new SceneWorld(scenes);
const world=projectSavedEncounterActors(beforeWorld,save,loadSceneMap(maps,beforeWorld.entry(498)).grid,
  (sprite,frame)=>new SpriteArchive(wsk.decode(sprite)).frame(frame)),seed={...save.state,battle:initialBattleProgress(save,source)};
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const vm=new ScriptVM(chapters,{chapter:2,kind:'offset',value:0x384a},seed,{sceneChapter:1,verifiedVictoryCommit:true,
  scene:{world,entryId:498,currentEntity:48,previewPlayerId:1,playerDirection:2,animations,
    validateFrame:f=>new SpriteArchive(wsk.decode(f.spriteId)).frame(f.frameIndex)}});
const request=vm.run();assert.equal(request.kind,'battle');
const rt=new BattleRuntime(cat,cat.encounter(1),world.entry(498),projectProgressSave(save,source,seed.battle,items),stream);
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
assert.equal(state.money,520);assert(state.flags.includes(525));assert.equal(state.battle.creativePoints,3);
assert.equal(state.battle.rngCursor,156);assert.deepEqual(state.battle.completed,['498/1']);
assert.deepEqual(state.battle.slots.filter(s=>s.active).map(s=>[s.entityId,s.hp,s.experience,s.level]),[[435,12,2,1],[1,19,2,1]]);
assert.equal(snap.playerAnimation,23);assert.deepEqual(beforeWorld.changedHeaders,[]);assert.equal(world.entry(498).entities.records[48].field08,2);assert.equal(seed.money,500);assert.equal(seed.battle.rngCursor,0);
const entry=snap.world.entry(498);assert.equal(entry.entities.records[48].field08,3);assert.equal(entry.entities.records[49].field08,3);
assert.equal(entry.entities.records[48].field16,world.entry(498).entities.records[48].field16);
assert.equal(entry.entities.records[49].field16,world.entry(498).entities.records[49].field16);
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'offset',value:0x384a},state,{sceneChapter:1,verifiedVictoryCommit:true,scene:{world:snap.world,entryId:498}}));
const cp=makeCheckpoint('test-original-MAPA',snap.world,498,{x:185,y:26,direction:2,animation:23},state);
assert.equal(cp.version,2);
const restored=restoreCheckpoint(JSON.stringify(cp),'test-original-MAPA',scenes);
assert.deepEqual(restored.state,state);
assert.throws(()=>projectProgressSave(save,'wrong-source',restored.state.battle,items));
const second=new BattleRuntime(cat,cat.encounter(141),scenes.entry(692),projectProgressSave(save,source,restored.state.battle,items),stream);
assert.equal(second.initialCursor,156);
assert.deepEqual(second.snapshot.party.filter(s=>s.active).map(s=>[s.entityId,s.hp,s.effectMarker&65535]),[[435,12,2],[1,19,2]]);

const scene=original.entry(200),grid=loadSceneMap(new LskArchive(read('MAP/SMMAP.LSK')),scene).grid;
const region=readSceneTriggers(original,scene,grid).find(x=>x.action.kind==='script'&&x.action.scriptId===242);
assert.deepEqual([region.index,region.left,region.top,region.right,region.bottom],[17,185,19,185,28]);
assert.equal(original.entry(498).headerOffset,scene.headerOffset);
assert.equal(original.headerForSelector(400),scene.headerOffset);
assert.equal(chapters.get(2).entryOffset(242),0x31de);
assert.equal(save.sceneId,498);
assert.deepEqual([save.entities[48].id,save.entities[48].type,save.entities[49].id,save.entities[49].type],[465,2,466,2]);
assert.equal(save.state.flags.includes(315),false);assert.equal(save.state.flags.includes(1077),true);
assert.equal(enteredTriggers([region],{x:184,y:26},{x:185,y:26})[0].action.scriptId,242);
const routeWorld=new SceneWorld(original),ctx={world:routeWorld,entryId:200,previewPlayerId:1,playerDirection:6,animations};
const start={chapter:2,kind:'index',value:242};
const absent=new ScriptVM(chapters,start,createScriptState(1000),{sceneChapter:2,scene:ctx});
const absentEvent=absent.run();
assert.equal(absentEvent.kind,'end',JSON.stringify(absentEvent));
assert(absent.snapshot.flags.includes(1077));assert.equal(absent.sceneSnapshot.world.entry(200).entities.records.find(r=>r.field00===314).field08,5);
const caption=absent.sceneSnapshot.captions.find(c=>c.entityId===314);
assert.equal(caption.text,'圓圈路');assert.deepEqual([caption.dx,caption.dy],[0,-18]);
const armed=new ScriptVM(chapters,start,{...createScriptState(1000),flags:[315]},{sceneChapter:2,scene:ctx});
const armedEvent=armed.run();
assert.equal(armedEvent.kind,'stopped');assert(armed.trace.some(t=>t.detail==='Flag 315 = false'));
assert.equal(armed.snapshot.flags.includes(315),false); // draft, not a committed event
assert.equal(beforeWorld.entry(498).entities.records[48].field08,3);
assert.deepEqual([48,49].map(i=>world.entry(498).entities.records[i].field08),[2,2]);
assert.deepEqual([48,49].map(i=>world.entry(498).entities.prefixValues[i]),[27000,24208]);
assert.throws(()=>projectSavedEncounterActors(beforeWorld,{...save,entities:save.entities.map((e,i)=>i===48?{...e,type:3}:e)},grid,()=>{}));
const route={sourceScene:200,saveScene:498,header:scene.headerOffset,region,chapter:2,index:242,entryOffset:0x31de,
  saveFlags:{flag315:save.state.flags.includes(315),flag1077:save.state.flags.includes(1077)},savedEnemyTypes:[save.entities[48].type,save.entities[49].type],projectedPoses:[48,49].map(i=>({index:i,offset:world.entry(498).entities.prefixValues[i],record:world.entry(498).entities.records[i]})),
  absent:{event:absentEvent,caption,trace:absent.trace},armed:{event:armedEvent,trace:armed.trace}};
console.log(JSON.stringify({policy:'Saved SM0/MA0 scene 498, manually resumed verified CHNA2+384A; native Web subset only',
  route,seed:seed.battle,receipt,dialogues,trace:vm.trace,state,scene:{id:498,header:entry.headerOffset,changedHeaders:snap.world.changedHeaders,types:[entry.entities.records[48].field08,entry.entities.records[49].field08],restoredAnimations:[entry.entities.records[48].field16,entry.entities.records[49].field16]},checkpointVersion:cp.version,
  wrongCursorRejected:true,staleRequestRejected:true,duplicateCommitRejected:true,wrongSourceRejected:true,
  secondBattle:{scene:692,encounter:141,initialCursor:second.initialCursor,party:second.snapshot.party.filter(s=>s.active).map(s=>({id:s.entityId,hp:s.hp,experience:s.effectMarker&65535}))}},null,2));
