import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {OriginalGameSession} from '../.lsk-check/src/core/scene/OriginalGame.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out&&!fs.existsSync(out));
const idx=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(idx.batch,318);
const seedRow=idx.checkpoints.find(c=>c.stage==='road518/scene518-ready'),seed=path.join(dir,seedRow.filename);
assert.equal(sha256(fs.readFileSync(seed)),seedRow.checkpointSha256);
const target=idx.checkpoints.find(c=>c.stage==='orc28/victory28');
const frameRecord=(world,slot)=>{
 const r=world.world.entry(world.entryId).entities.records[slot];
 return {scene:world.entryId,slot,id:r.field00,type:r.field08,flags:r.field09,direction:r.field10,
  behavior:r.field12,animation:r.field16,frameWord:r.field02};
};
const entry=[],restored=[];
const originalBegin=OriginalGameSession.prototype.beginBattle,originalAdvance=OriginalGameSession.prototype.advance;
OriginalGameSession.prototype.beginBattle=function(...args){
 const req=this.event;
 if(req?.kind==='battle'&&req.encounterId===28){
  assert(!this.checkpointAvailable);
  entry.push({frame:this.frameCount,request:structuredClone(req),actor:frameRecord(this.displayWorld,41)});
 }
 return originalBegin.apply(this,args);
};
OriginalGameSession.prototype.advance=function(...args){
 const event=this.event;
 if(event?.kind==='wait'&&event.resultMapRestored){
  restored.push({frame:this.frameCount,checkpointAvailable:this.checkpointAvailable,actor:frameRecord(this.displayWorld,41)});
 }
 return originalAdvance.apply(this,args);
};
fs.mkdirSync(out,{recursive:false});
const report=path.join(out,'orc28.json');
process.argv=[process.execPath,'verify-natural-steel-318.mjs',game,seed,report,'--stage=orc28'];
try{await import('./verify-natural-steel-318.mjs');}
finally{
 OriginalGameSession.prototype.beginBattle=originalBegin;
 OriginalGameSession.prototype.advance=originalAdvance;
}
assert(!process.exitCode);
assert.equal(sha256(fs.readFileSync(report)),idx.stages.find(s=>s.stage==='orc28').reportSha256);
assert.equal(sha256(fs.readFileSync(report+'.victory28.checkpoint')),target.checkpointSha256);
assert.equal(entry.length,1);assert.equal(restored.length,1);
const a=entry[0].actor,b=restored[0].actor;
assert.equal(a.id,652);assert.equal(b.id,652);
assert.equal(a.flags&2,0);assert.equal(b.type,3);
assert(!restored[0].checkpointAvailable);
// The exact battle-entry draft, not the earlier field checkpoint,
// is the original restoration boundary for this unprotected actor.
const differences=Object.keys(a).filter(k=>a[k]!==b[k]).map(k=>({field:k,before:a[k],after:b[k]}));
assert.deepEqual(differences,[{field:'type',before:0,after:3}]);
const result={batch:318,scope:'Read-only exact battle-entry and ordinary restore acknowledgment observation; actual production functions called once',
 entry,restored,differences,reportIdentical:true,checkpointIdentical:true,checkpointSha256:target.checkpointSha256};
fs.writeFileSync(path.join(out,'boundary.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Actual entry and restore boundary:',JSON.stringify(result));
