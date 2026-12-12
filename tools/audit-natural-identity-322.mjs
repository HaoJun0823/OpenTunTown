import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {MapwWorldRuntime} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out&&!fs.existsSync(out));
const reportBytes=fs.readFileSync(path.join(dir,'dog-rescue.json'));
const frozen=JSON.parse(reportBytes);
assert.equal(frozen.batch,322);assert.equal(frozen.stage,'dog-rescue');assert(!frozen.error);
const seed=path.join(dir,'patrol202.json.scene202-ready.checkpoint');
assert.equal(sha256(fs.readFileSync(seed)),frozen.seedSha256);
const calls=[];
const original=MapwWorldRuntime.prototype.chnaCommand;
MapwWorldRuntime.prototype.chnaCommand=function(state,slot,op,args){
 const relevant=op===0x15&&(args[1]&0x7fff)===0&&args[2]===8000&&args[3]===6010;
 if(!relevant)return original.call(this,state,slot,op,args);
 const e=state.world.entry(state.entryId),s=e.entities.records.findIndex(r=>r.field00===8000);
 assert(s>=5);assert(args[0]===0x8000||state.world.catalog.headerForSelector(args[0])===e.headerOffset);
 const record=structuredClone(e.entities.records[s]),actor=structuredClone(state.actors[s]),position=e.entities.prefixValues[s];
 const pool=structuredClone(state.pathPool??{});
 const result=original.call(this,state,slot,op,args);
 assert.equal(result.kind,'advanced',result.reason);
 const after=result.state.world.entry(result.state.entryId),next=after.entities.records[s];
 assert.deepEqual(next,{...record,field00:6010});
 assert.deepEqual(result.state.actors[s],actor);assert.deepEqual(result.state.pathPool??{},pool);
 assert.equal(after.entities.prefixValues[s],position);
 calls.push({scene:state.entryId,slot:s,args:args.slice(),before:record,after:structuredClone(next),position,
   actorSha256:sha256(JSON.stringify(actor)),poolSha256:sha256(JSON.stringify(pool)),pathSlot:actor.pathSlot??null,
   numericPartyUnchanged:JSON.stringify(state.chnaParty)===JSON.stringify(result.state.chnaParty),events:structuredClone(result.events)});
 assert(calls.at(-1).numericPartyUnchanged);
 return result;
};
fs.mkdirSync(out,{recursive:false});
const report=path.join(out,'dog-rescue.json');
process.argv=[process.execPath,'verify-natural-gear-322.mjs',game,seed,report,'--stage=dog-rescue'];
try{await import('./verify-natural-gear-322.mjs');}finally{MapwWorldRuntime.prototype.chnaCommand=original;}
assert(!process.exitCode);
assert.equal(sha256(fs.readFileSync(report)),sha256(reportBytes));
const target=frozen.checkpoints.at(-1);
assert.equal(sha256(fs.readFileSync(report+'.'+target.label+'.checkpoint')),target.sha256);
assert.equal(calls.length,1);
const entry=frozen.battleEntryEvidence.find(x=>x.encounter===44);
assert(entry);assert(entry.enemies.some(x=>x.entityId===6010));
fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify({batch:322,scope:'Separate genuine dog-rescue stage replay, read-only wrapper of actual identity-column command; no injected state',calls,entryBindings:entry.enemies.map(a=>({entityId:a.entityId,slot:a.slot,key:a.key})),reportIdentical:true,checkpointIdentical:true,checkpointSha256:target.sha256},null,2)+'\n',{flag:'wx'});
console.log('Live identity-only edit and later ORC44 binding verified.');
