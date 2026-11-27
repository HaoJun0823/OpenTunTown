import fs from 'node:fs';import assert from 'node:assert/strict';import {WaveArchive} from '../.lsk-check/src/core/resource/WaveArchive.js';
const archive=new WaveArchive(new Uint8Array(fs.readFileSync(process.argv[2]))),samples=[],unsupported=[];
for(let id=1;id<=archive.count;id++){
  try{const {info}=archive.sample(id);samples.push({id,...info});}catch(e){unsupported.push({id,reason:String(e)});}
}
const types={};for(const s of samples){const key=`${s.sampleRate}/${s.bitsPerSample}/${s.channels}`;types[key]=(types[key]??0)+1;}
assert.equal(archive.count,580);
console.log(JSON.stringify({count:archive.count,valid:samples.length,unsupported,types,duration:samples.reduce((n,s)=>n+s.duration,0),sound12:samples.find(s=>s.id===12),samples},null,2));
