/** Reproduce batch61 with your own CHS and batch60 field-retreat-boundary V4.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/verify-field-victory.mjs <CHS/TunTown> <retreat-boundary-60.json> [ready-61.json] [victory-61.json] [road-61.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {ContinuousCampaign} from '../.lsk-check/src/compat/campaign/save/ContinuousCampaign.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {RiceBehaviorProgram} from '../.lsk-check/src/compat/campaign/scene/MapBehavior.js';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {PdaDevelopmentCatalog} from '../.lsk-check/src/core/item/PdaDevelopment.js';
import {PdaCombinationCatalog} from '../.lsk-check/src/core/item/PdaCombination.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const sample=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const cache=new Map(),loadGrid=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e).grid);return cache.get(e.headerOffset);};
const animations=new AnimationCatalog(read('MAPZ.EXE')),items=new ItemCatalog(read('MAPZ.EXE')),battleCatalog=new BattleCatalog(read('ORC.EXE'));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const checkedFrames=new Map(),groups=new Map();
const res={source:sample.source,catalog,grid:loadGrid(catalog.entry(202)),loadGrid,wideExploration:true,baseApproach:true,baseReturn:true,baseExit:true,plot247:true,
 npcInteraction:true,discoveryInteraction:true,equipmentInteraction:true,animations,items,battleCatalog,growth:battleCatalog.growth(),chapters,program:new RiceBehaviorProgram(read('MAPW.EXE')),
 randomStream:readRandomStream(read('TunTown.EXE')),development:new PdaDevelopmentCatalog(read('TunTown.EXE'),items),combination:new PdaCombinationCatalog(read('MAPZ.EXE'),items),
 trainingMovie:read('MVE/V0004.LSK'),validateFrame:f=>{const k=f.spriteId+':'+f.frameIndex;if(!checkedFrames.has(k)){if(!groups.has(f.spriteId))groups.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));checkedFrames.set(k,groups.get(f.spriteId).frame(f.frameIndex));}return checkedFrames.get(k);}};










import {createFieldBattle} from '../.lsk-check/src/compat/campaign/save/FieldEncounter.js';
import {replayOrdinaryPrefix} from '../.lsk-check/src/core/battle/OrdinaryBattleJournal.js';
import {alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {performance} from 'node:perf_hooks';
const t=performance.now(),run=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(sample),res),post=run.postBattleTwo;
const previous=JSON.parse(fs.readFileSync(new URL('../docs/validation/batch-60.json',import.meta.url),'utf8')).realCampaign.final;
const json=x=>JSON.parse(JSON.stringify(x)),snap=s=>({...s,world:s.world.exportEdits(),huntMusic:s.world.exportHuntMusic()});
const originalState=post.state,original=post.fieldBattle60;
assert.deepEqual(run.exportCheckpoint,sample);assert.deepEqual(post.state,previous.state);
assert.deepEqual(json(post.status),previous.status);assert.deepEqual(json(original),previous.battle);
const rejected=[];
function reject(label,fn){
 const cp=run.exportCheckpoint,st=post.state,q=post.status,s=snap(post.snapshot),b=post.fieldBattle60;
 assert.throws(fn);assert.deepEqual(run.exportCheckpoint,cp);assert.deepEqual(post.state,st);assert.deepEqual(post.status,q);
 assert.deepEqual(snap(post.snapshot),s);assert.deepEqual(post.fieldBattle60,b);rejected.push(label);
}
reject('legacy ORC15 remains blocked until activation',()=>post.actField60('enemy'));
reject('cannot commit before activation and victory',()=>post.commitField61());
// A separate genuine roster/tactics branch exercises delay, not the
// main save. Its input journal is not a fabricated enemy HP seed.
const alternate=createFieldBattle(post.fieldEncounter,post.status.equipment,post.status.skillSlots,res,true);
const alternateCommands=[{"kind": "party", "source": "P2", "target": "E1"}, {"kind": "enemy", "source": "E1", "target": "P2"}, {"kind": "enemy", "source": "E0", "target": "P0"}, {"kind": "enemy", "source": "E2", "target": "P2"}, {"kind": "skill", "source": "P0", "target": "E1", "skillId": 8}, {"kind": "party", "source": "P2", "target": "E0"}, {"kind": "party", "source": "P0", "target": "E1"}, {"kind": "party", "source": "P2", "target": "E0"}, {"kind": "enemy", "source": "E1", "target": "P0"}, {"kind": "enemy", "source": "E0", "target": "P2"}, {"kind": "enemy", "source": "E2", "target": "P2"}, {"kind": "party", "source": "P0", "target": "E0"}, {"kind": "party", "source": "P2", "target": "E1"}, {"kind": "party", "source": "P0", "target": "E2"}, {"kind": "party", "source": "P2", "target": "E2"}, {"kind": "enemy", "source": "E0", "target": "E0"}];
const alt=replayOrdinaryPrefix(alternate,alternateCommands,items),delay=alt.actions.at(-1);
assert.deepEqual(delay.withdrawal,{kind:'delay',gaugeBefore:999,gaugeAfter:499,remainingUpdates:50,phase:16,animationVariant:4});
assert.equal(delay.result.kind,'noop');assert.equal(delay.result.random.length,0);
const delayStart=alternate.snapshot,updates=[];
let last=50,release;
for(let i=0;i<512;i++){
 const before=alternate.snapshot,actor=before.enemies[0];
 if(!actor.delayUpdates){release={before:updates.at(-1),after:actor,tick:before.ticks};break;}
 if(before.ready.party){
   // Deliberately choose a different surviving target while E0 waits.
   const target=before.enemies.filter(alive).find(a=>a.key!=='E0');
   if(!target)throw new Error('Alternate delay verification lost other target');
   alternate.attackParty(target.key);alternate.complete();
 }else if(before.ready.enemy){
   const a=alternate.actEnemy(items);if(a.kind!=='action')throw new Error(a.blocked.reason);alternate.complete();
 }else alternate.advance(1);
 const after=alternate.snapshot.enemies[0],n=after.delayUpdates??0;
 if(n!==last){
   assert.equal(n,last-1);if(n)assert.equal(after.gauge,499);
   updates.push({remaining:n,gauge:after.gauge,tick:alternate.snapshot.ticks});last=n;
 }
}
assert(release);assert.equal(updates.length,50);assert.equal(updates[0].remaining,49);assert.equal(updates[49].remaining,0);
assert.equal(updates[49].gauge,502); // floor(14/4) at @31D8E after state clears
assert.equal(release.tick-delayStart.ticks,50);
post.startField61();
assert.deepEqual(post.fieldBattle60,original);assert.deepEqual(post.state,originalState);
reject('duplicate migration activation',()=>post.startField61());
reject('premature victory',()=>post.commitField61());
post.actField60('enemy');
const withdrawal=post.fieldBattle60.actions.at(-1),afterRetreat=post.fieldBattle60.status;
assert.equal(withdrawal.withdrawal.kind,'retreat');assert.equal(withdrawal.withdrawal.plan.disconnected,true);
assert.equal(withdrawal.withdrawal.plan.pathFound,false);assert.equal(withdrawal.withdrawal.plan.targetOffset,13360);
assert.equal(afterRetreat.enemies[1].hp,8);assert.equal(afterRetreat.enemies[1].entityType,3);
assert.equal(afterRetreat.enemies[1].rewardMoney,0);assert.equal(afterRetreat.enemies[1].effectMarker&65535,0);
assert.equal(afterRetreat.rngCursor,3844);
reject('cannot target withdrawn enemy',()=>post.actField60('party','E1'));
post.guideWinField61();
const numeric=post.fieldBattle60,ready=run.exportCheckpoint;
assert.equal(numeric.status.outcome,2);assert.equal(numeric.status.actions,14);assert.equal(numeric.status.rngCursor,3908);
assert.deepEqual(numeric.status.party.filter(a=>a.active).map(a=>[a.entityId,a.hp,a.mp]),[[435,23,0],[1,29,15]]);
assert.deepEqual(numeric.status.enemies.map(e=>[e.hp,e.entityType]),[[0,0],[8,3],[0,0]]);
assert.deepEqual(post.state,originalState);
reject('cannot append after outcome',()=>post.actField60('enemy'));
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(ready,null,2));
post.commitField61();
const victory=run.exportCheckpoint,win=post.status,committed=post.state,restoredMap=snap(post.snapshot);
assert.equal(victory.operations.length,3505);
assert.deepEqual(win.field61Won.settlement.reward,{money:9,totalExperience:9,experiencePerSurvivor:4,creativePoints:4,survivors:2});
assert.equal(committed.money,214);assert.equal(committed.battle.creativePoints,28);assert.equal(committed.battle.rngCursor,3908);
assert.deepEqual(committed.battle.completed,['202/1','202/2','202/2@517','222/4','300/15']);
assert.deepEqual(committed.battle.slots.filter(a=>a.active).map(a=>[a.entityId,a.level,a.experience,a.hp,a.mp]),[[435,5,36,23,0],[1,5,36,29,15]]);
assert.deepEqual(committed.inventory,originalState.inventory);assert.deepEqual(committed.flags,originalState.flags);assert.deepEqual(committed.recordIds,[63]);
assert.deepEqual(win.player,{x:178,y:19,direction:4,animation:23});
assert.equal(win.followerOffset,12716);assert.deepEqual(win.field60.actors.actors.map(a=>a.slot),[59,60,63]);
assert.deepEqual(post.snapshot.world.entry(300).entities.records.slice(56,59).map(r=>[r.field08,r.field20]),[[3,0],[3,0],[3,0]]);
assert.equal(win.trace.at(-1).offset,0xff0);assert(win.trace.some(t=>t.opcode===0x46&&t.offset===0xfec));assert(win.trace.some(t=>t.opcode===0x48&&t.offset===0xfee));
assert.equal(post.fieldBattle60,undefined);
reject('duplicate victory commit',()=>post.commitField61());
reject('battle actions after victory',()=>post.actField60('enemy'));
if(process.argv[5])fs.writeFileSync(process.argv[5],JSON.stringify(victory,null,2));
const route=post.routeAfterField61;assert(route.length>0&&route.length<120);
for(const direction of route)post.move(direction);
const road=run.exportCheckpoint,final=post.status,finalState=post.state,finalMap=snap(post.snapshot);
assert.equal(final.player.x,150);assert.equal(final.player.y,20);assert(!final.field60.encounter);assert.deepEqual(finalState,committed);
assert.equal(final.walked-win.walked,route.length);assert.equal(final.field60.actors.sweeps-win.field60.actors.sweeps,route.length*4);
reject('outside reviewed west boundary',()=>post.move(4));
if(process.argv[6])fs.writeFileSync(process.argv[6],JSON.stringify(road,null,2));
const restored=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(road),res);
assert.deepEqual(restored.exportCheckpoint,road);assert.deepEqual(restored.state,finalState);
assert.deepEqual(restored.postBattleTwo.status,final);assert.deepEqual(snap(restored.sceneSnapshot),finalMap);
const verifiedVictory=ContinuousCampaign.restorePostBattleTwo(JSON.stringify(victory),res);
assert.deepEqual(verifiedVictory.exportCheckpoint,victory);assert.deepEqual(verifiedVictory.state,committed);assert.deepEqual(snap(verifiedVictory.sceneSnapshot),restoredMap);
console.log(JSON.stringify({previousBaselineIdentical:true,rejected,delay:{commands:alternateCommands,transition:delay.withdrawal,draws:delay.decision.draws,updates,startTick:delayStart.ticks,endTick:release.tick},
 retreat:withdrawal.withdrawal,ready:{operations:ready.operations.length,battle:numeric},victory:{operations:victory.operations.length,status:win,state:committed,roundtrip:true},
 final:{operations:road.operations.length,status:final,state:finalState,route,roundtrip:true},elapsedMs:performance.now()-t},null,2));
