import {MovieArchive} from '../.lsk-check/src/core/graphics/MovieArchive.js';
import {MoviePlayback} from '../.lsk-check/src/core/graphics/MoviePlayback.js';
import {buildBaseMoviePlan} from '../.lsk-check/src/core/script/BaseMoviePlan.js';
import {WaveArchive} from '../.lsk-check/src/core/resource/WaveArchive.js';
import {createHash} from 'node:crypto';
import {ContinuousCampaign} from '../.lsk-check/src/compat/campaign/save/ContinuousCampaign.js';
import {makeCheckpoint,restoreCheckpoint} from '../.lsk-check/src/core/save/WebCheckpoint.js';
import {RiceBattleJourney} from '../.lsk-check/src/compat/campaign/scene/RiceBattleJourney.js';
import {BattleRuntime,alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {RiceReturnJourney} from '../.lsk-check/src/compat/campaign/scene/RiceReturnJourney.js';
import {RiceBehaviorRehearsal} from '../.lsk-check/src/compat/campaign/scene/RiceBehaviorRehearsal.js';
import {RiceBehaviorProgram} from '../.lsk-check/src/compat/campaign/scene/MapBehavior.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {readRecruitmentDefaults,readRiceSkillSlots,projectRecruitmentSeed} from '../.lsk-check/src/core/battle/RecruitmentSeed.js';
import {composeScene} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {readSceneTriggers} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {HouseExitJourney} from '../.lsk-check/src/compat/campaign/scene/HouseExitJourney.js';
import {GhostBehaviorProgram} from '../.lsk-check/src/compat/campaign/scene/GhostFollow445.js';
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
const chapters=new Map([1,2,5,7].map(id=>[id,new ChapterScripts(read(`CHNA${id}.EXE`))]));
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

const h=new HouseExitJourney(gate.sceneSnapshot,gate.snapshot,e=>loadSceneMap(maps,e).grid,
 new GhostBehaviorProgram(read('MAPW.EXE')),animations,validateFrame,chapters);
const initialGhost=[];while(!h.status.ghostReady&&initialGhost.length<400)initialGhost.push(h.advanceGhost().ghost);
const houseWalk=[];let failure;try{while(!h.status.reached&&houseWalk.length<500)houseWalk.push(h.advance());}catch(e){failure=String(e);}


assert.equal(failure,undefined);
assert.equal(initialGhost.length,49);assert.equal(initialGhost.at(-1).cycles,1);
assert.equal(initialGhost.at(-1).position,7928);assert.equal(initialGhost.at(-1).pc,0);
assert.equal(houseWalk.length,386);assert.equal(h.status.reached,true);
assert.deepEqual(houseWalk.filter((v,i,a)=>i===0||v.entryId!==a[i-1].entryId).map(v=>[v.entryId,v.steps]),[[495,1],[485,108],[481,167],[479,227],[477,289],[202,386]]);
assert.deepEqual(h.status.passedScripts.map(r=>r.id),[721,758,136]);
assert.deepEqual(h.status.courtyardTrace.map(t=>[t.offset,t.opcode]),[[0x6a7d,12],[0x6a83,39],[0x6a87,0x4040]]);
assert.deepEqual(h.status.streetTrace.map(t=>t.id),[300,101,101,197,725,139,138,719,140]);
assert.equal(h.status.ghost.tick,157);assert.equal(h.status.ghost.cycles,2);
assert.deepEqual(h.state.flags,[50,141,154,309,310,727]);
assert.deepEqual(h.state.recordIds,[71]);assert.equal(h.state.money,500);
const returned=h.sceneSnapshot;
assert.equal(returned.entryId,202);assert.deepEqual(returned.previewPlayerTile,{x:230,y:26});
assert.equal(returned.world.entry(202).headerOffset,returned.world.entry(216).headerOffset);
assert.equal(returned.world.entry(202).entities.records[26].field16,229);
assert.equal(returned.world.entry(202).entities.prefixValues[26],19088);
assert.equal(returned.world.entry(202).entities.records[0].field00,0);
assert.equal(returned.world.entry(477).entities.records[16].field08,3);
assert.deepEqual(gate.snapshot.flags,[50,141,154,309,310]);
assert.equal(gate.sceneSnapshot.world.entry(495).entities.prefixValues[13],7976);
assert.deepEqual(context.world.changedHeaders,[]);
assert.throws(()=>h.advance());
assert.throws(()=>new HouseExitJourney(gate.sceneSnapshot,{...gate.snapshot,flags:[50,141,144,154,309,310]},
 e=>loadSceneMap(maps,e).grid,new GhostBehaviorProgram(read('MAPW.EXE')),animations,validateFrame,chapters));
const m=loadSceneMap(maps,catalog.entry(477));
assert.deepEqual([m.grid.width,m.grid.height,m.background.width,m.background.height,m.foreground.width,m.foreground.height],[120,31,43,34,285,31]);
assert.equal(m.foreground.heightFlags,0x08000000);assert.equal(m.foregroundOverlays.length,964);
assert.equal(m.scrollStepX,0);assert.equal(m.scrollStepY,2688);
const regions477=readSceneTriggers(catalog,catalog.entry(477),m.grid);
assert.equal(regions477[11].right,28);assert.equal(regions477[11].left,28);
const v={x:80*8,y:48,width:320,height:200},pixels=composeScene(m,v);
const noFore=composeScene({...m,foreground:undefined,foregroundOverlays:undefined},v);
assert(pixels.some((n,i)=>n!==noFore[i]));

for(const id of [12,14])chapters.set(id,new ChapterScripts(read(`CHNA${id.toString(36).toUpperCase()}.EXE`)));
const sm=read('SAVE/SM0.SAV'),battle=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE'));
const recruitment={profile:projectRecruitmentSeed(readRecruitmentDefaults(sm,435),battle.growth(),items),skillSlots:readRiceSkillSlots(sm)};
const streetGrid=loadSceneMap(maps,returned.world.entry(202)).grid;
const ret=new RiceReturnJourney(returned,h.state,streetGrid,recruitment,animations,validateFrame,chapters);

const returnWalk=[];
for(let i=0;i<134;i++)returnWalk.push(ret.advance());
assert.equal(ret.status.ready,true);assert.equal(ret.status.steps,134);
assert.equal(ret.status.ricePosition,19088);assert.equal(ret.status.riceSteps,21);
assert.deepEqual(ret.status.lead,{x:102,y:20});
assert.deepEqual(ret.status.trace.map(t=>t.id),[262,263,1483,1482,242,1483,359,358,731,358,359,201,200]);
assert.deepEqual(ret.state.flags,[50,141,154,309,310,1078]);assert.deepEqual(ret.state.recordIds,[71]);
assert.deepEqual(returnWalk.filter((x,i,a)=>i===0||x.trace.length!==a[i-1].trace.length).map(x=>x.trace.length),Array.from({length:14},(_,i)=>i));
assert.equal(ret.sceneSnapshot.world.entry(202).entities.records[65].field12,16);
assert.equal(ret.sceneSnapshot.world.entry(202).entities.records[65].field11,5);
assert.equal(ret.sceneSnapshot.world.entry(202).entities.records[87].field08,3);
const recruitmentContext=ret.recruitmentContext();
const join=new ScriptVM(chapters,{chapter:2,kind:'index',value:238},ret.state,{sceneChapter:2,scene:recruitmentContext,previewOnly:true});
let j=join.run(),joins=[];
for(let i=0;i<300&&['dialogue','wait'].includes(j.kind);i++){
 const ss=join.sceneSnapshot,scene=ss.world.entry(202);
 joins.push({event:j,position:scene.entities.prefixValues[26],roster:ss.recruitedFollower,phase:ss.preludePhase});j=join.advance();
}
const js=join.sceneSnapshot,roster=js.recruitedFollower;
assert.equal(j.kind,'end',JSON.stringify(j));assert.equal(j.previewOnly,true);
assert.equal(join.trace.at(-1).chapter,5);assert.equal(join.trace.at(-1).offset,0x68f9);
assert.equal(joins.length,68);
assert.equal(joins.filter(e=>e.event.kind==='dialogue').length,22);
assert.equal(joins.filter(e=>e.event.frame==='draw').length,29);
assert.equal(joins.filter(e=>e.event.frame==='update').length,15);
assert.equal(joins.filter(e=>e.event.kind==='wait'&&!e.event.frame).length,2);
assert.equal(join.trace.filter(t=>t.opcode===0x53).length,5);
assert.equal(join.trace.filter(t=>t.opcode===0x43&&t.offset===0x7082).length,1);
assert.equal(join.trace.filter(t=>t.opcode===0x21&&t.detail.endsWith('true')).length,1);
assert.deepEqual(js.previewPlayerTile,{x:102,y:20});
assert.equal(js.entryId,202);assert.equal(js.preludePhase,'return-recruitment');
assert.deepEqual(join.snapshot.flags,[50,141,154,309,310,311,315,1078]);assert.deepEqual(join.snapshot.recordIds,[62]);
assert.deepEqual(ret.state.recordIds,[71]);assert(!ret.state.flags.includes(315));
assert.equal(roster.slot,0);assert.equal(roster.sourceIndex,26);assert.equal(roster.entityId,435);
assert.equal(roster.type,17);assert.equal(roster.behavior,381);assert.equal(roster.animation,247);
assert.equal(roster.positionOffset,19108);
assert.deepEqual(roster.skillSlots,Array(10).fill(0));
assert.deepEqual([roster.profile.hp,roster.profile.mp,...roster.profile.base],[19,5,6,4,20]);
assert.equal(js.world.entry(202).entities.records[0].field00,435);
assert.equal(js.world.entry(216).entities.records[0].field00,435);
assert.equal(js.world.entry(202).entities.records[26].field08,3);
assert.deepEqual([48,49].map(i=>js.world.entry(202).entities.records[i].field08),[2,2]);
assert.equal(ret.sceneSnapshot.world.entry(202).entities.records[0].field00,0);
assert.equal(returned.world.entry(202).entities.records[26].field08,2);
assert.equal(context.world.entry(216).entities.records[0].field00,0);
assert.deepEqual(context.world.changedHeaders,[]);
assert.throws(()=>ret.advance());
assert.throws(()=>new RiceReturnJourney(returned,{...h.state,flags:h.state.flags.filter(n=>n!==309)},streetGrid,recruitment,animations,validateFrame,chapters));
assert.throws(()=>new RiceReturnJourney({...returned,previewPlayerTile:{x:102,y:20}},h.state,streetGrid,recruitment,animations,validateFrame,chapters));
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'index',value:238},ret.state,{sceneChapter:2,scene:recruitmentContext}));
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'index',value:238},{...ret.state,flags:[...ret.state.flags,315]},{sceneChapter:2,scene:recruitmentContext,previewOnly:true}));
assert.throws(()=>new ScriptVM(chapters,{chapter:2,kind:'index',value:238},ret.state,{sceneChapter:2,scene:{...recruitmentContext,previewPlayerTile:{x:102,y:21}},previewOnly:true}));
const follower=new RiceBehaviorRehearsal(js,join.snapshot,new RiceBehaviorProgram(read('MAPW.EXE')),streetGrid,animations,validateFrame);
for(let i=0;i<351;i++)follower.advance();
assert.equal(follower.status.tick,351);assert.equal(follower.status.cycles,1);assert.equal(follower.status.pc,0);
assert.equal(follower.status.positionOffset,19132);
assert.deepEqual(follower.status.lead,{x:102,y:20});
assert.equal(follower.sceneSnapshot.entryId,202);
assert.equal(follower.sceneSnapshot.world.entry(202).entities.records[0].field00,435);
assert.equal(js.world.entry(202).entities.prefixValues[0],19108);
assert.deepEqual(follower.state.flags,join.snapshot.flags);assert.deepEqual(follower.state.recordIds,[62]);


