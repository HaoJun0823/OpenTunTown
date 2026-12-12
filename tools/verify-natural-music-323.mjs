import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {sha256,returnAvailability,restoredEvidence} from './natural-continuation-305.mjs';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {probeOriginalField,scanOriginalFieldContact,originalContactSlot} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';

const seedArg=process.argv[3];
const seedText=fs.readFileSync(seedArg,'utf8');
const b=res.restoreCheckpoint(seedText);
const checkpoints=[],contacts=[],talks=[],regionWrites=[],partyChanges=[],scriptEvents={},actionEvidence=[],restorationBoundaries=[],timedEvidence=[],resultBehaviorEvidence=[],restoreRosters=[],committedResultEvents=[],movieEvidence=[],movieBoundaries=[],menuOperations=[],menuRejections=[],resultDirectionEvidence=[],fieldEvidence=[],recordTransitions=[],defeatEvidence=[],resultBankEvidence=[],defeatCommitted=[],paletteEvidence=[],battleEntryEvidence=[],restoreJournals=[],musicEvidence=[],hiddenResidents=[];
let restoreOwner;
assert(b.committedScript.flags.includes(524),'Expected the committed training/campaign checkpoint');
const moves=[],scripts=[],battles=[],resultDraws=[],zeroPowerWitnesses=[],initial=b.frameCount,output=process.argv[4];
assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8);
assert(["leave-school","haunted-road","consult26","consult10","music-box","patrol202","road344","music-battle","school","entrance","rescue"].includes(stage),'Unknown stage');
assert(output&&!fs.existsSync(output),'Output report must be new');
assert.equal(b.phase,'field');
assert.equal(b.committedWorld.entryId,({"leave-school":273,"haunted-road":522,consult26:480,consult10:480,"music-box":480,patrol202:480,road344:202,"music-battle":344,school:344,entrance:421,rescue:273})[stage]);
if(stage==='leave-school'){
 const index=JSON.parse(fs.readFileSync(new URL('../docs/validation/natural-current-continuation-322.json',import.meta.url),'utf8'));
 const expected=index.checkpoints.find(c=>c.stage==='rescue/record102');
 assert(expected);assert.equal(sha256(seedText),expected.checkpointSha256,'Expected frozen Batch322 seed');
}
const initialParty=b.committedWorld.chnaParty.count;
let snapshot;
function invalidate(){snapshot=undefined;}

