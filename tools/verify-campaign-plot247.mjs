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

for(const n of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/.test(n))){
 const id=parseInt(n[4],36);if(!chapters.has(id))chapters.set(id,new ChapterScripts(read(n)));
}
const cp=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const res={source:cp.source,catalog,grid,loadGrid:e=>loadSceneMap(maps,e).grid,wideExploration:true,baseApproach:true,baseReturn:true,baseExit:true,npcInteraction:true,discoveryInteraction:true,equipmentInteraction:true,animations,validateFrame,program:new RiceBehaviorProgram(read('MAPW.EXE')),chapters,growth:new BattleCatalog(read('ORC.EXE')).growth(),items:new ItemCatalog(read('MAPZ.EXE'))};



res.plot247=true;
const c=ContinuousCampaign.restore(JSON.stringify(cp),res),before=c.saved;
const rejected=[];
function reject(label,fn){
 assert.throws(fn,undefined,label);assert.deepEqual(c.saved,before);rejected.push(label);
}
assert(c.canPreviewPlot247);
reject('old runtime cannot open 247',()=>ContinuousCampaign.restore(JSON.stringify(cp),{...res,plot247:undefined}).beginPlot247());
reject('ordinary movement cannot commit region247',()=>c.moveDirection(4));
assert.equal(c.plot247BattleParty,undefined);
assert.deepEqual(c.baseExitRoute,[]);
let ev=c.beginPlot247(),events=[];
assert(c.conversationActive);assert.deepEqual(c.saved,before);
reject('movement during cinematic',()=>c.moveDirection(6));
reject('equipment during cinematic',()=>c.setEquipment(0,6));
reject('duplicate 247 start',()=>c.beginPlot247());
for(let j=0;j<8;j++)c.advanceConversation();
c.cancelConversation();assert.deepEqual(c.saved,before);assert(c.canPreviewPlot247);
ev=c.beginPlot247();
while(ev.kind==='dialogue'||ev.kind==='wait'){
 assert.deepEqual(c.saved,before);
 const snap=c.conversationSnapshot;
 assert.deepEqual(snap.recruitedFollower.profile,before.follower.profile);
 events.push({kind:ev.kind,text:ev.text,selector:ev.instruction?.entitySelector,pc:c.conversationTrace.at(-1).offset,
   position:snap.previewPlayerTile,temporary:snap.temporaryLead,
   dog:snap.world.entry(202).entities.prefixValues[0]});
 if(events.length>400)throw new Error('Too many events');
 ev=c.advanceConversation();
}
assert.equal(ev.kind,'battle');assert.deepEqual(ev,{kind:'battle',encounterId:2,returnScript:0x4f91,special:false,sceneId:202});
assert.equal(events.length,88);assert.equal(events.filter(e=>e.kind==='dialogue').length,13);
const preTrace=c.conversationTrace,snap=c.conversationSnapshot;
assert.equal(preTrace.length,347);assert.equal(preTrace.at(-1).offset,0x4c61);
assert.equal(preTrace.filter(t=>t.opcode===0x39).length,33);
assert.equal(preTrace.filter(t=>t.opcode===0x53).length,34);
assert.equal(preTrace.filter(t=>t.opcode===0x56).length,23);
assert.equal(preTrace.filter(t=>t.opcode===0x1e).length,71);
assert.deepEqual(snap.previewPlayerTile,{x:25,y:24});
assert.equal(snap.world.entry(202).entities.prefixValues[0],22568);
assert.equal(snap.world.entry(202).entities.records[4].field00,0);
assert.equal(snap.world.entry(202).entities.records[0].field08,2);
assert.equal(snap.world.entry(202).entities.records[0].field16,408);
assert.equal(snap.temporaryLead,undefined);
assert(snap.audioCues.some(a=>a.kind==='channel-play'&&a.id===234&&a.channel===3));
const seed=c.plot247BattleParty,battle=new BattleCatalog(read('ORC.EXE')),enc=battle.encounter(2),random=readRandomStream(read('TunTown.EXE'));
assert.equal(seed.rngCursor,before.state.battle.rngCursor);
for(const slot of [0,4]){
 const p=before.state.battle.slots[slot],q=seed.combatProfiles[slot];
 assert.deepEqual([q.hp,q.maxHp,q.mp,q.maxMp,q.actionParameter,q.effectMarker],[p.hp,p.maxHp,p.mp,p.maxMp,p.level,p.experience]);
}
assert.deepEqual(seed.equipmentSlots[0].equipment,before.follower.profile.equipment);
assert.deepEqual(seed.equipmentSlots[0].calculated,before.follower.profile.calculated);
assert.deepEqual(seed.equipmentSlots[4].equipment,before.heroEquipment);
const rt=new BattleRuntime(battle,enc,snap.world.entry(202),seed,random);
const start=rt.snapshot,actions=[];
assert.deepEqual(start.enemies.map(e=>[e.entityId,e.sceneEntityIndex,e.hp,e.attack,e.defense]),[[562,52,45,13,8],[545,53,40,10,10]]);
reject('advance dialogue during battle',()=>c.advanceConversation());
for(let i=0;i<100&&!rt.snapshot.outcome&&!rt.snapshot.blocked;i++){
 rt.advance(10000);
 if(rt.snapshot.ready.party){actions.push(rt.attackParty(rt.snapshot.enemies.find(alive).key));}
 else if(rt.snapshot.ready.enemy){const a=rt.actEnemy(res.items);actions.push(a);if(a.kind==='blocked')break;}
 rt.complete();
 assert.deepEqual(c.saved,before);
}
assert.equal(rt.snapshot.outcome,1);
const result=rt.settlement();
assert.equal(result.actions,8);assert.equal(result.reward,undefined);
assert(actions.some(a=>a.kind==='action'&&a.action.stockUse?.itemId===280));
assert.equal(result.initialCursor,168);assert.equal(result.rngCursor,308);
reject('stale request object',()=>c.resumePlot247Battle({...ev},result));
reject('wrong encounter result',()=>c.resumePlot247Battle(ev,{...result,encounterId:1}));
reject('wrong inherited RNG',()=>c.resumePlot247Battle(ev,{...result,initialCursor:0}));
reject('wrong enemy binding',()=>c.resumePlot247Battle(ev,{...result,enemyReset:result.enemyReset.slice().reverse()}));
ev=c.resumePlot247Battle(ev,result);
assert.equal(ev.kind,'wait');assert.equal(ev.ticks,1);
const lossEvents=[ev];
while(ev.kind==='dialogue'||ev.kind==='wait'){
 assert.deepEqual(c.saved,before);ev=c.advanceConversation();lossEvents.push(ev);
}
const trace=c.conversationTrace;
assert.equal(ev.kind,'stopped');assert.equal(trace.at(-1).offset,0x4faf);
assert.deepEqual(trace.slice(-8).map(t=>t.opcode),[0x14,0x2c,0x2e,0x2e,0x2e,0x2d,0x47,0x25]);
assert.deepEqual(c.saved,before);
assert(!c.state.flags.includes(506)&&!c.state.flags.includes(507));
assert(c.conversationSnapshot.audioCues.some(a=>a.kind==='channel-play'&&a.id===224&&a.channel===3));
reject('advance beyond unverified original restore',()=>c.advanceConversation());
c.cancelConversation();assert.deepEqual(c.saved,before);assert(c.canPreviewPlot247);
assert.deepEqual(ContinuousCampaign.restore(JSON.stringify(c.saved),res).saved,before);
console.log(JSON.stringify({policy:'Original V39 post-base stable source, actual adjacent plot247 entry, original cinematic VM through battle2, inherited roster projection, original enemy decisions and loss route. Restoration stops at original opcode25; no quest or combat commit.',
 source:{sceneId:before.sceneId,player:before.player,walked:before.walked,transfers:before.transfers,updates:before.updates},
 events,preTrace,trace,seed,start,actions,settlement:result,lossEvents,stop:ev,position:snap.previewPlayerTile,flags:c.state.flags,rejected,
 checkpointPreserved:true,cancelReplay:true,actualTrigger:{region:18,script:247,x:57,y:26},enemyBindings:enc.bindings.map(b=>({id:b.entityId,name:b.definition.name,hp:b.definition.hp,attack:b.definition.attack,defense:b.definition.defense})),
 sourceBattle:before.state.battle},null,2));
