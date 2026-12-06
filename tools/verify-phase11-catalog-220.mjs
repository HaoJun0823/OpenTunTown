/** Original phase11 item reference coverage across actual old and
 * native stock owners. No claim for bodies without MAPZ references. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {originalStockTab} from '../.lsk-check/src/core/battle/OriginalStockMenu.js';
const [dir,output,legacyPath,preparationPath,specialPath]=process.argv.slice(2);
assert(dir&&output&&legacyPath&&preparationPath&&specialPath);
const read=n=>new Uint8Array(fs.readFileSync(path.join(dir,n)));
const battle=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE'));
const defs=Array.from({length:items.count},(_,i)=>items.definition(i)).filter(d=>d.kind==='definition');
const legacy=JSON.parse(fs.readFileSync(legacyPath,'utf8')),preparation=JSON.parse(fs.readFileSync(preparationPath,'utf8')),special=JSON.parse(fs.readFileSync(specialPath,'utf8'));
const old=new Map(legacy.results.map(r=>[r.action,r]));assert.equal(old.size,72);
const rows=[];
for(let id=0;id<battle.actionCount;id++){
 const a=battle.action(id);if(a.animation!==11)continue;
 const refs=defs.filter(d=>d.fields[4]===id).map(d=>({id:d.id,flags:d.fields[3],tab:originalStockTab(d.fields[3])??null}));
 const equip=defs.filter(d=>d.fields[11]===id).map(d=>d.id);
 const r=old.get(id);assert(r);
 if(!refs.length){assert.equal(r.result,'unreferenced');assert.equal(equip.length,0);rows.push({action:id,refs,equip,result:'no-mapz-reference'});continue;}
 assert(refs.some(d=>d.tab!==null));
 if(r.result==='end'){
   assert(refs.some(d=>d.id===r.item));assert(r.callbacks>0&&r.hits>0);
   rows.push({action:id,refs,equip,result:'end',owner:'legacy-stock',item:r.item,callbacks:r.callbacks,hits:r.hits});continue;
 }
 assert.equal(r.result,'unreferenced');
 const witness=preparation.results.find(x=>x.kind==='item'&&refs.some(d=>d.id===x.id));
 assert(witness&&witness.callbacks>0&&witness.hitTargets.length>0&&witness.cancelRollback);
 const ref=refs.find(x=>x.id===witness.id);
 assert(ref.flags&0x4000);
 assert.equal(witness.bagBefore,witness.bagAfter);assert.equal(witness.prepared.items,0);
 assert(preparation.reused.filter(x=>x.id===ref.id&&x.remaining===1&&x.callbacks>0).length===2);
 if(ref.id===124){
   assert.equal(special.outcome,2);assert.equal(special.special.itemUse.actionId,id);
   assert.equal(special.special.itemUse.before,special.special.itemUse.after);
   assert.equal(special.special.after.maxHp,5);assert(special.special.temporary.released);
 }
 rows.push({action:id,refs,equip,result:'end',owner:'native-stock',item:ref.id,callbacks:witness.callbacks,hits:witness.hitTargets.length,retained:true,specialEffect:ref.id===124});
}
assert.equal(rows.length,72);
const missing=rows.filter(r=>r.result==='no-mapz-reference').map(r=>r.action);
assert.deepEqual(missing,[4,6]);
const native=rows.filter(r=>r.owner==='native-stock');
assert.deepEqual(native.map(r=>[r.action,r.item]),[[48,124],[95,305]]);
assert.equal(rows.filter(r=>r.result==='end').length,70);
fs.writeFileSync(output,JSON.stringify({scope:'All 70 actual MAPZ field4 referenced phase11 bodies have an executed stock witness; 2 bodies have no MAPZ field4 or field11 reference, not passed actions. Legacy diagnostic and modern nonconsuming native stock witnesses are separate; no full branch or natural acquisition claim.',bodies:72,executed:70,unreferenced:missing,nativeSupplement:native,rows},null,2)+'\n');
console.log(JSON.stringify({bodies:72,executed:70,unreferenced:missing,nativeSupplement:native}));
