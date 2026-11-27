import {RiceLabJourney} from '../.lsk-check/src/compat/campaign/scene/RiceLabJourney.js';
import {RicePreludeJourney} from '../.lsk-check/src/compat/campaign/scene/RicePreludeJourney.js';
import {RiceWaypointProgram} from '../.lsk-check/src/core/scene/MapWaypointBehavior.js';
import {riceIntroductionScenario} from '../.lsk-check/src/compat/campaign/scene/RiceRecruitmentScenario.js';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap,markInitialOccupancy,probeFootprint} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {ChapterScripts,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const catalog=new SceneCatalog(read('MAPA.EXE')),world=new SceneWorld(catalog),entry=world.entry(216);
const maps=new LskArchive(read('MAP/SMMAP.LSK')),grid=loadSceneMap(maps,entry).grid;
const animations=new AnimationCatalog(read('MAPZ.EXE')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const validateFrame=f=>new SpriteArchive(wsk.decode(f.spriteId)).frame(f.frameIndex);
const x=102,y=21,context=riceIntroductionScenario(catalog,grid,animations,validateFrame);
context.riceWaypoints=new RiceWaypointProgram(read('MAPW.EXE'));
const chapters=new Map([1,2,5].map(id=>[id,new ChapterScripts(read(`CHNA${id}.EXE`))]));
const seed={...createScriptState(500),flags:[],recordIds:[61],audio:{current:[...entry.musicIds,...entry.musicParameters]}};
const vm=new ScriptVM(chapters,{chapter:2,kind:'index',value:238},seed,{sceneChapter:2,scene:context,previewOnly:true});
let e=vm.run();const events=[];
for(let n=0;n<300&&['wait','dialogue'].includes(e.kind);n++){
 const snap=vm.sceneSnapshot;
 events.push({event:e,frames:snap.presentationFrames,path:snap.cinematicPaths,roster:snap.recruitedFollower,position:snap.world.entry(216).entities.prefixValues[26]});
 e=vm.advance();
}
const snap=vm.sceneSnapshot;



const travel=new RicePreludeJourney(snap,vm.snapshot,grid,animations,context.riceWaypoints,validateFrame,e=>loadSceneMap(maps,e).grid);
const journey=[];
for(let i=0;i<16;i++)journey.push(travel.advance());
const next=new ScriptVM(chapters,{chapter:2,kind:'index',value:239},travel.state,
 {sceneChapter:2,scene:travel.errandContext(),previewOnly:true});
let q=next.run();const errand=[];
for(let n=0;n<600&&['wait','dialogue'].includes(q.kind);n++){
 const ss=next.sceneSnapshot,en=ss.world.entry(216);
 errand.push({event:q,frame:ss.presentationFrames,lead:ss.temporaryLead,position:ss.previewPlayerTile,
 actors:[4,44,26].map(i=>({i,pos:en.entities.prefixValues[i],type:en.entities.records[i].field08,behavior:en.entities.records[i].field12,action:en.entities.records[i].field16})),fade:ss.paletteSubtract,scene:ss.entryId});
 q=next.advance();
}
const final=next.sceneSnapshot,after=final.world.entry(216);

assert.equal(e.kind,'end');assert.equal(e.previewOnly,true);
assert.equal(vm.trace.at(-1).chapter,5);assert.equal(vm.trace.at(-1).offset,0x68f9);
assert.deepEqual(seed.flags,[]);assert.deepEqual(seed.recordIds,[61]);
assert.deepEqual(vm.snapshot.flags,[309]);assert.deepEqual(vm.snapshot.recordIds,[71]);
assert.equal(events.length,74);
assert.equal(events.filter(e=>e.event.kind==='dialogue').length,25);
assert.equal(events.filter(e=>e.event.frame==='update').length,39);
assert.equal(events.filter(e=>e.event.frame==='draw').length,10);
assert.equal(snap.world.entry(216).entities.prefixValues[26],20948);
assert.equal(snap.world.entry(216).entities.records[26].field12,438);
assert.equal(snap.world.entry(216).entities.records[0].field00,0);
assert.deepEqual(context.riceWaypoints.waypoints,[0x50a4,0x57e8,0x5f54,0x4d24,0x5100,0x5bc0]);
assert.deepEqual(snap.cinematicCamera,{x:82,y:5,targetX:82,targetY:5,frame:39});
assert.equal(journey.length,16);
assert.deepEqual(journey.map(j=>j.lead.x),Array.from({length:16},(_,i)=>101-i));
assert(journey.slice(0,-1).every(j=>j.event===undefined));
assert.deepEqual(journey.at(-1).event.action,{kind:'script',scriptId:239});
assert.equal(journey.at(-1).event.index,16);
assert.deepEqual(travel.state.flags,[309]);assert.deepEqual(travel.state.recordIds,[71]);
assert.equal(travel.sceneSnapshot.world.entry(216).entities.prefixValues[26],20884);
assert.equal(errand.length,240);
assert.equal(errand.filter(e=>e.event.kind==='dialogue').length,23);
assert.equal(errand.filter(e=>e.event.frame==='draw').length,9);
assert.equal(errand.filter(e=>e.event.frame==='update').length,198);
assert.equal(errand.filter(e=>e.event.kind==='wait'&&!e.event.frame).length,10);
assert.deepEqual(errand.filter(e=>e.event.frame==='draw').map(e=>e.lead.position),
 [20956,21888,21884,21880,21876,21876,21876,21876,21876]);
assert.equal(next.trace.filter(t=>t.opcode===0x39).length,9);
assert.equal(next.trace.filter(t=>t.opcode===0x02).length,22);
assert.equal(context.riceWaypoints.carryTarget(439),0x5654);
assert.equal(context.riceWaypoints.carryTarget(440),0x59f4);
assert.equal(errand[69].actors[0].behavior,439);
assert.equal(errand[69].actors[1].behavior,440);
assert.equal(errand[69].actors[0].pos,21876);assert.equal(errand[69].actors[1].pos,22780);
assert.equal(errand[218].actors[0].pos,21972);assert.equal(errand[218].actors[1].pos,22876);
assert.equal(errand[218].actors[2].pos,20684);
assert.equal(errand[218].fade,63);
assert.equal(final.temporaryLead,undefined);assert.equal(final.paletteSubtract,0);
assert.deepEqual(final.previewPlayerTile,{x:22,y:20});
assert.equal(final.playerAnimation,23);assert.equal(final.presentationDelay,25);
assert.equal(after.entities.records[4].field08,3);
assert.equal(after.entities.records[44].field08,3);
assert.equal(after.entities.records[26].field08,2);
assert.equal(after.entities.records[26].field12,0);
assert.equal(after.entities.records[26].field16,229);
assert.equal(after.entities.prefixValues[26],19088);
assert.equal(after.entities.records[4].field00,0);assert.equal(after.entities.prefixValues[4],20);
assert.equal(q.kind,'end');assert.equal(q.previewOnly,true);
assert.equal(next.trace.at(-1).chapter,1);assert.equal(next.trace.at(-1).offset,0x38cd);
assert.equal(next.trace.at(-1).opcode,0x4040);
assert.equal(final.entryId,506);assert.equal(final.transitionCount,2);
assert.deepEqual(errand.map(e=>e.scene).filter((id,i,a)=>i===0||id!==a[i-1]),[216,505,506]);
assert.equal(errand.filter(e=>e.scene===505).length,3);
assert.equal(errand.filter(e=>e.scene===506).length,18);
assert.equal(errand[219].fade,0);
assert.equal(final.world.entry(505).entities.records[12].field08,3);
assert.equal(final.world.entry(505).entities.records[13].field08,3);
const dest=catalog.entry(505),ch1=new ChapterScripts(read('CHNA1.EXE'));
assert.equal(dest.headerByte14,1);assert.equal(ch1.entryOffset(198),0x31bd);
const go=inspectScript(chapters.get(5),0x734a,1)[0];assert.deepEqual(go.operands,[1010,0x474f,198]);
assert.deepEqual(next.snapshot.flags,[50,154,309,310]);assert.deepEqual(vm.snapshot.flags,[309]);
assert.deepEqual(travel.state.flags,[309]);assert.equal(snap.world.entry(216).entities.prefixValues[26],20948);
assert.equal(context.world.entry(216).entities.records[26].field12,436);
assert.equal(world.entry(216).entities.records[26].field12,436);
assert.deepEqual(context.world.changedHeaders,[]);
assert.throws(()=>travel.advance());
assert.throws(()=>new RicePreludeJourney(snap,{...vm.snapshot,flags:[]},grid,animations,context.riceWaypoints,validateFrame));
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'index',value:238},seed,{sceneChapter:2,scene:context}));
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'index',value:239},travel.state,{sceneChapter:2,scene:travel.errandContext()}));
const copy=travel.sceneSnapshot;copy.world.editHeader(58358).records[26].field08=3;
assert.equal(travel.sceneSnapshot.world.entry(216).entities.records[26].field08,0);

