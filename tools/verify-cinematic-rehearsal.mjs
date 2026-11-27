import {initialBattleProgress,projectProgressSave} from '../.lsk-check/src/core/battle/WebBattleProgress.js';
import {BattleRuntime,alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {projectSavedCinematicFollower} from '../.lsk-check/src/core/save/SavedCinematicFollower.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';
import {readDosPair} from '../.lsk-check/src/core/save/DosSave.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {projectSavedEncounterActors} from '../.lsk-check/src/core/save/SavedEncounterActors.js';
import {savedEncounterCursors} from '../.lsk-check/src/core/save/SavedAnimationCursors.js';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM} from '../.lsk-check/src/core/script/ScriptVM.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const original=new SceneCatalog(read('MAPA.EXE')),pair=readDosPair(read('SAVE/SM0.SAV'),read('SAVE/MA0.SAV'),original);
const animations=new AnimationCatalog(read('MAPZ.EXE')),wsk=new LskArchive(read('WSK/WSK.LSK')),maps=new LskArchive(read('MAP/SMMAP.LSK'));
const base=new SceneWorld(pair.catalog),grid=loadSceneMap(maps,base.entry(498)).grid;
const validateFrame=(sprite,frame)=>new SpriteArchive(wsk.decode(sprite)).frame(frame);
const prior=projectSavedEncounterActors(base,pair.save,grid,validateFrame),initialCursors=savedEncounterCursors(pair.save,prior,animations,validateFrame);
const follower=projectSavedCinematicFollower(pair.save,prior,grid,animations,validateFrame),world=follower.world;
initialCursors.push(follower.initialCursor);
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const context={world,entryId:498,previewPlayerId:1,playerDirection:pair.save.party[0].direction,animations,validateFrame:f=>validateFrame(f.spriteId,f.frameIndex),cinematic:{camera:pair.save.camera,bounds:{x:grid.width-40,y:grid.height-25},initialCursors,movement:{grid,leadOffset:pair.save.party[0].positionOffset}}};
const source='isolated-rehearsal-validation';
const seed={...pair.save.state,battle:initialBattleProgress(pair.save,source),flags:[...new Set([...pair.save.state.flags,315])]};

const start={chapter:2,kind:'index',value:242},options={sceneChapter:2,scene:context,previewOnly:true,verifiedVictoryRehearsal:true};
assert.throws(()=>new ScriptVM(chapters,start,seed,{...options,previewOnly:false}));
assert.throws(()=>new ScriptVM(chapters,start,seed,{...options,verifiedVictoryCommit:true}));
assert.throws(()=>new ScriptVM(chapters,start,{...seed,flags:pair.save.state.flags},options));
const vm=new ScriptVM(chapters,{chapter:2,kind:'index',value:242},seed,{sceneChapter:2,previewOnly:true,verifiedVictoryRehearsal:true,scene:context});
const events=[];let event=vm.run();
for(let i=0;i<200&&(event.kind==='wait'||event.kind==='dialogue');i++){
 const snap=vm.sceneSnapshot;
 events.push({event,frames:snap.presentationFrames,camera:snap.cinematicCamera,poses:snap.explicitFrames.map(({target,cursor})=>({target,steps:cursor.steps,sprite:cursor.frame.spriteId,frame:cursor.frame.frameIndex})),captions:snap.captions,delays:snap.animationDelays,audio:snap.audioCues,paths:snap.cinematicPaths,position:snap.world.entry(498).entities.prefixValues[0]});
 event=vm.advance();
}



assert.deepEqual(initialCursors.map(c=>[c.target,c.cursor.id,c.cursor.nextOffset-c.cursor.start,c.cursor.frame.frameIndex,c.delayWord]),[[48,268,12,0,514],[49,282,12,1,258],[0,242,12,0,3]]);
assert.equal(pair.save.state.flags.includes(315),false);
assert.equal(vm.previewOnly,true);
assert.deepEqual(event,{kind:'battle',encounterId:1,returnScript:0x3854,special:false,sceneId:498});
assert.equal(vm.trace.at(-1).offset,0x384a);
assert.equal(events.filter(e=>e.event.frame==='draw').length,14);
assert.equal(events.filter(e=>e.event.frame==='update').length,16);
assert.equal(events.filter(e=>e.event.kind==='dialogue').length,13);
assert.equal(events.filter(e=>e.event.kind==='wait'&&!e.event.frame).length,1);
const pathTrace=vm.trace.filter(t=>[0x52,0x53,0x21].includes(t.opcode));
assert.equal(pathTrace.filter(t=>t.opcode===0x52).length,2);
assert.equal(pathTrace.filter(t=>t.opcode===0x53).length,12);
assert.equal(pathTrace.filter(t=>t.opcode===0x21&&t.detail.endsWith('true')).length,2);
assert.equal(pathTrace.filter(t=>t.opcode===0x21&&t.detail.endsWith('false')).length,5);
assert.deepEqual(pathTrace.filter(t=>t.opcode===0x53).map(t=>Number(t.detail.match(/ -> (\d+)/)[1])),
  [25080,25084,25088,25092,25096,25100,25096,25092,25088,25084,25080,25076]);
