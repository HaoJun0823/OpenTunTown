/** Each eligible encounter has an executed stock action witness.
 * This is not exhaustive stock/AI branch coverage or battle settlement. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
const [root,out,p11,p15,c11,c15,c7]=process.argv.slice(2);
assert(root&&out&&p11&&p15&&c11&&c15&&c7);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const raw=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const bc=new BattleCatalog(raw('ORC.EXE')),items=new ItemCatalog(raw('MAPZ.EXE'));
function validateRows(data,phase){
 const summaries=new Map(data.summary.map(r=>[r.encounter,r]));
 assert.equal(summaries.size,data.totals.encounters);
 assert.equal(data.summary.length,summaries.size);
 assert.equal(data.results.length,data.totals.executed);
 assert.equal(data.blocks.length,data.totals.blocked);
 assert.equal(data.summary.filter(r=>r.executed>0).length,data.totals.encountersExecuted);
 const counts=new Map();
 for(const r of data.results){
   const summary=summaries.get(r.encounter);assert(summary);assert.equal(summary.scene,r.scene);
   const binding=bc.encounter(r.encounter).bindings.find(b=>b.entityId===r.actor&&
      b.definition.rawDwords.slice(1).some(w=>(w>>>16)>0&&(w&65535)===r.item));
   assert(binding,'Stock witness must refer to an original encounter actor and stock');
   assert.equal(items.definition(r.item).fields[4],r.action);
   assert.equal(bc.action(r.action).animation,phase);
   assert(r.decisionCheck&&r.hits>0&&r.frames>0&&r.callbacks>0);
   counts.set(r.encounter,(counts.get(r.encounter)??0)+1);
 }
 for(const r of data.summary)assert.equal(counts.get(r.encounter)??0,r.executed);
 return summaries;
}
function coverage(phase,basePath,supplements,expectedCount){
 const base=read(basePath),summary=validateRows(base,phase);
 assert.equal(summary.size,expectedCount);
 const pending=new Set(base.summary.filter(r=>r.error||!r.executed).map(r=>r.encounter));
 for(const r of base.blocks){assert(summary.has(r.encounter));pending.add(r.encounter);}
 const originalPending=[...pending].sort((a,b)=>a-b),recovered=[];
 for(const p of supplements){
   const c=read(p),rows=validateRows(c,phase);
   assert.equal(c.currentPhysical,true);assert.equal(c.stockPhase,phase);assert.equal(rows.size,1);
   assert.equal(c.blocks.length,0);assert.equal(c.totals.blocked,0);
   const r=c.summary[0];assert(!r.error&&r.executed>0&&pending.has(r.encounter));
   assert.equal(r.scene,summary.get(r.encounter).scene);
   assert(pending.delete(r.encounter));
   if(r.encounter===62){
     assert(c.normalScripted.length>0&&c.normalScripted.every(x=>x.encounter===62&&x.action===62&&x.stockUnchanged&&x.decisionCheck&&x.hits>0&&x.frames>0&&x.callbacks>0));
   }else{
     assert.equal(r.encounter,7);
     assert.equal(c.recoveryAttack,30);assert.equal(c.results.length,1);
     const h=c.recoveryTrace.find(x=>x.kind==='recovery');assert(h);
     assert.equal(h.hpBefore,10);assert.equal(h.hpAfter,39);assert.equal(h.maxHp,55);
     assert.equal(h.decision.group,'recovery');assert.equal(h.stockBefore.count,1);assert.equal(h.stockAfter.count,0);
   }
   recovered.push({encounter:r.encounter,scene:r.scene,executed:r.executed,actions:c.totals.actions,
     normalScripted:c.normalScripted.length,frames:c.totals.frames,hits:c.totals.hits,callbacks:c.totals.callbacks});
 }
 assert.equal(pending.size,0);
 return {encounters:summary.size,covered:summary.size,legacyExecuted:base.totals.executed,
    legacyEncountersExecuted:base.totals.encountersExecuted,legacyBlocks:base.totals.blocked,
    originalPending,recovered};
}
const phase11=coverage(11,p11,[c7,c11],122),phase15=coverage(15,p15,[c15],38);
assert.deepEqual(phase11.originalPending,[7,62]);assert.deepEqual(phase15.originalPending,[62]);
fs.writeFileSync(out,JSON.stringify({scope:'Original encounter-phase inventory plus independently executed current-owner contextual witnesses. All 122 phase11 and 38 phase15 eligible encounter samples have an actual stock execution. Legacy blocks preserved; no exhaustive AI branch coverage or natural battle settlement claim.',phase11,phase15},null,2)+'\n');
console.log(JSON.stringify({phase11,phase15}));
