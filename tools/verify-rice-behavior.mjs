import {RiceBehaviorProgram} from '../.lsk-check/src/compat/campaign/scene/MapBehavior.js';
import {RiceBehaviorRehearsal} from '../.lsk-check/src/compat/campaign/scene/RiceBehaviorRehearsal.js';
import {riceRecruitmentScenario} from '../.lsk-check/src/compat/campaign/scene/RiceRecruitmentScenario.js';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap,markInitialOccupancy,probeFootprint} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {readRecruitmentDefaults,readRiceSkillSlots,projectRecruitmentSeed} from '../.lsk-check/src/core/battle/RecruitmentSeed.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const catalog=new SceneCatalog(read('MAPA.EXE')),world=new SceneWorld(catalog),entry=world.entry(216);
const maps=new LskArchive(read('MAP/SMMAP.LSK')),grid=loadSceneMap(maps,entry).grid;
const animations=new AnimationCatalog(read('MAPZ.EXE')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const validateFrame=f=>new SpriteArchive(wsk.decode(f.spriteId)).frame(f.frameIndex);
const sm=read('SAVE/SM0.SAV'),battle=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE'));
const recruitment={profile:projectRecruitmentSeed(readRecruitmentDefaults(sm,435),battle.growth(),items),skillSlots:readRiceSkillSlots(sm)};
const x=102,y=21,context=riceRecruitmentScenario(catalog,grid,animations,recruitment,validateFrame);
const chapters=new Map([2,5].map(id=>[id,new ChapterScripts(read(`CHNA${id}.EXE`))]));
const seed={...createScriptState(500),flags:[309,310],recordIds:[71],audio:{current:[...entry.musicIds,...entry.musicParameters]}};
const vm=new ScriptVM(chapters,{chapter:2,kind:'index',value:238},seed,{sceneChapter:2,scene:context,previewOnly:true});
let e=vm.run();const events=[];
for(let n=0;n<300&&['wait','dialogue'].includes(e.kind);n++){
 const snap=vm.sceneSnapshot;
 events.push({event:e,frames:snap.presentationFrames,path:snap.cinematicPaths,roster:snap.recruitedFollower,position:snap.world.entry(216).entities.prefixValues[26]});
 e=vm.advance();
}
const snap=vm.sceneSnapshot;

assert.equal(e.kind,'end',JSON.stringify(e));assert.equal(e.previewOnly,true);
assert.equal(vm.trace.at(-1).chapter,5);assert.equal(vm.trace.at(-1).offset,0x68f9);
assert.equal(events.length,92);assert.equal(events.filter(e=>e.event.kind==='dialogue').length,22);
assert.equal(events.filter(e=>e.event.frame==='draw').length,29);
assert.equal(events.filter(e=>e.event.frame==='update').length,39);
assert.equal(events.filter(e=>e.event.kind==='wait'&&!e.event.frame).length,2);
assert.equal(vm.trace.filter(t=>t.opcode===0x53).length,13);
assert.equal(vm.trace.filter(t=>t.opcode===0x21&&t.detail.endsWith('true')).length,1);
assert.equal(seed.flags.includes(315),false);assert.deepEqual(vm.snapshot.flags,[309,310,311,315]);
assert.deepEqual(vm.snapshot.recordIds,[62]);assert.deepEqual(seed.recordIds,[71]);
const roster=snap.recruitedFollower;
assert.equal(roster.slot,0);assert.equal(roster.sourceIndex,26);assert.equal(roster.entityId,435);
assert.equal(roster.type,17);assert.equal(roster.behavior,381);assert.equal(roster.animation,247);
assert.equal(roster.positionOffset,20044);
assert.deepEqual(roster.skillSlots,Array(10).fill(0));
assert.deepEqual([roster.profile.hp,roster.profile.mp,...roster.profile.base],[19,5,6,4,20]);
assert.equal(snap.world.entry(216).entities.records[0].field00,435);
assert.equal(snap.world.entry(216).entities.records[26].field08,3);
assert.deepEqual([48,49].map(i=>snap.world.entry(216).entities.records[i].field08),[2,2]);
assert.equal(context.world.entry(216).entities.records[0].field00,0);
assert.equal(context.world.entry(216).entities.records[26].field08,0);
assert.deepEqual(context.world.changedHeaders,[]);
assert.equal(world.entry(216).entities.records[48].field08,3);
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'index',value:238},seed,{sceneChapter:2,scene:context}));
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'index',value:238},{...seed,flags:[309,310,315]},{sceneChapter:2,scene:context,previewOnly:true}));
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'index',value:238},{...seed,flags:[309,310,311]},{sceneChapter:2,scene:context,previewOnly:true}));
const skillCopy=roster.skillSlots;skillCopy[0]=9;assert.equal(vm.sceneSnapshot.recruitedFollower.skillSlots[0],0);skillCopy[0]=0;

