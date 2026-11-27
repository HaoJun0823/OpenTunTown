import fs from 'node:fs';import path from 'node:path';
import {MovieArchive} from '../.lsk-check/src/core/graphics/MovieArchive.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/scan-movie-archives.mjs <TunTown>');
const records=[];
for(const name of fs.readdirSync(path.join(root,'MVE')).filter(n=>/^V\d{4}\.LSK$/i.test(n)).sort()){
 const bytes=new Uint8Array(fs.readFileSync(path.join(root,'MVE',name)));
 let count=0,decoded=0,full=0,delta=0,stopped;
 try{
   count=new LskArchive(bytes).count;const m=new MovieArchive(bytes);
   for(let i=0;i<m.count;i++){const f=m.next(i);decoded++;if(f.kind==='full')full++;else delta++;}
 }catch(e){stopped=String(e);}
 records.push({name,count,decoded,full,delta,...(stopped?{stopped}:{})});
}
console.log(JSON.stringify({policy:'Strict current sequential indexed decoder, stop at first unsupported frame per archive. No script, palette-effect, CD-mode or reachability proof.',
 archives:records.length,fullyDecoded:records.filter(r=>r.count>0&&r.count===r.decoded).length,
 frames:records.reduce((s,r)=>s+r.count,0),decodedFrames:records.reduce((s,r)=>s+r.decoded,0),records},null,2));
