import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};
function make(scene,chapter,reference,extra={},diagnostic=true){
 const {world,script}=res.seedRoom(scene);
 if(diagnostic){script.flags=[56];script.inventory=[{id:125,count:2}];}
 const state={...world,globals:{...world.globals,flags:script.flags.slice()},activeChapter:chapter,pendingScript:{scene:world.entryId,slot:0,reference,cause:'system'}};
 return {m:new ChnaWorldSession(res.runtime,state,res.chapters,script,{...seeds,...extra}),state,script};
}





import {createHash} from 'node:crypto';
const registers={modeByte:1,currentOffset:20,secondary:0x22};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function enter(counter,diagnostic=true,withItem=true){
 const {m,state,script}=make(274,1,40000,{},diagnostic);
 if(diagnostic&&!withItem){
   // Rebuild from a matching explicit seed rather than altering
   // the already-owned CHNA VM's carried inventory.
   const next={...script,inventory:[]};
   return enterWith(new ChnaWorldSession(res.runtime,state,res.chapters,next,seeds),state,counter);
 }
 return enterWith(m,state,counter);
}
function enterWith(m,state,counter){
 const original=state.world.exportEdits();
 const request=m.run();
 assert.equal(request.kind,'battle');assert.deepEqual(request.interlude,{counter:600,reference:1013});
 assert.throws(()=>m.beginBattle(res.battleResources),/outer interlude owner not migrated/);
 const b=m.beginBattle(res.battleResources,{...(counter===undefined?{}:{counter}),dispatchSlot:2,registers});
 assert.deepEqual(b.request,request);
 assert.throws(()=>b.advance(1),/continuous native clock/);
 assert.throws(()=>b.enemy(),/numeric-only/);
 b.enableNativeFrames();
 return {m,state,b,original};
}
function battleEnd(b,m,state,original){
 let rounds=0;
 while(!b.snapshot.outcome&&rounds++<300){
   const s=b.snapshot;
   if(s.ready.party){
     const t=s.enemies.find(a=>a.active&&a.entityType!==3&&!(a.flags&0x200004));
     assert(t);b.scriptedAttack(t.key);b.complete();
   }else if(s.ready.enemy){
     const t=b.scriptedEnemy(true,true);assert.equal(t.kind,'action',JSON.stringify(t));b.complete();
   }else assert(b.advance(200)>0);
 }
 assert.equal(b.snapshot.outcome,1);
 const result=b.result();
 const finalEnemy=result.enemyReset.find(a=>a.entityId===546);
 assert(finalEnemy&&!finalEnemy.withdrawn&&finalEnemy.hpBefore===60&&finalEnemy.hpAfter===60);
 let e=m.resumeBattle(),n=0;
 while((e.kind==='dialogue'||e.kind==='wait')&&n++<1000)e=e.kind==='wait'&&e.requiresWorldUpdate?m.advanceWorldFrame():m.advance();
 assert.equal(e.kind,'end',JSON.stringify(e));
 const commit=m.finish();
 assert.notEqual(commit.world.kind,'blocked');assert(commit.script);
 assert.deepEqual(state.world.exportEdits(),original);
 return {outcome:result.outcome,ticks:b.snapshot.ticks,actions:result.actions,rngCursor:result.rngCursor,
   inventoryBeforeReturn:result.inventoryAfter,inventoryAfterReturn:commit.script.inventory,
   finalFlags:commit.script.flags,finalScene:commit.world.state.entryId,normalEnd:true,committed:true};
}
function shortened(withItem){
 const {b,m,state,original}=enter(4,true,withItem);
 assert.equal(b.advance(1),1);assert.equal(b.timedBattleStatus.state.counter,3);
 assert.equal(b.advance(99),2);assert.equal(b.snapshot.ticks,3);
 const held=b.snapshot,bank=b.nativeFrameSnapshot,pool=b.nativePathPoolSnapshot;
 assert.equal(b.timedBattleStatus.state.counter,2);
 assert.equal(b.timedBattleStatus.registers.currentOffset,8);assert(b.timedBattleStatus.suspended);
 assert.equal(b.timedBattleStatus.freezeRows[1].flags,0);
 assert(b.timedBattleStatus.freezeRows[28].flags&0x04000000);
 for(const act of [()=>b.advance(1),()=>b.advanceWhileSelecting(1),()=>b.beginNativeAction({kind:'enemy'}),
   ()=>b.chooseStance('rest'),()=>b.scriptedEnemy(true,true),()=>b.result(),()=>m.resumeBattle()])
   assert.throws(act,/timed callback still owns/);
 let n=0,dialogues=0,firstHash;
 while(b.timedBattleStatus.suspended&&n++<1000){
   const event=b.timedBattleStatus.event;
   assert(['dialogue','battle-action'].includes(event.kind));
   if(event.kind==='dialogue')dialogues++;
   const view=b.battleVisualFrame;
   if(firstHash===undefined)firstHash=hash(renderOriginalBattleFrame(res,m.worldDraft,view).rgba);
   assert.deepEqual(b.snapshot,held);assert.deepEqual(b.nativeFrameSnapshot,bank);
   assert.deepEqual(b.nativePathPoolSnapshot,pool);
   assert.deepEqual(b.timedBattleStatus.event,event); // paint did not advance
   const q=b.advanceTimedInterlude();
   assert.equal(b.snapshot.ticks,3);
   if(q.kind==='end')break;
 }
 const status=b.timedBattleStatus;
 assert.equal(status.commands,123);assert.equal(status.innerFrames,68);assert.equal(dialogues,4);
 assert.equal(status.state.counter,0);assert.deepEqual(status.registers,registers);assert(!status.suspended);
 assert.equal(b.mapActorSweeps.filter(s=>s.clock==='interlude').length,68);
 assert.equal(b.nativeFrameSnapshot.idleUpdates,3);
 const hidden=b.snapshot.enemies.find(a=>a.entityId===546);
 assert.equal(hidden.entityType,3);assert.equal(hidden.positionOffset,22200);
 assert.equal(hidden.hp,60);assert(!hidden.withdrawn);assert.equal(hidden.gauge,held.enemies.find(a=>a.entityId===546).gauge);
 assert.deepEqual(b.snapshot.inventory,withItem?[{id:125,count:1}]:[]);
 assert(b.nativeFrameSnapshot.actors.every(a=>!(a.flags&0x04000000)));
 assert.throws(()=>b.advanceTimedInterlude(),/No resumable/);
 const post={withItem,requestCounter:b.request.interlude.counter,diagnosticCounter:4,outerScans:3,
   innerFrames:status.innerFrames,commands:status.commands,dialogues,firstHash,hidden:{id:hidden.entityId,type:hidden.entityType,hp:hidden.hp,position:hidden.positionOffset},
   registers:status.registers,inventoryAfterCallback:b.snapshot.inventory};
 const finish=battleEnd(b,m,state,original);
 assert.deepEqual(finish.inventoryAfterReturn,withItem?[{id:125,count:2}]:[{id:125,count:1}]);
 return {...post,finish};
}
function fullCounter(){
 const {m,state,b,original}=enter(undefined,true);
 assert.equal(b.timedBattleStatus.state.counter,600);
 const finish=battleEnd(b,m,state,original),status=b.timedBattleStatus;
 assert.equal(status.state.counter,600-status.tick);
 assert(status.state.counter>2);assert.equal(status.commands,0);assert.equal(status.innerFrames,0);
 assert.equal(status.dispatchSeedValid,false);
 assert.deepEqual(finish.inventoryBeforeReturn,[{id:125,count:2}]);
 assert.deepEqual(finish.inventoryAfterReturn,[{id:125,count:3}]);
 return {initialCounter:600,remaining:status.state.counter,processedHostBoundaries:status.tick,callbackEntered:false,finish};
}
function missingTutorial(){
 const {b}=enter(4,false);
 assert.throws(()=>b.advance(1),/outer tutorial-required/);
 assert.equal(b.snapshot.ticks,1);
 assert.equal(b.timedBattleStatus.state.counter,4);assert.equal(b.timedBattleStatus.innerFrames,0);
 assert.throws(()=>b.advance(1),/timed callback still owns/);
 return {blocked:b.timedBattleStatus.blocked,ticks:b.snapshot.ticks,counter:b.timedBattleStatus.state.counter};
}
function staleDispatch(){
 const {b}=enter(16,true);
 assert.equal(b.advance(100),13);assert.equal(b.timedBattleStatus.state.counter,3);
 const before=b.snapshot,prior=b.timedBattleStatus;
 b.beginNativeAction({kind:'enemy'});
 let boundaries=0,progress;
 do{
   progress=b.stepNativeAction();boundaries++;
   assert.equal(b.timedBattleStatus.state.counter,prior.state.counter);
   assert.equal(b.snapshot.ticks,before.ticks);
   assert(boundaries<10000);
 }while(progress.kind==='running');
 assert.equal(progress.turn.kind,'action');b.complete();
 assert.equal(b.timedBattleStatus.dispatchSeedValid,false);
 assert.throws(()=>b.advance(100),/inherited 8B2A invalidated|freeze deferred/);
 const status=b.timedBattleStatus;
 assert.equal(b.snapshot.ticks,15);assert.equal(status.state.counter,2);
 assert.equal(status.commands,0);assert.equal(status.innerFrames,0);
 assert.equal(b.snapshot.enemies.find(a=>a.entityId===546).entityType,0);
 assert.deepEqual(b.snapshot.inventory,[{id:125,count:2}]);
 assert.throws(()=>b.advanceTimedInterlude(),/No resumable/);
 return {outerScans:b.snapshot.ticks,actionBoundaries:boundaries,remaining:status.state.counter,blocked:status.blocked};
}
const report={batch:150,scope:'Explicit diagnostic ChnaWorldSession owner using real request and live committed serial-host idle scans; initial 8B2A/flag56 seeded; shortened callback not full native outer cadence; full timer ends before callback on this solo seed.',
 cases:[shortened(false),shortened(true)],fullCounter:fullCounter(),missingTutorial:missingTutorial(),staleDispatch:staleDispatch(),productionGuardRetained:true};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
