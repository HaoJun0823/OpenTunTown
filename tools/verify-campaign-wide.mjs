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
const v31={...res,loadGrid:e=>loadSceneMap(maps,e).grid},v32={...v31,wideExploration:true};
let campaign=ContinuousCampaign.restore(JSON.stringify(old),v31);
for(const d of [...Array(9).fill(6),2,2,2,6,6,6,0])campaign.moveDirection(d);
const initial=campaign.saved;
assert.equal(initial.area,'circle-road-v31');assert.equal(initial.sceneId,262);
assert.deepEqual([initial.player.x,initial.player.y],[5,29]);assert.equal(initial.walked,16);
campaign=ContinuousCampaign.restore(JSON.stringify(initial),v32);assert.deepEqual(campaign.saved,initial);
const walk32=[],crossings=[],scripts32=[],rejections=[];
const totals={markedSearches:0,backtracks:0,shortcuts:0,failedPaths:0};
function step(d){
 const before=campaign.status,previous=campaign.saved;
 const step=campaign.moveDirection(d),stats=campaign.lastSearch,save=campaign.saved;
 assert.equal(save.area,'circle-road-v32');
 assert.deepEqual(save.state.battle,old.state.battle);assert.deepEqual(save.follower.profile,old.follower.profile);
 assert.deepEqual(save.follower.skillSlots,old.follower.skillSlots);assert.deepEqual(save.heroEquipment,old.heroEquipment);
 assert.equal(save.state.money,520);assert.deepEqual(save.state.recordIds,[62]);assert.equal(save.walked,previous.walked+1);
 const world=campaign.sceneSnapshot.world,entry=world.entry(step.sceneId);
 assert.equal(entry.entities.records[0].field00,435);
 assert.equal(entry.entities.records[0].field08,step.hiddenFollower?3:17);
 for(const id of [202,262,205]){
  const e=world.entry(id);if(e.headerOffset!==entry.headerOffset)assert.equal(e.entities.records[0].field00,0);
 }
 assert.equal(world.entry(202).entities.records[26].field08,3);assert.equal(world.entry(202).entities.records[48].field08,3);assert.equal(world.entry(202).entities.records[49].field08,3);
 if(step.sceneId===before.sceneId){const ds={0:[0,-1],2:[0,1],4:[-1,0],6:[1,0]}[d];assert.deepEqual([step.player.x,step.player.y],[before.player.x+ds[0],before.player.y+ds[1]]);}
 else crossings.push({from:before.sceneId,to:step.sceneId,hidden:step.hiddenFollower,spawn:step.player,scripts:step.lastScripts});
 if(step.hiddenFollower)assert.equal(save.updates,previous.updates);
 for(const k of Object.keys(totals))totals[k]+=stats[k];
 scripts32.push(...step.lastScripts);
 walk32.push({step,stats,flags:save.state.flags,captions:save.captions});
 campaign=ContinuousCampaign.restore(JSON.stringify(save),v32);assert.deepEqual(campaign.saved,save);
}
function reject(name,mutate){
 const previous=campaign.saved,bad=structuredClone(previous);mutate(bad);
 assert.throws(()=>ContinuousCampaign.restore(JSON.stringify(bad),v32),undefined,name);
 assert.deepEqual(campaign.saved,previous);rejections.push(name);
}
for(const d of [...Array(16).fill(6),...Array(4).fill(4),2,2,...Array(8).fill(4),...Array(10).fill(0),...Array(5).fill(6)])step(d);
assert.deepEqual([campaign.status.player.x,campaign.status.player.y],[14,21]);
assert(totals.markedSearches>0&&totals.backtracks>0&&totals.shortcuts>0&&totals.failedPaths>0);
const wideCircle=campaign.saved;
assert.throws(()=>ContinuousCampaign.restore(JSON.stringify(wideCircle),v31));
reject('invented reward',c=>c.state.money=540);
reject('bad follower final offset',c=>{c.follower.positionOffset+=4;c.edits.find(e=>e.header===47538).prefixValues[0]+=4});
reject('blocked/outside west range',c=>c.player.x=23);
reject('wrong compatibility area',c=>c.area='circle-road-v31');
for(let i=0;i<14;i++)step(4);
assert.equal(campaign.status.sceneId,498);assert.deepEqual([campaign.status.player.x,campaign.status.player.y],[194,28]);
for(let i=0;i<25;i++)step(4);
for(let i=0;i<9;i++)step(0);
assert.equal(campaign.status.sceneId,205);assert(campaign.status.hiddenFollower);
assert.deepEqual([campaign.status.player.x,campaign.status.player.y],[18,23]);
const house=campaign.saved;
reject('visible indoor party',c=>c.edits.find(e=>e.header===61322).records[0].field08=17);
reject('duplicate street party',c=>{const dst=c.edits.find(e=>e.header===58358),src=c.edits.find(e=>e.header===61322);dst.records[0]={...src.records[0]};dst.prefixValues[0]=src.prefixValues[0]});
reject('wrong hidden anchor',c=>{c.follower.positionOffset+=4;c.edits.find(e=>e.header===61322).prefixValues[0]+=4});
reject('missing interior edit',c=>c.edits=c.edits.filter(e=>e.header!==61322));
step(4);step(6);assert.equal(campaign.saved.updates,house.updates);
step(2);assert.equal(campaign.status.sceneId,208);assert.equal(campaign.status.hiddenFollower,false);
assert.deepEqual([campaign.status.player.x,campaign.status.player.y],[167,20]);step(2);step(2);
assert.equal(walk32.length,98);assert.equal(campaign.saved.walked,114);assert.equal(campaign.saved.updates,36226);
assert.deepEqual(crossings.map(c=>[c.from,c.to,c.hidden]),[[262,498,false],[498,205,true],[205,208,false]]);
assert(scripts32.includes(1480)&&scripts32.includes(1481)&&scripts32.includes(300)===false&&scripts32.includes(301)&&scripts32.includes(302)&&scripts32.includes(303)&&scripts32.includes(311));
assert.equal(campaign.status.transfers,4);
console.log(JSON.stringify({policy:'Full original first-victory chain -> V31 stable state -> V32 marked-search fallback and actual hidden-party interior transfer. Each adjacent step validated and JSON reconstructed; no DOS clock equivalence or arbitrary map support.',
 initial:{scene:initial.sceneId,player:initial.player,walked:initial.walked,updates:initial.updates},
 walk:walk32,crossings,scripts:scripts32,stats:totals,rejections,roundTrips:walk32.length,
 final:{status:campaign.status,state:campaign.state,follower:campaign.saved.follower},house:{scene:house.sceneId,player:house.player,hidden:house.edits.find(e=>e.header===61322).records[0].field08,updates:house.updates}},null,2));
}
