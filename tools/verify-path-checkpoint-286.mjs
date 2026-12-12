/** Replay a real, locally generated ordinary-field checkpoint with live native
 * path buffers. Never distribute the checkpoint or original resources. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {encodeEngineCheckpoint} from '../.lsk-check/src/core/save/EngineCheckpoint.js';
import {readOriginalPathLegs,originalPoolBusy} from '../.lsk-check/src/core/scene/OriginalPathPool.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const [dir,checkpoint,out,baselineModule]=process.argv.slice(2);
if(!dir||!checkpoint||!out)throw Error('Usage: <original directory> <local field checkpoint> <report> [baseline EngineCheckpoint.js]');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const sha=x=>createHash('sha256').update(x).digest('hex'),canon=x=>JSON.parse(JSON.stringify(x));
const text=fs.readFileSync(checkpoint,'utf8').trim(),payload=JSON.parse(text).payload;
const original=res.restoreCheckpoint(text,true),loaded=res.restoreCheckpoint(original.exportCheckpoint(),true);
assert(original.checkpointAvailable);assert.equal(original.exportCheckpoint(),text);assert.equal(loaded.exportCheckpoint(),text);
const pool=original.committedWorld.pathPool,slots=originalPoolBusy(pool);
assert(slots.length>0,'fixture must have real busy buffers');
const observations=slots.map(slot=>({slot,cursor:pool[slot].cursor,terminator:pool[slot].bytes.indexOf(255,pool[slot].cursor),next:readOriginalPathLegs(pool,slot)}));
const target=observations.find(s=>s.terminator<499);assert(target);
const corrupted=structuredClone(payload);
corrupted.state.pathPool[target.slot].cursor=target.terminator+1;
assert.throws(()=>readOriginalPathLegs(corrupted.state.pathPool,target.slot),/missing terminator/);
const invalid=encodeEngineCheckpoint(corrupted,res.engineCheckpointIdentity);
let baselineAccepted=null;
if(baselineModule){
 const old=await import(pathToFileURL(path.resolve(baselineModule)).href);
 const q=old.restoreEngineCheckpoint(invalid,res.engineCheckpointIdentity,res);
 assert.equal(q.world.pathPool[target.slot].cursor,target.terminator+1);baselineAccepted=true;
}
assert.throws(()=>res.restoreCheckpoint(invalid),/busy path cursor past terminator/);
assert.equal(original.exportCheckpoint(),text);assert.equal(loaded.exportCheckpoint(),text);
if(process.env.OTT_BAD_PATH_FIXTURE)fs.writeFileSync(process.env.OTT_BAD_PATH_FIXTURE,invalid);
const snapshot=s=>{const w=s.committedWorld,{world,...state}=w;return canon({phase:s.phase,reason:s.reason,frames:s.frameCount,
 script:s.committedScript,state,edits:world.exportEdits(),music:world.exportHuntMusic(),completed:s.completedScripts,
 event:s.event,rgba:sha(renderOriginalGameFrame(res,s.displayWorld,s.movieFrame,s.screenText).rgba)});};
assert.deepEqual(snapshot(loaded),snapshot(original));original.drainAudio();loaded.drainAudio();
let replay=0,compared=0;
for(let i=0;i<8&&original.fieldInputReady;i++){
 original.tick();loaded.tick();replay++;
 assert.deepEqual(snapshot(loaded),snapshot(original));assert.deepEqual(canon(loaded.events),canon(original.events));
 assert.deepEqual(canon(loaded.drainAudio()),canon(original.drainAudio()));
 if(original.checkpointAvailable){assert.equal(loaded.exportCheckpoint(),original.exportCheckpoint());compared++;}
}
assert(compared>=1,original.reason);
const report={scope:'Local real ordinary-field checkpoint (not the isolated ORC16 post-restore checkpoint); live native path replay and corruption rejection',
 checkpointSha256:sha(text),scene:payload.state.entryId,initialFrame:payload.frames,busy:slots.length,
 released:Object.values(pool).filter(b=>!b.busy).length,observations,corruption:{slot:target.slot,validTerminator:target.terminator,invalidCursor:target.terminator+1,baselineAccepted,candidateRejected:true},
 replay,identicalExports:compared,unchangedSource:true,finalPhase:loaded.phase};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
