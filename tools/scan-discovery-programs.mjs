import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {inspectSimpleDiscovery} from '../.lsk-check/src/core/item/DiscoveryProgram.js';
const root=process.argv[2];
if(!root)throw new Error('Usage: node tools/scan-discovery-programs.mjs <original TunTown directory>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const catalog=new SceneCatalog(read('MAPA.EXE')),chapters=new Map();
for(const n of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/.test(n))){
 const id=parseInt(n[4],36);if(!chapters.has(id))chapters.set(id,new ChapterScripts(read(n)));
}
const items=new ItemCatalog(read('MAPZ.EXE')),seen=new Set(),matched=[],unmatched=[];
let candidates=0;
for(const id of catalog.ids){
 const e=catalog.entry(id);
 if(seen.has(e.headerOffset))continue;
 seen.add(e.headerOffset);
 e.entities.records.forEach((r,slot)=>{
  if(slot<5||r.field08!==7||!(r.field14&0x8000)||r.field00!==0||r.field06!==0||r.field16!==1256)return;
  candidates++;
  try{
   const program=inspectSimpleDiscovery(e,slot,chapters,items);
   if(program)matched.push({...program,representativeEntry:id});else unmatched.push({header:e.headerOffset,slot,reference:r.field14&32767});
  }catch(error){unmatched.push({header:e.headerOffset,slot,reference:r.field14&32767,reason:String(error)});}
 });
}
assert.equal(matched.find(p=>p.header===58358&&p.slot===75)?.itemId,152);
assert.equal(matched.find(p=>p.header===58358&&p.slot===73)?.itemId,323);
assert.equal(candidates,matched.length+unmatched.length);
console.log(JSON.stringify({policy:'Read-only original type7 shape recognizer. Not a reachability or original trigger proof; does not grant items or unlock scenes.',
 headers:seen.size,candidates,recognized:matched.length,distinctReferences:new Set(matched.map(p=>p.reference)).size,
 distinctItems:new Set(matched.map(p=>p.itemId)).size,matched,unmatched},null,2));
