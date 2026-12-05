import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {parseTileGrids} from '../.lsk-check/src/core/graphics/MapGraphics.js';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {readOriginalLookupScratch} from '../.lsk-check/src/core/scene/OriginalLookupScratch.js';
import {searchOriginalScratchPath,stepOriginalScratchPath} from '../.lsk-check/src/core/scene/OriginalScratchPath.js';
import {writeOriginalPathBuffer,originalPoolBusy,readOriginalPathStep} from '../.lsk-check/src/core/scene/OriginalPathPool.js';
const [d,out]=process.argv.slice(2);
if(!d||!out)throw new Error('Usage: node tools/verify-repair-inputs-195.mjs <extracted-private-input-directory> <report.json>');
const f=n=>new Uint8Array(fs.readFileSync(path.join(d,n))),sha=a=>createHash('sha256').update(a).digest('hex');
const meta=JSON.parse(fs.readFileSync(path.join(d,'repair-inputs.json'),'utf8'));
for(const [n,v] of Object.entries(meta.files)){
 const a=f(n);assert.equal(a.length,v.bytes,n);assert.equal(sha(a),v.sha256,n);
}
const exe=f('TunTown.EXE');assert.equal(sha(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
function block(n){const a=f('fragments/'+n+'.block'),b=new Uint8Array(a.length+8),v=new DataView(b.buffer);v.setUint32(0,8,true);v.setUint32(4,b.length,true);b.set(a,8);return new LskArchive(b).decode(0);}
const catalog=new SceneCatalog(f('MAPA.EXE'));
const chapters=new Map(Object.keys(meta.files).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(f(n))]));
const rows=[],issues=[];
for(const [chapter,ch] of chapters){
 const starts=new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)));
 let complete=0,missingOnly=0,other=0;
 for(const offset of starts){
  const g=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);
  if(g.complete)complete++;
  else if(g.issues.every(q=>/Missing (referenced|active) chapter/.test(q.reason)))missingOnly++;
  else{other++;issues.push({chapter,offset,issues:g.issues.filter(q=>!/Missing (referenced|active) chapter/.test(q.reason))});}
 }
 rows.push({chapter,roots:starts.size,complete,missingOnly,other});
}
assert.equal(issues.length,0,'unexpected graph issue in available chapters');
const scratch=readOriginalLookupScratch(exe);assert.ok(Object.values(scratch).every(x=>x===0));
const maps=[];
for(const x of meta.scenes){
 const rawMap=block('SMMAP-'+(x.mapBlock+1)),g=parseTileGrids(rawMap)[x.gridIndex],stride=g.width*4;
 const s={...scratch},pool={};
 assert.equal(searchOriginalScratchPath(s,pool,g,0,0,0).found,true);
 assert.equal(s.pathDescriptor,256);stepOriginalScratchPath(s,pool,g,0,0);
 assert.equal(s.position,0);assert.equal(pool[0].busy,true);
 // Explicit shared path bytes and screen registers, NOT a native search result.
 const move={...scratch,target:x.scene===893?14076:catalog.entry(x.scene).spawnOffset,screenX:8,pathDescriptor:256,behaviorPc:4},mp={};
 writeOriginalPathBuffer(mp,0,[8,4,255]);stepOriginalScratchPath(move,mp,g,0,0);
 assert.equal(move.position,(-stride-4)>>>0);assert.equal(move.screenX,0);assert.equal(move.screenY,0xfffffff8);
 assert.equal(mp[0].cursor,2);stepOriginalScratchPath(move,mp,g,0,0);assert.equal(move.position,move.target);assert.equal(mp[0].busy,false);
 const unknown={...scratch},up={};assert.throws(()=>searchOriginalScratchPath(unknown,up,g,move.target,0,0),/raw search origin outside decoded map/);
 assert.deepEqual(unknown,scratch);assert.deepEqual(up,{});
 const full={};for(let i=0;i<40;i++)writeOriginalPathBuffer(full,i,[255]);
 const placed={...scratch};assert.equal(searchOriginalScratchPath(placed,full,g,0xfffffff8,0,0).allocated,false);assert.equal(placed.position,0xfffffff8);assert.equal(originalPoolBusy(full).length,40);
 maps.push({scene:x.scene,stride,rawGridDataOffset:g.dataOffset,originDword:new DataView(rawMap.buffer,rawMap.byteOffset,rawMap.byteLength).getUint32(0,true),sameAddress:'PASS',explicitSharedPath:'PASS',fullPool:'PASS',unknownSearch:'GUARDED'});
}
const ending=inspectScript(chapters.get(15),50883,4);
assert.deepEqual(ending.map(i=>i.opcode),[82,82,82,82]);
assert.deepEqual(ending.map(i=>i.operands),[[600,14076,0],[26,14076,0],[566,14076,0],[543,14076,0]]);
const row=meta.scenes.find(x=>x.scene===893),g=parseTileGrids(block('SMMAP-'+(row.mapBlock+1)))[row.gridIndex],stride=g.width*4,target=ending[0].operands[1];
const delta=(0-g.dataOffset)>>>0,goal=offsetToTile(g,target);
const report={scope:'Original fragments + isolated explicitly seeded scratch operations; not a DOS runtime trace or full scene/ending replay',
 filesVerified:Object.keys(meta.files).length,graph:{chapters:rows,roots:rows.reduce((s,x)=>s+x.roots,0),complete:rows.reduce((s,x)=>s+x.complete,0),missingOnly:rows.reduce((s,x)=>s+x.missingOnly,0),otherIssues:issues},
 scratch:maps,endingWitness:{scene:893,chapter:15,offset:50883,selectors:ending.map(i=>i.operands[0]),target,origin:0,originDword:maps.find(x=>x.scene===893).originDword,
 unsignedOrigin:{x:(delta%stride)>>>2,y:Math.floor(delta/stride)},goal,firstNegativeYRead:{relativeByteOffset:-stride,entry:'0x1DED3',condition:'pristine slot, unmodified raw header and available pool; not observed in DOS'},status:'BLOCKED: missing runtime pre-map DWORD; not a proven search outcome'}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