const program=new RiceBehaviorProgram(read('MAPW.EXE')),run=new RiceBehaviorRehearsal(snap,vm.snapshot,program,grid,animations,validateFrame);

const timeline=[];for(let i=0;i<1800&&run.status.cycles<1;i++)timeline.push(run.advance());
const moved=new RiceBehaviorRehearsal(snap,vm.snapshot,program,grid,animations,validateFrame);
moved.moveLead(1);
const changed=[];for(let i=0;i<1800&&moved.status.cycles<1;i++)changed.push(moved.advance());

assert.equal(program.instructions.length,90);
assert.deepEqual(program.instructions.filter(c=>c.opcode===19).map(c=>c.displacement),[60,-36,16,-8,-16,-20,20,-16]);
assert.equal(run.status.cycles,1);assert.equal(run.status.pc,0);assert.equal(run.status.tick,351);
assert.equal(moved.status.cycles,1);assert.equal(moved.status.tick,353);
assert.equal(run.status.positionOffset,20068);assert.equal(moved.status.positionOffset,20072);
assert.equal(timeline[0].delayWord,514); // first eligible update reloads AH before 0B
assert.equal(timeline[0].animation,242);assert.equal(timeline[0].pc,10);
assert.deepEqual(timeline.filter(x=>x.last.startsWith('13')).map(x=>x.path.target),[20144,20048,20100,20076,20068,20064,20104,20068]);
assert.deepEqual(changed.filter(x=>x.last.startsWith('13')).map(x=>x.path.target),[20148,20052,20104,20080,20072,20068,20108,20072]);
assert.equal(timeline.filter(x=>x.last.includes('terminator releases')).length,8);
assert.deepEqual(run.state.flags,[309,310,311,315]);assert.deepEqual(run.state.recordIds,[62]);
assert.equal(run.sceneSnapshot.recruitedFollower.profile.hp,19);
assert.equal(run.sceneSnapshot.world.entry(216).entities.records[26].field08,3);
assert.equal(snap.world.entry(216).entities.prefixValues[0],20044);
assert.equal(context.world.entry(216).entities.records[0].field00,0);
assert.equal(seed.flags.includes(315),false);
assert.throws(()=>moved.moveLead(-1)); // entering original region15 is refused
assert.throws(()=>new RiceBehaviorRehearsal(snap,{...vm.snapshot,flags:[309,310,311]},program,grid,animations,validateFrame));
const isolated=run.sceneSnapshot;isolated.world.editHeader(58358).records[0].field08=3;
assert.equal(run.sceneSnapshot.world.entry(216).entities.records[0].field08,17);
const copy=run.state;copy.flags.length=0;assert(run.state.flags.includes(315));
console.log(JSON.stringify({policy:'Original MAPW behavior381 on the actual completed recruitment rehearsal, scoped manual updates and straight paths, no new persistent game state',
 program:program.instructions,initial:roster,final:run.status,state:run.state,timeline,moved:{final:moved.status,timeline:changed}},null,2));
