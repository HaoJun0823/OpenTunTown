import {stepBattleTwoTactics} from '../.lsk-check/src/compat/campaign/battle/BattleTwoTactics.js';
import {replayBattleTwoCommands} from '../.lsk-check/src/compat/campaign/save/RecoveryBranchCheckpoint.js';
import {calculateEquipment} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {projectGrowth} from '../.lsk-check/src/core/battle/GrowthCatalog.js';
import {readEmptyHeroSkillSlots} from '../.lsk-check/src/core/battle/RecruitmentSeed.js';
import {beginBattleTwoVictoryStory} from '../.lsk-check/src/compat/campaign/save/BattleTwoVictoryStory.js';
import {projectBattleTwoVictory,forecastBattleTwoVictory} from '../.lsk-check/src/compat/campaign/save/BattleTwoVictory.js';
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




import {PdaDevelopmentCatalog,newDevelopment} from '../.lsk-check/src/core/item/PdaDevelopment.js';
import {PdaCombinationCatalog} from '../.lsk-check/src/core/item/PdaCombination.js';
import {readWorldRecoveryClock,tickWorldRecovery} from '../.lsk-check/src/core/time/WorldRecoveryClock.js';
import {planOrdinaryDefeat} from '../.lsk-check/src/compat/campaign/save/DefeatRestorePlan.js';
res.development=new PdaDevelopmentCatalog(read('TunTown.EXE'),res.items);
res.combination=new PdaCombinationCatalog(read('MAPZ.EXE'),res.items);
res.plot247=true;res.randomStream=readRandomStream(read('TunTown.EXE'));res.battleCatalog=new BattleCatalog(read("ORC.EXE"));
const dev=res.development,comb=res.combination;
assert.equal(dev.products().length,96);assert.equal(dev.thresholds().flat().length,72);
assert.equal(comb.rawRows.length,1072);assert.equal(comb.uniqueCount,520);assert.equal(comb.conflictingRows,37);
const recipes=comb.recipes();
for(const r of recipes)assert.deepEqual(comb.match(r.first,r.second),comb.match(r.second,r.first));
let combinationTests=0;
for(const r of recipes.filter(x=>x.selectable)){
 const bag=r.first===r.second?[{id:r.first,count:2}]:[{id:r.first,count:1},{id:r.second,count:1}];
 const before=structuredClone(bag);
 const got=comb.combine(bag,r.first,r.second,Math.max(1,r.requiredLevel));
 assert.deepEqual(got.inventory,[{id:r.result,count:1}]);assert.deepEqual(bag,before);
 if(r.requiredLevel>1)assert.throws(()=>comb.combine(bag,r.first,r.second,r.requiredLevel-1));
 combinationTests++;
}
let developmentTests=0;
for(let group=0;group<12;group++){
 let state=newDevelopment(),points=dev.thresholds()[group].reduce((a,b)=>a+b,0);
 for(const amount of dev.thresholds()[group]){
  const a=dev.allocate(state,points,group,amount);state=a.development;points=a.creativePoints;developmentTests++;
 }
 assert.equal(state.groups[group].stage,6);assert.equal(points,0);assert.throws(()=>dev.allocate(state,1,group,1));
}
let firstProductTests=0,repeatProductTests=0;
for(const p of dev.products()){
 let state=newDevelopment(),points=65535;
 for(const amount of dev.thresholds()[p.group].slice(0,p.stage)){
   const x=dev.allocate(state,points,p.group,amount);state=x.development;points=x.creativePoints;
 }
 const counts=new Map();for(const m of p.materials)counts.set(m.id,(counts.get(m.id)??0)+m.count);
 const bag=[...counts].map(([id,count])=>({id,count}));
 const out=dev.manufactureFirst(state,bag,p.price,p.row);
 assert.equal(out.money,0);assert.deepEqual(out.inventory,[{id:p.id,count:1}]);assert.deepEqual(out.development.produced,[p.row]);
 assert.throws(()=>dev.manufactureFirst(out.development,out.inventory,99999,p.row));firstProductTests++;
 const quote=dev.quote(out.development,p.row),price=p.priceRaw&0x8000?0:p.price;
 assert.equal(quote.price,price);assert.deepEqual(quote.materials,[]);
 const repeat=dev.manufacture(out.development,out.inventory,price,p.row,1);
 assert.equal(repeat.money,0);assert.deepEqual(repeat.inventory,[{id:p.id,count:2}]);
 assert.deepEqual(repeat.development.repeats,[{row:p.row,count:1}]);repeatProductTests++;

}
const c=ContinuousCampaign.restore(JSON.stringify(cp),res),old=c.saved;
assert.deepEqual(old,cp);
const rejections=[];
function reject(label,fn){const before=c.saved;assert.throws(fn,undefined,label);assert.deepEqual(c.saved,before);rejections.push(label);}
reject('allocate before tutorial',()=>c.allocatePda(0));
reject('manufacture before tutorial',()=>c.manufacturePda(0));
c.beginPdaTutorial(53);c.cancelConversation();assert.deepEqual(c.saved,old);
const traces=[];
for(const flag of [53,54]){
 if(flag===54){c.allocatePda(0,1);assert.equal(c.state.battle.creativePoints,2);}
 let ev=c.beginPdaTutorial(flag);while(ev.kind!=='end'){assert.ok(['dialogue','wait'].includes(ev.kind));ev=c.advanceConversation();}
 traces.push(c.conversationTrace);
 assert(c.state.flags.includes(flag));
}
reject('repeat tutorial',()=>c.beginPdaTutorial(53));
reject('overallocate',()=>c.allocatePda(0,3));
reject('unsupported product',()=>c.manufacturePda(18));
for(const row of [0,1,2])c.manufacturePda(row);
reject('invalid production quantity',()=>c.manufacturePda(0,0));
c.equipHero(0,151);c.equipHero(1,218);
const prepared=c.saved;
if(process.argv[4])assert.deepEqual(prepared,JSON.parse(fs.readFileSync(process.argv[4],'utf8')));
assert.equal(c.state.money,130);assert.deepEqual(c.state.inventory,[{id:331,count:1}]);
assert.deepEqual(c.pdaOverview.heroStats.stats,[9,8,25]);assert.equal(c.pdaOverview.heroStats.actionId,13);
assert.deepEqual(ContinuousCampaign.restore(JSON.stringify(prepared),res).saved,prepared);
for(const [label,mutate] of [
 ['forged points',d=>d.state.battle.creativePoints++],['forged money',d=>d.state.money++],
 ['forged item',d=>d.state.inventory.push({id:269,count:1})],['forged produced row',d=>d.pda.produced.push(18)],
 ['forged equipment',d=>d.heroEquipment[0]=150],['forged tutorial',d=>d.state.flags=d.state.flags.filter(x=>x!==54)]
])reject(label,()=>{const d=structuredClone(prepared);mutate(d);ContinuousCampaign.restore(JSON.stringify(d),res);});
const walked=ContinuousCampaign.restore(JSON.stringify(prepared),res);
walked.moveDirection(6);assert.deepEqual(walked.saved.pda,prepared.pda);assert.deepEqual(walked.saved.heroEquipment,prepared.heroEquipment);
assert.deepEqual(ContinuousCampaign.restore(JSON.stringify(walked.saved),res).saved,walked.saved);
// Batch48: actual repeat manufacturing, original command replay and level1 victory.
const prep48=ContinuousCampaign.restore(JSON.stringify(prepared),res);
const q48=dev.quote(prep48.saved.pda,2);
assert.equal(q48.repeated,true);assert.equal(q48.price,0);assert.deepEqual(q48.materials,[]);
for(let i=0;i<4;i++)prep48.manufacturePda(2,10);
const prepared48=prep48.saved;
assert.deepEqual(prepared48.state.inventory,[{id:331,count:41}]);assert.equal(prepared48.state.money,130);
assert.deepEqual(prepared48.pda.repeats,[{row:2,count:40}]);
assert.deepEqual(ContinuousCampaign.restore(JSON.stringify(prepared48),res).saved,prepared48);
assert.deepEqual(prepared48.state.battle,prepared.state.battle);
if(process.argv[6])fs.writeFileSync(process.argv[6],JSON.stringify(prepared48,null,2));
const repeatsRejected48=[];
for(const [name,mutate] of [
 ['forged stack',d=>d.state.inventory[0].count++],['forged repeat',d=>d.pda.repeats[0].count++],
 ['duplicate repeat',d=>d.pda.repeats.push({row:2,count:1})],
 ['unsupported repeat',d=>d.pda.repeats=[{row:18,count:1}]],
 ['forged money',d=>d.state.money++]
]){
 const bad=structuredClone(prepared48);mutate(bad);assert.throws(()=>ContinuousCampaign.restore(JSON.stringify(bad),res));repeatsRejected48.push(name);
}
assert.throws(()=>prep48.manufacturePda(2,59));assert.deepEqual(prep48.saved,prepared48);
let evt48=prep48.beginPlot247(),events48=0;
while(evt48.kind==='dialogue'||evt48.kind==='wait'){evt48=prep48.advanceConversation();if(++events48>400)throw Error('budget');}
assert.equal(events48,88);assert.equal(evt48.kind,'battle');
const rt48=new BattleRuntime(res.battleCatalog,res.battleCatalog.encounter(2),prep48.conversationSnapshot.world.entry(202),prep48.plot247BattleParty,res.randomStream);
while(!rt48.snapshot.outcome&&!rt48.snapshot.blocked&&rt48.snapshot.actions<128)stepBattleTwoTactics(rt48,res.items);
const won48=rt48.settlement(),finished48=rt48.snapshot;
assert.equal(won48.outcome,2);assert.equal(won48.actions,117);assert.equal(won48.rngCursor,1552);
assert.deepEqual(won48.inventoryAfter,[{id:331,count:10}]);assert.equal(won48.reward.survivors,2);
assert.deepEqual(won48.party.filter(x=>x.eligible).map(x=>x.hp),[19,21]);
const stopped48=prep48.resumePlot247Battle(evt48,won48);
assert.equal(stopped48.kind,'stopped');assert.equal(prep48.conversationTrace.at(-1).offset,0x4c69);
assert.equal(prep48.battleTwoVictoryReady,true);
const report48=prep48.battleTwoVictoryReport;assert.equal(report48.money,150);assert.equal(report48.creativePoints,8);
assert.equal(report48.consumedBandages,31);assert.deepEqual(report48.slots.filter(x=>x.active).map(x=>[x.level,x.experience,x.hp,x.mp,x.learning.map(l=>l.itemId)]),[[3,10,23,7,[11]],[3,10,25,8,[9]]]);
let post48=prep48.beginBattleTwoVictoryAftermath(),postEvents48=0;
while(post48.kind==='wait'||post48.kind==='dialogue'){post48=prep48.advanceConversation();if(++postEvents48>300)throw Error('aftermath budget');}
assert.equal(post48.kind,'end');assert.equal(postEvents48,31);
assert(post48.state.flags.includes(506));assert(!post48.state.flags.includes(507));
assert.deepEqual(prep48.saved,prepared48);
const trace48=prep48.conversationTrace,scene48=prep48.conversationSnapshot;
const victoryCheckpoint48=prep48.battleTwoVictoryCheckpoint;
assert.equal(victoryCheckpoint48.format,'OpenTunTown-battle2-victory');assert.equal(victoryCheckpoint48.battle.length,117);
const loaded48=ContinuousCampaign.restoreBattleTwoVictory(JSON.stringify(victoryCheckpoint48),res);
assert.deepEqual(loaded48.battleTwoVictoryCheckpoint,victoryCheckpoint48);
assert.deepEqual(loaded48.battleTwoVictoryReport,report48);
assert.deepEqual(loaded48.conversationTrace,trace48);
assert.deepEqual(loaded48.conversationSnapshot.world.exportEdits(),scene48.world.exportEdits());
assert.deepEqual(loaded48.conversationSnapshot.recruitedFollower,scene48.recruitedFollower);
assert.deepEqual(loaded48.conversationEvent,post48);
const victoryRejected48=[];
for(const [name,mutate] of [
 ['truncated actions',d=>d.battle.pop()],['wrong actor',d=>d.battle[0].source='P4'],
 ['forged baseline stack',d=>d.baseline.state.inventory[0].count++],['unknown version',d=>d.version=2]
]){
 const bad=structuredClone(victoryCheckpoint48);mutate(bad);assert.throws(()=>ContinuousCampaign.restoreBattleTwoVictory(JSON.stringify(bad),res));victoryRejected48.push(name);
}
loaded48.cancelConversation();assert.deepEqual(loaded48.saved,prepared48);
if(process.argv[7])fs.writeFileSync(process.argv[7],JSON.stringify(victoryCheckpoint48,null,2));
// Batch49: commit the actual dual-survivor victory, execute original
// post-506 region branch and discovery, and roundtrip the V4 journal.
const run49=ContinuousCampaign.restoreBattleTwoVictory(JSON.stringify(victoryCheckpoint48),res);
run49.commitBattleTwoVictory();const post49=run49.postBattleTwo;
assert.equal(run49.conversationActive,false);assert.equal(run49.exportCheckpoint.version,4);
assert.deepEqual(run49.state.battle.completed,['202/1','202/2']);assert.equal(run49.state.money,150);
assert.deepEqual(post49.skillList.map(x=>x.skills.map(y=>y.id)),[[11],[9]]);
assert.deepEqual(run49.status.player,{x:56,y:24,direction:4,animation:23});
post49.move(6);const reentry49=post49.status;
assert.deepEqual(reentry49.trace.map(x=>x.offset),[0x477d,0x4783,0x4789,0x4fcf,0x4fd5,0x550a]);
assert.equal(run49.canPreviewPlot247,false);assert.equal(run49.conversationActive,false);
const checkpointBeforeBad49=run49.exportCheckpoint;
assert.throws(()=>post49.move(99));assert.throws(()=>post49.search());assert.deepEqual(run49.exportCheckpoint,checkpointBeforeBad49);
for(const d of post49.routeToApple)post49.move(d);
assert.deepEqual(run49.status.player,{x:43,y:25,direction:2,animation:23});
assert.equal(post49.currentDiscovery.itemId,323);
post49.search();const discovery49=post49.status;
assert.deepEqual(discovery49.trace.map(t=>t.offset),[6206,6224,6228,6236,6240]);
assert.deepEqual(run49.state.inventory,[{id:331,count:10},{id:323,count:1}]);
assert.equal(run49.sceneSnapshot.world.entry(202).entities.records[73].field08,3);
const sample49=run49.exportCheckpoint;
if(process.argv[8])fs.writeFileSync(process.argv[8],JSON.stringify(sample49,null,2));
assert.throws(()=>post49.search());assert.deepEqual(run49.exportCheckpoint,sample49);
post49.allocate(0,3);post49.manufacture(4,1);post49.manufacture(5,1);
assert.equal(run49.state.money,0);assert.equal(run49.state.battle.creativePoints,5);
assert.deepEqual(post49.pda.state.produced,[0,1,2,4,5]);
assert.throws(()=>post49.equip(4,2,219));post49.equip(0,2,219);
assert.deepEqual(post49.equipmentOverview[0].stats,[9,6,20]);
assert.deepEqual(run49.sceneSnapshot.recruitedFollower.profile.equipment,[152,6,219,6]);
assert.deepEqual(run49.state.inventory,[{id:331,count:10},{id:323,count:1},{id:216,count:1}]);
const complete49=run49.exportCheckpoint,loaded49=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(complete49),res);
assert.deepEqual(loaded49.exportCheckpoint,complete49);assert.deepEqual(loaded49.state,run49.state);
assert.deepEqual(loaded49.postBattleTwo.status,post49.status);assert.deepEqual(loaded49.sceneSnapshot.world.exportEdits(),run49.sceneSnapshot.world.exportEdits());
assert.deepEqual(loaded49.sceneSnapshot.recruitedFollower,run49.sceneSnapshot.recruitedFollower);
assert.deepEqual(loaded49.postBattleTwo.pda,post49.pda);
const rejected49=[];
for(const [name,mutate] of [
 ['unknown operation',d=>d.operations.push({kind:'teleport'})],['repeat apple',d=>d.operations.push({kind:'search',slot:73})],
 ['invalid equipment',d=>d.operations.push({kind:'equip',actor:4,slot:1,id:216})],
 ['overspend',d=>d.operations.push({kind:'allocate',group:0,amount:999})],
 ['wrong source',d=>d.source='other'],['truncated battle',d=>d.victory.battle.pop()]
]){
 const bad=structuredClone(complete49);mutate(bad);assert.throws(()=>ContinuousCampaign.restorePostBattleTwo(JSON.stringify(bad),res));rejected49.push(name);
}
// Batch50: actual V4 sample -> original quest236 -> west portal222 -> east portal223.
const run50=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample49),res),post50=run50.postBattleTwo;
const directions50=post50.routeToHunt;assert.equal(directions50.length,58);
for(const d of directions50)post50.move(d);
assert.equal(post50.canStartHunt,true);assert.deepEqual(post50.status.player,{x:99,y:23,direction:6,animation:23});
const offer50=post50.huntOffer;assert.equal(offer50.length,5);
const before50=post50.state;post50.startHunt(1);assert.deepEqual(post50.state,before50);
assert.equal(post50.canStartHunt,true);assert.equal(post50.status.trace.at(-1).offset,0x2249);
post50.startHunt(0);
const hunt50=post50.status;assert.deepEqual(post50.state.recordIds,[63,65]);
assert.deepEqual(hunt50.huntClock,{hours:0,minutes:0,subtick:0});assert.equal(hunt50.huntLines.length,8);
assert.equal(post50.canStartHunt,false);assert.equal(post50.state.variables[4],0);
assert.equal(post50.snapshot.world.entry(202).entities.records[24].field14,237);
assert.deepEqual(post50.snapshot.world.exportHuntMusic(),[{header:58358,value:40},{header:67828,value:40}]);
assert.equal(post50.snapshot.world.entry(222).entities.records.filter(r=>[443,460].includes(r.field00)&&r.field08===16).length,7);
const stable50=run50.exportCheckpoint;assert.throws(()=>post50.startHunt(0));assert.throws(()=>post50.crossRoad(false));assert.deepEqual(run50.exportCheckpoint,stable50);
const west50=post50.routeToRoad;assert.equal(west50.length,100);
for(const d of west50)post50.move(d);post50.crossRoad(false);
assert.equal(post50.status.sceneId,222);assert.deepEqual(post50.status.player,{x:291,y:26,direction:4,animation:23});
const road50=post50.status,sample50=run50.exportCheckpoint;
if(process.argv[9])fs.writeFileSync(process.argv[9],JSON.stringify(sample50,null,2));
const imported50=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample50),res);
assert.deepEqual(imported50.exportCheckpoint,sample50);assert.deepEqual(imported50.state,run50.state);
assert.deepEqual(imported50.postBattleTwo.status,road50);assert.deepEqual(imported50.sceneSnapshot.world.exportEdits(),run50.sceneSnapshot.world.exportEdits());
assert.deepEqual(imported50.sceneSnapshot.world.exportHuntMusic(),run50.sceneSnapshot.world.exportHuntMusic());
post50.move(4);assert.equal(post50.status.player.x,290);
for(const d of post50.routeToRoadReturn)post50.move(d);post50.crossRoad(true);
assert.equal(post50.status.sceneId,223);assert.deepEqual(post50.status.player,{x:1,y:25,direction:6,animation:23});
const restored50=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(run50.exportCheckpoint),res);
assert.deepEqual(restored50.state,run50.state);assert.deepEqual(restored50.postBattleTwo.status,post50.status);
assert.deepEqual(restored50.sceneSnapshot.world.exportEdits(),run50.sceneSnapshot.world.exportEdits());
assert.deepEqual(restored50.sceneSnapshot.world.exportHuntMusic(),run50.sceneSnapshot.world.exportHuntMusic());
const rejected50=[];
for(const [name,op] of [['repeated hunt',{kind:'hunt',choice:0}],['wrong portal',{kind:'road',east:true}],['wrong direction',{kind:'move',direction:99}]]){
 const bad=structuredClone(sample50);bad.operations.push(op);
 if(name==='wrong portal')bad.operations.at(-1).east=false;
 assert.throws(()=>ContinuousCampaign.restorePostBattleTwo(JSON.stringify(bad),res));rejected50.push(name);
}
const verified50={offer:offer50,routeSteps:directions50.length,westSteps:west50.length,hunt:hunt50,road:road50,return:post50.status,
 sampleOperations:sample50.operations.length,roundtrip:true,rejected:rejected50,music:post50.snapshot.world.exportHuntMusic(),state:run50.state};
