// Static original-byte audit and isolated checkpoint validation, not DOS execution.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {encodeEngineCheckpoint} from '../.lsk-check/src/core/save/EngineCheckpoint.js';
const [dir,seedFile,out]=process.argv.slice(2);
assert(dir&&seedFile&&out,'Usage: node tools/audit-region-register-311.mjs GAME_DIR CHECKPOINT REPORT');
assert(!fs.existsSync(out),'Output must be new');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const paths=walk(dir);
const exe=paths.find(f=>path.basename(f).toUpperCase()==='TUNTOWN.EXE');assert(exe);
const raw=fs.readFileSync(exe),exeSha256=sha256(raw);
assert.equal(exeSha256,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[
  {
    "address": 86816,
    "end": 86844,
    "bytes": "c705172300001c03000056a1db5b000050a1df5b000050e82b9c0000"
  },
  {
    "address": 127872,
    "end": 127912,
    "bytes": "66ad8b1d1723000066a900807410909090906625ff7f0fb7d8c1e30266ad0fb7c08983f9e70000c3"
  }
];
const fileOffset=0x9e00;
for(const w of windows)assert.equal(raw.subarray(w.address+fileOffset,w.end+fileOffset).toString('hex'),w.bytes);
const at=0x15320+fileOffset;
assert.equal(raw.readUInt16LE(at),0x05c7);
assert.equal(raw.readUInt32LE(at+2),0x2317);
assert.equal(raw.readUInt32LE(at+6),0x31c);
const store=0x1f3a1+fileOffset;
assert.equal(raw.readUInt16LE(store),0x8389);
assert.equal(raw.readUInt32LE(store+2),0xe7f9);
assert.equal(0x31c/4,199);
const selected=selectOriginalInstall(paths.map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const text=fs.readFileSync(seedFile,'utf8'),original=JSON.parse(text);
const session=res.restoreCheckpoint(text);
assert.equal(session.committedWorld.regionConversation,324);
assert.equal(session.exportCheckpoint(),text);
const reject=[];
for(const value of [-1,32768,'324',null]){
 const payload=structuredClone(original.payload);payload.state.regionConversation=value;
 const invalid=encodeEngineCheckpoint(payload,original.source);
 assert.throws(()=>res.restoreCheckpoint(invalid),/region conversation register/);
 reject.push(value);
}
const accepted=[];
for(const value of [undefined,0,32767]){
 const payload=structuredClone(original.payload);
 if(value===undefined)delete payload.state.regionConversation;else payload.state.regionConversation=value;
 const encoded=encodeEngineCheckpoint(payload,original.source),restored=res.restoreCheckpoint(encoded);
 assert.equal(restored.committedWorld.regionConversation,value);
 assert.equal(restored.exportCheckpoint(),encoded);
 assert.deepEqual(restored.committedWorld.lookupScratch,session.committedWorld.lookupScratch);
 assert.deepEqual(restored.committedWorld.chnaParty,session.committedWorld.chnaParty);
 accepted.push(value===undefined?'absent':value);
}
assert.equal(session.exportCheckpoint(),text,'Diagnostic restore mutated genuine source');
const report={batch:311,scope:'Static executable bytes and isolated re-encoded checkpoint boundary diagnostics; not a natural route, DOS execution or new engine implementation',exeSha256,fileOffset,windows,selector:{address:0x2317,value:0x31c,slot:199,conversationBase:0xe7f9},genuine:{sha256:sha256(text),regionConversation:324,roundtrip:true},diagnostic:{rejected:reject,accepted,partyAndScratchPreserved:true,originalUnchanged:true}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log('Native region byte windows and checkpoint boundary cases verified:',windows.length,reject.length,accepted.length);
