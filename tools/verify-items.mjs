import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {ItemCatalog,calculateEquipment} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {readDosState} from '../.lsk-check/src/core/save/DosSave.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/verify-items.mjs <TunTown>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const cat=new ItemCatalog(read('MAPZ.EXE')),save=readDosState(read('SAVE/SM0.SAV'));
const kinds={blank:0,category:0,definition:0},opcodes={};let named=0;
for(let id=0;id<cat.count;id++){
  const item=cat.definition(id);kinds[item.kind]++;if(item.name)named++;
  for(const op of item.instructions)opcodes[op.opcode]=(opcodes[op.opcode]??0)+1;
}
assert.equal(cat.count,531);assert.equal(cat.uniqueCount,418);
assert.equal(cat.definition(151).name,'雨傘');assert.equal(cat.definition(96).kind,'blank');
for(const id of [95,97,98,99,100,101])assert.equal(cat.definition(id).kind,'category');
const equipment=save.equipmentSlots.map(slot=>{
  const result=calculateEquipment(cat,slot.base,slot.equipment);
  assert.deepEqual(result.stats,slot.calculated);
  assert.equal(result.actionId,slot.actionId);assert.equal(result.effectMask,slot.effectMask);
  return {...slot,result,names:slot.equipment.map(id=>cat.definition(id).name)};
});
console.log(JSON.stringify({entries:cat.count,uniqueDefinitions:cat.uniqueCount,named,kinds,opcodes,equipment,
  samples:[8,95,96,97,98,99,100,101,102,150,151,200,218,250].map(id=>cat.definition(id))},null,2));