const travelBattle=new RiceBattleJourney(follower,streetGrid,animations,validateFrame,chapters);
assert.throws(()=>travelBattle.battleContext(battle.growth(),items));
const battleWalk=[];
for(let i=0;i<89;i++)battleWalk.push(travelBattle.advance());
const walkEnd=travelBattle.status;
assert.equal(walkEnd.ready,true);assert.equal(walkEnd.steps,89);
assert.equal(walkEnd.follower.tick,9326);assert.equal(walkEnd.follower.cycles,27);
assert.deepEqual(walkEnd.follower.lead,{x:185,y:26});assert.equal(walkEnd.follower.positionOffset,25060);
assert.deepEqual(walkEnd.trace.map(t=>t.id),[200,201,359,358,731,358,359,1483]);
assert.deepEqual(travelBattle.state.flags,[50,141,154,309,310,311,315,1078]);
assert.equal(js.world.entry(202).entities.prefixValues[0],19108);
assert.throws(()=>travelBattle.advance());
const bc=travelBattle.battleContext(battle.growth(),items);
assert.deepEqual(bc.input.entities.map(e=>[e.id,e.type]),[[435,17],[0,3],[0,3],[0,3],[0,3]]);
assert.deepEqual(bc.state.battle.slots.filter(s=>s.active).map(s=>[s.entityId,s.hp,s.mp,...s.base]),
 [[435,19,5,6,4,20],[1,21,5,8,6,25]]);
