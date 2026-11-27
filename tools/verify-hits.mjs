import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {readRandomStream,OriginalRandom} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {newHitActor,resolvePhysicalHit,settleHit} from '../.lsk-check/src/core/battle/PhysicalHit.js';
import {readDosState} from '../.lsk-check/src/core/save/DosSave.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const cat=new BattleCatalog(read('ORC.EXE')),save=readDosState(read('SAVE/SM0.SAV')),stream=readRandomStream(read('TunTown.EXE'));
const defs=cat.encounter(119).bindings.map(b=>b.definition),d=defs[0],s=save.combatProfiles[0],eq=save.equipmentSlots[0];
const enemy=newHitActor({name:d.name,hp:d.hp,maxHp:d.maxHp,attack:d.attack,defense:d.defense,actionId:d.normalAction,actionParameter:d.actionParameter,effectMask:d.effectMask,evadeWord:d.rawDwords[0],gauge:999});
const party=newHitActor({name:'Saved slot 0',hp:s.hp,maxHp:s.maxHp,attack:eq.calculated[0],defense:eq.calculated[1],actionId:eq.actionId,actionParameter:s.actionParameter,effectMask:eq.effectMask,evadeWord:s.evadeWord,gauge:s.gauge});
const counters={evadeCounter:0,criticalCounter:0,suppressRandom:false};
const rng=new OriginalRandom(stream,save.rngCursor);
const hit=resolvePhysicalHit(enemy,party,cat.action(enemy.actionId),rng,counters);
const next=resolvePhysicalHit(party,enemy,cat.action(party.actionId),rng,counters,'party',save.followers.length);
assert.equal(save.rngCursor,0);assert.equal(stream.length,8192);
const sha256=createHash('sha256').update(stream).digest('hex');
assert.equal(sha256,'625f50dbb0242b8209729b6d999919891b7ca5495eb9f821d852ece427b5b4d3');
assert.deepEqual(hit.random.map(d=>d.remainder),[3,5]);
assert.equal(hit.amount,42);assert.equal(hit.target.hp,19);assert.equal(hit.target.shownHp,0);
assert.equal(settleHit(hit.target).hp,0);
assert.equal(next.amount,1);assert.equal(next.target.hp,92);assert.equal(next.target.shownHp,91);
assert.equal(settleHit(next.target).hp,91);assert.equal(rng.cursor,0);
assert.deepEqual(next.random.map(d=>d.remainder),[3,7,0]);
const wrap=new OriginalRandom(stream,0x1ffc);assert.equal(wrap.draw(10).nextCursor,0x1000);
let compared=0;
if(process.argv[3]){
  const functions=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),known=new Map();
  for(const f of functions)for(const i of f.instructions??[]){
    const address=parseInt(i.ea,16);
    if(address>=0x1c6b0&&address<0x1e6b0){
      for(const [j,b] of Buffer.from(i.bytes,'hex').entries())
        if(address+j<0x1e6b0)known.set(address+j,b);
    }
  }
  for(const [address,value] of known){assert.equal(stream[address-0x1c6b0],value,'byte '+address.toString(16));compared++;}
  assert.equal(compared,7702);
}
console.log(JSON.stringify({sha256,comparedAssemblyBytes:compared,layout:'LE declared object bases 0x10000 and 0x50000, not measured DOS runtime bases',profiles:save.combatProfiles,equipment:save.equipmentSlots.map(s=>({slot:s.slot,stats:s.calculated,action:s.actionId,mask:s.effectMask})),rngCursor:save.rngCursor,enemyToParty:hit,partyToEnemy:next,settled:settleHit(next.target)},null,2));
