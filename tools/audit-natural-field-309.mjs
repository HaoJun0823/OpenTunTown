import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
const [dir,out]=process.argv.slice(2);
assert(dir&&out,'Usage: node tools/audit-natural-field-309.mjs OUTPUT_DIR REPORT');
assert(!fs.existsSync(out),'Output report must be new');
const read=n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8'));
const ledger=read('index.json');
assert.equal(ledger.batch,309);
const cats=read('cats.json'),west=read('west.json'),grass=read('grass.json');
const rows=[];
for(const [report,expectedPhase] of [[cats,'cats-complete'],[west,'highway-entry'],[grass,'grass-road-complete']]){
 assert.equal(report.phase,expectedPhase);assert(!report.error);assert.equal(report.currentPolicy,309);
 assert.equal(report.seedSha256,ledger.stages.find(s=>s.stage===report.stage).seedSha256);
 for(const b of report.battles){
   const r=b.currentRestore;
   assert.equal(b.outcome,2);assert.equal(r.result.kind,'applied');
   assert.equal(r.result.encounter,b.encounter);assert.equal(r.waits,1);assert.equal(r.sweeps,20);
   if(r.returnInfo.evacuatedSlots.length){assert.equal(r.result.returnCandidate,'applied');assert(r.returnInfo.hasRestoration);}
   else assert.equal(r.result.returnCandidate,undefined);
   const m=b.mapSweep;
   assert.equal(Object.values(m.clocks).reduce((a,v)=>a+v,0),m.count);
   assert(Object.values(m.opcodes).reduce((a,v)=>a+v,0)<=m.dispatched);
   assert(m.visited>=m.dispatched&&m.visited>=m.delayed);
   const writes=b.registerWrites.flatMap(w=>[
      ...w.changes.addedFlags.map(flag=>({tick:w.tick,clock:w.clock,flag,value:true})),
      ...w.changes.removedFlags.map(flag=>({tick:w.tick,clock:w.clock,flag,value:false}))
   ]);
   for(const w of b.registerWrites){
     if(w.changes.addedFlags.length||w.changes.removedFlags.length)assert(w.opcodes['14']>0);
   }
   rows.push({encounter:b.encounter,actions:b.actions,battleTicks:b.ticks,mode1:m,flagWrites:writes,restoration:r});
 }
}
assert.deepEqual(cats.battles.map(b=>b.encounter).sort((a,b)=>a-b),[15,16,17]);
assert(rows.some(b=>b.flagWrites.some(w=>w.flag===704&&w.value)));
assert(rows.some(b=>b.flagWrites.some(w=>w.flag===704&&!w.value)));
assert.equal(west.final.point.scene,306);assert.equal(grass.final.point.scene,307);
assert(west.final.flags.includes(701));assert(grass.final.flags.includes(701));
const result={batch:309,scope:'Read-only audit of real local reports, not a DOS differential or a new game execution',seedSha256:ledger.seedSha256,rows,unmatched:cats.unmatched,final:grass.final,reportHashes:Object.fromEntries(ledger.stages.map(s=>[s.stage,sha256(fs.readFileSync(path.join(dir,s.stage+'.json')))]))};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Audited natural battles:',rows.length,'shared flag writes:',rows.reduce((n,b)=>n+b.flagWrites.length,0));