assert.equal(bc.input.rngCursor,0);assert.equal(bc.state.battle.completed.length,0);
const addr={chapter:2,kind:'index',value:242},opt={sceneChapter:2,scene:bc.context,previewOnly:true,verifiedVictoryRehearsal:true};
assert.throws(()=>new ScriptVM(chapters,addr,bc.state,{...opt,previewOnly:false}));
assert.throws(()=>new ScriptVM(chapters,addr,bc.state,{...opt,verifiedVictoryRehearsal:false}));
assert.throws(()=>new ScriptVM(chapters,addr,{...bc.state,flags:bc.state.flags.filter(n=>n!==315)},opt));
assert.throws(()=>makeCheckpoint('test',bc.context.world,202,{x:185,y:26,direction:6},bc.state));
const combatVM=new ScriptVM(chapters,addr,bc.state,opt);
let ev=combatVM.run(),pre=[];
for(let i=0;i<250&&['wait','dialogue'].includes(ev.kind);i++){
 const ss=combatVM.sceneSnapshot;
 pre.push({event:ev,pose:ss.previewPlayerTile,follower:ss.world.entry(202).entities.prefixValues[0]});
 ev=combatVM.advance();
}
assert.equal(pre.length,46);
assert.deepEqual(ev,{kind:'battle',encounterId:1,returnScript:0x3854,special:false,sceneId:202});
assert.equal(combatVM.trace.at(-1).offset,0x384a);
const request=ev,beforeBattle=combatVM.sceneSnapshot;
assert.equal(beforeBattle.world.entry(202).entities.prefixValues[0],25076);
assert.equal(beforeBattle.world.entry(202).entities.records[0].field08,17);
assert.equal(beforeBattle.recruitedFollower.positionOffset,25076);
assert.equal(combatVM.trace.filter(t=>t.opcode===0x53).length,16);
const rt=new BattleRuntime(battle,battle.encounter(ev.encounterId),beforeBattle.world.entry(202),bc.input,readRandomStream(read('TunTown.EXE')));
const initialization=rt.initialization,actions=[];
for(let i=0;i<100&&!rt.snapshot.outcome&&!rt.snapshot.blocked;i++){
 rt.advance(10000);
 const a=rt.snapshot.ready.party?rt.attackParty(rt.snapshot.enemies.find(alive).key):rt.actEnemy(items);
 assert.notEqual(a.kind,'blocked');
 const outcome=rt.complete();actions.push({action:a,outcome});
}
assert.equal(rt.snapshot.outcome,2);assert.equal(actions.length,11);assert.equal(rt.snapshot.ticks,603);
const receipt=rt.settlement();
assert.deepEqual(receipt.reward,{money:20,totalExperience:4,experiencePerSurvivor:2,creativePoints:3,survivors:2});
assert.equal(receipt.rngCursor,168);
assert.throws(()=>combatVM.resumeVerifiedVictory(request,receipt));
assert.throws(()=>combatVM.resumeBattlePreview({...request},receipt));
assert.throws(()=>combatVM.resumeBattlePreview(request,{...receipt,initialCursor:4}));
assert.equal(combatVM.event,request);
let post=[];ev=combatVM.resumeBattlePreview(request,receipt);
for(let i=0;i<150&&['dialogue','wait'].includes(ev.kind);i++){post.push(ev);ev=combatVM.advance();}
assert.equal(ev.kind,'end',JSON.stringify(ev));assert.equal(ev.previewOnly,true);assert.equal(post.length,3);
const finalBattle=combatVM.sceneSnapshot,finalState=combatVM.snapshot;
assert.equal(combatVM.trace.at(-1).offset,0x39d6);
assert.equal(finalBattle.entryId,202);assert.deepEqual(finalBattle.previewPlayerTile,{x:185,y:26});
assert.equal(finalState.money,520);assert.equal(finalState.battle.creativePoints,3);
assert.deepEqual(finalState.battle.completed,['202/1']);
assert.deepEqual(finalState.battle.slots.filter(s=>s.active).map(s=>[s.entityId,s.hp,s.experience]),[[435,12,2],[1,19,2]]);
assert.deepEqual(finalState.flags,[50,141,154,309,310,311,525,1077,1078]);
assert.deepEqual(finalState.recordIds,[62]);
assert.equal(finalBattle.recruitedFollower.profile.hp,12);assert.equal(finalBattle.recruitedFollower.profile.experience,2);
assert.equal(finalBattle.world.entry(202).entities.records[0].field00,435);
assert.equal(finalBattle.world.entry(202).entities.records[0].field08,17);
assert.deepEqual([48,49].map(i=>finalBattle.world.entry(202).entities.records[i].field08),[3,3]);
assert.equal(bc.state.money,500);assert.equal(bc.state.battle.slots[0].hp,19);
assert.equal(bc.state.battle.completed.length,0);
assert(!bc.state.flags.includes(525));assert.deepEqual(context.world.changedHeaders,[]);
assert.throws(()=>makeCheckpoint('test',finalBattle.world,202,{x:185,y:26,direction:6},finalState));

const res={source:'test-source',catalog,grid:streetGrid,animations,validateFrame,program:new RiceBehaviorProgram(read('MAPW.EXE')),chapters,growth:battle.growth(),items};