const verified49={reentry:reentry49,discovery:discovery49,sampleOperations:sample49.operations.length,finalOperations:complete49.operations.length,
 finalState:run49.state,equipment:post49.equipmentOverview,skills:post49.skillList,roundtrip:true,rejected:rejected49};

prep48.cancelConversation();assert.deepEqual(prep48.saved,prepared48);assert.equal(prep48.battleTwoVictoryReport,undefined);
let ev=c.beginPlot247(),events=0;
while(ev.kind==='dialogue'||ev.kind==='wait'){ev=c.advanceConversation();if(++events>400)throw Error('budget');}
assert.equal(ev.kind,'battle');assert.equal(events,88);
const seed=c.plot247BattleParty,battle=new BattleCatalog(read('ORC.EXE')),enc=battle.encounter(2),rt=new BattleRuntime(battle,enc,c.conversationSnapshot.world.entry(202),seed,readRandomStream(read('TunTown.EXE')));
const before47=structuredClone(c.state),battleScene47=c.conversationSnapshot;
const eq47=seed.equipmentSlots.map(x=>x.equipment),skills47=[c.saved.follower.skillSlots,[],[],[],readEmptyHeroSkillSlots(read('SAVE/SM0.SAV'))];
// Explicit synthetic terminal vector: not an actual victory, used only to exercise the original branch.
const synthetic47={sceneId:202,encounterId:2,initialCursor:before47.battle.rngCursor,outcome:2,actions:12,rngCursor:320,
  party:before47.battle.slots.map(s=>({sourceSlot:s.slot,entityId:s.entityId,eligible:s.active,hp:s.active?1:s.hp,maxHp:s.maxHp,
   ...(s.active?{growth:projectGrowth(battle.growth().rows(s.entityId),s.level,s.experience,8)}:{})})),
  enemyReset:enc.bindings.map((b,i)=>({entityId:b.entityId,sceneEntityIndex:52+i,hpBefore:0,hpAfter:b.definition.maxHp,type3OnVictory:true})),
  inventoryAfter:[],reward:{money:20,totalExperience:16,experiencePerSurvivor:8,creativePoints:6,survivors:2}};
