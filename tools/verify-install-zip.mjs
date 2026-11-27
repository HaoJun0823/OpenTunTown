import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readInstallZip} from '../.lsk-check/src/core/resource/InstallZip.js';
const zip=process.argv[2],root=process.argv[3];
if(!zip||!root)throw new Error('Usage: node tools/verify-install-zip.mjs CHS.zip /path/to/TunTown');
const data=new Blob([fs.readFileSync(zip)]),loaded=await readInstallZip(data);
const matches=[];
for(const f of loaded.files){
  const rel=f.path.slice(loaded.root.length),reference=fs.readFileSync(path.join(root,rel));
  const actual=Buffer.from(await f.blob.arrayBuffer());
  assert.equal(Buffer.compare(actual,reference),0,f.path);
  matches.push({path:f.path,size:actual.length,sha256:createHash('sha256').update(actual).digest('hex')});
}
console.log(JSON.stringify({archiveBytes:data.size,root:loaded.root,selected:matches.length,selectedBytes:matches.reduce((s,x)=>s+x.size,0),matches},null,2));
