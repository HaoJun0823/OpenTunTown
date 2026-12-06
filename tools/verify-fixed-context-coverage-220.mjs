/** Cross-case coverage contract. All inputs are actual coordinator reports.
 * This does not assert that every diagnostic context or branch ends. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [output,baseline,...contextPaths]=process.argv.slice(2);
assert(output&&baseline&&contextPaths.length===3);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const full=read(baseline);
assert.equal(full.currentOwner,true);assert.equal(full.rows,415);
const key=r=>`${r.scene}/${r.header}/${r.slot}/${r.reference}`;
const valid=r=>r.shared.result==='end'&&r.shared.commit===true||
 r.shared.result==='battle'&&Number.isSafeInteger(r.shared.encounter)&&r.shared.encounter>0;
const cases=new Map(full.details.map(r=>[key(r),r]));
assert.equal(cases.size,415);
const unresolved=new Set(full.details.filter(r=>!valid(r)).map(key));
const recovered=[];
for(const [i,p] of contextPaths.entries()){
 const c=read(p);
 assert.equal(c.fullServices,true);assert.equal(c.lookupScratchSeeded,true);assert.equal(c.inputRegistersSeeded,true);
 if(i===2){assert.equal(c.choicePolicy,'last');assert.equal(c.witnesses.length,0);}
 else {assert.equal(c.choicePolicy,'first');assert(c.witnesses.length>0);}
 for(const r of c.details){
   assert(cases.has(key(r)));assert(valid(r));
   if(unresolved.delete(key(r)))recovered.push({scene:r.scene,header:r.header,slot:r.slot,reference:r.reference,
      result:r.shared.result,encounter:r.shared.encounter,committed:r.shared.commit,context:i===2?'last-choice':'original-recruit-witness'});
 }
}
assert.equal(unresolved.size,0);
assert.equal(full.details.filter(valid).length+recovered.length,415);
const counts={end:full.details.filter(r=>valid(r)&&r.shared.result==='end').length+recovered.filter(r=>r.result==='end').length,
 battle:full.details.filter(r=>valid(r)&&r.shared.result==='battle').length+recovered.filter(r=>r.result==='battle').length};
fs.writeFileSync(output,JSON.stringify({scope:'Each of 415 fixed references reaches committed end or original battle request in at least one explicitly tested diagnostic context; preserves default empty-party/first-choice stops. Not all branches, natural route, or complete battle settlement.',rows:415,defaultCounts:full.shared,recovered,counts},null,2)+'\n');
console.log(JSON.stringify({rows:415,counts,recovered:recovered.length}));