let phase='start';
const delta=[[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]];
function current(){if(snapshot)return snapshot;const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);return snapshot={w,e,g,p:offsetToTile(g,w.leader.offset)};}
function point(){const {w,p}=current();return {scene:w.entryId,p,frame:b.frameCount,phase:b.phase};}
function party(){const q=b.committedWorld.chnaParty;return q.slots.filter((a,i)=>i===4||i<q.count).map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,level:a.level,mp:a.mp,maxMp:a.maxMp,skills:a.skills}));}
function state(){return {point:point(),flags:b.committedScript.flags,records:b.committedScript.recordIds,variables:b.committedScript.variables,inventory:b.committedScript.inventory,money:b.committedScript.money,party:party(),elapsed:b.committedWorld.globals.elapsedTime,regionConversation:b.committedWorld.regionConversation??null,partyCount:b.committedWorld.chnaParty.count};}
function log(label,obj){console.log(label,JSON.stringify(obj));}
function settle(){
 const req=b.event;log('battle-start',{request:req,point:point()});const combat=b.beginBattle();combat.enableNativeFrames();
 battleEntryEvidence.push({encounter:req.encounterId,scene:req.sceneId,party:structuredClone(combat.snapshot.party),enemies:structuredClone(combat.snapshot.enemies),boundActors:structuredClone(combat.nativeFrameSnapshot?.actors??[])});
 const paletteSubtract=combat.resultPaletteSubtract;
 combat.resultPaletteSubtract=function(args){
   const numeric=JSON.stringify(this.snapshot),before=Uint8Array.from(this.mapDraft.state.chnaPalette.current),
     fieldBefore=sha256(Uint8Array.from(b.committedWorld.chnaPalette.current)),frame=b.frameCount;
   const result=paletteSubtract.call(this,args);
   const after=Uint8Array.from(this.mapDraft.state.chnaPalette.current),expected=before.slice();
   for(let i=args[0];i<args[0]+args[1];i++)expected[i]=Math.max(0,before[i]-(args[2]&255));
   assert.deepEqual(after,expected);
   assert.equal(JSON.stringify(this.snapshot),numeric);assert.equal(b.frameCount,frame);assert(!b.checkpointAvailable);
   assert.equal(sha256(Uint8Array.from(b.committedWorld.chnaPalette.current)),fieldBefore);
   paletteEvidence.push({encounter:req.encounterId,args:args.slice(),frame,checkpointAvailable:b.checkpointAvailable,beforeMax:Math.max(...before),afterMax:Math.max(...after),beforeSha256:sha256(before),afterSha256:sha256(after),fieldSha256:fieldBefore,numericSha256:sha256(numeric),changed:after.reduce((n,x,i)=>n+(x!==before[i]?1:0),0),zero:after.filter(x=>x===0).length});
   return result;
 };

 if(combat.timedBattleStatus){const initial=structuredClone(combat.timedBattleStatus);timedEvidence.push({kind:'entry',encounter:req.encounterId,request:req,status:initial});log('timed-entry',initial);}let rounds=0;const skills=[];let specialUsed=false,firstAidUsed=false,musicBoxUsed=false;
 for(;rounds<250&&!combat.snapshot.outcome;rounds++){
   if(rounds%10===0)log('battle-progress',{encounter:req.encounterId,rounds,ticks:combat.snapshot.ticks});
   const ticksBefore=combat.snapshot.ticks;
   combat.advance(10000);
   // Ordinary and timed presentations belong to the same live host.
   let present=0;
   while((combat.battlePresentationEvent||combat.battleCallbackPending)&&present++<2000){
     const timed=!!combat.timedCallbackEvent;
     const before=timed?structuredClone(combat.timedBattleStatus):undefined;
     const scan=timed?combat.snapshot.ticks:undefined;
     if(timed&&present===1)log('timed-callback',{scan,status:before});
     if(timed)assert(!b.checkpointAvailable,'Timed owner must not expose field save');
     b.advance();if(b.phase==='stopped')throw Error(b.reason);
     if(timed){
       const after=structuredClone(combat.timedBattleStatus);
       assert.equal(combat.snapshot.ticks,scan,'Nested callback must not advance main scan');
       timedEvidence.push({kind:'callback-step',encounter:req.encounterId,scan,before,after,checkpointAvailable:b.checkpointAvailable});
       if(!after.suspended)log('timed-resume',{scan,status:after});
     }
   }
   if(combat.battlePresentationEvent||combat.battleCallbackPending)throw Error('Battle presentation budget');
   const v=combat.snapshot;if(v.blocked)throw Error(v.blocked.reason);if(v.outcome)break;
   if(v.ready.party){
     const allies=v.party.filter(a=>alive(a)&&a.hp>0).sort((a,c)=>a.hp-c.hp);
     const patient=allies.find(a=>a.maxHp-a.hp>=9&&a.hp<=Math.max(12,Math.floor(a.maxHp*.42)));
     const special=!specialUsed&&v.inventory.some(x=>x.id===124&&x.count>0)&&v.enemies.find(x=>x.entityId===560&&x.hp>0);
     const music=stage==='music-battle'&&!musicBoxUsed&&v.inventory.some(x=>x.id===305&&x.count>0)&&v.enemies.find(x=>x.entityId===364&&alive(x));
     if(music){
       const before=structuredClone(music),stock=v.inventory.find(x=>x.id===305).count;
       const a=combat.scriptedStock(305,music.key,false,true),after=combat.snapshot.enemies.find(x=>x.key===music.key);
       assert.equal(a.partyItemUse.itemId,305);assert.equal(a.partyItemUse.actionId,95);
       assert.equal(a.partyItemUse.before,stock);assert.equal(a.partyItemUse.after,stock);
       assert.equal(a.phase15.phase,11);assert(a.phase15.temporary.released);assert.equal(a.phase15.state.numeric.hits.length,1);
       musicBoxUsed=true;
       const witness={encounter:req.encounterId,kind:'music-box',before,after:structuredClone(after),itemUse:a.partyItemUse,phase:a.phase15.phase,temporary:a.phase15.temporary,hitCount:a.phase15.state.numeric.hits.length,result:a.result.kind,amount:a.result.amount,callbacks:a.phase15.callbacks,frameUpdates:a.phase15.state.frameUpdates};
       musicEvidence.push(witness);skills.push(witness);actionEvidence.push({encounter:req.encounterId,kind:'music-box',source:a.source,target:a.target,amount:a.result.amount,result:a.result.kind});
       log('music-box',witness);
     }else if(special){
       const a=combat.scriptedStock(124,special.key,false,true),after=combat.snapshot.enemies.find(x=>x.key===special.key);
       assert.equal(special.entityId,560);assert.equal(special.maxHp,36896);
       assert.equal(a.partyItemUse.itemId,124);assert.equal(a.partyItemUse.actionId,48);
       assert.equal(a.partyItemUse.before,a.partyItemUse.after);
       assert.equal(after.effectMask>>>31,0);
       assert.deepEqual(after.stocks.filter((_,i)=>i!==3),special.stocks.filter((_,i)=>i!==3));
       assert.equal(a.phase15.phase,11);assert(a.phase15.temporary.released);assert.equal(a.phase15.state.numeric.hits.length,1);
       assert.equal(after.maxHp,5);assert.deepEqual(after.stocks[3],{itemId:0,count:0});specialUsed=true;
       const witness={kind:'item124',target:special.key,entityId:special.entityId,before:special.hp,beforeMaxHp:special.maxHp,after:after.hp,maxHp:after.maxHp,stock3Before:special.stocks[3],stock3After:after.stocks[3],otherStocksPreserved:true,phase:a.phase15.phase,numericHits:a.phase15.state.numeric.hits.length,temporaryReleased:a.phase15.temporary.released,callbacks:a.phase15.callbacks,frameUpdates:a.phase15.state.frameUpdates,amount:a.result.amount,itemUse:a.partyItemUse};skills.push(witness);log('natural-special',witness);
     }else if(patient&&v.inventory.some(x=>(x.id===331||x.id===351)&&x.count>0)){
       const casterBefore=v.party.find(p=>p.key===v.ready.party);
       const itemId=(!firstAidUsed&&v.inventory.some(x=>x.id===351&&x.count>0))||!v.inventory.some(x=>x.id===331&&x.count>0)?351:331;
       const a=combat.scriptedStock(itemId,patient.key,false,true);
       assert.equal(a.partyItemUse.itemId,itemId);
       if(itemId===351)firstAidUsed=true;assert.equal(a.partyItemUse.before-a.partyItemUse.after,1);
       actionEvidence.push({encounter:req.encounterId,kind:'healing-item',source:a.source,target:a.target,beforeHP:patient.hp,afterHP:combat.snapshot.party.find(p=>p.key===patient.key).hp,itemUse:a.partyItemUse,amount:a.result.amount,result:a.result.kind,phase:a.phase15?.phase,casterBefore:{key:casterBefore.key,hp:casterBefore.hp,maxHp:casterBefore.maxHp},casterAfter:combat.snapshot.party.find(p=>p.key===casterBefore.key),temporary:a.phase15?.temporary,hitCount:a.phase15?.state.numeric.hits.length,callbacks:a.phase15?.callbacks,frameUpdates:a.phase15?.state.frameUpdates});
     }
     else{const target=v.enemies.filter(alive).sort((a,c)=>a.hp-c.hp)[0];if(!target){log('no-live-enemy',{ticks:v.ticks,ready:v.ready,enemies:v.enemies});throw Error('No eligible enemy at ready party boundary');}
       const caster=v.party.find(a=>a.key===v.ready.party);
       if(req.encounterId===4&&caster?.skills?.includes(8)&&caster.mp>=10){
         const a=combat.scriptedStock(8,target.key,true,true);
         assert.equal(a.sharedSkillUse?.skillId,8);assert.equal(a.sharedSkillUse.mpBefore-a.sharedSkillUse.mpAfter,10);
         skills.push({source:caster.key,target:target.key,use:a.sharedSkillUse,kind:a.result.kind,amount:a.result.amount});
         log('learned-skill',skills.at(-1));
       }else{
         const a=combat.scriptedAttack(target.key);
         actionEvidence.push({encounter:req.encounterId,kind:'attack',source:a.source,target:a.target,amount:a.result.amount,result:a.result.kind});
       }}
   }else if(v.ready.enemy){
     const turn=combat.scriptedEnemy(true,true);
     if(turn.kind!=='action')log('blocked-turn',{turn,ready:v.ready,enemies:v.enemies,rounds});
     assert.equal(turn.kind,'action',turn.blocked?.reason);
     const a=turn.action;
     actionEvidence.push({encounter:req.encounterId,kind:'enemy',source:a.source,target:a.target,amount:a.result.amount,result:a.result.kind,stock:a.stockUse??null});
     if(a.stockUse&&a.result.kind==='noop'&&a.phase15?.state.numeric?.hits.length===0){
       const prior=v.enemies.find(x=>x.key===a.source),after=combat.snapshot.enemies.find(x=>x.key===a.source);
       assert(prior&&after);const index=a.decision.index;
       assert.equal(prior.stocks[index].count,a.stockUse.before);
       assert.equal(after.stocks[index].count,a.stockUse.after);
       assert.equal(a.stockUse.before-a.stockUse.after,1);
       const witness={source:a.source,entityId:prior.entityId,target:a.target,itemId:a.stockUse.itemId,actionId:a.stockUse.actionId,
         stockBefore:a.stockUse.before,stockAfter:a.stockUse.after,callbacks:a.phase15.callbacks,
         globalUpdates:a.phase15.state.frameUpdates,numericHits:a.phase15.state.numeric.hits.length,amount:a.result.amount,
         round:rounds,ticks:combat.snapshot.ticks,rngBefore:v.rngCursor,rngAfter:combat.snapshot.rngCursor};
       zeroPowerWitnesses.push(witness);log('zero-power-action',witness);

     }
   }
   else {assert(v.ticks>ticksBefore||present>0,'No ready actor or progress');continue;}
   combat.complete();
 }
 const entry= battleEntryEvidence.at(-1);
 for(const a of entry.party.filter(x=>x.entityType===3)){
   const after=combat.snapshot.party.find(x=>x.key===a.key);
   assert(after&&after.entityId===a.entityId&&after.sourceSlot===a.sourceSlot);
   assert.equal(after.hp,a.hp);assert.equal(after.mp,a.mp);
   hiddenResidents.push({encounter:req.encounterId,id:a.entityId,key:a.key,sourceSlot:a.sourceSlot,physicalSlot:a.slot,
      before:a,after:structuredClone(after),entryFrame:entry.boundActors.find(x=>x.id===a.entityId)??null,
      finalFrame:combat.nativeFrameSnapshot?.actors.find(x=>x.id===a.entityId)??null});
 }
 const result=combat.result();
 if(req.encounterId===4)log('native-result-bank',{actors:combat.nativeFrameSnapshot?.actors.map(a=>({slot:a.slot,id:a.id,type:a.type,hp:a.hp,phase:a.phaseWord>>>16,flags:a.flags,locks:a.targetLocks,pathSlot:a.pathSlot,position:a.position,target:a.target,animation:a.animation,variant:a.variant,frame:a.frame,screenX:a.screenX,screenY:a.screenY})),busyPaths:Object.entries(combat.nativePathPoolSnapshot??{}).filter(([k,v])=>v.busy).map(([k])=>k)});
 battles.push({encounter:req.encounterId,outcome:result.outcome,actions:result.actions,ticks:combat.snapshot.ticks,reward:result.reward,skills,...(combat.timedBattleStatus?{timed:combat.timedBattleStatus}:{}),finalParty:combat.snapshot.party.filter(a=>a.active&&a.entityType!==3).map(a=>({key:a.key,entityId:a.entityId,hp:a.hp,maxHp:a.maxHp})),request:req});
 log('battle',battles.at(-1));
 assert([1,2].includes(result.outcome),'Expected real settled battle');
 if(result.outcome===1){
   assert(!restoreOwner);
   const pre=combat.snapshot;
   resultBankEvidence.push({encounter:req.encounterId,outcome:1,frame:b.frameCount,
     party:structuredClone(pre.party),actors:structuredClone(combat.nativeFrameSnapshot?.actors??[]),
     checkpointAvailable:b.checkpointAvailable});
   b.resumeBattle(false,true,false,false);
   return;
 }
 assert(!restoreOwner,'Previous victory not confirmed');
 restoreOwner={encounter:req.encounterId,scene:req.sceneId,evacuatedSlots:combat.battleEntryGeometry?.evacuated.map(a=>a.slot)??[],waits:0,battle:battles.at(-1)};
 restoreOwner.combat=combat;
 restoreOwner.lastEdits=JSON.stringify(combat.resultFollowerBehaviors);
 restoreOwner.behaviorObserved=()=>{
   const edits=combat.resultFollowerBehaviors,text=JSON.stringify(edits);
   if(text===restoreOwner.lastEdits)return;
   restoreOwner.lastEdits=text;
   const snap=combat.snapshot,bank=combat.nativeFrameSnapshot,pool=combat.nativePathPoolSnapshot;
   resultBehaviorEvidence.push({encounter:req.encounterId,scene:req.sceneId,checkpointAvailable:b.checkpointAvailable,edits,
     party:snap.party.map(a=>({key:a.key,id:a.entityId,sourceSlot:a.sourceSlot,active:a.active,hp:a.hp})),
     actors:bank?.actors.map(a=>({slot:a.slot,id:a.id,pathSlot:a.pathSlot??null,pathPcDelta:a.pathPcDelta??null,target:a.target,
       pathBusy:a.pathSlot===undefined?null:pool?.[a.pathSlot]?.busy??null})),
     committed:party().map(a=>a.id)});
 };
 const originalDirection=combat.resultActorDirection;
 combat.resultActorDirection=function(args){
   const id=args[2],before=combat.nativeFrameSnapshot,preNumeric=combat.snapshot;
   const beforeFrame=before?.actors.find(a=>a.id===id);
   const frame=b.frameCount,preSave=b.checkpointAvailable;
   const result=originalDirection.call(this,args);
   const after=combat.nativeFrameSnapshot,postNumeric=combat.snapshot;
   const afterFrame=after?.actors.find(a=>a.id===id);
   assert(beforeFrame&&afterFrame);
   assert.deepEqual(postNumeric,preNumeric,'Direction edit changed numeric result');
   assert.equal(result.id,id);assert.equal(result.direction,args[3]);assert.equal(result.slot,beforeFrame.slot);
   assert.equal(afterFrame.direction,args[3]);assert(!preSave&&!b.checkpointAvailable);
   resultDirectionEvidence.push({encounter:req.encounterId,scene:req.sceneId,args:args.slice(),
     slot:result.slot,id,direction:result.direction,before:beforeFrame,after:afterFrame,
     frames:structuredClone(result.frames),sounds:structuredClone(result.sounds),
     numericBeforeSha256:sha256(JSON.stringify(preNumeric)),numericAfterSha256:sha256(JSON.stringify(postNumeric)),
     frameBefore:frame,frameAfter:b.frameCount,checkpointAvailable:b.checkpointAvailable});
   log('result-direction',resultDirectionEvidence.at(-1));return result;
 };
 b.resumeBattle(false,false,false,true);restoreOwner.behaviorObserved();
}
const applyOriginalPostRestore=ChnaWorldSession.prototype.applyPostRestoreUpdates;
ChnaWorldSession.prototype.applyPostRestoreUpdates=function(...args){
 const owner=restoreOwner;
 assert(owner&&owner.waits===1);
 const n=this.events.length;
 const result=applyOriginalPostRestore.apply(this,args);
 const rows=this.events.slice(n).filter(e=>e.kind==='post-restore-map-sweep').map(e=>e.summary);
 assert.equal(rows.length,20);
 owner.sweepRows=rows;
 restoreJournals.push({encounter:owner.encounter,scene:owner.scene,rows});
 return result;
};
function finishRestoration(owner){
 const result=b.postRestoreUpdateResult,info=owner.returnInfo,rows=owner.sweepRows;
 assert.equal(owner.waits,1);assert.equal(result?.kind,'applied');assert.equal(result.encounter,owner.encounter);
 assert.equal(result.scene,owner.scene);assert(info&&rows);
 assert.deepEqual(info.evacuatedSlots,owner.evacuatedSlots);
 if(info.evacuatedSlots.length===0){
   assert.deepEqual(info,{evacuatedSlots:[],hasPreview:false,stages:0,frames:0,hasRestoration:false});
   assert.equal(result.returnCandidate,undefined);
 }else{assert.equal(result.returnCandidate,'applied');assert(info.hasRestoration);}
 assert.deepEqual(rows.map(r=>r.tick),Array.from({length:20},(_,i)=>i+1));
 for(let i=1;i<rows.length;i++)assert.equal(rows[i].rngBefore,rows[i-1].rngAfter);
 owner.battle.currentRestore={result,waits:owner.waits,returnInfo:info,sweeps:rows.length,rngBefore:rows[0].rngBefore,rngAfter:rows.at(-1).rngAfter,
  visited:rows.reduce((n,r)=>n+r.visited,0),dispatched:rows.reduce((n,r)=>n+r.dispatched,0),
  moves:rows.flatMap(r=>r.events).filter(e=>e.kind==='move').length,draws:rows.flatMap(r=>r.events).filter(e=>e.kind==='frame').length,
  sounds:rows.flatMap(r=>r.events).filter(e=>e.kind==='sound').length,phaseAfterAck:b.phase,checkpointAvailable:b.checkpointAvailable};
 log('formal restore',owner.battle.currentRestore);
 restoreOwner=undefined;
}
function drain(choice=0){
 const battleStart=battles.length;
 const kinds={};
 for(let i=0;b.phase==='script'&&i<10000;i++){
   const ev=b.event;assert(ev);kinds[ev.kind]=(kinds[ev.kind]??0)+1;scriptEvents[ev.kind]=(scriptEvents[ev.kind]??0)+1;
   if(ev.kind==='dialogue'&&process.argv.includes('--dialogue-log'))log('dialogue',ev.text);
   if(ev.kind==='wait'&&(ev.resultPresentation===0x47||ev.resultPresentation===0x25)){
     const p=b.preparedDefeat;
     assert(p&&p.opcode===ev.resultPresentation&&p.plan.settlement.outcome===1);
     assert(!b.checkpointAvailable);
     const before={money:b.displayScript.money,creative:b.displayWorld.chnaParty.creativePoints,rng:b.displayWorld.randomCursor,trace:b.trace};
     assert.throws(()=>b.resumeBattle(false,true));assert.throws(()=>b.exportCheckpoint());
     assert.deepEqual({money:b.displayScript.money,creative:b.displayWorld.chnaParty.creativePoints,rng:b.displayWorld.randomCursor,trace:b.trace},before);
     if(ev.resultPresentation===0x47)assert.equal(before.trace.at(-1).opcode,0x47);
     else{
       const prev=defeatEvidence.at(-1);
       assert(prev&&prev.opcode===0x47);assert.deepEqual(prev.plan,p.plan.retreat);
       assert(!before.trace.slice(prev.traceLength).some(t=>t.opcode===0x25));
     }
     defeatEvidence.push({opcode:ev.resultPresentation,encounter:p.plan.encounterId,plan:p.plan.retreat,
       money:before.money,creative:before.creative,rng:before.rng,traceLength:before.trace.length,trace:before.trace.slice(-3),
       checkpointBlocked:true,duplicateResumeBlocked:true,frame:b.frameCount});
   }
   if(ev.kind==='battle'){assert(battles.length-battleStart<16,'Natural repeated encounter audit budget');settle();}
   else{
     if(ev.kind==='wait'&&ev.resultMapRestored){
       assert(restoreOwner,'Restore without victory owner');assert(!b.checkpointAvailable);
       restoreOwner.waits++;restoreOwner.returnInfo=returnAvailability(b,restoreOwner.evacuatedSlots);
       restorationBoundaries.push({encounter:restoreOwner.encounter,scene:restoreOwner.scene,checkpointAvailable:b.checkpointAvailable,returnInfo:restoreOwner.returnInfo});
       const w=b.displayWorld,e=w.world.entry(w.entryId),p=w.chnaParty;
       restoreRosters.push({encounter:restoreOwner.encounter,scene:w.entryId,checkpointAvailable:b.checkpointAvailable,count:p.count,
         rows:p.slots.flatMap((a,i)=>i===4||i<p.count?[{slot:i,id:a.id,recordId:e.entities.records[i].field00,behavior:e.entities.records[i].field12,pc:e.entities.records[i].field20,
         pathSlot:w.actors[i]?.pathSlot??null,target:w.actors[i]?.target??null,hp:a.hp,level:a.level}]:[])});

     }
     if(ev.kind==='wait'&&b.resultBattleFrame){
       const view=b.resultBattleFrame;
       const image=renderOriginalBattleFrame(res,b.displayWorld,view,b.screenText);
       assert.equal(image.rgba.length,320*200*4);
       resultDraws.push({frame:b.frameCount,checkpointAvailable:b.checkpointAvailable,partial:image.partial,rgba:sha256(image.rgba),actors:view.actors.length,
         positions:view.actors.map(a=>({slot:a.slot,id:a.id,x:a.screenX,y:a.screenY,direction:a.direction})),
         paletteMax:view.palette?Math.max(...view.palette.current):null});
     }
     let selected;
    if(ev.kind==='choice'){
      if(Array.isArray(choice)){assert(choice.length,'Missing explicit choice');selected=choice.shift();}
      else selected=choice;
      assert(Number.isInteger(selected)&&selected>=0&&selected<ev.options.length);
      log('choice',{index:selected,count:ev.options.length,target:ev.options[selected].target});
    }
    if(ev.kind==='movie'){
      assert(!b.checkpointAvailable);
      const before=b.frameCount;
      b.advance(selected);
      const f=b.movieFrame;
      if(f&&f.index===ev.nextFrame){
        assert.equal(f.indices.length,64000);assert.equal(f.palette6.length,768);
        assert(f.palette6.every(x=>x<=63));
        movieEvidence.push({archive:ev.archive,start:ev.start,count:ev.count,requested:ev.nextFrame,remaining:ev.remaining,
          index:f.index,kind:f.kind,written:f.written,skipped:f.skipped,
          indicesSha256:sha256(f.indices),paletteSha256:sha256(f.palette6),
          frameBefore:before,frameAfter:b.frameCount,phaseAfter:b.phase,checkpointAvailable:b.checkpointAvailable});
      }else{
        movieEvidence.push({archive:ev.archive,start:ev.start,count:ev.count,requested:ev.nextFrame,remaining:ev.remaining,
          observed:false,frameBefore:before,frameAfter:b.frameCount,phaseAfter:b.phase});
      }
      if(ev.remaining===1)movieBoundaries.push({archive:ev.archive,start:ev.start,count:ev.count,frame:b.frameCount,
        nextKind:b.event?.kind??null,phase:b.phase,checkpointAvailable:b.checkpointAvailable});
    }else b.advance(selected);
    if(ev.kind==='wait'&&ev.resultMapRestored)finishRestoration(restoreOwner);
    if(restoreOwner&&b.phase==='script')restoreOwner.behaviorObserved();
   }
 }
 assert.equal(b.phase,'field',b.reason??'script budget');
 if(defeatEvidence.length&&!defeatCommitted.length){
   const events=b.events;
   const retreat=events.filter(e=>e.kind==='battle-retreat'),restored=events.filter(e=>e.kind==='battle-result'&&e.phase==='restored'&&e.outcome===1),
     mapRestore=events.filter(e=>e.kind==='presentation-request'&&e.opcode===0x25&&e.service==='map-restore');
   assert.equal(retreat.length,1);assert.equal(restored.length,1);assert.equal(mapRestore.length,1);
   defeatCommitted.push({retreat,restored,mapRestore,
     resultEvents:events.filter(e=>e.kind.startsWith('battle-result-')||e.kind==='battle-presentation')});
 }

 assert(!restoreOwner,'Unacknowledged victory owner at field');
 if(battles.slice(battleStart).some(x=>x.outcome===2))committedResultEvents.push(...b.events.filter(e=>['battle-result-behavior','battle-result-type','battle-result-direction','battle-result-restore'].includes(e.kind)));
 return kinds;
}
function transactionState(){
 const w=b.committedWorld,q=w.chnaParty;
 return {records:b.committedScript.recordIds.slice(),regionConversation:w.regionConversation??null,party:q.slots.flatMap((a,i)=>i===4||i<q.count?[{slot:i,id:a.id}]:[])};
}
function observe(before,after,done,kinds){
 if(JSON.stringify(before.records)!==JSON.stringify(after.records)){
   recordTransitions.push({point:point(),before:before.records,after:after.records,done});
 }

 if(before.regionConversation!==after.regionConversation){
   const row={point:point(),before:before.regionConversation,after:after.regionConversation,done};
   regionWrites.push(row);log('region-register',row);
 }
 if(JSON.stringify(before.party)!==JSON.stringify(after.party)){
   const row={point:point(),before:before.party,after:after.party,done,kinds};
   partyChanges.push(row);log('party-change',row);
 }
}
function fieldSnapshot(){
 const {w,e}=current(),party=w.chnaParty;
 const rows=party.slots.flatMap((p,i)=>i<party.count||i===4?[{
   slot:i,id:p.id,recordId:e.entities.records[i].field00,hp:p.hp,maxHp:p.maxHp,
   position:e.entities.prefixValues[i],leaderOffset:i===4?w.leader.offset:null,
   behavior:e.entities.records[i].field12,pathSlot:w.actors[i]?.pathSlot??null,
   target:w.actors[i]?.target??null,prepared:w.actors[i]?.prepared??false,
   pathCursor:w.actors[i]?.pathSlot===undefined?null:w.pathPool?.[w.actors[i].pathSlot]?.cursor??null
 }]:[]);
 const pool=Object.entries(w.pathPool??{}).filter(([,p])=>p.busy).map(([slot,p])=>({
   slot:Number(slot),cursor:p.cursor,owners:w.actors.flatMap((a,i)=>a.pathSlot===Number(slot)?[i]:[]),specialOwners:[...(w.chnaRestoredLead?.actor.pathSlot===Number(slot)?['restored-lead']:[]),...(w.chnaTemporaryLead?.actor.pathSlot===Number(slot)?['temporary-lead']:[])],detached:w.detachedPathSlots?.includes(Number(slot))??false,sha256:sha256(Uint8Array.from(p.bytes))}));
 return {point:point(),rng:w.randomCursor,checkpointAvailable:b.checkpointAvailable,rows,pool};
}
function input(d){
 const before=point(),n=b.completedScripts.length,prior=transactionState();
 b.tick(d);invalidate();const kinds=drain(),after=point(),done=b.completedScripts.slice(n);
 moves.push({d,before,after,kinds,done});scripts.push(...done);observe(prior,transactionState(),done,kinds);
 const events=b.events.filter(e=>['move','path-search','place','type','scene-load','collision','random','frame'].includes(e.kind));
 const counts={};for(const e of events)counts[e.kind]=(counts[e.kind]??0)+1;
 const followers=events.filter(e=>e.slot>=0&&e.slot<4&&['move','path-search','place','type'].includes(e.kind));
 const transitions=events.filter(e=>e.kind==='scene-load');
 if(before.scene!==after.scene||JSON.stringify(prior)!==JSON.stringify(transactionState()))fieldEvidence.push({direction:d??null,before,after,counts,followers,transitions,done,stable:fieldSnapshot()});

 if(Object.keys(kinds).length||before.scene!==after.scene)log('input',{d,before,after,kinds,done,flags:b.committedScript.flags.slice(-15)});
 return after;
}
function stable(){for(let i=0;!b.checkpointAvailable&&i<100;i++)input(undefined);assert(b.checkpointAvailable);}
function save(label){
 stable();const text=b.exportCheckpoint();assert.equal(res.restoreCheckpoint(text).exportCheckpoint(),text);
 fs.writeFileSync(output+'.'+label+'.checkpoint',text,{flag:'wx'});
 checkpoints.push({label,sha256:sha256(text),...status(),field:fieldSnapshot()});
 log('checkpoint',{label,...state()});
}
function bfs(goal,optional=false){
 const {w,e,g,p}=current(),q=[{...p,dirs:[]}],seen=new Set([p.x+','+p.y]);
 for(let i=0;i<q.length;i++){
  const a=q[i];if(goal(a,w,e,g))return a.dirs;
  for(const [d,dx,dy] of delta){
   const x=a.x+dx,y=a.y+dy,k=x+','+y;
   if(seen.has(k)||!probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8)).allowed)continue;
   seen.add(k);q.push({x,y,dirs:[...a.dirs,d]});
  }
 }
 if(optional)return undefined;throw Error('No route '+JSON.stringify(point()));
}
function go(kind,target){
 const start=point(),sc=start.scene,n=scripts.length;
 for(let tries=0;tries<1000;tries++){
  if(kind==='portal'&&point().scene!==sc)return;
  if(kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;
  const {e,g}=current(),region=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind===kind&&(kind==='portal'?r.action.entryId:r.action.scriptId)===target);
  assert(region,'Missing original region '+target);
  const dirs=bfs((a,w,e,g)=>{
   const cell=firstRegionCell(g,a.x,a.y,w.leader.width,w.leader.height);return cell&&containsTile(region,cell.x,cell.y);
  },true);
  if(!dirs){input(undefined);continue;}
  log('route',{kind,target,point:point(),steps:dirs.length});
  if(!dirs.length){input(6);continue;}
  for(const d of dirs){const a=point(),q=input(d);if(q.scene!==sc||kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;if(q.p.x===a.p.x&&q.p.y===a.p.y)break;}
 }
 throw Error('Route budget '+kind+'/'+target);
}
function actor(id){
 const {w,e,g}=current(),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00===id&&r.field08!==3);
 assert(slot>=5,'Actor not active '+id);return {slot,r:e.entities.records[slot],p:offsetToTile(g,e.entities.prefixValues[slot]),w};
}
function talkTo(id,choice=0){
 for(let n=0;n<100;n++){
  stable();const a=actor(id),c=a.w.chnaCamera,f=a.w.actors[a.slot].pose;
  if(f){
    const size=res.frame(f.spriteId,f.frameIndex),x=(a.p.x-c.x)*8+f.offsetX,y=(a.p.y-c.y)*8+f.offsetY;
    // Only normal in-viewport pointer interactions; check the engine
    // target before sending the actual click. No direct script request.
    for(let yy=Math.max(0,y);yy<Math.min(200,y+size.height);yy+=3)for(let xx=Math.max(0,x);xx<Math.min(320,x+size.width);xx+=3){
      const q=b.pointerTarget(xx,yy);
      if(q?.slot===a.slot){const before=point(),n0=b.completedScripts.length,prior=transactionState();b.interact(xx,yy);invalidate();const kinds=drain(choice),done=b.completedScripts.slice(n0);scripts.push(...done);observe(prior,transactionState(),done,kinds);const witness={id,slot:a.slot,x:xx,y:yy,before,after:point(),kinds,done};talks.push(witness);log('talk',witness);return;}
    }
  }
  const dirs=bfs(q=>Math.abs(q.x-a.p.x)<=(10)&&Math.abs(q.y-a.p.y)<=3,true);
  if(!dirs?.length){input(undefined);continue;}
  for(const d of dirs.slice(0,8))input(d);
 }
 throw Error('Actor navigation budget '+id);
}