const victory47=projectBattleTwoVictory(before47,synthetic47,battle,res.items,eq47,skills47);
assert.deepEqual(victory47.reward,{money:20,totalExperience:16,experiencePerSurvivor:8,creativePoints:6,survivors:2});
assert.deepEqual(victory47.slots.filter(s=>s.active).map(s=>[s.entityId,s.level,s.experience,s.hp,s.mp,s.stats,s.learning.map(x=>x.itemId)]),
 [[435,3,10,23,7,[9,5,20],[11]],[1,3,10,25,8,[11,9,25],[9]]]);
assert.equal(victory47.money,150);assert.equal(victory47.creativePoints,8);assert.equal(victory47.commitAllowed,false);
assert.equal(skills47[4].length,31);assert(skills47[4].every(n=>n===0||n===6));
const forecast47=forecastBattleTwoVictory(before47,battle,res.items);
assert.equal(forecast47.scenarios[0].experiencePerSurvivor,8);assert.equal(forecast47.scenarios[1].experiencePerSurvivor,16);
assert.deepEqual(forecast47.scenarios[0].possibleSurvivors.map(x=>x.levelAfter),[3,3]);
const projectionReject47=[];
for(const [name,edit] of [
 ['reward money',r=>r.reward.money++],['survivor count',r=>r.reward.survivors=1],
 ['growth delta',r=>r.party[4].growth.hpIncrease++],['enemy HP',r=>r.enemyReset[0].hpBefore=1],
 ['inventory addition',r=>r.inventoryAfter=[{id:151,count:1}]],['wrong initial cursor',r=>r.initialCursor+=4]
]){
 const bad=structuredClone(synthetic47);edit(bad);
 assert.throws(()=>projectBattleTwoVictory(before47,bad,battle,res.items,eq47,skills47));projectionReject47.push(name);
}
const story47=beginBattleTwoVictoryStory(res.chapters,before47,battleScene47,victory47,battle,res);
let event47=story47.run(),events47=[];
while((event47.kind==='wait'||event47.kind==='dialogue')&&events47.length<300){
 events47.push(event47.kind==='dialogue'?{kind:'dialogue',offset:event47.instruction.offset}:event47);event47=story47.advance();
}
assert.equal(event47.kind,'end');assert.equal(event47.previewOnly,true);assert.equal(events47.length,31);
assert(event47.state.flags.includes(506));assert(!event47.state.flags.includes(507));assert.equal(story47.trace.at(-1).offset,0x4f8f);
const finalScene47=story47.sceneSnapshot;
assert.deepEqual(finalScene47.previewPlayerTile,{x:56,y:24});assert.equal(finalScene47.recruitedFollower.positionOffset,22672);
assert.equal(finalScene47.recruitedFollower.skillSlots[0],11);
assert.deepEqual(finalScene47.world.entry(202).entities.records.slice(52,54).map(r=>r.field08),[3,3]);
assert.deepEqual(c.saved,prepared);
// Even a plausible synthetic result cannot enter the actual campaign branch.
assert.throws(()=>c.resumePlot247Battle(ev,synthetic47));assert.equal(c.conversationEvent.kind,'battle');
const stronger47=[];let diagnosticWin47;
for(let level=2;level<=15;level++){
 const testState=structuredClone(before47),testSeed=structuredClone(seed),testSkills=structuredClone(skills47);
 for(const i of [0,4]){
   const p=testState.battle.slots[i],rows=battle.growth().rows(p.entityId),row=rows[level-1];
   Object.assign(p,{hp:row.hp,maxHp:row.hp,mp:row.mp,maxMp:row.mp,level,experience:row.experience,base:[row.attack,row.defense,row.rate]});
   const eq=calculateEquipment(res.items,p.base,testSeed.equipmentSlots[i].equipment);
   Object.assign(testSeed.combatProfiles[i],{hp:p.hp,maxHp:p.maxHp,shownHp:p.hp,mp:p.mp,maxMp:p.maxMp,actionParameter:level,effectMarker:p.experience});
   Object.assign(testSeed.equipmentSlots[i],{base:p.base,calculated:eq.stats,actionId:eq.actionId,effectMask:eq.effectMask});
   for(const learn of projectGrowth(rows,1,0,p.experience).learning){const j=testSkills[i].findIndex(n=>n===0||n===6);testSkills[i][j]=learn.itemId;}
 }
 const testRt=new BattleRuntime(battle,enc,battleScene47.world.entry(202),testSeed,res.randomStream);
 let n=0;
 while(!testRt.snapshot.outcome&&!testRt.snapshot.blocked&&n++<100){
   testRt.advance(10000);const t=testRt.snapshot;
   if(t.ready.party)testRt.attackParty(t.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0].key);
   else{const e=testRt.actEnemy(res.items);if(e.kind==='blocked')break;}testRt.complete();
 }
 const fin=testRt.snapshot;stronger47.push({level,outcome:fin.outcome,hp:fin.party.filter(a=>a.active).map(a=>a.hp),actions:fin.actions});
 if(fin.outcome===2){
   const result=testRt.settlement(),projection=projectBattleTwoVictory(testState,result,battle,res.items,eq47,testSkills);
   const replay=replayBattleTwoCommands(result.replayCommands,battle,battleScene47.world.entry(202),testSeed,res.randomStream,res.items,2);
   assert.deepEqual(replay,result);
   // Replay validation also rejects a false victory claim based on a truncated action log.
   assert.throws(()=>replayBattleTwoCommands(result.replayCommands.slice(0,-1),battle,battleScene47.world.entry(202),testSeed,res.randomStream,res.items,2));
   const story=beginBattleTwoVictoryStory(res.chapters,testState,battleScene47,projection,battle,res);
   let e=story.run(),n=0;
   while((e.kind==='wait'||e.kind==='dialogue')&&n++<300)e=story.advance();
   assert.equal(e.kind,'end');assert(e.state.flags.includes(506));assert(!e.state.flags.includes(507));
   diagnosticWin47={level,result,projection,storyEvents:n,storyTrace:story.trace,finalFlags:e.state.flags};
   break;
 }
}
assert.equal(diagnosticWin47.level,5);assert.equal(diagnosticWin47.result.actions,21);assert.equal(diagnosticWin47.result.rngCursor,484);
function exploreBattle(seed,scene,limit=10000){
 let nodes=0,defeats=[],blocked=0,win=null;
 function replay(commands){
   const r=new BattleRuntime(battle,enc,scene,seed,res.randomStream);
   for(const q of commands){
     r.advance(10000);
     if(q.kind==='party')r.attackParty(q.target);
     else if(q.kind==='bandage')r.usePartyItem(res.items,331,q.target);
     else {const turn=r.actEnemy(res.items);if(turn.kind==='blocked')return r;}
     r.complete();
   }
   return r;
 }
 function visit(commands){
   if(win||nodes++>=limit||commands.length>60)return;
   const r=replay(commands);r.advance(10000);const s=r.snapshot;
   if(s.blocked){blocked++;return;}
   if(s.outcome===2){win={commands,result:r.settlement()};return;}
   if(s.outcome===1){defeats.push({cursor:s.rngCursor,commands,inventory:s.inventory});return;}
   if(s.ready.party){
     for(const e of s.enemies.filter(alive))visit([...commands,{kind:'party',target:e.key}]);
     if(s.inventory?.some(x=>x.id===331))for(const p of s.party.filter(alive))visit([...commands,{kind:'bandage',target:p.key}]);
   }else if(s.ready.enemy)visit([...commands,{kind:'enemy'}]);
 }
 visit([]);return {nodes,defeats,blocked,win};
}
const search47=exploreBattle(seed,c.conversationSnapshot.world.entry(202));
assert.equal(search47.nodes,1229);assert.equal(search47.defeats.length,312);assert.equal(search47.win,null);
const start=rt.snapshot,actions=[];
assert.equal(start.party[2].actionId,13);assert.equal(start.party[2].defense,8);assert.equal(start.party[2].hp,19);
assert.equal(start.party[0].hp,12);
while(!rt.snapshot.outcome&&!rt.snapshot.blocked&&actions.length<100){
 rt.advance(10000);const snap=rt.snapshot;
 if(snap.ready.party){
   const target=snap.party.filter(alive).sort((a,b)=>a.hp-b.hp)[0];
   if(snap.inventory.some(x=>x.id===331)&&target.maxHp-target.hp>=7){
     const before=rt.snapshot;assert.throws(()=>rt.usePartyItem(res.items,331,'E0'));assert.deepEqual(rt.snapshot,before);
     const a=rt.usePartyItem(res.items,331,target.key);assert.equal(a.result.kind,'heal');assert.equal(a.result.target.shownHp,target.maxHp);
     actions.push(a);
   }else actions.push(rt.attackParty(snap.enemies.find(alive).key));
 }else{const a=rt.actEnemy(res.items);actions.push(a);if(a.kind==='blocked')break;}
 rt.complete();
}
assert.equal(rt.snapshot.outcome,1);assert.equal(rt.snapshot.actions,9);assert.deepEqual(rt.snapshot.inventory,[]);
const settlement=rt.settlement(),restore=planOrdinaryDefeat(settlement,enc,res.grid);
assert.equal(restore.retreatOffset,23728);assert.deepEqual(restore.retreatTile,{x:77,y:25});
assert.equal(restore.complete,false);assert.equal(restore.retainedParty[0].hp,0);assert.equal(restore.retainedParty[4].hp,0);
assert.equal(restore.transfer.arrayCount,66);
assert.deepEqual(c.saved,prepared);
ev=c.resumePlot247Battle(ev,settlement);while(ev.kind==='dialogue'||ev.kind==='wait')ev=c.advanceConversation();
assert.equal(ev.kind,'stopped');assert.equal(c.conversationTrace.at(-1).offset,0x4faf);
assert.deepEqual(c.plot247DefeatReport,restore);
assert.deepEqual(restore.cleanup.followerPositions.map(x=>x.anchorLane),[0,1,3,4]);
assert.equal(restore.cleanup.leadPositionKnown,false);
assert.deepEqual(restore.geometry.targets.map(x=>[x.sourceSlot,x.target.tile]),[[0,{x:77,y:20}],[4,{x:77,y:24}]]);
assert.deepEqual(restore.geometry.leadCandidate.camera,{x:59,y:5});
assert.deepEqual(restore.geometry.leadCandidate.screen,{x:144,y:152});
assert.equal(restore.geometry.complete,false);
assert.equal(restore.retreatReplay.sweeps,23);
assert.deepEqual(restore.retreatReplay.paths.map(p=>p.bytes.length),[23,22]);
assert.deepEqual(restore.retreatReplay.final, [{slot:0,entityId:435,x:77,y:20},{slot:4,entityId:1,x:77,y:24}]);
assert(restore.retreatReplay.frames.at(-1).every(a=>!a.pathActive));
const suffix=c.rehearsePlot247DefeatSuffix();
assert.deepEqual(suffix.trace.map(t=>t.offset),[0x4fb1,0x4fc7,0x4fcd]);
assert(suffix.state.flags.includes(507));assert.equal(suffix.complete,false);assert.equal(suffix.previewOnly,true);
assert.equal(c.conversationEvent.kind,'stopped');assert.equal(c.conversationTrace.at(-1).offset,0x4faf);
assert.deepEqual(c.saved,prepared);assert(!c.saved.state.flags.includes(507));
const draft45=c.beginDefeatRecovery();
assert.equal(draft45.draft.commitAllowed,false);assert.equal(draft45.draft.phase,'restored-numeric-draft');
assert.deepEqual(draft45.draft.slots.filter(s=>s.active).map(s=>[s.entityId,s.hp,s.mp]),[[435,0,5],[1,0,5]]);
assert.deepEqual(draft45.draft.inventory,[]);assert.equal(draft45.draft.consumedBandages,1);
assert.equal(draft45.draft.money,130);assert.equal(draft45.draft.rngCursor,320);assert.equal(draft45.draft.creativePoints,2);
assert.deepEqual(draft45.draft.slots[4].calculated,[9,8,25]);assert.equal(draft45.draft.slots[4].actionId,13);
assert.deepEqual(c.defeatRecoveryScene.snapshot.previewPlayerTile,{x:77,y:24});
assert.equal(c.defeatRecoveryScene.snapshot.recruitedFollower.positionOffset,23728);
assert.deepEqual(c.defeatRecoveryScene.snapshot.world.entry(202).entities.records.slice(52,54).map(r=>r.field08),[2,2]);
assert(!draft45.draft.flags.includes(507));assert.throws(()=>c.stepDefeatClock());
const finished45=c.finishDefeatRecoverySuffix();
assert(finished45.flags.includes(507));assert.deepEqual(finished45.inventory,[]);assert(!finished45.clock);
assert.throws(()=>c.finishDefeatRecoverySuffix());
const scenario=(hour,minute,subtick,control)=>({hour,minute,subtick,control,elapsedHours:0,elapsedMinutes:0,elapsedSubtick:0});
c.startDefeatClock(scenario(6,9,17,0x14),'explicit day example',4);
const pulse45=c.stepDefeatClock();
assert.equal(pulse45.clockCalls,1);assert.equal(pulse45.clock.minute,10);
assert.equal(pulse45.lastPulse.kind,'day-recovery');assert.deepEqual(pulse45.slots.filter(s=>s.active).map(s=>s.hp),[1,1]);
assert.equal(c.defeatRecoveryScene.snapshot.recruitedFollower.profile.hp,1);
c.resetDefeatClock();assert.deepEqual(c.defeatRecoveryDraft.slots.filter(s=>s.active).map(s=>s.hp),[0,0]);
c.startDefeatClock(scenario(20,29,16,0x14),'explicit night transition',0);
const drain45=c.stepDefeatClock();assert.equal(drain45.lastPulse.kind,'evening-drain');
assert.deepEqual(drain45.slots.filter(s=>s.active).map(s=>s.hp),[0,0]);
const hours45=c.forceDefeatHourLoop();assert.deepEqual(hours45.hours,[21,22,23,24,0,1,2,3,4,5,6]);
assert.deepEqual(hours45.snapshot.slots.filter(s=>s.active).map(s=>s.hp),[0,0]);
assert.deepEqual(c.saved,prepared);assert.equal(c.conversationEvent.kind,'stopped');assert.equal(c.conversationTrace.at(-1).offset,0x4faf);
// Batch46: actual recovery walk, journal replay, and original flag507 retry.
c.resetDefeatClock();
c.startDefeatClock(scenario(6,9,17,0x14),'explicit day example',4);
for(let i=0;i<21;i++)c.stepDefeatClock();
assert.equal(c.recoveryCanWalk,true);
assert.equal(c.defeatRecoveryDraft.slots[0].hp,19);assert.equal(c.defeatRecoveryDraft.slots[4].hp,21);
assert.equal(settlement.replayCommands.length,9);
const route46=c.defeatRetryRoute;assert.deepEqual(route46,Array(20).fill(4));
const first46=c.moveDefeatRecovery(route46[0]);
assert.deepEqual(first46.position,{x:76,y:24});assert.equal(first46.trigger,false);
assert.throws(()=>c.resetDefeatClock());
const branch46=c.recoveryBranchCheckpoint;assert.equal(branch46.format,'OpenTunTown-recovery-branch');
assert.deepEqual(branch46.baseline,prepared);assert.equal(branch46.battle.length,9);
const restored46=ContinuousCampaign.restoreRecoveryBranch(JSON.stringify(branch46),res);
assert.deepEqual(restored46.recoveryBranchCheckpoint,branch46);
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(branch46,null,2));
assert.deepEqual(restored46.defeatRecoveryDraft,c.defeatRecoveryDraft);
assert.deepEqual(restored46.defeatRecoveryScene.snapshot.previewPlayerTile,{x:76,y:24});
assert.deepEqual(restored46.defeatRecoveryScene.snapshot.world.exportEdits(),c.defeatRecoveryScene.snapshot.world.exportEdits());
const rejected46=[];
for(const [name,mutate] of [
 ['wrong actor',d=>d.battle[0].source='P4'],['missing action',d=>d.battle.pop()],
 ['unknown op',d=>d.operations.push({kind:'teleport'})],
 ['forged baseline',d=>d.baseline.state.money++],
 ['invalid step',d=>d.operations.push({kind:'move',direction:99})]
]){
 const bad=structuredClone(branch46);mutate(bad);assert.throws(()=>ContinuousCampaign.restoreRecoveryBranch(JSON.stringify(bad),res));rejected46.push(name);
}
const moves46=[first46];
for(const direction of c.defeatRetryRoute)moves46.push(c.moveDefeatRecovery(direction));
assert.equal(moves46.length,20);assert.equal(moves46.at(-1).trigger,true);
assert.equal(c.conversationEvent.kind,'battle');assert.equal(c.recoveryRetryActive,true);
const retryTrace46=c.conversationTrace;
assert.equal(retryTrace46.length,13);assert.equal(retryTrace46[1].offset,0x4783);
assert.equal(retryTrace46[2].offset,0x4bf1);assert.equal(retryTrace46.at(-1).offset,0x4c61);
assert.equal(c.recoveryBranchCheckpoint,undefined);
const seed46=c.plot247BattleParty;
assert.equal(seed46.rngCursor,320);assert.equal(seed46.combatProfiles[0].hp,19);assert.equal(seed46.combatProfiles[4].hp,21);assert.deepEqual(seed46.inventory,[]);
const searchRetry47=exploreBattle(seed46,c.conversationSnapshot.world.entry(202));
assert.equal(searchRetry47.nodes,3719);assert.equal(searchRetry47.defeats.length,1024);assert.equal(searchRetry47.win,null);
const retryBefore47={...before47,flags:[...new Set([...before47.flags,507])].sort((a,b)=>a-b),
  inventory:[],battle:{...before47.battle,rngCursor:320,slots:before47.battle.slots.map(s=>({...s,hp:s.maxHp}))}};