{


const old=ContinuousCampaign.fromVictory(finalBattle,finalState,res).saved;
const legacy={...res,loadGrid:e=>loadSceneMap(maps,e).grid,wideExploration:true};
let c=ContinuousCampaign.restore(JSON.stringify(old),legacy);
// Use precisely the V30 -> V31 -> V32 original routes that were
// previously verified, keeping the V31 area for the 16 initial steps.
const narrow={...legacy,wideExploration:undefined};
c=ContinuousCampaign.restore(JSON.stringify(old),narrow);
for(const d of [...Array(9).fill(6),2,2,2,6,6,6,0])c.moveDirection(d);
c=ContinuousCampaign.restore(JSON.stringify(c.saved),legacy);
for(const d of [...Array(16).fill(6),...Array(4).fill(4),2,2,...Array(8).fill(4),...Array(10).fill(0),...Array(5).fill(6),
 ...Array(14).fill(4),...Array(25).fill(4),...Array(9).fill(0),4])c.moveDirection(d);
const initial=c.saved;
assert.equal(initial.sceneId,205);assert.deepEqual([initial.player.x,initial.player.y],[17,23]);assert.equal(initial.walked,110);
assert(!initial.npcVersion);
for(const n of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/.test(n))){
 const id=parseInt(n[4],36);if(!chapters.has(id))chapters.set(id,new ChapterScripts(read(n)));
}
const resources={...legacy,npcInteraction:true};
c=ContinuousCampaign.restore(JSON.stringify(initial),resources);
assert.deepEqual(c.saved,initial);
assert.deepEqual(c.nearbyNpcs.map(n=>[n.entityId,n.reference,n.distance,n.supported]),[[157,227,4,true]]);
const rejections=[],conversations=[],movement=[];
function reject(label,fn){
 const before=c.saved;assert.throws(fn,undefined,label);assert.deepEqual(c.saved,before);rejections.push(label);
}
reject('out-of-range actor',()=>c.beginConversation(8));
reject('invented slot',()=>c.beginConversation(99));
const before=c.saved,first=c.beginConversation(7);
assert.equal(first.kind,'dialogue');assert(c.conversationActive);assert.deepEqual(c.saved,before);
assert.equal(c.conversationSnapshot.recruitedFollower.entityId,435);
assert.equal(c.conversationSnapshot.world.entry(205).entities.records[0].field08,3);
reject('move during transaction',()=>c.moveDirection(6));
reject('replace active NPC transaction',()=>c.beginConversation(7));
c.advanceConversation();c.cancelConversation();
assert(!c.conversationActive);assert.deepEqual(c.saved,initial);
function talk(slot,count){
 const before=c.saved,target=c.nearbyNpcs.find(n=>n.slot===slot);
 assert(target?.supported);
 let ev=c.beginConversation(slot),events=[];
 while(c.conversationActive){
   assert.deepEqual(c.saved,before);assert.deepEqual(c.state,before.state);
   assert.equal(c.conversationSnapshot.entryId,before.sceneId);
   assert.deepEqual(c.conversationSnapshot.previewPlayerTile,{x:before.player.x,y:before.player.y});
   events.push(ev.kind==='dialogue'?{kind:ev.kind,text:ev.text,speaker:ev.instruction.speaker}:ev);
   ev=c.advanceConversation();
 }
 assert.equal(events.length,count);assert.equal(ev.kind,'end');assert.equal(c.saved.npcVersion,1);
 assert.deepEqual(c.saved.state.battle,old.state.battle);assert.deepEqual(c.saved.follower.profile,old.follower.profile);
 assert.equal(c.saved.state.money,520);assert.deepEqual(c.saved.state.recordIds,[62]);
 assert.deepEqual(c.saved.player,before.player);assert.equal(c.saved.walked,before.walked);assert.equal(c.saved.updates,before.updates);
 assert.deepEqual(c.saved.pose,before.pose);assert.deepEqual(c.saved.follower,before.follower);
 conversations.push({target,events,trace:c.conversationTrace,flags:c.state.flags,
   referenceAfter:c.sceneSnapshot.world.entry(c.status.sceneId).entities.records[slot].field14});
 const save=c.saved;c=ContinuousCampaign.restore(JSON.stringify(save),resources);assert.deepEqual(c.saved,save);
}
talk(7,14);assert.equal(c.sceneSnapshot.world.entry(205).entities.records[7].field14,228);
reject('NPC extension on old consumer',()=>ContinuousCampaign.restore(JSON.stringify(c.saved),legacy));
function bad(label,mutate){reject(label,()=>{const x=c.saved;mutate(x);ContinuousCampaign.restore(JSON.stringify(x),resources);});}
bad('missing extension',x=>delete x.npcVersion);
bad('wrong extension',x=>x.npcVersion=2);
bad('invented dialogue reference',x=>x.edits.find(e=>e.header===61322).records[7].field14=229);
bad('unrelated actor mutation',x=>x.edits.find(e=>e.header===61322).records[7].field12+=1);
bad('unrelated flag',x=>x.state.flags.push(844));
bad('impossible toggle',x=>{x.state.flags.push(843);x.state.flags.sort((a,b)=>a-b);});
talk(7,6);assert(c.state.flags.includes(842));
talk(7,1);assert(c.state.flags.includes(843));
talk(7,1);assert(!c.state.flags.includes(843));
function step(d){
 const p=c.moveDirection(d),s=c.saved;assert.equal(s.npcVersion,1);
 assert.deepEqual(s.state.battle,old.state.battle);assert.equal(s.state.money,520);
 assert.equal(c.sceneSnapshot.world.entry(205).entities.records[7].field14,228);
 movement.push({scene:p.sceneId,player:p.player,flags:c.state.flags});
 c=ContinuousCampaign.restore(JSON.stringify(s),resources);assert.deepEqual(c.saved,s);
}
for(let i=0;i<5;i++)step(6);
talk(8,8);assert(c.state.flags.includes(841));talk(8,2);
for(const d of [...Array(4).fill(4),2,2,2])step(d);
assert.equal(c.status.sceneId,208);assert.equal(c.status.hiddenFollower,false);
for(const d of [...Array(4).fill(2),...Array(18).fill(6)])step(d);
talk(20,5);assert(c.state.flags.includes(730));talk(20,1);
for(const d of [...Array(9).fill(6),2,2,2,...Array(18).fill(6)])step(d);
assert.equal(c.status.sceneId,262);assert.deepEqual([c.status.player.x,c.status.player.y],[20,30]);
talk(44,2);
assert.equal(movement.length,64);assert.equal(conversations.length,9);
assert.equal(conversations.reduce((n,t)=>n+t.events.length,0),40);
assert.deepEqual(c.state.flags,[50,141,154,309,310,311,525,730,841,842,1078]);
assert.equal(c.saved.walked,174);assert.equal(c.saved.updates,53626);assert.equal(c.saved.transfers,5);

