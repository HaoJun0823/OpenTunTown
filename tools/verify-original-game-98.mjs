import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),initial=res.initialRegisters();

import {alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(initial.script.money,500);assert.equal(initial.party.count,0);
assert.deepEqual(initial.script.flags,[]);assert.deepEqual(initial.script.inventory,[]);
assert.equal(initial.randomCursor,0);assert.equal(initial.clock.hour,5);
const b=res.boot(),frames=[],movieRanges=[];let advances=0;
for(;b.phase==='boot'&&advances<1000;advances++){
 const e=b.event;assert(e&&['movie','wait','dialogue','choice'].includes(e.kind));
 if(e.kind==='movie'){
   if(e.nextFrame===e.start)movieRanges.push({archive:e.archive,start:e.start,count:e.count});
   const i=e.nextFrame;b.advance();const f=b.movieFrame;
   assert.equal(f?.index,i);
   frames.push({index:i,digest:hash(f.indices)});
   if(i===0||i===94){const render=renderOriginalGameFrame(res,b.displayWorld,f);assert.equal(render.rgba.length,256000);}
 }else b.advance(e.kind==='choice'?0:undefined);
}
assert.equal(b.phase,'stopped');assert.match(b.reason,/0x50/);
assert.deepEqual(b.completedScripts,[{scene:5,reference:4,cause:'system'}]);
assert.deepEqual(movieRanges,[{archive:56,start:0,count:1},{archive:56,start:1,count:94}]);
assert.deepEqual(frames.map(f=>f.index),Array.from({length:95},(_,i)=>i));
assert.equal(b.committedScript.variables[0],32);
const boot={phase:b.phase,reason:b.reason,completed:b.completedScripts,movieRanges,frames,advances,trace:b.trace,events:b.events,
 world:{scene:b.committedWorld.entryId,leader:b.committedWorld.leader,camera:b.committedWorld.chnaCamera},script:b.committedScript};
const fields=[];
for(const id of [5,200,506,531,552]){
 const s=res.diagnosticRoom(id),first=s.committedWorld,steps=[];let clocks=0,packed=0;
 for(let i=0;i<30;i++){
   assert.equal(s.phase,'field');const before=s.committedWorld;
   const dir=[6,6,2,2,4,4,0,0][i%8];s.tick(dir);
   assert.equal(s.phase,'field',s.reason);const after=s.committedWorld;
   clocks+=s.events.filter(e=>e.kind==='clock'&&e.source==='main-frame').length;
   packed+=s.events.filter(e=>e.kind==='packed-sweep').length;
   steps.push({dir,from:before.leader.offset,to:after.leader.offset,phase:after.chnaSweepPhase});
 }
 assert.equal(s.frameCount,30);assert.equal(clocks,30);assert(packed>0);
 assert(steps.some(q=>q.from!==q.to));
 const frame=renderOriginalGameFrame(res,s.displayWorld);assert.equal(frame.rgba.length,256000);
 fields.push({scene:id,steps,clocks,packed,frameCount:s.frameCount,finalClock:s.committedWorld.globals.worldTime,
  finalLeader:s.committedWorld.leader,drawn:frame.drawn,unprepared:frame.unprepared,renderDigest:hash(frame.rgba),sourceLeader:first.leader});
}
// Unmodified room spawn. No artificial pendingScript, flags, party
// boosts, RNG changes or scripted outcomes are used.
const s=res.diagnosticRoom(82),pre=s.committedWorld;
assert.equal(pre.pendingScript,undefined);assert.equal(pre.randomCursor,0);
s.tick();assert.equal(s.phase,'field');assert.equal(s.frameCount,1);
s.tick();assert.equal(s.phase,'script');assert.equal(s.frameCount,1);
const request=s.committedWorld.pendingScript;
assert.deepEqual(request,{scene:82,slot:29,reference:130,cause:'proximity'});
for(let i=0;i<200&&s.phase==='script'&&s.event?.kind!=='battle';i++)s.advance(s.event?.kind==='choice'?0:undefined);
assert.equal(s.event?.kind,'battle');assert.equal(s.event.encounterId,20);
const battleRequest=s.event,combat=s.beginBattle(),actions=[];
assert.throws(()=>s.resumeBattle());
for(let i=0;i<500&&!combat.snapshot.outcome&&!combat.snapshot.blocked;i++){
 combat.advance(10000);const v=combat.snapshot;if(v.outcome)break;let a;
 if(v.ready.party){const e=v.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0];assert(e);a=combat.attack(e.key);}
 else if(v.ready.enemy){const r=combat.enemy();assert.equal(r.kind,'action');a=r.action;}
 else throw Error('No ready actor');
 combat.complete();actions.push({source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount});
}
assert.equal(combat.snapshot.outcome,1);const settlement=combat.result();
assert.deepEqual(actions,[{source:'E1',target:'P2',kind:'damage',amount:22}]);
s.resumeBattle();for(let i=0;i<200&&s.phase==='script'&&s.event?.kind!=='battle';i++)s.advance(s.event?.kind==='choice'?0:undefined);
assert.equal(s.phase,'field',s.reason);
assert.deepEqual(s.completedScripts,[{scene:82,reference:130,cause:'proximity'}]);
assert.equal(s.frameCount,1);assert.equal(s.committedScript.money,500);
const restored={leader:s.committedWorld.leader,party:s.committedWorld.chnaParty,random:s.committedWorld.randomCursor,script:s.committedScript};
s.tick(6); // A fresh direction supplied while resuming is not replayed.
assert.equal(s.phase,'field');assert.equal(s.frameCount,2);
assert.equal(s.committedWorld.leader.offset,restored.leader.offset);
assert.equal(s.events.filter(e=>e.kind==='clock'&&e.source==='main-frame').length,1);
const diagnosticBattle={scene:82,request,battleRequest,actions,settlement,restored,completed:s.completedScripts,frameCount:s.frameCount,
 continuedClock:s.committedWorld.globals.worldTime,continuedEvents:s.events.map(e=>e.kind)};
const stop=res.diagnosticRoom(202),before=stop.committedWorld;stop.tick(6);
assert.equal(stop.phase,'stopped');assert.match(stop.reason,/region contact dispatcher/);
assert.deepEqual(stop.committedWorld.leader,before.leader);assert.equal(stop.frameCount,0);
const report={scope:'Pristine EXE registers; original board-init through first @@; bounded diagnostic field loop and unmodified actor-triggered battle in independently selected room. Not natural new game progression.',
 initial,boot,fields,diagnosticBattle,regionBoundary:{scene:202,reason:stop.reason,unchanged:true}};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({boot:{phase:boot.phase,reason:boot.reason,frames:frames.length,advances,completed:boot.completed},
 fields:fields.map(x=>({scene:x.scene,frames:x.frameCount,packed:x.packed,drawn:x.drawn,unprepared:x.unprepared})),
 battle:{request,encounter:battleRequest.encounterId,actions,outcome:settlement.outcome,completed:s.completedScripts,continuedFrames:s.frameCount},regionBoundary:report.regionBoundary}));
