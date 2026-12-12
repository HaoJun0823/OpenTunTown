import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {resolveScriptId,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out&&!fs.existsSync(out));
const idx=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(idx.batch,319);
const bytes=fs.readFileSync(path.join(dir,'north.json'));
assert.equal(sha256(bytes),idx.stages[0].reportSha256);
const q=JSON.parse(bytes);assert(!q.error);
const cp=idx.checkpoints.find(c=>c.stage==='north/north-complete');
const text=fs.readFileSync(path.join(dir,cp.filename),'utf8');
assert.equal(sha256(text),cp.checkpointSha256);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const sel=selectOriginalInstall(walk(game).map(p=>({path:path.relative(game,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(sel.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),exe=Buffer.from(files.get('TUNTOWN.EXE')),offset=0x9e00;
assert.equal(sha256(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[{"address": 129044, "end": 129073, "sha256": "b75fe0909991469863e76cd704b210261e58d5724178e396c7ef2441f5194035"}, {"address": 117705, "end": 117721, "sha256": "6bc7bff80e1e26d4bc4377f781031dcd4898d0655f2d7b1e05d1eb7a3a6afb14"}, {"address": 127767, "end": 127787, "sha256": "4ebeb22617fc7a370107ebab8dc9c7680e5ad6cc9d789867a590d68481160af7"}];
for(const w of windows)assert.equal(sha256(exe.subarray(w.address+offset,w.end+offset)),w.sha256);
assert.equal(exe.readUInt32LE(0x1f81e+offset),0xcef9);
for(const [a,target] of [[0x1cbc9,0x1cd03],[0x1cbce,0x1c756],[0x1cbd3,0x1cd4c]])assert.equal(a+5+exe.readInt32LE(a+1+offset),target);
assert.equal(exe.readUInt32LE(0x1f31d+offset),0x75f1);
const scene=518,reference=438,sc=res.catalog.entry(scene).headerByte14,a=resolveScriptId(reference,sc);
const start=a.kind==='index'?res.chapters.get(a.chapter).entryOffset(a.value):a.value;
const g=scanChna(res.chapters,{chapter:a.chapter,sceneChapter:sc,offset:start},r=>res.catalog.entry(r/2).headerByte14);
assert(g.complete);assert.equal(g.nodes.length,1373);
const ops=[7,0x15,0x1c,0x52,0x53,0x56,31,112,0x48,0x57];
const cmds=g.nodes.filter(n=>ops.includes(n.opcode)).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(res.chapters.get(n.chapter),n.offset,1)[0].operands}));
assert(q.scripts.some(x=>x.scene===518&&x.reference===438&&x.cause==='interaction'));
assert.deepEqual(q.battles.map(x=>x.encounter),[25,29]);
assert(q.battles.every(x=>x.outcome===2&&x.currentRestore?.result.kind==='applied'));
assert.deepEqual(q.restoreJournals.map(x=>[x.encounter,x.scene,x.rows.length]),[[25,518,20],[29,157,20]]);
for(const [i,j] of q.restoreJournals.entries()){
 const b=q.battles[i];assert.equal(b.currentRestore.phaseAfterAck,'script');assert(!b.currentRestore.checkpointAvailable);
 assert.equal(j.rows[0].rngBefore,b.currentRestore.rngBefore);assert.equal(j.rows.at(-1).rngAfter,b.currentRestore.rngAfter);
 assert.deepEqual(j.rows.map(x=>x.tick),Array.from({length:20},(_,i)=>i+1));
 for(let n=1;n<20;n++)assert.equal(j.rows[n].rngBefore,j.rows[n-1].rngAfter);
}
const evidence=q.resultMapEvidence;
assert.equal(evidence.length,66);
const match=(op,args)=>cmds.some(c=>c.opcode===op&&JSON.stringify(c.operands)===JSON.stringify(args));
assert(evidence.every(x=>x.encounter===29&&x.slot===27&&!x.checkpointAvailable&&x.frame===12153&&match(x.opcode,x.args)));
assert.equal(new Set(evidence.map(x=>x.numericSha256)).size,1);
for(const x of evidence){
 for(const s of [x.before,x.after]){
  assert.equal(s.scene,157);assert.equal(s.id,392);assert.equal(s.flags,0);assert.equal(s.behavior,0);
  assert.equal(s.packedType,3);assert(!s.preserved);
 }
}
assert.deepEqual(evidence[0].args,[0x8000,0x8008,392,0]);
assert(evidence[0].events.some(e=>e.kind==='type'&&e.slot===27&&e.type===0));
assert(evidence[0].events.some(e=>e.kind==='frame'&&e.slot===27));
const sharedPoolInterleavings=[];
for(let i=1;i<evidence.length;i++){
 const {pathPool:before,...prior}=evidence[i-1].after,{pathPool:after,...next}=evidence[i].before;
 assert.deepEqual(next,prior);
 assert.deepEqual(after[0],before[0],'Actor392 descriptor changed outside its own command');
 for(const k of Object.keys(before))if(JSON.stringify(before[k])!==JSON.stringify(after[k]))
   sharedPoolInterleavings.push({beforeCommand:i,slot:Number(k),busyBefore:before[k].busy,busyAfter:after[k].busy,cursorBefore:before[k].cursor,cursorAfter:after[k].cursor});
}
assert(sharedPoolInterleavings.length>0&&sharedPoolInterleavings.every(x=>x.slot===1));
const otherPaths=q.committedResultEvents.filter(x=>x.kind==='battle-result-path'&&x.id!==392);
assert(otherPaths.some(x=>x.id===714&&x.pathSlot===1));

const paths=[];
let current;
for(const x of evidence){
 if(x.opcode===0x52){
  if(current)assert.equal(current.position,current.target);
  const path=x.after.live.path,slot=x.after.live.pathSlot;
  assert.equal(slot,0);assert(x.after.pathPool[slot].busy);assert.equal(x.after.pathPool[slot].cursor,0);
  assert.equal(path.start,x.before.position);assert.equal(path.target,x.args[1]+65536*x.args[2]);
  assert.equal(x.after.position,path.start);
  assert(x.events.some(e=>e.kind==='path-search'&&e.found&&e.target===path.target));
  current={start:path.start,target:path.target,position:path.start,planned:path.steps.map(s=>s.offset),actual:[],commands:0,slot};
  paths.push(current);
 }else if(x.opcode===0x53){
  assert(current);assert.equal(x.before.position,current.position);current.commands++;
  for(const e of x.events.filter(e=>e.kind==='move')){
   assert.equal(e.slot,27);assert.equal(e.from,current.position);
   assert.equal(e.to,current.planned[current.actual.length]);assert.equal(e.direction,4);
   current.actual.push(e.to);current.position=e.to;
  }
  assert.equal(x.after.position,current.position);
 }else if(x.opcode===0x1c){
  assert.equal(x.after.animation,x.args[1]);
  assert(x.events.some(e=>e.kind==='frame'));
 }
}
assert.deepEqual(paths.map(p=>[p.start,p.target,p.actual.length]),[[45592,45436,39],[45436,45276,40]]);
for(const p of paths){assert.equal(p.position,p.target);assert.deepEqual(p.actual,p.planned);}
assert.equal(evidence.at(-1).after.live.pathSlot,undefined);
assert(!Object.values(evidence.at(-1).after.pathPool).some(p=>p.busy));
const draws=q.resultDraws;
assert.equal(draws.length,62);
assert(draws.every(d=>d.encounter===29&&d.delay===20&&d.frame===12153&&!d.checkpointAvailable&&d.partial.length===0&&/^[a-f0-9]{64}$/.test(d.rgba)));
assert(q.delayEvidence.some(e=>e.encounter===29&&e.delay===20&&!e.checkpointAvailable));
assert.equal(q.delayEvidence.at(-1).delay,25);
assert(q.committedResultEvents.some(e=>e.kind==='control'&&e.opcode===7&&JSON.stringify(e.words)==='[20]'));
const d=q.resultDirectionEvidence;
assert.equal(d.length,1);assert.equal(d[0].id,714);assert.equal(d[0].numericBeforeSha256,d[0].numericAfterSha256);
assert.equal(d[0].before.direction,6);assert.equal(d[0].after.direction,4);
const b=res.restoreCheckpoint(text);assert.equal(b.exportCheckpoint(),text);
assert.equal(b.committedWorld.entryId,156);assert.deepEqual(b.committedScript.recordIds,[127,128]);
assert.deepEqual(q.final.party.map(x=>x.id),[552,559,435,1]);
assert.equal(q.final.point.frame,12154);assert.equal(b.committedWorld.chnaPresentation.frameDelay,25);
// The final ordinary scene has legitimate new follower paths.
// Verify their ownership instead of requiring the entire field pool idle.
const fw=b.committedWorld,fe=fw.world.entry(fw.entryId);
const finalBusy=Object.entries(fw.pathPool??{}).filter(([,p])=>p.busy).map(([slot,p])=>{
 const owners=fw.actors.flatMap((a,i)=>a.pathSlot===Number(slot)?[{slot:i,id:fe.entities.records[i].field00}]:[]);
 assert.equal(owners.length,1);
 assert(owners[0].slot<fw.chnaParty.count);
 return {pathSlot:Number(slot),cursor:p.cursor,owners};
});
assert.deepEqual(finalBusy.map(x=>x.owners[0].id),[552,559]);

assert.equal(q.movieEvidence.length,644);assert.equal(q.movieBoundaries.length,200);
assert(q.movieBoundaries.every(x=>!x.checkpointAvailable));
const movieSpans=q.movieBoundaries.map(x=>[x.archive,x.start,x.count]);
assert(movieSpans.every(span=>cmds.some(c=>c.opcode===0x57&&JSON.stringify(c.operands.slice(0,3))===JSON.stringify(span))));
assert.deepEqual(movieSpans.flatMap(([archive,start,count])=>Array.from({length:count},(_,i)=>[archive,start+i])),q.movieEvidence.map(x=>[x.archive,x.requested]));
const stock={331:46,351:8},heals=q.actionEvidence.filter(x=>x.kind==='healing-item');
for(const h of heals){
 const id=h.itemUse.itemId;assert.equal(h.itemUse.before,stock[id]);assert.equal(h.itemUse.after,--stock[id]);
 assert.equal(h.phase,11);assert(h.temporary.released);assert.equal(h.hitCount,1);
}
assert.deepEqual(stock,{331:32,351:6});
for(const [id,count] of Object.entries(stock))assert.equal(q.final.inventory.find(x=>x.id===Number(id)).count,count);
const result={batch:319,scope:'Frozen real production command receipts, original CHNA/LE windows, path-plan and actual movement comparisons; not DOS differential',
 exeSha256:sha256(exe),windows,graph:{scene,reference,chapter:a.chapter,start,nodes:g.nodes.length,
 commands:cmds.filter(c=>c.opcode===31||c.opcode===0x48||c.operands.includes(392)||c.opcode===7&&c.operands[0]===20)},
 mapCommands:evidence.length,mapEventCounts:Object.fromEntries([...new Set(evidence.flatMap(x=>x.events.map(e=>e.kind)))].map(k=>[k,evidence.flatMap(x=>x.events).filter(e=>e.kind===k).length])),
 paths:paths.map(({planned,actual,...p})=>({...p,moves:actual.length,plannedEqualsActual:true,offsets:actual})),
 sharedPoolSlot:0,sharedPoolInterleavings,otherPaths,poolReleased:true,packedTypePreserved:true,numericPreserved:true,
 draws:{count:draws.length,uniqueRgba:new Set(draws.map(x=>x.rgba)).size,delay:20,partial:0},
 delayReset:25,finalBusy,direction:{id:d[0].id,from:d[0].before.direction,to:d[0].after.direction},
 restoreJournals:q.restoreJournals,movie:{requests:q.movieEvidence.length,spans:movieSpans.length,hostObserved:q.movieEvidence.filter(x=>x.observed!==false).length,unobserved:q.movieEvidence.filter(x=>x.observed===false)},
 finalCheckpointSha256:sha256(text),checkpointRoundtrip:true,heals:heals.length,stock};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('North result map: 66 real commands, 79 moves, 62 result draws, two independent restore journals.');
