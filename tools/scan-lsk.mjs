
import { LskArchive } from '../.lsk-check/src/core/resource/LskArchive.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const report = {archives:0,blocks:0,compressed:0,raw:0,empty:0,other:0,ok:0,fail:0,bytes:0,errors:[],files:[]};
function walk(dir) {
  for (const f of fs.readdirSync(dir,{withFileTypes:true})) {
    const p=path.join(dir,f.name);
    if(f.isDirectory()) walk(p);
    else if(f.name.toLowerCase().endsWith('.lsk')) {
      const data = fs.readFileSync(p);
      const a = new LskArchive(data);
      report.archives++;
      const row={file:path.relative(process.argv[2],p),blocks:a.count,compressed:0,ok:0,fail:0,sha256:null};
      const hash=crypto.createHash('sha256');
      for(let i=0;i<a.count;i++){
        report.blocks++;
        try {
          const h=a.header(i);
          if(!h){ if(a.block(i).length===0) report.empty++; else report.other++; continue; }
          if(h.rawSize<h.packedSize) report.raw++; else {report.compressed++;row.compressed++;}
          const o=a.decode(i);
          report.ok++; row.ok++; report.bytes+=o.length; hash.update(o);
        } catch(e) {
          report.fail++;row.fail++;
          if(report.errors.length<30) report.errors.push([row.file,i,String(e)]);
        }
      }
      row.sha256=hash.digest('hex'); report.files.push(row);
    }
  }
}
if (!process.argv[2]) throw new Error('Usage: node tools/scan-lsk.mjs <game-directory>');
walk(process.argv[2]);
console.log(JSON.stringify(report));
