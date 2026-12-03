import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const [dir,input,out]=process.argv.slice(2);
assert(dir&&input&&out,'Usage: verify-local-checkpoint.mjs <game> <checkpoint> <report>');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):e.isFile()?[path.join(d,e.name)]:[]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const text=fs.readFileSync(input,'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
function summary(b){
 const w=b.committedWorld,e=w.world.entry(w.entryId),g=res.loadMap(e).grid;
 return {point:{scene:w.entryId,p:offsetToTile(g,w.leader.offset),frame:b.frameCount,phase:b.phase},
 records:b.committedScript.recordIds,money:b.committedScript.money,inventory:b.committedScript.inventory,
 party:w.chnaParty.slots.filter((_,i)=>i===4||i<w.chnaParty.count).map(s=>({id:s.id,hp:s.hp,mp:s.mp,level:s.level})),
 cp:w.chnaParty.creativePoints,event:b.event?.kind,reason:b.reason,trace:b.trace.slice(-8),
 checkpoint:b.checkpointAvailable};
}
const a=res.restoreCheckpoint(text),b=res.restoreCheckpoint(text);
assert(a.checkpointAvailable&&b.checkpointAvailable);
const canonical=a.exportCheckpoint();
assert.equal(b.exportCheckpoint(),canonical);
assert.equal(res.restoreCheckpoint(canonical).exportCheckpoint(),canonical,'Canonical roundtrip');
const initial=summary(a);assert.deepEqual(summary(b),initial);
const tampered=JSON.parse(text);tampered.payload.script.money++;
assert.throws(()=>res.restoreCheckpoint(JSON.stringify(tampered)),'Integrity guard');
a.tick(undefined);b.tick(undefined);
const first=summary(a),second=summary(b);
assert.deepEqual(first,second,'Ordinary idle tick determinism');
assert.notEqual(a.phase,'stopped',a.reason);
if(a.checkpointAvailable){assert(b.checkpointAvailable);assert.equal(a.exportCheckpoint(),b.exportCheckpoint());}
const report={scope:'Genuine archived stable engine checkpoint, canonical roundtrip and two independent idle ticks; no natural completion claim.',
 inputSha256:hash(text),canonicalSha256:hash(canonical),byteIdentical:canonical===text,roundtrip:true,tamperRejected:true,idleDeterministic:true,initial,after:first};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
