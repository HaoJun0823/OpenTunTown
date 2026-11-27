/** Static graph and fixed-seed dynamic coverage of all CHNA directories.
 * No original script text or proprietary assets in the output.
 * Usage: node tools/audit-chna.mjs <TunTown> [report.json] */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {CHNA_HANDLERS} from '../.lsk-check/src/core/script/ChnaOpcodes.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {readSceneTriggers} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
const root=process.argv[2];if(!root)throw new Error('Missing original resource path');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const exe=read('TunTown.EXE'),v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength);
assert.deepEqual(CHNA_HANDLERS,Array.from({length:119},(_,i)=>0x10000+v.getUint32(0x4f3c0+4*i,true)));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).sort().map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
assert.equal(chapters.size,15);
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),randomStream=readRandomStream(exe);
const sceneChapterForRaw=raw=>{if(raw%2)throw new Error('Unaligned raw scene reference');return catalog.entry(raw/2).headerByte14;};
const cache=new Map(),decoded=new Set(),issueNodes=new Set(),hist={},issueHistogram={},directory=[],refs=[],unresolved=[],dynamic=[];
const inc=(o,k)=>o[k]=(o[k]??0)+1;
function scan(c){
 const key=[c.chapter,c.sceneChapter,c.offset].join('/');
 if(!cache.has(key)){
  const g=scanChna(chapters,c,sceneChapterForRaw);cache.set(key,g);
  for(const n of g.nodes){const k=n.chapter+'/'+n.offset;if(!decoded.has(k)){decoded.add(k);inc(hist,n.opcode);}}
  for(const q of g.issues){const k=[q.chapter,q.sceneChapter,q.offset,q.reason].join('/');if(!issueNodes.has(k)){issueNodes.add(k);inc(issueHistogram,q.opcode===undefined?'no-opcode':q.opcode);}}
 }
 const g=cache.get(key);
 return {complete:g.complete,nodes:g.nodes.length,issues:g.issues};
}
for(const [chapter,ch] of chapters){
 const starts=new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)));
 const rows=[];
 for(const offset of starts){
  const q=scan({chapter,sceneChapter:chapter,offset});
  rows.push({offset,...q});
  const seed=createScriptState(1000);
  let result,trace=[],events=0;
  try{
   const vm=new ScriptVM(chapters,{chapter,kind:'offset',value:offset},seed,{sceneChapter:chapter,instructionLimit:512,worldTime:{hour:10,minute:0},random:{stream:randomStream,cursor:5052}});
   let e=vm.run();while(events<128&&['dialogue','wait','choice'].includes(e.kind)){events++;e=e.kind==='choice'?vm.choose(0):vm.advance();}
   trace=vm.trace.map(t=>t.opcode);result={kind:e.kind,...(e.kind==='stopped'?{reason:e.reason}:{}),...(e.kind==='battle'?{encounter:e.encounterId}:{})};
  }catch(error){result={kind:'error',reason:String(error)};}
  dynamic.push({chapter,offset,events,...result,lastOpcode:trace.at(-1),executedOpcodes:[...new Set(trace)]});
 }
 directory.push({chapter,slots:CHAPTER_ENTRY_COUNT,distinctStarts:starts.size,complete:rows.filter(r=>r.complete).length,rows});
}
const seen=new Set(),refKeys=new Set();
function reference(e,reference,kind){
 const k=e.headerByte14+'/'+reference+'/'+kind;if(refKeys.has(k))return;refKeys.add(k);
 try{
  const a=resolveScriptId(reference,e.headerByte14),ch=chapters.get(a.chapter);
  if(!ch)throw new Error('Missing referenced chapter');
  const offset=a.kind==='index'?ch.entryOffset(a.value):a.value;
  refs.push({scene:e.id,sceneChapter:e.headerByte14,reference,kind,chapter:a.chapter,offset,...scan({chapter:a.chapter,sceneChapter:e.headerByte14,offset})});
 }catch(error){unresolved.push({scene:e.id,sceneChapter:e.headerByte14,reference,kind,reason:String(error)});}
}
for(const id of catalog.ids){
 const e=catalog.entry(id);if(seen.has(e.headerOffset))continue;seen.add(e.headerOffset);
 for(const r of e.entities.records){
  if(!r.field00)continue;
  if(r.field14&0x7fff)reference(e,r.field14&0x7fff,'conversation');
  if(r.field18&0x7fff)reference(e,r.field18&0x7fff,'collision');
 }
 try{for(const q of readSceneTriggers(catalog,e,loadSceneMap(maps,e).grid))if(q.action.kind==='script')reference(e,q.action.scriptId,'region');}
 catch(error){unresolved.push({scene:id,kind:'region-read',reason:String(error)});}
}
const results={},stops={};
for(const r of dynamic){inc(results,r.kind);if(r.kind==='stopped'||r.kind==='error')inc(stops,r.lastOpcode??'before-trace');}
const report={scope:'Static branch graph, directory roots use their own scene chapter; explicit MAPA context for references. Dynamic first-choice isolated 10:00/RNG5052 probes without live scene. No full game coverage.',
 dispatchCount:CHNA_HANDLERS.length,dispatchTableMatches:true,chapterCount:chapters.size,
 directorySlots:directory.reduce((n,c)=>n+c.slots,0),distinctRoots:directory.reduce((n,c)=>n+c.distinctStarts,0),
 completeRoots:directory.reduce((n,c)=>n+c.complete,0),directory,
 uniqueDecodedInstructionAddresses:decoded.size,decodedOpcodes:hist,issueOpcodes:issueHistogram,
 references:{distinctContexts:refs.length+unresolved.length,scannable:refs.length,complete:refs.filter(r=>r.complete).length,rows:refs,unresolved},
 dynamic:{counts:results,stopOpcodes:stops,rows:dynamic}};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,directory:directory.map(({rows,...q})=>q),references:{...report.references,rows:undefined,unresolved:unresolved.length},dynamic:{counts:results,stopOpcodes:stops}},null,2));
