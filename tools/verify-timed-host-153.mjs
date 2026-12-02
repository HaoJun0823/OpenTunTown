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

// The only diagnostic numerical change is lead HP/maxHP. No source
// ORC, CHNA, RNG, enemy profile, action or countdown is altered.
const victory=process.argv.includes("--victory"), recovery=process.argv.includes("--recovery");
const {world,script}=res.seedRoom(274);
script.flags=[];script.inventory=[{id:125,count:2}];
const party=structuredClone(world.chnaParty);
party.slots[4].hp=party.slots[4].maxHp=4000;
if(victory){party.slots[4].base[0]=200;party.slots[4].calculated[0]=201;}
const state={...world,globals:{...world.globals,flags:script.flags.slice()},activeChapter:1,chnaParty:party,
 pendingScript:{scene:274,slot:0,reference:40000,cause:'system'}};
const original=state.world.exportEdits();
// Test-only original dispatcher fixture, not a natural reachability claim.
// All battle entry, waits, nested events, input and audio use the real host.
const game=res.diagnosticRoom(274,true);
game.state=state;game.script=script;game.openScript();
const req=game.event;
assert.equal(game.phase,'script',game.reason);
assert.equal(req.kind,'battle');assert.deepEqual(req.interlude,{counter:600,reference:1013});
const b=game.beginBattle();
assert.equal(b.timedBattleStatus,undefined);
b.enableNativeFrames();
assert.equal(b.timedBattleStatus.clock,'serial-host');
assert.equal(b.timedBattleStatus.dispatch,undefined);
assert.deepEqual(b.timedBattleStatus.registers,{modeByte:1,currentOffset:null,secondary:null});
assert.equal(b.advance(100),1);
assert.equal(b.timedBattleStatus.state.counter,600); // first tutorial owns the tail
const tutorial=[];
while(b.battlePresentationEvent){
 const held=b.snapshot;
 tutorial.push(b.battlePresentationEvent.ticks);
 assert.equal(game.event,b.battlePresentationEvent);
 game.advance();assert.equal(game.phase,'script',game.reason);assert.deepEqual(b.snapshot,held);
 game.drainAudio();
}
assert.deepEqual(tutorial,[600,55555,0,55555]);
assert.equal(b.timedBattleStatus.state.counter,599);
assert(b.mapActorGlobals().flags.includes(56));
let actionBoundaries=0,actions=0,iterations=0;
const enemyTurn=()=>{
 const before=b.snapshot,timer=b.timedBattleStatus.state.counter;
 b.beginNativeAction({kind:'enemy',whilePartySelecting:true});
 let q,n=0;
 do{
   q=b.stepNativeAction();n++;actionBoundaries++;
   assert.equal(b.snapshot.ticks,before.ticks);
   assert.equal(b.timedBattleStatus.state.counter,timer);
   assert(n<10000);
 }while(q.kind==='running');
 assert.equal(q.turn.kind,'action',JSON.stringify(q.turn));
 b.complete();actions++;
};
while(!b.snapshot.outcome&&!b.timedBattleStatus.suspended&&iterations++<1000){
 if(b.snapshot.ready.enemy)enemyTurn();
 else assert(b.advanceWhileSelecting(30)>0);
}
assert.equal(b.snapshot.ticks,599);assert.equal(actions,12);
const held=b.snapshot,bank=b.nativeFrameSnapshot,pool=b.nativePathPoolSnapshot,due=b.timedBattleStatus;
assert.equal(due.state.counter,2);assert.equal(due.registers.currentOffset,8);
assert(due.suspended&&!due.blocked);
assert.equal(held.statusEffects.length,1);
const effect=held.statusEffects[0],baseSlot=state.world.entry(274).entities.records.length;
assert.equal(effect.native.phaseWord>>>16,5);assert.equal(effect.native.locked,false);
assert.deepEqual(due.dispatch,{slot:baseSlot+effect.poolSlot,phase:5,origin:'main-scan',byteOffset:(baseSlot+effect.poolSlot)*4});
assert.equal(due.freezeRows[due.dispatch.slot].flags,(effect.native.flags|0x04000000)>>>0);
const dueBoundaries=actionBoundaries;
let dialogues=0,resumes=0;
while(b.timedBattleStatus.suspended&&resumes++<1000){
 const e=b.timedBattleStatus.event;
 assert(['battle-action','dialogue'].includes(e.kind));
 if(e.kind==='dialogue')dialogues++;
 assert.deepEqual(b.snapshot,held);assert.deepEqual(b.nativeFrameSnapshot,bank);assert.deepEqual(b.nativePathPoolSnapshot,pool);
 assert(b.battleCallbackPending);assert(!b.commandMenuAvailable);
 const soundBefore=b.nativeSoundsSince(0);
 assert.equal(game.event,b.timedCallbackEvent);
 assert.throws(()=>game.resumeBattle(),/timed callback still owns/);
 game.advance();assert.equal(game.phase,'script',game.reason);assert.equal(b.snapshot.ticks,599);
 const next=game.event;game.drainAudio();
 assert.deepEqual(b.nativeSoundsSince(0).sounds.slice(0,soundBefore.next),soundBefore.sounds);
 assert.deepEqual(b.nativeSoundsSince(soundBefore.next).sounds,b.nativeSoundsSince(0).sounds.slice(soundBefore.next));
 if(!b.battleCallbackPending)break;
}
const done=b.timedBattleStatus,after=b.snapshot;
assert.equal(dialogues,4);assert.equal(done.commands,123);assert.equal(done.innerFrames,68);
assert.deepEqual(done.state,{counter:0,reference:1013});assert.deepEqual(done.registers,{modeByte:1,currentOffset:null,secondary:null});
assert(!done.suspended&&!done.blocked);assert.equal(after.actions,12);
assert.deepEqual(after.inventory,[{id:125,count:1}]);
assert.deepEqual(after.statusEffects,[{...effect,native:{...effect.native,flags:(effect.native.flags&0xfbffffff)>>>0}}]);
assert.deepEqual(after.statusEvents,held.statusEvents);
assert.equal(after.rngCursor,held.rngCursor);
assert.deepEqual(after.party,held.party);
const hidden=after.enemies.find(a=>a.entityId===546);
assert.equal(hidden.entityType,3);assert.equal(hidden.hp,60);assert.equal(hidden.positionOffset,22200);assert(!hidden.withdrawn);
assert.equal(b.mapActorSweeps.filter(s=>s.clock==='interlude').length,68);
assert(b.nativeFrameSnapshot.actors.every(a=>!(a.flags&0x04000000)));
// Resume the same battle; its phase5 clock must actually advance again.
const continuedStart=b.snapshot.ticks;
let count=0;
while(b.snapshot.ticks<continuedStart+10&&count++<100){
 assert(!b.snapshot.outcome);
 if(b.snapshot.ready.enemy)enemyTurn();
 else assert(b.advanceWhileSelecting(Math.min(10,continuedStart+10-b.snapshot.ticks))>0);
}
assert.equal(b.snapshot.ticks,609);
const liveEffect=b.snapshot.statusEffects.find(e=>e.poolSlot===effect.poolSlot);
assert(liveEffect);assert(liveEffect.native.scans>effect.native.scans);
assert.equal(b.timedBattleStatus.state.counter,0);assert.equal(b.timedBattleStatus.tick,599);
assert.deepEqual(state.world.exportEdits(),original);
assert.equal(game.event.kind,'battle');
assert.equal(game.event.interlude.counter,600);
assert.equal(game.checkpointAvailable,false);
const continued={ticks:b.snapshot.ticks,actions:b.snapshot.actions,effectScans:liveEffect.native.scans,counter:b.timedBattleStatus.state.counter};
const recoveryActions=[];
let turns=0,completion;
while((victory||recovery)&&!b.snapshot.outcome&&turns++<(victory?120:500)){
 const q=b.snapshot;
 if(q.ready.party){
   const target=q.enemies.filter(a=>a.active&&a.entityType!==3&&a.hp>0&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];
   if(!target){completion={kind:'blocked',reason:'No attackable target'};break;}
   b.scriptedAttack(target.key);b.complete();
 }else if(q.ready.enemy){
   const turn=b.scriptedEnemy(true,true);
   if(turn.kind!=='action'){completion={kind:'blocked',reason:turn.blocked?.reason,decision:turn.blocked?.decision};break;}
   const a=turn.action;
   if(a.decision?.group==='recovery'){
     recoveryActions.push({source:a.source,target:a.target,stock:a.stockUse,phase:a.phase15?.phase,
       hits:a.areaHits?.map(h=>({target:h.target,kind:h.result.kind,amount:h.result.amount})),
       targetDraw:a.targetDraw});
   }
   b.complete();
   if(recovery&&recoveryActions.length){completion={kind:'recovery-verified',ticks:b.snapshot.ticks,actions:b.snapshot.actions};break;}
 }else if(!b.advance(200)){completion={kind:'blocked',reason:'No advancing battle'};break;}
 if(turns%40===0)console.log('post-callback progress',turns,b.snapshot.ticks,b.snapshot.actions);
}
if(b.snapshot.outcome){
 const settlement=b.result();
 game.resumeBattle();let n=0;
 while(game.phase==='script'&&n++<500){
   const e=game.event;
   assert(e&&['dialogue','wait','choice'].includes(e.kind));
   game.advance(e.kind==='choice'?0:undefined);
 }
 completion={kind:game.phase==='field'?'committed':'blocked',reason:game.reason,outcome:settlement.outcome,
   ticks:b.snapshot.ticks,actions:settlement.actions,inventory:game.committedScript.inventory,
   flags:game.committedScript.flags,money:game.committedScript.money};
}
completion??={kind:!victory&&!recovery?'continued':'bounded-stop',turns};
if(victory){
 assert.equal(completion.kind,'committed',JSON.stringify(completion));
 assert.equal(completion.outcome,2);assert.equal(completion.ticks,1303);assert.equal(completion.actions,23);
 assert.equal(completion.money,640);assert(completion.flags.includes(56));
}
if(recovery){
 assert.equal(completion.kind,'recovery-verified',JSON.stringify(completion));
 const a=recoveryActions[0];
 assert.equal(a.source,'E0');assert.equal(a.target,'FALL');assert.equal(a.phase,11);
 assert.equal(a.stock.itemId,134);assert.equal(a.stock.actionId,57);assert.equal(a.stock.before,1);assert.equal(a.stock.after,0);
 assert.equal(a.targetDraw,undefined);
 assert.deepEqual(a.hits,[{target:'E0',kind:'heal',amount:28},{target:'E3',kind:'heal',amount:31},{target:'E4',kind:'heal',amount:27}]);
}
console.log('post-callback result',JSON.stringify({completion,recoveryActions}));
const report={batch:153,scope:'Full original timer through the normal serial-host battle config, original first tutorial, explicit high-HP test lead; no register or shortened timer seed. Not a natural mainline party or native concurrent timing.',
 tutorial,clock:'serial-host',initialRegisterSeed:false,publicGameHost:true,
 initialCounter:600,diagnosticLeadHp:4000,...(victory?{diagnosticLeadAttack:201}:{}),request:req.interlude,outerScans:599,actions:12,actionBoundaries:dueBoundaries,
 dispatch:due.dispatch,innerFrames:done.innerFrames,commands:done.commands,dialogues,normalEnd:true,registers:done.registers,
 hpAtCallback:held.party.find(a=>a.active).hp,inventoryAfter:after.inventory,
 passiveEffect:{kind:effect.kind,poolSlot:effect.poolSlot,phase:5,elapsedBefore:effect.elapsed,elapsedAfter:after.statusEffects[0].elapsed,remaining:effect.remaining,scans:effect.native.scans,excluded:true},
 hidden:{id:hidden.entityId,type:hidden.entityType,hp:hidden.hp,position:hidden.positionOffset},
 continued,completion,recoveryActions,
 originalWorldUnchanged:true,productionHost:true};
if(process.argv[3]&&!process.argv[3].startsWith("--"))fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