const oldNpcSave=c.saved;
const discoveryResources={...resources,discoveryInteraction:true};
c=ContinuousCampaign.restore(JSON.stringify(oldNpcSave),discoveryResources);
assert.deepEqual(c.saved,oldNpcSave);
const discoveryMoves=[],discoveryChecks=[];
function moveDiscovery(d){
 const step=c.moveDirection(d),saved=c.saved;
 assert.deepEqual(saved.state.battle,old.state.battle);assert.deepEqual(saved.state.recordIds,[62]);
 discoveryMoves.push({scene:step.sceneId,player:step.player,walked:step.walked,inventory:saved.state.inventory});
 c=ContinuousCampaign.restore(JSON.stringify(saved),discoveryResources);assert.deepEqual(c.saved,saved);
}
function rejects(label,fn){
 const before=c.saved;assert.throws(fn,undefined,label);assert.deepEqual(c.saved,before);discoveryChecks.push(label);
}
rejects('not on original discovery anchor',()=>c.beginDiscovery());
for(const d of [...Array(20).fill(4),...Array(4).fill(0),4])moveDiscovery(d);
assert.equal(c.status.sceneId,498);assert.deepEqual([c.status.player.x,c.status.player.y],[193,24]);
assert.deepEqual(c.currentDiscovery,{kind:'discovery',slot:75,entityId:0,reference:872,distance:0,name:'鐵刷子',supported:true,itemId:152});
const start=c.saved;
let ev=c.beginDiscovery();assert.equal(ev.kind,'dialogue');assert.equal(ev.text,'發現鐵刷子');
assert.deepEqual(c.saved,start);
ev=c.advanceConversation();assert.equal(ev.kind,'wait');assert.equal(ev.ticks,300);
rejects('move during discovery',()=>c.moveDirection(2));
rejects('overlapping discovery',()=>c.beginDiscovery());
c.cancelConversation();assert.deepEqual(c.saved,start);
ev=c.beginDiscovery();const found=[];
while(c.conversationActive){
 found.push(ev.kind==='dialogue'?{kind:ev.kind,text:ev.text}:ev);
 assert.deepEqual(c.saved,start);ev=c.advanceConversation();
}
assert.equal(ev.kind,'end');assert.equal(found.length,2);
assert.equal(c.saved.discoveryVersion,1);assert.deepEqual(c.state.inventory,[{id:152,count:1}]);
assert.deepEqual(c.state.recordIds,[62]);assert.equal(c.state.money,520);
assert.deepEqual(c.saved.follower,start.follower);assert.deepEqual(c.saved.pose,start.pose);
assert.equal(c.sceneSnapshot.world.entry(202).entities.records[75].field08,3);
const trace=c.conversationTrace;
assert(trace.some(t=>t.chapter===8&&t.offset===6074&&t.opcode===0x33&&t.detail==='Inventory 0 -> 152; continue'));
assert.equal(c.currentDiscovery,undefined);
rejects('repeat discovery',()=>c.beginDiscovery());
const acquired=c.saved;
rejects('older runtime without discovery scope',()=>ContinuousCampaign.restore(JSON.stringify(acquired),resources));
function malformed(label,change){
 rejects(label,()=>{const q=c.saved;change(q);ContinuousCampaign.restore(JSON.stringify(q),discoveryResources);});
}
malformed('missing extension',q=>delete q.discoveryVersion);
malformed('unknown extension',q=>q.discoveryVersion=2);
malformed('duplicated count',q=>q.state.inventory[0].count=2);
malformed('wrong item',q=>q.state.inventory[0].id=451);
malformed('missing item',q=>q.state.inventory=[]);
malformed('unhidden actor',q=>q.edits.find(e=>e.header===58358).records[75].field08=7);
malformed('other actor field changed',q=>q.edits.find(e=>e.header===58358).records[75].field14=872);
malformed('old erroneous journal placement',q=>{q.state.inventory=[];q.state.recordIds.push(152);});
c=ContinuousCampaign.restore(JSON.stringify(acquired),discoveryResources);assert.deepEqual(c.saved,acquired);
for(const d of [2,2,6,2,2,2])moveDiscovery(d);
assert.equal(c.status.sceneId,262);assert.deepEqual([c.status.player.x,c.status.player.y],[2,30]);
assert.equal(c.saved.walked,205);assert.equal(c.saved.updates,63654);assert.equal(c.saved.transfers,7);
assert.deepEqual(c.state.inventory,[{id:152,count:1}]);
assert.equal(c.sceneSnapshot.world.entry(202).entities.records[75].field08,3);
assert.equal(discoveryMoves.length,31);

