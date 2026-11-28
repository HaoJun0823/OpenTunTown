import fs from 'node:fs';
import path from 'node:path';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const catalog=new SceneCatalog(read('MAPA.EXE')),seen=new Map();
const wanted=new Set(process.argv.includes('--battle')?[0x5a,0x5b,0x5c,0x5d,0x62,0x63,0x6d,0x70]:[9,0x22,0x64,0x65,0x67,0x68,0x69,0x6e,0x73]);
for(const [chapter,ch] of chapters){
 for(const offset of new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)))){
  const g=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);
  for(const n of g.nodes){
   if(!wanted.has(n.opcode))continue;
   const k=n.chapter+'/'+n.offset;
   if(!seen.has(k))seen.set(k,{chapter:n.chapter,offset:n.offset,opcode:n.opcode,args:inspectScript(chapters.get(n.chapter),n.offset,1)[0].operands});
  }
 }
}
const rows=[...seen.values()].sort((a,b)=>a.opcode-b.opcode||a.chapter-b.chapter||a.offset-b.offset);
const output=process.argv[3],data=JSON.stringify(rows,null,2)+'\n';
if(output)fs.writeFileSync(output,data);
console.log(JSON.stringify(rows.reduce((o,r)=>(o[r.opcode]=(o[r.opcode]??0)+1,o),{})));
