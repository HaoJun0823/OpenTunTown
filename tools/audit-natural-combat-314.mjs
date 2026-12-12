import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const [game,dir,baselineReport,out]=process.argv.slice(2);
assert(game&&dir&&baselineReport&&out,'Usage: node tools/audit-natural-combat-314.mjs GAME REPLAY_DIR BASELINE_FAILURE REPORT');
assert(!fs.existsSync(out));
const ledger=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(ledger.batch,314);assert.equal(ledger.playerBuild,314);
const reports=ledger.stages.map(row=>{
 const bytes=fs.readFileSync(path.join(dir,row.stage+'.json'));
 assert.equal(sha256(bytes),row.reportSha256);const q=JSON.parse(bytes);assert(!q.error);return q;
});
const q8=reports[0],q9=reports.at(-1),old=JSON.parse(fs.readFileSync(baselineReport,'utf8'));
assert(old.error?.includes('Nonempty return must be applied'));
assert.deepEqual(old.actionEvidence,q8.actionEvidence,'Return correction must not change prior battle actions');
const battleCore=b=>{const {currentRestore,...rest}=b;return rest;};
assert.deepEqual(old.battles.map(battleCore),q8.battles.map(battleCore));
const fail=old.restorationBoundaries.find(b=>b.encounter===8);
const success=q8.battles.find(b=>b.encounter===8).currentRestore;
assert.equal(fail.returnInfo.previewReason,'Error: Invalid native battle GF selector');
assert.deepEqual(fail.returnInfo.evacuatedSlots,[35]);assert(!fail.returnInfo.hasPreview);
assert.deepEqual(success.returnInfo.evacuatedSlots,[35]);assert.equal(success.result.returnCandidate,'applied');assert(success.returnInfo.hasRestoration);
assert.equal(success.returnInfo.stages,33);
for(const [i,c] of old.checkpoints.entries())assert.equal(c.sha256,q8.checkpoints[i].sha256);
const seedRow=ledger.checkpoints.find(c=>c.stage==='orc8/after-546'),seedBytes=fs.readFileSync(path.join(dir,seedRow.filename));
assert.equal(sha256(seedBytes),seedRow.checkpointSha256);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const paths=walk(game),selected=selectOriginalInstall(paths.map(p=>({path:path.relative(game,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const b=res.restoreCheckpoint(seedBytes.toString('utf8')),w=b.committedWorld,e=w.world.entry(w.entryId),record=e.entities.records[35];
assert.equal(w.entryId,417);assert.equal(record.field00,273);assert.equal(record.field16,0);assert.equal(record.field06,0x0101);
assert.equal(record.field09&3,0);assert(record.field12);assert(!w.actors[35].cursor);
assert.equal(b.exportCheckpoint(),seedBytes.toString('utf8'));
const seed=JSON.parse(fs.readFileSync(path.join(dir,'scene81-seed.checkpoint'),'utf8')).payload.script;
let bandages=seed.inventory.find(x=>x.id===331).count,money=seed.money;
const battles=reports.flatMap(q=>q.battles),actions=reports.flatMap(q=>q.actionEvidence);
assert.deepEqual(battles.map(x=>x.encounter),[36,8,20,9]);
const healing=[];
for(const x of actions)if(x.kind==='healing-item'){
 assert.equal(x.itemUse.itemId,331);assert.equal(x.itemUse.before,bandages);assert.equal(x.itemUse.after,--bandages);
 assert.equal(x.phase,11);assert.equal(x.result,'heal');assert(x.temporary?.released);assert.equal(x.hitCount,1);
 assert.equal(x.temporary.hitMarkers,1);assert(x.callbacks>0);assert(x.frameUpdates>0);
 healing.push({encounter:x.encounter,source:x.source,target:x.target,amount:x.amount,selectionHp:x.beforeHP,afterHp:x.afterHP,
 observedDelta:x.afterHP-x.beforeHP,deltaMinusHit:x.afterHP-x.beforeHP-x.amount,temporary:x.temporary,stock:x.itemUse});
}
for(const q of reports){
 assert.equal(q.actionEvidence.length,q.battles.reduce((n,b)=>n+b.actions,0));
 for(const b of q.battles){
  assert.equal(b.outcome,2);money+=b.reward.money;
  const c=b.currentRestore;assert.equal(c.result.kind,'applied');assert.equal(c.waits,1);assert.equal(c.sweeps,20);
  if(c.returnInfo.evacuatedSlots.length)assert.equal(c.result.returnCandidate,'applied');
 }
}
assert.equal(q9.final.money,money);assert.equal(q9.final.inventory.find(x=>x.id===331).count,bandages);
assert.equal(q9.final.regionConversation,324);assert(q9.final.records.includes(91));assert.equal(q9.final.party.length,4);
assert(q9.final.party.every(p=>p.hp>0));
const [entry,...steps]=q9.timedEvidence;
assert.equal(entry.kind,'entry');assert.deepEqual(entry.request.interlude,{counter:600,reference:1013});
assert.equal(entry.status.clock,'serial-host');assert.deepEqual(entry.status.state,{counter:600,reference:1013});assert.equal(entry.status.tick,0);
assert.equal(steps.length,72);
for(const [i,x] of steps.entries()){
 assert.equal(x.kind,'callback-step');assert.equal(x.scan,599);assert.equal(x.checkpointAvailable,false);
 assert.equal(x.before.tick,599);assert.equal(x.after.tick,599);assert(x.before.suspended);
 assert.equal(x.before.registers.modeByte,3);assert.equal(x.before.registers.currentOffset,8);assert.equal(x.before.state.counter,2);
 assert.equal(x.before.state.reference,1013);assert.equal(x.after.state.reference,1013);
 assert.equal(x.before.dispatch.origin,'serial-host');
 if(i>0)assert.deepEqual(x.before,steps[i-1].after);
}
const done=steps.at(-1).after;assert(!done.suspended);assert.equal(done.state.counter,0);assert.equal(done.commands,123);assert.equal(done.innerFrames,68);
assert.deepEqual(done.registers,entry.status.registers);assert.deepEqual(q9.battles[0].timed.state,done.state);
assert(q9.battles[0].ticks>599);
const final={batch:314,scope:'Static resource-aware precontact checkpoint inspection and read-only report audit, no injected game state or DOS execution',baselineFailureSha256:sha256(fs.readFileSync(baselineReport)),staticActor:{scene:417,slot:35,id:273,field16:record.field16,field06:record.field06,behavior:record.field12,position:e.entities.prefixValues[35],samePrecontactCheckpoint:true},returnBefore:fail.returnInfo,returnAfter:success,preRestoreActionReceiptsIdentical:true,
 battles:battles.map(b=>({encounter:b.encounter,actions:b.actions,ticks:b.ticks,reward:b.reward,restore:b.currentRestore})),
 healing:{actions:healing.length,reportedHitTotal:healing.reduce((n,r)=>n+r.amount,0),observedDeltaTotal:healing.reduce((n,r)=>n+r.observedDelta,0),deltaMismatchCount:healing.filter(r=>r.deltaMinusHit!==0).length,remainingBandages:bandages,rows:healing},
 timed:{entry:entry.status,callbackSteps:steps.length,scan:599,first:steps[0].before,last:done,mainScanUnchanged:true},
 final:q9.final.point};
fs.writeFileSync(out,JSON.stringify(final,null,2)+'\n',{flag:'wx'});
console.log('Actual old/new return boundary, healing receipts and timed callback verified.');
