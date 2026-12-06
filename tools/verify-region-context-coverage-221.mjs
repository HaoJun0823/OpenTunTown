/** Compose separately executed original region probes. No branch or
 * natural-reachability equivalence; preserve all isolated stops. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [out,basePath,...contexts]=process.argv.slice(2);
assert(out&&basePath&&contexts.length===3);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),base=read(basePath);
const key=r=>`${r.scene}/${r.header}/${r.reference}`;
const legacy=base.region.details;
assert.equal(legacy.length,302);assert.equal(new Set(legacy.map(key)).size,302);
assert.equal(base.scenes.errors.length,0);assert.equal(base.scenes.invalidPortals.length,0);
const isolated=legacy.filter(r=>r.result==='stopped'||r.result==='error'),current=base.currentRegionProbe;
assert.deepEqual(current.rows.map(key).sort(),isolated.map(key).sort());
const valid=r=>r.result==='end'&&r.committed===true||r.result==='battle'&&Number.isSafeInteger(r.encounter)&&r.encounter>0;
assert(legacy.every(r=>r.result==='end'||isolated.includes(r)));
const pending=new Map(current.rows.filter(r=>!valid(r)).map(r=>[key(r),r]));
const recovered=[];
for(const p of contexts){
 const c=read(p);assert(c.currentOwner&&c.regionCases&&c.lookupScratchSeeded&&c.inputRegistersSeeded&&c.fullServices);
 assert.equal(c.choicePolicy,'first');assert(c.witnesses.length>0);
 for(const r of c.details){
   assert(pending.has(key(r)));assert.equal(r.slot,0);
   assert.equal(r.shared.result,'end');assert(r.shared.commit);
   pending.delete(key(r));
   recovered.push({scene:r.scene,header:r.header,reference:r.reference,result:'end',committed:true,
     recruits:c.witnesses.map(w=>({scene:w.scene,slot:w.slot,chapter:w.chapter,offset:w.offset,operands:w.operands}))});
 }
}
assert.equal(pending.size,0);
const counts={end:legacy.filter(r=>r.result==='end').length+current.rows.filter(r=>valid(r)&&r.result==='end').length+recovered.length,
 battle:current.rows.filter(r=>valid(r)&&r.result==='battle').length};
assert.equal(counts.end+counts.battle,302);
fs.writeFileSync(out,JSON.stringify({scope:'302 original header/reference region keys each has at least one bounded isolated or shared-owner diagnostic end/battle-request witness. Historical isolated stops and context requirements retained; not natural activation, all branches, or full DOS parity.',rows:302,legacyCounts:base.region.counts,currentCounts:current.counts,recovered,counts},null,2)+'\n');
console.log(JSON.stringify({rows:302,counts,recovered:recovered.length}));