const retryVector47=structuredClone(synthetic47);retryVector47.initialCursor=320;retryVector47.rngCursor=588;
const retryProjection47=projectBattleTwoVictory(retryBefore47,retryVector47,battle,res.items,eq47,skills47);
const retryStory47=beginBattleTwoVictoryStory(res.chapters,retryBefore47,c.conversationSnapshot,retryProjection47,battle,res);
let retryStoryEvent47=retryStory47.run(),retryStoryEvents47=0;
while((retryStoryEvent47.kind==='wait'||retryStoryEvent47.kind==='dialogue')&&retryStoryEvents47++<300)retryStoryEvent47=retryStory47.advance();
assert.equal(retryStoryEvent47.kind,'end');assert(retryStoryEvent47.state.flags.includes(506));assert(!retryStoryEvent47.state.flags.includes(507));
assert.throws(()=>c.beginBattleTwoVictoryAftermath());assert.equal(c.conversationEvent.kind,'battle');
const retryRuntime=new BattleRuntime(battle,enc,c.conversationSnapshot.world.entry(202),seed46,res.randomStream);
const retryInitial46=retryRuntime.snapshot,retryActions46=[];
while(!retryRuntime.snapshot.outcome&&!retryRuntime.snapshot.blocked&&retryActions46.length<100){
 retryRuntime.advance(10000);const r=retryRuntime.snapshot;
 if(r.ready.party)retryActions46.push(retryRuntime.attackParty(r.enemies.find(alive).key));
 else {const turn=retryRuntime.actEnemy(res.items);if(turn.kind==='blocked')break;retryActions46.push(turn.action);}
 retryRuntime.complete();
}
assert(retryActions46.length>0);
const retryFinal46=retryRuntime.snapshot;
let retryStop46;
if(retryFinal46.outcome&&!retryFinal46.blocked){
 let e=c.resumePlot247Battle(c.conversationEvent,retryRuntime.settlement());
 while(e.kind==='dialogue'||e.kind==='wait')e=c.advanceConversation();
 assert.equal(e.kind,'stopped');retryStop46=e;
}
assert.deepEqual(c.saved,prepared);
restored46.cancelConversation();assert.deepEqual(restored46.saved,prepared);
c.cancelConversation();assert.deepEqual(c.saved,prepared);assert.equal(c.plot247DefeatReport,undefined);
assert.equal(c.defeatRecoveryDraft,undefined);assert.throws(()=>c.beginDefeatRecovery());assert.throws(()=>c.rehearsePlot247DefeatSuffix());
const clock=readWorldRecoveryClock(read('SAVE/SM0.SAV')),party=Array.from({length:5},()=>({hp:5,maxHp:19,mp:1,maxMp:5}));
const recovery=tickWorldRecovery({...clock,hour:19,minute:29,subtick:16},party,1);
assert.equal(recovery.pulse.kind,'day-recovery');assert.equal(recovery.party[0].hp,6);
const drain=tickWorldRecovery({...clock,hour:20,minute:29,subtick:16,control:clock.control&~4},party,1);
assert.equal(drain.pulse.kind,'evening-drain');assert.equal(drain.party[0].hp,4);
console.log(JSON.stringify({policy:'Original PDA tables and native atomic transactions. Only three first products persist in the current campaign; battle2 and defeat restore plan remain isolated. Clock verified without inventing a V3 time seed.',
 development:{products:dev.products(),thresholds:dev.thresholds(),stageTransitions:developmentTests,firstProductTests,repeatProductTests},
 combination:{rawRows:comb.rawRows.length,pairs:comb.uniqueCount,conflictingLaterRows:comb.conflictingRows,combinationTests,recipes},
 tutorials:traces,prepared:{pda:prepared.pda,money:prepared.state.money,inventory:prepared.state.inventory,heroEquipment:prepared.heroEquipment,heroStats:[9,8,25]},
 rejectionTests:rejections,stableWalkAndRestore:true,battle:{events,seed,actions,settlement,inventory:rt.snapshot.inventory,restore,stop:ev,suffix,recovery45:{initial:draft45,finished:finished45,dayPulse:pulse45,eveningDrain:drain45,hourLoop:hours45},victory47:{policy:'Level1 synthetic settlement is a test vector, not a played victory. Level5 diagnostic is a genuine runtime result with an explicitly higher-level ORC-derived test seed, not a reached campaign level.',forecast:forecast47,syntheticProjection:victory47,syntheticStory:{events:events47.length,trace:story47.trace,finalFlags:event47.state.flags,finalPlayer:finalScene47.previewPlayerTile,finalFollower:finalScene47.recruitedFollower.positionOffset},projectionReject:projectionReject47,retrySyntheticStory:{events:retryStoryEvents47,finalFlags:retryStoryEvent47.state.flags,trace:retryStory47.trace},diagnostic:diagnosticWin47,diagnosticLevels:stronger47,level1Search:{first:{nodes:search47.nodes,defeats:search47.defeats.length,blocked:search47.blocked},retry:{nodes:searchRetry47.nodes,defeats:searchRetry47.defeats.length,blocked:searchRetry47.blocked}}},postBattleTwo50:verified50,postBattleTwo49:verified49,victory48:{victoryCheckpointRoundtrip:true,victoryRejected:victoryRejected48,prepared:prepared48.state.inventory,repeatHistory:prepared48.pda.repeats,rejected:repeatsRejected48,events:events48,result:won48,report:report48,postEvents:postEvents48,postFlags:post48.state.flags,trace:trace48,finalPlayer:scene48.previewPlayerTile,finalFollower:scene48.recruitedFollower.positionOffset,rollbackExact:true},recovery46:{moves:moves46,branchOperations:branch46.operations.length,branchCommands:branch46.battle.length,branchRoundtrip:true,rejected:rejected46,retryTrace:retryTrace46,retrySeed:seed46,retryInitial:retryInitial46,retryActions:retryActions46.length,retryFinal:retryFinal46,retryStop:retryStop46}},worldClock:{original:clock,recovery,drain},rollbackExact:true},null,2));
