import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));




import {MovieArchive} from '../.lsk-check/src/core/graphics/MovieArchive.js';
const result=[];
for(const [name,bytes] of files)if(/^V\d{4}\.LSK$/.test(name)){
 const m=new MovieArchive(bytes);let i=0,firstSkipped=0;
 try{
   for(;i<m.count;i++){const f=m.next(i);if(!i)firstSkipped=f.skipped;}
   result.push({name,count:m.count,decoded:i,firstSkipped});
 }catch(e){result.push({name,count:m.count,decoded:i,firstSkipped,error:String(e)});}
}
fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
assert.equal(result.length,55);assert.equal(result.reduce((n,r)=>n+r.decoded,0),18604);
assert(result.every(r=>r.count===r.decoded&&!r.error&&!r.firstSkipped));
console.log(JSON.stringify({archives:result.length,frames:result.reduce((n,r)=>n+r.decoded,0),errors:result.filter(r=>r.error||r.firstSkipped)}));