const battleRequest=event,beforeBattle=vm.sceneSnapshot;
assert.equal(beforeBattle.world.entry(498).entities.prefixValues[0],25076);
assert.equal(beforeBattle.world.entry(498).entities.records[0].field00,435);
assert.equal(beforeBattle.world.entry(498).entities.records[26].field08,3);
assert.equal(prior.entry(498).entities.records[0].field00,0);
assert.equal(base.entry(498).entities.records[48].field08,3);
const cat=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE')),stream=readRandomStream(read('TunTown.EXE'));
const rt=new BattleRuntime(cat,cat.encounter(event.encounterId),beforeBattle.world.entry(event.sceneId),projectProgressSave(pair.save,source,seed.battle,items),stream);
for(let i=0;i<100&&!rt.snapshot.outcome&&!rt.snapshot.blocked;i++){
 rt.advance(10000);const snap=rt.snapshot;
 if(snap.ready.party)rt.attackParty(snap.enemies.find(alive).key);
 else assert.equal(rt.actEnemy(items).kind,'action');
 rt.complete();
}
const receipt=rt.settlement();assert.equal(receipt.outcome,2);assert.equal(receipt.actions,10);
assert.throws(()=>vm.resumeVerifiedVictory(battleRequest,receipt));
assert.throws(()=>vm.resumeBattlePreview({...battleRequest},receipt));
assert.throws(()=>vm.resumeBattlePreview(battleRequest,{...receipt,initialCursor:4}));
assert.equal(vm.event,battleRequest);
let next=vm.resumeBattlePreview(battleRequest,receipt),post=[];
for(let i=0;i<100&&(next.kind==='dialogue'||next.kind==='wait');i++){
 post.push(next);next=vm.advance();
}
assert.equal(next.kind,'end',JSON.stringify(next));assert.equal(next.previewOnly,true);
assert.equal(post.filter(e=>e.kind==='dialogue').length,3);
assert.equal(vm.snapshot.money,520);assert.equal(pair.save.state.money,500);assert.equal(seed.money,500);
assert.equal(vm.snapshot.flags.includes(525),true);
assert.equal(vm.snapshot.battle.rngCursor,156);assert.equal(vm.snapshot.battle.creativePoints,3);
assert.deepEqual(vm.snapshot.battle.completed,['498/1']);assert.equal(seed.battle.completed.length,0);
assert.deepEqual(vm.snapshot.battle.slots.filter(s=>s.active).map(s=>[s.entityId,s.hp,s.experience]),[[435,12,2],[1,19,2]]);
assert.deepEqual([48,49].map(i=>vm.sceneSnapshot.world.entry(498).entities.records[i].field08),[3,3]);
assert.equal(vm.sceneSnapshot.playerAnimation,23);assert.deepEqual(vm.sceneSnapshot.cinematicPaths,[]);
assert.equal(vm.trace.at(-1).offset,0x39d6);assert.equal(pair.save.state.flags.includes(315),false);
assert.equal(prior.entry(498).entities.records[0].field00,0);
assert.deepEqual(base.changedHeaders,[]);
const bad={...pair.save,entities:pair.save.entities.map((e,i)=>i===0?{...e,frameWord:2}:e)};
assert.throws(()=>projectSavedCinematicFollower(bad,prior,grid,animations,validateFrame));
console.log(JSON.stringify({policy:'Original saved scene498, synthetic flag315 only in isolated preview, verified straight path subset; real battle instruction and result branch, no original or Web state commit',
 initialCursors,events,request:battleRequest,pathTrace,battle:{receipt,post,terminal:next,stagedMoney:vm.snapshot.money,stagedProgress:vm.snapshot.battle,restoredEnemyTypes:[48,49].map(i=>vm.sceneSnapshot.world.entry(498).entities.records[i].field08)},trace:vm.trace,final:vm.sceneSnapshot},(k,v)=>k==='world'?undefined:v,2));