// Find an ordinary blocked step whose native contact scan selects the
// requested actor. The actual input and script dispatch remain in the engine.
function bump(id){
 for(let n=0;n<120;n++){
  const a=actor(id),{w,g,e}=current();let selected;
  function directionAt(p){
   const strict=!!(w.chnaControls.control&8),lead={...w.leader,offset:g.dataOffset+4*(p.y*g.width+p.x)};
   for(const [d,dx,dy] of delta){
    const probe=probeOriginalField(g,p.x+dx,p.y+dy,lead.width,lead.height,strict);
    if(probe.allowed||!(probe.flags&0x0a000000))continue;
    const hit=scanOriginalFieldContact(g,lead,d,strict);
    if(hit&&originalContactSlot(g,e.entities,hit.cell,i=>w.actors[i]?.contactWord??e.entities.records[i].field18)===a.slot)return d;
   }
  }
  const dirs=bfs(p=>{const d=directionAt(p);if(d===undefined)return false;selected=d;return true;},true);
  if(!dirs){input(undefined);continue;}
  if(dirs.length){for(const d of dirs.slice(0,8))input(d);continue;}
  const ref=(w.actors[a.slot]?.contactWord??a.r.field18)&0x7fff,old=scripts.length;
  input(selected);
  if(scripts.slice(old).some(q=>q.reference===ref)){const witness={id,slot:a.slot,direction:selected,ref,point:point(),done:scripts.slice(old)};contacts.push(witness);log('bump',witness);return;}
 }
 throw Error('Contact navigation budget '+id);
}
// Deliberately seek the actual original live encounter actor, rather
// than expect a battle just because an unrelated NPC was spoken to.
// Stay on the road until near the moving target, then use real field steps.
function portal(target){
 const from=point().scene;go('portal',target);assert.equal(point().scene,target,'Portal from '+from);save('scene'+target);
}
function status(){const s=state(),party=current().w.chnaParty;return {...s,equipment:party.slots[4].equipment,calculated:party.slots[4].calculated,action:party.slots[4].actionId,cp:party.creativePoints};}

