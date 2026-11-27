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

let c=ContinuousCampaign.restore(JSON.stringify(cp),res);
const start=c.saved,events=[],steps=[],rejections=[],checkpoints=[],stats={markedSearches:0,backtracks:0,shortcuts:0,failedPaths:0,previousDisplay:0};
assert.equal(start.area,'base-return-v38');assert.equal(start.sceneId,511);
assert.deepEqual(start.player,{x:11,y:22,direction:6,animation:23});
function reject(label,fn){
 const before=c.saved;assert.throws(fn,undefined,label);assert.deepEqual(c.saved,before);rejections.push(label);
}
reject('old V38 policy cannot explore base',()=>ContinuousCampaign.restore(JSON.stringify(start),{...res,baseExit:undefined}).moveDirection(4));
function move(n){
 const old=c.saved,source=c.status.sceneId;
 assert.equal(Math.abs(n.x-old.player.x)+Math.abs(n.y-old.player.y),1);
 if(n.direction===4&&c.canCrossWest)c.crossWestBoundary();else c.moveDirection(n.direction);
 const after=c.saved;
 assert.deepEqual(after.follower.profile,start.follower.profile);
 assert.deepEqual(after.state.battle,start.state.battle);
 assert.deepEqual(after.state.recordIds,[63]);assert.equal(after.state.money,start.state.money);
 assert(after.state.flags.includes(504)&&!after.state.flags.includes(525));
 assert.equal(after.state.variables[0],8);
 assert.equal(after.area,'base-exit-v39');
 const ds=after.walked-old.walked;
 assert.equal(ds,source===477&&after.sceneId===202?13:1);
 if(ds===13)assert.equal(c.lastEdgeSteps.length,13);
 if(source!==after.sceneId){
   assert.equal(after.transfers,old.transfers+1);
   const beforeHeader=catalog.entry(source).headerOffset;
   assert.deepEqual(c.sceneSnapshot.world.entry(source).entities.records[0],catalog.entry(source).entities.records[0]);
   assert.equal(c.sceneSnapshot.world.entry(after.sceneId).entities.records[0].field00,435);
   checkpoints.push({from:source,to:after.sceneId,player:after.player,walked:after.walked,pose:after.pose});
 }else assert.deepEqual(after.player,{x:n.x,y:n.y,direction:n.direction,animation:23});
 const last=c.lastSearch;
 for(const k of ['markedSearches','backtracks','shortcuts','failedPaths'])stats[k]+=last[k];
 if(after.pose.id===254){stats.previousDisplay++;assert.equal(after.follower.animation,242);}
 if(c.status.lastScripts.length)events.push({scene:source,scripts:c.status.lastScripts,trace:c.conversationTrace,after:c.status});
 steps.push({source,from:old.player,step:n,to:after.sceneId,position:after.player,walked:ds,updates:after.updates-old.updates,
   ...(ds===13?{edge:c.lastEdgeSteps}:{}),pose:after.pose.id});
 c=ContinuousCampaign.restore(JSON.stringify(after),res);assert.deepEqual(c.saved,after);
}
for(const id of [511,481,479,477,202]){
 assert.equal(c.status.sceneId,id);
 const route=c.baseExitRoute;
 assert(route?.length);
 for(const n of route)move(n);
}
assert.equal(c.status.sceneId,202);assert.deepEqual(c.saved.player,{x:58,y:26,direction:2,animation:23});
assert.equal(c.saved.walked-start.walked,405);
assert.equal(c.saved.transfers-start.transfers,4);
assert.equal(c.saved.updates-start.updates,125349);
assert.equal(steps.length,393);
assert.equal(events.length,25);
assert(stats.previousDisplay>0);assert(stats.failedPaths>0);
assert.deepEqual(checkpoints.map(x=>x.to),[481,479,477,202]);
for(const id of [110,197,238,239])assert(events.some(e=>e.scripts.includes(id)&&e.trace.at(-1)?.opcode===0x4040));
const branch239=events.find(e=>e.scripts.includes(239));
assert(branch239.trace.some(t=>t.detail.includes('Flag 504: true')));
assert.equal(branch239.trace.at(-1).offset,0x7354);
assert.equal(events.find(e=>e.scripts.includes(110)).trace.at(-1).offset,0x6a87);
assert.equal(events.find(e=>e.scripts.includes(197)).trace.at(-1).offset,0x38d5);
assert.deepEqual(c.baseExitRoute,[]);
reject('unmigrated plot247',()=>c.moveDirection(4));
reject('old V38 reader rejects V39 area',()=>ContinuousCampaign.restore(JSON.stringify(c.saved),{...res,baseExit:undefined}));
reject('completed original197 cannot restart',()=>c.prepareBaseMovie());
function bad(label,fn){reject(label,()=>{const q=c.saved;fn(q);ContinuousCampaign.restore(JSON.stringify(q),res);});}
bad('missing flag504',q=>q.state.flags=q.state.flags.filter(n=>n!==504));
bad('restored obsolete flag525',q=>q.state.flags.push(525));
bad('old record62',q=>q.state.recordIds=[62]);
bad('invented flag506',q=>q.state.flags.push(506));
bad('outside current west scope',q=>q.player.x=57);
bad('missing courtyard history',q=>q.edits=q.edits.filter(e=>e.header!==265310));
bad('duplicate follower at inactive base',q=>{const a=q.edits.find(e=>e.header===58358),b=q.edits.find(e=>e.header===266174);b.records[0]=a.records[0];b.prefixValues[0]=a.prefixValues[0];});
bad('wrong final music',q=>q.state.audio.current[0]=21);
bad('corrupt follower display cursor',q=>q.pose.relative=65535);
bad('wrong world actor identity',q=>q.edits.find(e=>e.header===264792).records[5].field00=999);
bad('invalid original road activation',q=>q.edits.find(e=>e.header===263728).records[17].field08=3);
const after=c.saved;
c.setEquipment(0,6);assert.deepEqual(c.saved.state.inventory,[{id:152,count:1}]);
c=ContinuousCampaign.restore(JSON.stringify(c.saved),res);
c.setEquipment(0,152);assert.deepEqual(c.saved,after);
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(c.saved,null,2));
console.log(JSON.stringify({policy:'Verified post-197 V3 checkpoint plus original resources; adjacent player moves, original region scripts and MAPW381 cycles. No plot247 execution.',
 source:{sceneId:start.sceneId,player:start.player,walked:start.walked,updates:start.updates,transfers:start.transfers},
 delta:{walked:after.walked-start.walked,updates:after.updates-start.updates,transfers:after.transfers-start.transfers,transactions:steps.length},
 checkpoints,events,steps,stats,rejections,exactRestore:true,equipmentRoundtrip:true,final:{status:c.status,state:c.state,profile:c.saved.follower.profile}},null,2));
