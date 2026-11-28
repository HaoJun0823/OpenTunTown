import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readInstallZip} from '../.lsk-check/src/core/resource/InstallZip.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
const [zip,dir,out]=process.argv.slice(2);if(!zip||!dir)throw Error('Usage: CHS.zip /path/to/TunTown [report.json]');
const options={allMovies:true,excludeSaves:true};
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const expected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),options);
const blob=new Blob([fs.readFileSync(zip)]),progress=[];
const loaded=await readInstallZip(blob,(n,total,name)=>progress.push({n,total,name}),options);
assert.deepEqual(loaded.files.map(f=>f.name),expected.files.map(f=>f.name));
assert.equal(progress.length,loaded.files.length+1);
const data=new Map(),matches=[];
for(const [i,f] of loaded.files.entries()){
 const bytes=new Uint8Array(await f.blob.arrayBuffer()),ref=fs.readFileSync(expected.files[i].value);
 assert.equal(Buffer.compare(bytes,ref),0,f.name);
 assert(!f.name.endsWith('.SAV'));data.set(f.name,bytes);
 matches.push({name:f.name,size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
assert(data.has('V0056.LSK'));
const res=new OriginalGameResources(data),b=res.boot();
assert.equal(b.event.kind,'movie');assert.equal(b.event.archive,56);
b.advance();assert.equal(b.movieFrame.index,0);
const report={archiveBytes:blob.size,selected:matches.length,selectedBytes:matches.reduce((n,f)=>n+f.size,0),
 movieArchives:matches.filter(f=>/^V\d{4}\.LSK$/.test(f.name)).length,saves:0,root:loaded.root,firstBootFrame:b.movieFrame.index,matches};
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,matches:undefined}));