function report(error){
 const result={batch:323,currentPolicy:323,stage,seedSha256:sha256(seedText),scope:'Continuation of the new-game natural campaign checkpoint, ordinary movement, original contacts and combat inputs; no injected flags, items, position or result.',phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,resultDraws,zeroPowerWitnesses,checkpoints,contacts,talks,regionWrites,partyChanges,scriptEvents,actionEvidence,restorationBoundaries,timedEvidence,resultBehaviorEvidence,restoreRosters,committedResultEvents,movieEvidence,movieBoundaries,menuOperations,menuRejections,resultDirectionEvidence,fieldEvidence,recordTransitions,defeatEvidence,resultBankEvidence,defeatCommitted,paletteEvidence,battleEntryEvidence,musicEvidence,hiddenResidents,...(restoreJournals.length?{restoreJournals}:{})};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}

function finish(label){save(label);phase=label;report();}
function menu(kind,value,amount){
 stable();
 const before=status(),mode=kind==='dev'?'development':'manufacture';
 b.openFieldItems(mode);drain();
 const result=kind==='dev'?b.allocateDevelopment(value,amount):b.manufactureDevelopment(value,amount);
 b.closeFieldItems();invalidate();
 const after=status();
 assert.equal(before.point.frame,after.point.frame);
 const row={kind,value,amount,before,after,result};menuOperations.push(row);
 log('field-menu',{kind,value,amount,money:after.money,cp:after.cp,inventory:after.inventory});
}
try{
 phase=stage;
 assert.equal(b.committedWorld.regionConversation,324);
 if(stage==='leave-school'){
   assert.deepEqual(b.committedScript.recordIds,[102]);portal(274);portal(420);portal(515);portal(522);finish('scene522-ready');
 }else if(stage==='haunted-road'){
   portal(367);portal(365);portal(363);portal(301);portal(223);portal(201);portal(476);portal(478);portal(480);finish('scene480-ready');
 }else if(stage==='consult26'){
   talkTo(26);finish('consult26');
 }else if(stage==='consult10'){
   talkTo(10);finish('consult10');
 }else if(stage==='music-box'){
   go('script',721);stable();assert.equal(point().scene,480);assert.deepEqual(b.committedScript.recordIds,[103]);
   assert(b.committedScript.inventory.some(x=>x.id===305&&x.count===1));finish('record103');
 }else if(stage==='patrol202'){
   portal(481);go('script',110);stable();assert.equal(point().scene,479);save('scene479');portal(477);portal(202);finish('scene202-ready');
 }else if(stage==='road344'){
   portal(222);portal(300);portal(344);finish('scene344-ready');
 }else if(stage==='music-battle'){
   go('script',741);stable();assert(battles.some(x=>x.encounter===45&&x.outcome===2));assert(musicEvidence.length);finish('victory45');
 }else if(stage==='school'){
   portal(364);portal(366);portal(521);portal(516);portal(421);finish('scene421-ready');
 }else if(stage==='entrance'){
   portal(273);finish('scene273-ready');
 }else if(stage==='rescue'){
   go('script',716);save('record104');
   assert.deepEqual(b.committedScript.recordIds,[104]);assert.equal(point().scene,158);phase='record104';report();
 }
}catch(e){if(b.checkpointAvailable)save('partial');report(String(e));console.error(e.stack);process.exitCode=1;}
finally{ChnaWorldSession.prototype.applyPostRestoreUpdates=applyOriginalPostRestore;}