const lab=new RiceLabJourney(final,next.snapshot,e=>loadSceneMap(maps,e).grid,animations,validateFrame);
const walk=[];for(let i=0;i<27;i++)walk.push(lab.advance());
assert.equal(walk[19].entryId,506);assert.deepEqual(walk[19].lead,{x:2,y:20});
assert.equal(walk[20].entryId,495);assert.deepEqual(walk[20].lead,{x:114,y:15});
assert.equal(walk.at(-1).entryId,495);assert.deepEqual(walk.at(-1).lead,{x:108,y:15});
assert(walk.slice(0,-1).every(w=>w.event===undefined));
assert.deepEqual(walk.at(-1).event.action,{kind:'script',scriptId:107});
const cc=lab.corridorContext();
const gate=new ScriptVM(chapters,{chapter:1,kind:'index',value:107},lab.state,{sceneChapter:1,scene:cc,previewOnly:true});
let z=gate.run();const gateEvents=[];
for(let i=0;i<200&&['dialogue','wait'].includes(z.kind);i++){
 const ss=gate.sceneSnapshot;gateEvents.push({event:z,actor:ss.world.entry(495).entities.prefixValues[13],paths:ss.cinematicPaths});
 z=gate.advance();
}
assert.equal(z.kind,'end');assert.equal(z.previewOnly,true);
assert.equal(gate.trace.at(-1).offset,0x5815);assert.equal(gate.trace.at(-1).chapter,1);
assert.equal(gateEvents.length,25);assert.equal(gateEvents.filter(e=>e.event.kind==='dialogue').length,2);
assert.equal(gateEvents.filter(e=>e.event.frame==='update').length,23);
assert.equal(gateEvents[0].actor,7888);assert.equal(gateEvents.at(-1).actor,7976);
assert.equal(gate.sceneSnapshot.world.entry(495).entities.records[13].field12,445);
assert.deepEqual(gate.snapshot.flags,[50,141,154,309,310]);assert.deepEqual(gate.snapshot.recordIds,[71]);
assert.deepEqual(lab.state.flags,[50,154,309,310]);
assert.equal(final.world.entry(495).entities.records[13].field08,3);
assert.equal(cc.world.entry(495).entities.records[13].field08,3);
assert.throws(()=>lab.advance());
assert.throws(()=>new RiceLabJourney(final,{...next.snapshot,flags:[309,310]},e=>loadSceneMap(maps,e).grid,animations,validateFrame));
assert.throws(()=>new ScriptVM(chapters,{chapter:1,kind:'index',value:107},lab.state,{sceneChapter:1,scene:cc}));
assert.throws(()=>new ScriptVM(chapters,{chapter:1,kind:'index',value:107},{...lab.state,flags:[50,154,309,310,141]},{sceneChapter:1,scene:cc,previewOnly:true}));
console.log(JSON.stringify({policy:'Isolated original introduction from reconstructed record61, real region16 approach, original carrying and laboratory GO/ordinary map transitions, original lab exit and corridor107; no injected flags or commit.',
 events,terminal:e,trace:vm.trace,state:vm.snapshot,journey,errand,errandEnd:q,errandState:next.snapshot,errandTrace:next.trace,
 errandFinal:{position:final.previewPlayerTile,fade:final.paletteSubtract,sceneId:final.entryId,transitions:final.transitionCount,
 actors:[4,26,44].map(i=>({i,position:after.entities.prefixValues[i],record:after.entities.records[i]})),
 destination:{sceneId:dest.id,chapter:dest.headerByte14,script:198,offset:ch1.entryOffset(198)}},
 labWalk:walk,corridorEvents:gateEvents,corridorEnd:z,corridorTrace:gate.trace,corridorState:gate.snapshot,
 corridorActor:gate.sceneSnapshot.world.entry(495).entities.records[13]},null,2));
