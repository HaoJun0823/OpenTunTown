import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {MovieArchive} from '../.lsk-check/src/core/graphics/MovieArchive.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {ChapterScripts,resolveScriptId,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const [game,dir,outDir]=process.argv.slice(2);
assert(game&&dir&&outDir,'Usage: node tools/audit-natural-movie-316.mjs GAME REPLAY_DIR NEW_AUDIT_DIR');
assert(!fs.existsSync(outDir));
const ledger=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(ledger.batch,316);
const loadReport=stage=>{
 const bytes=fs.readFileSync(path.join(dir,stage+'.json'));
 assert.equal(sha256(bytes),ledger.stages.find(s=>s.stage===stage).reportSha256);
 return JSON.parse(bytes);
};
const q=loadReport('movie'),rejoin=loadReport('rejoin'),white=loadReport('white-brow');
assert.equal(q.scriptEvents.movie,998);assert.equal(q.movieEvidence.length,998);
assert.equal(q.movieBoundaries.length,98);
assert(q.scripts.some(s=>s.scene===364&&s.reference===428&&s.cause==='interaction'));
assert(rejoin.partyChanges.some(x=>x.done.some(d=>d.scene===367&&d.reference===357)&&x.after.some(a=>a.id===562)));
assert(white.final.records.includes(93)&&!white.final.records.includes(92));
assert(q.final.records.includes(94)&&!q.final.records.includes(93));
assert.deepEqual(q.final.party.map(p=>p.id),[435,562,553,1]);
assert.equal(q.final.point.scene,154);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const paths=walk(game);
const read=n=>{
 const matches=paths.filter(p=>path.basename(p).toUpperCase()===n.toUpperCase());
 assert.equal(matches.length,1,'Resource selection must be unique: '+n);
 return new Uint8Array(fs.readFileSync(matches[0]));
};
const exeSha256=sha256(read('TunTown.EXE'));
assert.equal(exeSha256,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const catalog=new SceneCatalog(read('MAPA.EXE'));
const chapters=new Map(paths.filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(path.basename(n))).map(n=>[parseInt(path.basename(n)[4],36),new ChapterScripts(new Uint8Array(fs.readFileSync(n)))]));
function graph(scene,reference,opcodes){
 const sceneChapter=catalog.entry(scene).headerByte14,a=resolveScriptId(reference,sceneChapter);
 const start=a.kind==='index'?chapters.get(a.chapter).entryOffset(a.value):a.value;
 const g=scanChna(chapters,{chapter:a.chapter,sceneChapter,offset:start},r=>catalog.entry(r/2).headerByte14);
 assert(g.complete);
 return {scene,reference,chapter:a.chapter,start,nodes:g.nodes.length,commands:g.nodes.filter(n=>opcodes.includes(n.opcode)).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(chapters.get(n.chapter),n.offset,1)[0].operands}))};
}
const movieGraph=graph(364,428,[0x57,0x54,0x55,0x27]),whiteGraph=graph(513,420,[0x57,0x54,0x55,0x27]),rejoinGraph=graph(367,357,[0x54,0x55,0x27]);
const spans=q.movieBoundaries.map(x=>[x.archive,x.start,x.count]);
for(const span of spans)assert(movieGraph.commands.some(c=>c.opcode===0x57&&JSON.stringify(c.operands.slice(0,3))===JSON.stringify(span)),'Movie span absent from original graph: '+span);
const expected=spans.flatMap(([archive,start,count])=>Array.from({length:count},(_,i)=>({archive,index:start+i})));
assert.deepEqual(expected,q.movieEvidence.map(x=>({archive:x.archive,index:x.requested})));
const archiveInfo={},archives=new Map();
for(const id of new Set(expected.map(x=>x.archive))){
 const bytes=read('V'+String(id).padStart(4,'0')+'.LSK'),archive=new LskArchive(bytes);
 archiveInfo[id]={sha256:sha256(bytes),blocks:archive.count};
 archives.set(id,archive);
}
// Independent packet interpreter, sharing only the existing LSK/YJ2
// decompressor. It intentionally applies only the requested blocks.
function referenceFrame(archive,index,previous,palette){
 const raw=archive.decode(index,{maxRawSize:128*1024});
 const image=previous.slice();
 let p=0,d=0,written=0,skipped=0,kind='delta',ended=false;
 if(raw[0]===79&&raw[1]===77&&raw[2]===79&&raw[3]===68){
   kind='full';p=4;assert(raw.length>=p+64000);
   for(let j=0;j<64000;j++)image[d++]=raw[p++];
   written=d;ended=true;
 }else while(p<raw.length){
   const op=raw[p++];if(op===255){ended=true;break;}
   const literal=op>=128,n=literal?op-128:op;
   assert(d+n<=64000);
   if(literal){
     assert(p+n<=raw.length);
     for(let j=0;j<n;j++)image[d++]=raw[p++];
     written+=n;
   }else{
     assert(p<raw.length);const value=raw[p++];
     if(value===254){d+=n;skipped+=n;}
     else{for(let j=0;j<n;j++)image[d++]=value;written+=n;}
   }
 }
 assert(ended&&d===64000);
 if(index===0){assert(p+768<=raw.length);palette=raw.slice(p,p+768);p+=768;assert(palette.every(x=>x<=63));}
 assert(palette&&raw.length-p>=0&&raw.length-p<=1);
 return {image,palette,kind,written,skipped};
}
let cursor=0,lastArchive,lastIndex,image,palette;
const receipts=[],sessions=new WeakMap();
const original=MovieArchive.prototype.applyRequested;
// The actual owner still calls the original decoder exactly once.
// Compare its returned values without altering the frame or host.
MovieArchive.prototype.applyRequested=function(index){
 const next=expected[cursor];assert(next,'Unexpected actual movie call');
 assert.equal(index,next.index);
 if(index===0){assert(!sessions.has(this));sessions.set(this,next.archive);}
 assert.equal(sessions.get(this),next.archive);
 const f=original.call(this,index);
 if(index===0){image=new Uint8Array(64000);palette=undefined;}
 const ref=referenceFrame(archives.get(next.archive),index,image,palette);
 assert.equal(f.index,index);assert.equal(f.kind,ref.kind);assert.equal(f.written,ref.written);assert.equal(f.skipped,ref.skipped);
 assert.deepEqual(f.indices,ref.image);assert.deepEqual(f.palette6,ref.palette);
 const receipt={archive:next.archive,index,kind:f.kind,written:f.written,skipped:f.skipped,
   indicesSha256:sha256(f.indices),paletteSha256:sha256(f.palette6),
   omittedBefore:next.archive===lastArchive?Math.max(0,index-lastIndex-1):0};
 const row=q.movieEvidence[cursor];
 if(row.observed!==false){
   assert.equal(row.indicesSha256,receipt.indicesSha256);assert.equal(row.paletteSha256,receipt.paletteSha256);
   assert.equal(row.written,receipt.written);assert.equal(row.skipped,receipt.skipped);
 }
 receipts.push(receipt);image=ref.image;palette=ref.palette;lastArchive=next.archive;lastIndex=index;cursor++;
 return f;
};
const seedRow=ledger.checkpoints.find(c=>c.stage==='return/scene364-ready'),seedFile=path.join(dir,seedRow.filename);
assert.equal(sha256(fs.readFileSync(seedFile)),seedRow.checkpointSha256);
fs.mkdirSync(outDir,{recursive:false});
const report=path.join(outDir,'movie.json');
process.argv=[process.execPath,'verify-natural-reunion-316.mjs',game,seedFile,report,'--stage=movie'];
try{await import('./verify-natural-reunion-316.mjs');}
finally{MovieArchive.prototype.applyRequested=original;}
assert(!process.exitCode);
assert.equal(cursor,expected.length);
assert.equal(sha256(fs.readFileSync(report)),ledger.stages.find(s=>s.stage==='movie').reportSha256);
const final=ledger.checkpoints.find(c=>c.stage==='movie/record94');
assert.equal(sha256(fs.readFileSync(report+'.record94.checkpoint')),final.checkpointSha256);
const perArchive=Object.fromEntries(Object.entries(archiveInfo).map(([id,meta])=>{
 const rows=receipts.filter(r=>r.archive===Number(id));
 return [id,{...meta,calls:rows.length,first:rows[0].index,last:rows.at(-1).index,
   omittedBetweenRequests:rows.reduce((n,r)=>n+r.omittedBefore,0),
   writtenPixels:rows.reduce((n,r)=>n+r.written,0),skippedPixels:rows.reduce((n,r)=>n+r.skipped,0),
   uniqueFrameHashes:new Set(rows.map(r=>r.indicesSha256)).size,palettes:new Set(rows.map(r=>r.paletteSha256)).size}];
}));
const result={batch:316,scope:'Actual movie decoder calls during a separate natural replay; independent decompressed packet interpreter (shared YJ2 decompressor); no DOS timing or audio equivalence claim',
 exeSha256,graphs:{rejoin:rejoinGraph,whiteBrow:whiteGraph,movie:movieGraph},
 requestedRanges:spans,actualCalls:receipts.length,archives:perArchive,hostObserved: q.movieEvidence.filter(x=>x.observed!==false).length,
 finalOwnerClearedFrame:receipts.at(-1),independentPacketComparison:true,originalMethodCalledOncePerRequest:true,reportIdentical:true,checkpointIdentical:true,receipts};
fs.writeFileSync(path.join(outDir,'audit.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Actual movie calls and independent packet comparison verified:',receipts.length);