const initial35=c.saved,equipmentResources={...discoveryResources,equipmentInteraction:true};
c=ContinuousCampaign.restore(JSON.stringify(initial35),equipmentResources);
assert.deepEqual(c.saved,initial35);
assert(c.equipmentAvailable);assert(!c.equipmentTutorialDone);
const checks35=[],tutorialEvents=[],moves35=[],transactions=[];
function reject35(label,fn){
 const before=c.saved;assert.throws(fn,undefined,label);assert.deepEqual(c.saved,before);checks35.push(label);
}
function reload35(){
 const save=c.saved;c=ContinuousCampaign.restore(JSON.stringify(save),equipmentResources);assert.deepEqual(c.saved,save);
}
function bad35(label,fn){
 reject35(label,()=>{const q=c.saved;fn(q);ContinuousCampaign.restore(JSON.stringify(q),equipmentResources);});
}
reject35('equip before original tutorial',()=>c.setEquipment(0,152));
let event35=c.beginEquipmentTutorial();
assert.equal(event35.kind,'dialogue');assert(event35.text.includes('★裝備'));
assert.deepEqual(event35.instruction.screenPosition,{x:16,y:12});
assert.deepEqual(event35.instruction.panelSize,{width:288,height:160});
reject35('move during tutorial',()=>c.moveDirection(4));
reject35('equip during tutorial',()=>c.setEquipment(0,152));
reject35('overlapping tutorial',()=>c.beginEquipmentTutorial());
c.advanceConversation();c.cancelConversation();assert.deepEqual(c.saved,initial35);
event35=c.beginEquipmentTutorial();
while(c.conversationActive){
 assert.deepEqual(c.saved,initial35);
 tutorialEvents.push(event35.kind==='dialogue'?{kind:event35.kind,text:event35.text,position:event35.instruction.screenPosition,size:event35.instruction.panelSize}:event35);
 event35=c.advanceConversation();
}
assert.equal(event35.kind,'end');assert.equal(tutorialEvents.length,3);
assert.deepEqual(tutorialEvents.slice(1).map(e=>e.ticks),[600,55555]);
const tutorialTrace=c.conversationTrace;
assert.deepEqual(tutorialTrace.map(t=>[t.chapter,t.offset,t.opcode]),[[5,30816,108],[5,31042,20],[5,31046,65],[5,31050,16448]]);
assert(c.state.flags.includes(46));assert(c.equipmentTutorialDone);
assert.deepEqual(c.state.inventory,[{id:152,count:1}]);assert.deepEqual(c.saved.follower.profile,initial35.follower.profile);
reload35();
reject35('tutorial already completed',()=>c.beginEquipmentTutorial());
reject35('wrong equipment category',()=>c.setEquipment(1,152));
reject35('unsupported item',()=>c.setEquipment(0,153));
reject35('unequip empty slot',()=>c.setEquipment(0,6));
function equip35(id){
 const before=c.saved,preview=c.previewEquipment(0,id);
 assert.deepEqual(c.saved,before);
 const actual=c.setEquipment(0,id);assert.deepEqual(actual,preview);
 const saved=c.saved;
 assert.deepEqual(saved.state.battle,initial35.state.battle);assert.equal(saved.state.money,520);assert.deepEqual(saved.state.recordIds,[62]);
 assert.deepEqual(saved.follower.profile.base,[6,4,20]);
 assert.equal(saved.follower.profile.hp,12);assert.equal(saved.follower.profile.mp,5);
 assert.deepEqual(saved.follower.profile.calculated,[id===152?7:6,4,20]);
 assert.deepEqual(saved.follower.profile.equipment,[id,6,6,6]);
 assert.deepEqual(saved.state.inventory,id===152?[]:[{id:152,count:1}]);
 assert.deepEqual(saved.edits,before.edits);assert.deepEqual(saved.player,before.player);
 assert.equal(saved.walked,before.walked);assert.equal(saved.updates,before.updates);
 transactions.push({scene:c.status.sceneId,id,preview:preview.after,inventory:saved.state.inventory});
 reload35();
}
equip35(152);
reject35('old runtime without equipment scope',()=>ContinuousCampaign.restore(JSON.stringify(c.saved),discoveryResources));
reject35('equipped item absent from inventory',()=>c.setEquipment(0,152));
bad35('duplicate item in bag and equipment',q=>q.state.inventory=[{id:152,count:1}]);
bad35('wrong calculated attack',q=>q.follower.profile.calculated[0]=8);
bad35('wrong base attack',q=>q.follower.profile.base[0]=7);
bad35('wrong equipment category',q=>q.follower.profile.equipment=[6,152,6,6]);
bad35('hero takes dog weapon',q=>q.heroEquipment[0]=152);
bad35('missing tutorial flag',q=>q.state.flags=q.state.flags.filter(x=>x!==46));
bad35('missing equipment extension',q=>delete q.equipmentVersion);
bad35('unknown equipment extension',q=>q.equipmentVersion=2);
bad35('unhidden original pickup',q=>q.edits.find(e=>e.header===58358).records[75].field08=7);
function move35(d){
 const before=c.saved,step=c.moveDirection(d),save=c.saved;
 assert.deepEqual(save.follower.profile,before.follower.profile);assert.deepEqual(save.state.inventory,before.state.inventory);
 assert.deepEqual(save.state.battle,initial35.state.battle);assert(save.state.flags.includes(46));
 moves35.push({scene:step.sceneId,player:step.player,hidden:step.hiddenFollower,weapon:save.follower.profile.equipment[0]});
 reload35();
}
for(const d of [4,4,...Array(25).fill(4),...Array(9).fill(0),4])move35(d);
assert.equal(c.status.sceneId,205);assert(c.status.hiddenFollower);
assert.deepEqual([c.status.player.x,c.status.player.y],[17,23]);
const beforeNpc=c.saved;let npc=c.beginConversation(7),npcEvents=[];
while(c.conversationActive){npcEvents.push(npc.kind==='dialogue'?npc.text:npc);assert.deepEqual(c.saved,beforeNpc);npc=c.advanceConversation();}
assert.equal(npc.kind,'end');assert.equal(npcEvents.length,1);assert(c.state.flags.includes(843));
assert.deepEqual(c.saved.follower.profile,beforeNpc.follower.profile);assert.deepEqual(c.state.inventory,[]);
reload35();
equip35(6);bad35('missing returned item',q=>q.state.inventory=[]);equip35(152);
for(const d of [6,2,2,2])move35(d);
assert.equal(c.status.sceneId,208);assert(!c.status.hiddenFollower);
assert.deepEqual([c.status.player.x,c.status.player.y],[167,22]);
assert.equal(moves35.length,41);assert.equal(c.saved.walked,246);assert.equal(c.saved.transfers,10);
assert.deepEqual(c.saved.follower.profile.calculated,[7,4,20]);assert.deepEqual(c.state.inventory,[]);
assert.deepEqual(c.state.battle,initial35.state.battle);

const initial36=c.saved,approachResources={...equipmentResources,baseApproach:true};
c=ContinuousCampaign.restore(JSON.stringify(initial36),approachResources);
assert.deepEqual(c.saved,initial36);
const moves36=[],edge36=[],rejections36=[],scripts36=[];
let roundTrips36=0;
function reject36(label,fn){
 const before=c.saved;assert.throws(fn,undefined,label);assert.deepEqual(c.saved,before);rejections36.push(label);
}
function stable36(before){
 const save=c.saved;
 assert.deepEqual(save.follower.profile,before.follower.profile);
 assert.deepEqual(save.state.battle,initial36.state.battle);
 assert.deepEqual(save.state.inventory,initial36.state.inventory);
 assert.deepEqual(save.state.recordIds,[62]);assert.equal(save.state.money,520);
 assert(!save.state.flags.includes(504));assert(save.state.flags.includes(525));
 assert.equal(save.follower.profile.calculated[0],7);
 scripts36.push(...c.status.lastScripts);
 c=ContinuousCampaign.restore(JSON.stringify(save),approachResources);assert.deepEqual(c.saved,save);roundTrips36++;
}
function move36(d){
 const before=c.saved,step=c.moveDirection(d);
 assert.equal(step.walked,before.walked+1);
 moves36.push({scene:step.sceneId,player:step.player,scripts:step.lastScripts});
 stable36(before);
}
function cross36(east){
 const before=c.saved,step=east?c.crossEastBoundary():c.crossWestBoundary(),steps=c.lastEdgeSteps;
 assert.equal(steps.length,east?15:13);
 assert.equal(step.walked,before.walked+steps.length);
 assert.equal(step.transfers,before.transfers+1);
 assert.deepEqual(step.lastScripts,east?[264]:[140]);
 edge36.push({from:before.sceneId,to:step.sceneId,spawn:east?[1,26]:[230,26],steps,final:step.player,scripts:step.lastScripts});
 stable36(before);
}
reject36('east transfer from wrong position',()=>c.crossEastBoundary());
reject36('west transfer from wrong position',()=>c.crossWestBoundary());
for(const d of [...Array(4).fill(2),...Array(51).fill(6)])move36(d);
assert.equal(c.status.sceneId,208);assert.deepEqual([c.status.player.x,c.status.player.y],[218,26]);
assert(c.canCrossEast);assert(c.state.flags.includes(727));
assert.equal(c.sceneSnapshot.world.entry(208).entities.records[57].field08,5);
assert.deepEqual(c.saved.captions,[{target:57,entityId:316,dx:-70,dy:18,text:'約翰的路'}]);
reject36('old V35 reader rejects expanded area',()=>ContinuousCampaign.restore(JSON.stringify(c.saved),equipmentResources));
reject36('ordinary step cannot save inside edge transfer',()=>c.moveDirection(6));
cross36(true);
assert.equal(c.status.sceneId,201);assert.deepEqual([c.status.player.x,c.status.player.y],[1,26]);
assert.equal(c.sceneSnapshot.world.entry(202).entities.records[0].field00,0);
assert.equal(c.sceneSnapshot.world.entry(201).entities.records[0].field00,435);
assert.equal(c.sceneSnapshot.world.entry(202).entities.records[57].field08,3);
assert(c.canCrossWest);
for(let i=0;i<59;i++)move36(6);
assert.deepEqual([c.status.player.x,c.status.player.y],[60,26]);
assert(!c.state.flags.includes(504));assert(c.state.flags.includes(525));
reject36('unmigrated original region197',()=>c.moveDirection(6));
function bad36(label,fn){
 reject36(label,()=>{const q=c.saved;fn(q);ContinuousCampaign.restore(JSON.stringify(q),approachResources);});
}
bad36('invented flag504',q=>q.state.flags.push(504));
bad36('erased first victory flag',q=>q.state.flags=q.state.flags.filter(x=>x!==525));
bad36('invented stable position past 197',q=>q.player.x=61);
bad36('old scope on John Road',q=>q.area='circle-road-v32');
bad36('changed original road sign behavior',q=>q.edits.find(e=>e.header===263728).records[16].field12=123);
bad36('duplicate inactive party',q=>{const active=q.edits.find(e=>e.header===263728),inactive=q.edits.find(e=>e.header===58358);inactive.records[0]={...active.records[0]};inactive.prefixValues[0]=active.prefixValues[0];});

