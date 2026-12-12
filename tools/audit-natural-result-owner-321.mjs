import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {ChnaBattleSession} from '../.lsk-check/src/core/scene/ChnaBattleSession.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out&&!fs.existsSync(out));
const idx=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(idx.batch,321);
const seedRow=idx.checkpoints.find(c=>c.stage==='entrance/scene273-ready'),seed=path.join(dir,seedRow.filename);
assert.equal(sha256(fs.readFileSync(seed)),seedRow.checkpointSha256);
const target=idx.checkpoints.find(c=>c.stage==='corridor/record98');
const calls=[];
const proto=ChnaBattleSession.prototype;
const names=['resultActorType','resultMapPlacement','resultMapFacing'];
const originals=new Map();
for(const name of names){
 const original=proto[name];assert.equal(typeof original,'function');originals.set(name,original);
 proto[name]=function(args){
  const before=this.snapshot;
  const poses=this.nativeFrameSnapshot?.actors??[];
  const slotIds=this.slotIds;
  const world=this.mapDraft.state,entry=world.world.entry(world.entryId);
  const id=name==='resultMapFacing'?args[0]:args[2],slot=slotIds.findIndex(x=>x===id);
  const record=entry.entities.records[slot],pose=world.actors[slot]?.pose;
  const mapBefore={slot,id,position:entry.entities.prefixValues[slot],type:record.field08,direction:record.field10,pose};
  let facingTarget;
  if(name==='resultMapFacing'){
   const sourceSlot=slotIds.findIndex(x=>x===args[1]),party=before.party.find(a=>a.sourceSlot===sourceSlot&&a.entityId===args[1]);
   const native=poses.find(a=>a.id===args[1]&&a.slot===party?.slot);
   if(party&&native)facingTarget={id:args[1],sourceSlot,physicalSlot:party.slot,screenX:native.screenX,offsetX:native.frame.offsetX};
  }
  const result=original.call(this,args);
  assert.deepEqual(this.snapshot,before);
  const after=this.mapDraft.state,afterEntry=after.world.entry(after.entryId),r=afterEntry.entities.records[slot];
  const row={name,args:args.slice(),mapBefore,mapAfter:{slot,id,position:afterEntry.entities.prefixValues[slot],type:r.field08,direction:r.field10,pose:after.actors[slot]?.pose},
   result:structuredClone(result),numericSha256:sha256(JSON.stringify(before)),facingTarget};
  calls.push(row);
  return result;
 };
}
fs.mkdirSync(out,{recursive:false});
const report=path.join(out,'corridor.json');
process.argv=[process.execPath,'verify-natural-school-321.mjs',game,seed,report,'--stage=corridor'];
try{await import('./verify-natural-school-321.mjs');}finally{for(const [n,f] of originals)proto[n]=f;}
assert(!process.exitCode);
assert.equal(sha256(fs.readFileSync(report)),idx.stages.find(s=>s.stage==='corridor').reportSha256);
assert.equal(sha256(fs.readFileSync(report+'.record98.checkpoint')),target.checkpointSha256);
const type=calls.filter(x=>x.name==='resultActorType');
assert.deepEqual(type.map(x=>[x.args[2],x.result.from,x.result.to]),[[8000,3,0],[364,0,3],[8000,0,3]]);
const place=calls.filter(x=>x.name==='resultMapPlacement');
assert(place.some(x=>x.args[2]===8000&&x.mapAfter.position===8392));
const face=calls.filter(x=>x.name==='resultMapFacing');
assert(face.some(x=>x.args[0]===8000&&x.args[1]===1&&x.facingTarget?.sourceSlot===4&&x.facingTarget.physicalSlot===2));
assert.equal(new Set(calls.map(x=>x.numericSha256)).size,1);
fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify({batch:321,scope:'Separate genuine corridor replay; read-only actual result method wrappers, original functions invoked once',calls,reportIdentical:true,checkpointIdentical:true,checkpointSha256:target.checkpointSha256},null,2)+'\n',{flag:'wx'});
console.log('Live result owner audit',calls.length,'calls');
