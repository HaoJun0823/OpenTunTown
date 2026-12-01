import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {decodeOriginalPcx,originalPcxPath,readOriginalDemoImages} from '../.lsk-check/src/core/graphics/OriginalPcx.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const res=new OriginalGameResources(files);

import {ChnaBattleSession} from '../.lsk-check/src/core/scene/ChnaBattleSession.js';
import {inspectScript,resolveScriptId,CHAPTER_ENTRY_COUNT} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {advanceOriginalBattleInterlude,planOriginalInterludeFreeze,finishOriginalInterlude} from '../.lsk-check/src/core/battle/OriginalBattleInterlude.js';
const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};
function make(scene,chapter,reference,extra={}){
 const {world,script}=res.seedRoom(scene);
 const state={...world,activeChapter:chapter,pendingScript:{scene:world.entryId,slot:0,reference,cause:'system'}};
 return {m:new ChnaWorldSession(res.runtime,state,res.chapters,script,{...seeds,...extra}),state,script};
}
const unique=new Map();
for(const [chapter,c] of res.chapters){
 for(const offset of new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>c.entryOffset(i)))){
  const g=scanChna(res.chapters,{chapter,sceneChapter:chapter,offset},raw=>res.catalog.entry(raw/2).headerByte14);
  for(const n of g.nodes)if([0x09,0x70,0x71,0x74,0x75,0x76].includes(n.opcode))
    unique.set(n.chapter+':'+n.offset,{chapter:n.chapter,offset:n.offset,opcode:n.opcode,successors:n.successors});
 }
}
const rows=[...unique.values()],cd=[],timed=[];
for(const n of rows.filter(x=>x.opcode===0x74)){
 const [expected,fallback]=inspectScript(res.chapters.get(n.chapter),n.offset,1)[0].operands;
 for(const mode of ['absent','mismatch','matched']){
   const probe=mode==='absent'?{kind:'no-drive'}:{kind:'toc',trackCount:mode==='matched'?expected:expected===55?69:55};
   let queries=0;
   const {m,state,script}=make(5,n.chapter,n.offset,{mediaState:{mode:1,currentCode:0,acceptedCode:55},cdProbe:()=>{queries++;return probe;}});
   const event=m.run(),trace=m.trace;
   assert.equal(trace[0].opcode,0x74);assert.equal(trace[0].offset,n.offset);
   assert.equal(trace[1].offset,mode==='matched'?n.offset+6:fallback);
   assert.equal(queries,1);
   assert.deepEqual(m.scriptDraft.inventory,script.inventory);
   assert.deepEqual(m.scriptDraft.flags,script.flags);
   cd.push({chapter:n.chapter,offset:n.offset,expected,fallback,mode,next:trace[1].offset,event:event.kind,
      stopped:event.kind==='stopped'?event.reason:undefined});
 }
}
assert.equal(cd.length,12);
for(const n of rows.filter(x=>x.opcode===0x70)){
 const a=inspectScript(res.chapters.get(n.chapter),n.offset,1)[0].operands;
 const {m,state,script}=make(274,n.chapter,n.offset);
 const request=m.run();assert.equal(request.kind,'battle',request.reason);
 assert.deepEqual(request.interlude,{counter:a[0],reference:a[1]});
 assert.equal(request.encounterId,a[2]);assert.equal(request.returnScript,a.at(-1));
 assert(n.successors.some(s=>s.chapter===resolveScriptId(a[1],1,n.chapter).chapter));
 assert.throws(()=>m.beginBattle(res.battleResources),/outer interlude owner not migrated/);
 assert.equal(m.event.kind,'battle');
 assert.deepEqual(m.scriptDraft.inventory,script.inventory);assert.equal(m.scriptDraft.money,script.money);
 let q={state:request.interlude,kind:'countdown'},ticks=0;
 while(q.kind!=='interlude-required'&&ticks<65536){q=advanceOriginalBattleInterlude(q.state);ticks++;}
 assert.equal(ticks,a[0]-1);assert.equal(q.state.counter,2);assert.equal(q.reference,a[1]);
 const callback=resolveScriptId(a[1],1,n.chapter),chapter=res.chapters.get(callback.chapter);
 const start=callback.kind==='index'?chapter.entryOffset(callback.value):callback.value;
 const graph=scanChna(res.chapters,{chapter:callback.chapter,sceneChapter:1,offset:start},raw=>res.catalog.entry(raw/2).headerByte14);
 timed.push({chapter:n.chapter,offset:n.offset,request,callback:{chapter:callback.chapter,offset:start,nodes:graph.nodes.length,
  opcodes:[...new Set(graph.nodes.map(x=>x.opcode))].sort((a,b)=>a-b)},outerTicksToDue:ticks,guarded:true});
}
assert.equal(timed.length,1);
const disabled=[];
for(const [scene,encounterId] of [[274,9],[202,1]]){
 const {state,script}=make(scene,1,40000),rng=res.runtime.scriptRandom(state);
 const request={kind:'battle',encounterId,returnScript:40278,special:false,sceneId:scene};
 const a=new ChnaBattleSession(request,state,script,rng.stream,res.battleResources,res.runtime,res.chapters);
 const b=new ChnaBattleSession({...request,interlude:{counter:0,reference:1013}},state,script,rng.stream,res.battleResources,res.runtime,res.chapters);
 assert.deepEqual(a.snapshot,b.snapshot);
 a.enableNativeFrames(true);b.enableNativeFrames(true);
 const n=a.advance(5);assert.equal(n,5);assert.equal(b.advance(5),n);
 assert.deepEqual(a.snapshot,b.snapshot);assert.deepEqual(a.nativeFrameSnapshot,b.nativeFrameSnapshot);
 assert.deepEqual(a.nativePathPoolSnapshot,b.nativePathPoolSnapshot);assert.deepEqual(a.mapActorSweeps,b.mapActorSweeps);
 disabled.push({scene,encounterId,scans:n,identical:true});
}
const report={scope:'Original CHNA directory graph including 70 callback edge, actual 74 branches using explicit no-drive/completed-TOC diagnostics, actual 70 request and outer counter model. No actual CD device or live interlude execution.',counts:Object.fromEntries([9,0x70,0x71,0x74,0x75,0x76].map(op=>[op,rows.filter(x=>x.opcode===op).length])),cd,timed,disabled};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