const near197=c.saved;
assert(c.canPreviewBaseMovie);
const result=c.prepareBaseMovie();
assert.deepEqual(c.saved,near197);
assert.deepEqual(result.trigger,{sceneId:201,x:61,y:26});
assert.equal(result.approachTrace.at(-1).opcode,0x4040);
assert.deepEqual(result.plan.omittedFrames,[104,105,465,466]);
assert.equal(result.plan.frameCount,471);
assert.equal(result.plan.dialogueCount,15);
assert.equal(result.plan.nextEntry,511);
assert.equal(result.plan.nextOffset,0x3c6b);
assert(!result.plan.draftFlags.includes(525));assert(c.state.flags.includes(525));assert(!c.state.flags.includes(504));
const archiveBytes=read('MVE/V0003.LSK'),decoder=new MovieArchive(archiveBytes),movie=new MoviePlayback(result.plan,archiveBytes);
const sha=b=>createHash('sha256').update(b).digest('hex'),hashes=[],samples=[],dialogues=[],holds=[],played=[],differences=[];
let written=0;
for(let i=0;i<decoder.count;i++){
 const f=decoder.next(i);
 assert.equal(f.indices.length,64000);assert.equal(f.palette6.length,768);
 assert.equal(f.written+f.skipped,64000);assert(f.palette6.every(n=>n<=63));
 hashes.push(sha(f.indices));written+=f.written;
}
assert.equal(hashes.length,475);
const wav=new WaveArchive(read('WAV/WAV.LSK'));
const rejected=[];
function reject37(label,fn){assert.throws(fn,undefined,label);assert.deepEqual(c.saved,near197);rejected.push(label);}
reject37('wrong archive shape',()=>new MoviePlayback(result.plan,new Uint8Array(12)));
reject37('ordinary stable movement cannot commit incomplete 197',()=>c.moveDirection(6));
reject37('base preview before approach',()=>ContinuousCampaign.restore(JSON.stringify(initial36),approachResources).prepareBaseMovie());
reject37('missing victory flag',()=>buildBaseMoviePlan(chapters,{...c.state,flags:c.state.flags.filter(n=>n!==525)},catalog));
reject37('invented completion flag',()=>buildBaseMoviePlan(chapters,{...c.state,flags:[...c.state.flags,504]},catalog));
for(let i=0;i<15;i++)movie.advance();
movie.reset();assert.deepEqual(movie.status,{actions:0,totalActions:90,shown:0,total:471,frame:-1,complete:false});
const actionTrace=[];
while(!movie.status.complete){
 const e=movie.advance();assert.deepEqual(c.saved,near197);
 if(e.kind==='frame'){
   const h=sha(e.frame.indices);played.push(e.frame.index);
   if(h!==hashes[e.frame.index])differences.push(e.frame.index);
   if([0,79,172,322,474].includes(e.frame.index))actionTrace.push({kind:'frame',index:e.frame.index,offset:e.offset,sha256:h});
 }else if(e.kind==='dialogue'){dialogues.push({offset:e.offset,text:e.text,position:e.instruction.screenPosition,
   dimensions:[e.instruction.width,e.instruction.lines],delay:e.instruction.movieDelay});}
 else if(e.kind==='sound')samples.push({...e,info:wav.sample(e.id).info});
 else if(e.kind==='hold')holds.push(e);
}
assert.equal(played.length,471);
assert.deepEqual(played,Array.from({length:475},(_,i)=>i).filter(i=>![104,105,465,466].includes(i)));
assert.deepEqual(differences,[]);
assert.equal(dialogues.length,15);assert.equal(samples.length,4);assert.equal(holds.length,15);
assert.equal(movie.status.actions,90);assert(movie.status.complete);assert.equal(movie.status.frame,474);
reject37('advance after original transition boundary',()=>movie.advance());
const restored=ContinuousCampaign.restore(JSON.stringify(near197),approachResources);
assert.deepEqual(restored.saved,near197);
assert.deepEqual(restored.prepareBaseMovie(),result);

