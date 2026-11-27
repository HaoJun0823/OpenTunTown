import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {BattleCatalog,matchEncounter} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {normalAttackPower,physicalDefenseStage,resistanceStage,initialGauge,advanceGauge} from '../.lsk-check/src/core/battle/BattleMath.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {ChapterScripts,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/verify-battles.mjs <TunTown>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const battle=new BattleCatalog(read('ORC.EXE')),catalog=new SceneCatalog(read('MAPA.EXE'));
assert.equal(battle.encounterCount,173);assert.equal(battle.actionCount,150);
assert.throws(()=>battle.encounter(0));
let bindings=0,optionalPositions=0,enemyDefinitions=new Set(),normalActionRefs=0;
for(let i=1;i<battle.encounterCount;i++){
  for(const b of battle.encounter(i).bindings){
    bindings++;enemyDefinitions.add(b.definition.offset);
    if(b.initialOffset!==undefined)optionalPositions++;
    battle.action(b.definition.normalAction);normalActionRefs++;
  }
}
for(let i=0;i<battle.actionCount;i++)battle.action(i);
assert.equal(bindings,748);assert.equal(optionalPositions,465);assert.equal(enemyDefinitions.size,110);
const first=battle.encounter(1);
assert.deepEqual(first.bindings.map(b=>b.definition.name),['一咪姐','二咪妹']);
assert.deepEqual(first.bindings.map(b=>b.definition.hp),[20,15]);
assert.deepEqual(first.bindings.map(b=>b.definition.maxHp),[20,15]);
assert.deepEqual(matchEncounter(first,catalog.entry(78)).map(b=>b.index),[34,35]);
const chapters=new Map();
for(const name of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)))
  chapters.set(parseInt(name[4],36),new ChapterScripts(read(name)));
const cases=[];
for(const [scene,entity,encounterId] of [[672,7,119],[159,8,114],[1296,6,87]]){
  const entry=catalog.entry(scene),script=entry.entities.records[entity].field14&32767;
  const world=new SceneWorld(catalog),seed=createScriptState(1000);
  seed.audio={current:[...entry.musicIds,...entry.musicParameters]};
  const vm=new ScriptVM(chapters,resolveScriptId(script,entry.headerByte14),seed,{sceneChapter:entry.headerByte14,scene:{world,entryId:scene,currentEntity:entity,previewPlayerId:1,playerDirection:2}});
  const event=vm.run();assert.equal(event.kind,'battle');assert.equal(event.encounterId,encounterId);
  const e=battle.encounter(encounterId),matched=matchEncounter(e,vm.sceneSnapshot.world.entry(scene));
  assert(matched.every(m=>m.index>=0));assert.deepEqual(world.changedHeaders,[]);
  assert.equal(vm.run(),event);assert.throws(()=>vm.advance());assert.throws(()=>vm.choose(0));
  cases.push({scene,entity,script,request:event,matched:matched.map(x=>({entityId:x.binding.entityId,index:x.index,name:x.binding.definition.name,hp:x.binding.definition.hp})),trace:vm.trace});
}
const singer=battle.encounter(119).bindings[0].definition,action=battle.action(singer.normalAction);
const power=normalAttackPower(action,singer.attack),afterDefense=physicalDefenseStage(power,4);
assert.equal(power,40);assert.equal(afterDefense,36);
assert.equal(initialGauge(999,0,6000),499);assert.equal(advanceGauge(499,999,singer.gaugeRate),504);
assert.deepEqual(resistanceStage(36,0x40000000,0x80000000),{amount:18,heal:false,suppressRandom:false});
console.log(JSON.stringify({directoryEntries:battle.encounterCount,supportedEncounters:battle.encounterCount-1,actionCount:battle.actionCount,
  bindings,optionalPositions,uniqueEnemyDefinitions:enemyDefinitions.size,normalActionRefs,
  cases,mathExample:{source:'ORC encounter119 first binding',attack:singer.attack,action:action.id,basePower:action.basePower,power,
    experimentalDefense:4,afterDefense,experimentalGaugeCap:999,initialRemainder:0,initialGauge:499,oneTick:504}},null,2));
