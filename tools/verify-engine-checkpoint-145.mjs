import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {decodeOriginalPcx,originalPcxPath,readOriginalDemoImages} from '../.lsk-check/src/core/graphics/OriginalPcx.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const res=new OriginalGameResources(files);

import {encodeEngineCheckpoint} from '../.lsk-check/src/core/save/EngineCheckpoint.js';
const canon=q=>JSON.parse(JSON.stringify(q));
function advance(s,d){
 s.tick(d);
 let n=0;
 while(s.phase==='script'&&n++<128){
   const e=s.event;
   if(!['dialogue','wait','choice','movie','map-image'].includes(e.kind))break;
   s.advance(e.kind==='choice'?0:undefined);
 }
}
function observation(s){
 const w=s.committedWorld;
 return canon({phase:s.phase,reason:s.reason,frames:s.frameCount,script:s.committedScript,world:{...w,world:undefined},
   edits:w.world.exportEdits(),music:w.world.exportHuntMusic(),done:s.completedScripts,event:s.event,
   rgba:hash(renderOriginalGameFrame(res,s.displayWorld,s.movieFrame,s.screenText).rgba)});
}
const results=[];
for(const id of [8,202,201,477,500,702,738,1132,200,56,672]){
 const original=res.diagnosticRoom(id,true);
 for(let i=0;i<2&&original.phase==='field';i++)advance(original);
 if(!original.checkpointAvailable){results.push({id,result:'not-applicable',phase:original.phase,reason:original.reason});continue;}
 const before=observation(original),text=original.exportCheckpoint();
 assert.deepEqual(observation(original),before);original.drainAudio();
 const restored=res.restoreCheckpoint(text,true);
 const audio=restored.drainAudio();
 assert(audio.length<=1&&audio.every(x=>x.kind==='configure'));
 assert.equal(restored.exportCheckpoint(),text);
 assert.deepEqual(observation(restored),before);
 let steps=0,compared=0;
 for(const d of [undefined,6,undefined,4,undefined,undefined]){
   if(original.phase!=='field')break;
   advance(original,d);advance(restored,d);steps++;
   assert.deepEqual(observation(restored),observation(original));
   assert.deepEqual(restored.drainAudio(),original.drainAudio());
   if(original.checkpointAvailable){
     assert.equal(restored.exportCheckpoint(),original.exportCheckpoint());compared++;
   }
 }
 results.push({id,result:'roundtrip',bytes:text.length,steps,compared,finalPhase:original.phase,finalScene:original.committedWorld.entryId,finalReason:original.reason,
   sceneEdits:before.edits.length,activePaths:Object.values(before.world.pathPool).filter(x=>x.busy).length,frame:before.frames,identical:true});
}
// Portal transition from a saved pristine scene202 input boundary.
const a=res.diagnosticRoom(202,true),text=a.exportCheckpoint(),b=res.restoreCheckpoint(text,true);
a.drainAudio();b.drainAudio();advance(a,6);advance(b,6);
assert.equal(a.committedWorld.entryId,201);assert.deepEqual(observation(a),observation(b));assert.deepEqual(a.drainAudio(),b.drainAudio());
// Save and import don't accept title, open script, held input,
// battle transactions or unresolved input-frame remainder.
const original=res.diagnosticRoom(8);
const good=original.exportCheckpoint(),envelope=JSON.parse(good),payload=envelope.payload;
const rejects=[];
function reject(name,fn){assert.throws(fn);rejects.push(name);}
reject('bad-json',()=>res.restoreCheckpoint('{'));
reject('old-format',()=>res.restoreCheckpoint(JSON.stringify({...envelope,format:'OpenTunTown-checkpoint'})));
reject('checksum',()=>res.restoreCheckpoint(JSON.stringify({...envelope,payload:{...payload,frames:123}})));
reject('version',()=>res.restoreCheckpoint(JSON.stringify({...envelope,version:999})));
const altered=new Map(files),key='MVE/S0012.PCX',bytes=altered.get(key).slice();bytes[32]^=1;altered.set(key,bytes);
const other=new OriginalGameResources(altered);
reject('different-resource',()=>other.restoreCheckpoint(good));
function invalid(name,change){
 const p=structuredClone(payload);change(p);
 reject(name,()=>res.restoreCheckpoint(encodeEngineCheckpoint(p,res.engineCheckpointIdentity)));
}
invalid('unknown-world-key',p=>p.state.unknown=1);
invalid('actor-count',p=>p.state.actors.pop());
invalid('rng',p=>p.state.randomCursor=1);
invalid('camera',p=>p.state.chnaCamera.x=99999);
invalid('leader-position',p=>p.state.leader.offset=0xffffffff);
invalid('global-flags',p=>p.state.globals.flags.push(123));
invalid('invalid-palette',p=>p.state.chnaPalette.current[0]=64);
invalid('invalid-party',p=>p.state.chnaParty.slots[4].hp=p.state.chnaParty.slots[4].maxHp+1);
invalid('invalid-path-buffer',p=>p.state.pathPool[0]={busy:true,cursor:500,bytes:[]});
invalid('invalid-frame',p=>p.state.chnaLead.frame.frameIndex=1023);
invalid('invalid-cursor',p=>p.state.chnaLead.cursor.nextOffset=0xffffffff);
invalid('duplicate-edits',p=>p.edits.push(p.edits[0]));
invalid('duplicate-music',p=>{const header=original.committedWorld.world.entry(8).headerOffset;p.music=[{header,value:1},{header,value:2}];});
invalid('suspended',p=>p.state.pendingScript={scene:8,slot:0,reference:1,cause:'system'});
invalid('held-input',p=>p.state.chnaInput.mouseButtons=1);
invalid('legacy-progress',p=>p.script.battle={});
assert.equal(original.exportCheckpoint(),good);
original.sampleMouseButtons(1);assert(!original.checkpointAvailable);reject('held-live-input',()=>original.exportCheckpoint());original.sampleMouseButtons(0);
const boot=res.boot();assert(!boot.checkpointAvailable);reject('boot-live-owner',()=>boot.exportCheckpoint());
assert(results.filter(x=>x.result==='roundtrip').length>=8);
const report={scope:'Formal engine JSON field checkpoints using actual resources; independent diagnostic room input replay, portal transfer, resource fingerprint and rejection tests. No DOS save-format compatibility or mid-script/battle serialization.',results,rejects,portal:{from:202,to:201,identical:true}};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
