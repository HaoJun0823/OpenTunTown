import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {BattleRuntime,outcomeRoute} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {readDosState} from '../.lsk-check/src/core/save/DosSave.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const cat=new BattleCatalog(read('ORC.EXE')),scenes=new SceneCatalog(read('MAPA.EXE')),save=readDosState(read('SAVE/SM0.SAV')),stream=readRandomStream(read('TunTown.EXE'));
const results=[];
for(const [scene,encounter] of [[78,1],[692,141]]){
  const rt=new BattleRuntime(cat,cat.encounter(encounter),scenes.entry(scene),save,stream),initial=rt.snapshot,actions=[];
  for(let i=0;i<200&&!rt.snapshot.outcome;i++){
    const ticks=rt.advance(10000),s=rt.snapshot;
    if(!s.ready.party&&!s.ready.enemy)throw new Error('No eligible actor');
    const action=s.ready.party?rt.attackParty(s.enemies.find(e=>e.active&&e.hp>0&&!(e.flags&4)).key):rt.attackEnemy();
    const pending=rt.snapshot,outcome=rt.complete(),after=rt.snapshot;
    actions.push({ticks,ready:s.ready,source:action.source,target:action.target,amount:action.result.amount,kind:action.result.kind,
      random:action.result.random.map(d=>[d.cursor,d.remainder]),targetDraw:action.targetDraw,
      hpBefore:action.result.target.hp,pendingHp:action.result.target.shownHp,
      hpAfter:[...after.party,...after.enemies].find(a=>a.key===action.target).hp,outcome,cursor:after.rngCursor});
  }
  results.push({scene,encounter,initialization:rt.initialization,initial,actions,final:rt.snapshot,
    route:rt.snapshot.outcome?outcomeRoute(rt.snapshot.outcome,3458):undefined});
}

const [win,loss]=results;
assert.deepEqual(win.initial.party.map(a=>a.sourceSlot),[0,1,4,2,3]);
assert.deepEqual(win.initial.party.map(a=>a.entityId),[435,0,1,0,0]);
assert.deepEqual(win.initial.party.map(a=>a.active),[true,false,true,false,false]);
assert.deepEqual(win.initial.party.map(a=>a.gauge),[985,795,660,935,898]);
assert.deepEqual(win.initial.enemies.map(a=>[a.entityId,a.sceneEntityIndex,a.gauge]),[[465,34,514],[466,35,961]]);
assert.equal(win.initial.rngCursor,28);
assert.deepEqual(win.actions.slice(0,2).map(a=>[a.ticks,a.source,a.target,a.amount,a.hpAfter]),[[3,'P0','E0',4,16],[16,'E1','P2',2,19]]);
assert.equal(win.final.outcome,2);assert.equal(win.final.actions,11);assert.equal(win.final.ticks,603);assert.equal(win.final.rngCursor,156);
assert.deepEqual(win.route,{kind:'continue'});
assert.equal(loss.initial.rngCursor,32);
assert.deepEqual(loss.initial.enemies.map(a=>[a.entityId,a.sceneEntityIndex,a.gauge]),[[6000,9,514],[6001,10,961],[6002,11,628]]);
assert.equal(loss.final.outcome,1);assert.equal(loss.final.actions,3);assert.equal(loss.final.ticks,75);assert.equal(loss.final.rngCursor,68);
assert.deepEqual(loss.route,{kind:'call',scriptId:3458});
assert.throws(()=>new BattleRuntime(cat,cat.encounter(119),scenes.entry(672),save,stream),/Special encounter status/);
assert.throws(()=>new BattleRuntime(cat,cat.encounter(1),scenes.entry(27),save,stream),/existing scene enemies/);
const isolated=new BattleRuntime(cat,cat.encounter(1),scenes.entry(78),save,stream);
assert.throws(()=>isolated.attackParty('E0'));assert.equal(isolated.snapshot.rngCursor,28);
assert.equal(isolated.advance(1000),3);assert.equal(isolated.advance(1000),0);
assert.throws(()=>isolated.attackParty('E999'));assert.equal(isolated.snapshot.rngCursor,28);
isolated.attackParty('E0');assert.equal(isolated.snapshot.enemies[0].hp,20);assert.equal(isolated.snapshot.enemies[0].shownHp,16);
assert.equal(isolated.advance(1000),0);assert.throws(()=>isolated.attackParty('E1'));
isolated.complete();assert.equal(isolated.snapshot.enemies[0].hp,16);assert.equal(isolated.snapshot.counters.criticalCounter,1);
console.log(JSON.stringify({policy:'Saved five-slot projection, clean ordinary states, forced normal attacks, enemy original five-slot target selection, first live enemy chosen for party actions, explicit completion; not authentic DOS playthrough',cases:results,rejectedInputs:5},null,2));

