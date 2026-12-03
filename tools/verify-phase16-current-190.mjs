// Batch126's return-draw assertion was superseded by original 30D6F
// evidence in Batch132. Require the full current live trial report;
// retain the historical 126 script and report unchanged.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [input,out]=process.argv.slice(2);
assert(input&&out,'Usage: verify-phase16-current-190.mjs <fresh phase10 report> <report>');
const bytes=fs.readFileSync(input),source=JSON.parse(bytes);
assert.equal(source.results.length,48);
const expected=new Set([251,279,290].flatMap(skill=>Array.from({length:16},(_,i)=>`${skill}:${5052+4*i}`)));
const delays=[],retreats=[];
for(const row of source.results){
  const key=`${row.skill}:${row.cursor}`;
  assert(expected.delete(key),'Unexpected or duplicate input '+key);
  assert.equal(row.finished,true,key+' did not finish');
  assert(!row.reason&&!row.blockedAt,key+' stopped before terminal');
  const terminal=row.terminal;
  if(terminal?.kind==='delay'){
    assert.equal(row.delayChecks.length,1,key+' missing delay completion');
    assert.equal(row.clock.delayFrames,50,key+' wrong delay length');
    const q=row.delayChecks[0],plan=q.plan;
    assert.deepEqual(plan.draws,[],key+' spurious RNG consumption at 30D6F');
    assert(['unchanged','saved-animation'].includes(plan.kind));
    assert(Number.isInteger(plan.nextCursor));
    assert.equal(terminal.actor.gauge,q.gauge);
    assert.equal(q.gauge,Math.min(terminal.actor.gaugeCap,plan.registers.gauge+(terminal.actor.gaugeRate>>>2)));
    assert.equal(terminal.actor.delayUpdates??0,0);
    delays.push({skill:row.skill,cursor:row.cursor,frames:row.clock.delayFrames,returnKind:plan.kind,
      returnCursor:plan.nextCursor,draws:plan.draws.length,gauge:q.gauge});
  }else if(terminal?.kind==='retreat'){
    assert(row.paths.length>0&&terminal.step.done);
    assert.equal(terminal.actor.entityType,3);
    assert.equal(terminal.actor.withdrawn,true);
    assert(row.exitReturns.length>0);
    for(const r of row.exitReturns)assert.deepEqual(r.plan.draws,[]);
    retreats.push({skill:row.skill,cursor:row.cursor,pathSteps:row.paths.length,returnDraws:row.exitReturns.reduce((n,x)=>n+x.plan.draws.length,0)});
  }else assert.fail(key+' no terminal delay/retreat witness');
}
assert.equal(expected.size,0);
assert(delays.length&&retreats.length,'Both real terminal paths must be exercised');
const report={batch:190,scope:'Additional acceptance of freshly executed verify-phase10-132.mjs report. Same 48 actual ORC108 trials, not 48 additional runs.',
 sourceSha256:createHash('sha256').update(bytes).digest('hex'),
 trials:source.results.length,delay:delays.length,retreat:retreats.length,delayFrames:delays.reduce((n,r)=>n+r.frames,0),
 delayReturnDraws:delays.reduce((n,r)=>n+r.draws,0),retreatReturnDraws:retreats.reduce((n,r)=>n+r.returnDraws,0),delays,retreats};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,delays:undefined,retreats:undefined}));