{
const baseResources={...approachResources,baseReturn:true};
c=ContinuousCampaign.restore(JSON.stringify(near197),baseResources);
const rejects38=[],mapEvents=[],poseSamples=[];
function reject38(label,fn){
 const before=c.saved;assert.throws(fn,undefined,label);assert.deepEqual(c.saved,before);rejects38.push(label);
}
reject38('incomplete movie playback',()=>c.beginBaseReturnPreview(new MoviePlayback(result.plan,archiveBytes)));
reject38('old runtime lacks base return scope',()=>restored.beginBaseReturnPreview(movie));
let baseEv=c.beginBaseReturnPreview(movie);
assert.equal(baseEv.kind,'wait');assert.equal(c.conversationSnapshot.entryId,511);
assert.deepEqual(c.conversationSnapshot.previewPlayerTile,{x:2,y:20});
assert.deepEqual(c.saved,near197);
reject38('move during base transaction',()=>c.moveDirection(6));
reject38('equipment during base transaction',()=>c.setEquipment(0,6));
reject38('overlapping base transaction',()=>c.beginBaseReturnPreview(movie));
for(let i=0;i<8;i++)c.advanceConversation();
c.cancelConversation();assert(!c.conversationActive);assert.deepEqual(c.saved,near197);
baseEv=c.beginBaseReturnPreview(movie);
while(c.conversationActive){
 assert.deepEqual(c.saved,near197);
 const q=c.conversationSnapshot;
 assert.equal(q.entryId,511);
 assert.deepEqual(q.recruitedFollower.profile,near197.follower.profile);
 mapEvents.push(baseEv.kind==='dialogue'?{kind:baseEv.kind,text:baseEv.text,selector:baseEv.instruction.entitySelector}:baseEv);
 if([0,15,24,64,98].includes(mapEvents.length-1)){
   poseSamples.push({event:mapEvents.length-1,lead:q.previewPlayerTile,temporary:q.temporaryLead,
     actors:[0,4,11,12,17].map(slot=>({slot,position:q.world.entry(511).entities.prefixValues[slot],record:q.world.entry(511).entities.records[slot]}))});
 }
 baseEv=c.advanceConversation();
}
assert.equal(baseEv.kind,'end');assert.equal(mapEvents.length,99);
assert.equal(mapEvents.filter(e=>e.kind==='dialogue').length,18);
const trace=c.conversationTrace,after=c.saved;
assert.equal(trace.length,496);assert.deepEqual(trace.at(-1),{chapter:1,offset:0x4378,opcode:0x4040,detail:'@@'});
assert.deepEqual(after.player,{x:11,y:22,direction:6,animation:23});
assert.equal(after.sceneId,511);assert.equal(after.area,'base-return-v38');
assert.equal(after.follower.positionOffset,18832);
assert.deepEqual(after.state.recordIds,[63]);assert.equal(after.state.variables[0],8);
assert.deepEqual(after.state.flags,near197.state.flags.filter(x=>x!==525).concat([42,52,157,158,504]).sort((a,b)=>a-b));
assert.deepEqual(after.state.battle,near197.state.battle);assert.deepEqual(after.follower.profile,near197.follower.profile);
assert.equal(after.walked,near197.walked+1);assert.equal(after.transfers,near197.transfers+1);
assert.equal(after.updates,near197.updates+result.draftWalkTicks);
assert.deepEqual(after.state.audio,{current:[21,0,0,0,0,255,0,0,0,0],saved:[11,0,0,0,0,1,0,0,0,0]});
const paths=trace.filter(t=>t.opcode===0x52),pathSteps=trace.filter(t=>t.opcode===0x53);
assert.equal(paths.length,3);assert.equal(pathSteps.length,61);
assert(paths[2].detail.includes('marked search 130 attempts'));
assert.equal(trace.filter(t=>t.opcode===0x39).length,10);
assert.equal(trace.filter(t=>t.opcode===0x1e).length,79);
const world=c.sceneSnapshot.world;
assert.equal(world.entry(201).entities.records[0].field00,0);
assert.equal(world.entry(511).entities.records[0].field00,435);
assert.equal(world.entry(511).entities.records[4].field00,0);
assert.equal(world.entry(511).entities.records[11].field12,445);
for(const [id,ids] of [[201,[6000,6001,6002,6003]],[202,[6000,6001,6002,6004,6007]]])
 for(const aid of ids)assert.equal(world.entry(id).entities.records.find(r=>r.field00===aid).field08,22);
c=ContinuousCampaign.restore(JSON.stringify(after),baseResources);assert.deepEqual(c.saved,after);
reject38('old reader rejects completed base area',()=>ContinuousCampaign.restore(JSON.stringify(after),approachResources));
reject38('base story cannot restart after commit',()=>c.prepareBaseMovie());
reject38('unverified free exploration after arrival',()=>c.moveDirection(6));
function bad38(label,fn){reject38(label,()=>{const q=c.saved;fn(q);ContinuousCampaign.restore(JSON.stringify(q),baseResources);});}
bad38('missing completion flag',q=>q.state.flags=q.state.flags.filter(x=>x!==504));
bad38('retained obsolete victory flag',q=>q.state.flags.push(525));
bad38('missing PDA development flag',q=>q.state.flags=q.state.flags.filter(x=>x!==52));
bad38('old journal record',q=>q.state.recordIds=[62]);
bad38('wrong base variable',q=>q.state.variables[0]=150);
bad38('wrong audio inheritance',q=>q.state.audio.current[0]=1);
bad38('unverified base lead position',q=>q.player.x=12);
bad38('changed base ghost behavior',q=>q.edits.find(x=>x.header===266174).records[11].field12=0);
bad38('unhidden departing actor',q=>q.edits.find(x=>x.header===266174).records[17].field08=0);
bad38('missing remote road activation',q=>q.edits.find(x=>x.header===263728).records[17].field08=3);
bad38('duplicate party actor on John Road',q=>{
 const active=q.edits.find(x=>x.header===266174),other=q.edits.find(x=>x.header===263728);
 other.records[0]=active.records[0];other.prefixValues[0]=active.prefixValues[0];
});
bad38('missing base header',q=>q.edits=q.edits.filter(x=>x.header!==266174));
bad38('invalid base follower pose',q=>q.follower.positionOffset+=4);
c.setEquipment(0,6);assert.deepEqual(c.saved.state.inventory,[{id:152,count:1}]);assert.equal(c.saved.follower.profile.calculated[0],6);
c=ContinuousCampaign.restore(JSON.stringify(c.saved),baseResources);
c.setEquipment(0,152);assert.deepEqual(c.saved,after);
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(c.saved,null,2));
console.log(JSON.stringify({policy:'Full original opening/V35 equipment/V36 approach -> actual V0003 playback -> original 27 TS and CHNA1 continuation -> verified @@ at 4378 -> stable V3 base arrival commit. No unverified free exploration.',
 source:{sceneId:near197.sceneId,player:near197.player,walked:near197.walked,transfers:near197.transfers,updates:near197.updates},
 movie:{status:movie.status,dialogues:dialogues.length,samples:samples.length,omitted:result.plan.omittedFrames},mapEvents,poseSamples,
 trace,paths,pathSteps:pathSteps.length,flags:after.state.flags,recordIds:after.state.recordIds,
 rejected:rejects38,rollbackAfterTS:true,oldSourceUnchanged:true,equipmentRoundtrip:true,
 final:{status:c.status,state:c.state,follower:c.saved.follower}},null,2));
}
}
