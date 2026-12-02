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
const {world,script}=res.seedRoom(274);
script.flags=[56];script.inventory=[{id:125,count:2}];
const party=structuredClone(world.chnaParty);
party.slots[4].hp=party.slots[4].maxHp=4000;
const state={...world,globals:{...world.globals,flags:script.flags.slice()},activeChapter:1,chnaParty:party,
 pendingScript:{scene:274,slot:0,reference:40000,cause:'system'}};
const original=state.world.exportEdits(),m=new ChnaWorldSession(res.runtime,state,res.chapters,script,seeds);
const req=m.run(),registers={modeByte:1,currentOffset:20,secondary:34};
assert.equal(req.kind,'battle');assert.deepEqual(req.interlude,{counter:600,reference:1013});
assert.throws(()=>m.beginBattle(res.battleResources),/outer interlude owner not migrated/);
// No shortened timer and no guessed serial-dispatch replacement.
const b=m.beginBattle(res.battleResources,{dispatchSlot:2,registers});
b.enableNativeFrames();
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
 const next=b.advanceTimedInterlude();assert.equal(b.snapshot.ticks,599);
 if(next.kind==='end')break;
}
const done=b.timedBattleStatus,after=b.snapshot;
assert.equal(dialogues,4);assert.equal(done.commands,123);assert.equal(done.innerFrames,68);
assert.deepEqual(done.state,{counter:0,reference:1013});assert.deepEqual(done.registers,registers);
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
const report={batch:151,scope:'Full original timer in real resource serial-host continuous battle; explicit high-HP diagnostic lead, flag56 and initial register seed, not natural mainline or complete DOS concurrent cadence.',
 initialCounter:600,diagnosticLeadHp:4000,request:req.interlude,outerScans:599,actions:12,actionBoundaries:dueBoundaries,
 dispatch:due.dispatch,innerFrames:done.innerFrames,commands:done.commands,dialogues,normalEnd:true,registers:done.registers,
 hpAtCallback:held.party.find(a=>a.active).hp,inventoryAfter:after.inventory,
 passiveEffect:{kind:effect.kind,poolSlot:effect.poolSlot,phase:5,elapsedBefore:effect.elapsed,elapsedAfter:after.statusEffects[0].elapsed,remaining:effect.remaining,scans:effect.native.scans,excluded:true},
 hidden:{id:hidden.entityId,type:hidden.entityType,hp:hidden.hp,position:hidden.positionOffset},
 continued:{ticks:b.snapshot.ticks,actions:b.snapshot.actions,effectScans:liveEffect.native.scans,counter:b.timedBattleStatus.state.counter},
 originalWorldUnchanged:true,productionGuardRetained:true};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
