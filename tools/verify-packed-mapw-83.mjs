import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwArchive} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MapwVM} from '../.lsk-check/src/core/scene/MapwVM.js';
import {readRandomStream,OriginalRandom} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {MapwScriptSession} from '../.lsk-check/src/core/scene/MapwScriptSession.js';
import {ChapterScripts,chapterFilename,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
import {MapwWorldRuntime} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const read=n=>new Uint8Array(fs.readFileSync(path.join(process.argv[2],n)));
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const a=new MapwArchive(read('MAPW.EXE')),b=new MapwArchive(read('MAPWA.EXE'),'MAPWA'),vm=new MapwVM(a,b),animations=new AnimationCatalog(read('MAPZ.EXE'));
const cache=new Map(),loadMap=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e));return cache.get(e.headerOffset);},loadGrid=e=>loadMap(e).grid;
const sprites=new Map(),frames=new Map(),validateFrame=f=>{const k=f.spriteId+':'+f.frameIndex;if(!frames.has(k)){if(!sprites.has(f.spriteId))sprites.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));frames.set(k,sprites.get(f.spriteId).frame(f.frameIndex));}return frames.get(k);};
const randomStream=readRandomStream(read('TunTown.EXE'));
const rt=new MapwWorldRuntime(vm,{loadGrid,loadPalette:e=>Array.from(loadMap(e).tiles.palette6),animations,validateFrame,randomStream});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};



import {ChnaWorldSession,CHNA_SHARED_OPS} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,chnaLoads:s.chnaLoads,chnaLeadHidden:s.chnaLeadHidden,packedSweeps:s.packedSweeps,chnaControls:s.chnaControls,elapsedSubtick:s.elapsedSubtick,chnaPalette:s.chnaPalette,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}

import {PACKED_MAPW_HANDLERS} from '../.lsk-check/src/core/scene/PackedMapw.js';
import {findDomo} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ScriptVM} from '../.lsk-check/src/core/script/ScriptVM.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
const exe=read('TunTown.EXE'),ev=new DataView(exe.buffer,exe.byteOffset,exe.byteLength);
assert.deepEqual(PACKED_MAPW_HANDLERS,Array.from({length:33},(_,i)=>0x10000+ev.getUint32(0x4f33c+4*i,true)));
const mapa=findDomo(read('MAPA.EXE'),12),mv=new DataView(mapa.buffer,mapa.byteOffset,mapa.byteLength);
const rawHeaders=[],start=mv.getUint32(8,true);
for(let p=start;p+4<=mapa.length;p+=4){const h=mv.getUint32(p,true);if(h===65535)break;rawHeaders.push(h);}
assert.equal(rawHeaders.length,650);assert.deepEqual(catalog.headerDirectory(),rawHeaders);
const linked=new Set(catalog.ids.map(id=>catalog.entry(id).headerOffset));
const unlinked=[...new Set(rawHeaders)].filter(h=>!linked.has(h));assert.equal(unlinked.length,1);
const report=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const totals={},passes=report.details.flatMap(r=>r.shared.packedSweeps);
for(const e of passes){
 assert.equal(e.headers,rawHeaders.length);assert.equal(Object.values(e.opcodes).reduce((a,b)=>a+b,0),e.executed);
 for(const [op,count] of Object.entries(e.opcodes))totals[op]=(totals[op]??0)+count;
}
assert.equal(passes.length,114);assert.equal(passes.reduce((s,e)=>s+e.executed,0),37085);
const f=seed(catalog.entry(306),19,459);
let state=rt.seedChna(f.s,f.player,f.camera,24,{packedSweeps:true,controls:{control:4},elapsedSubtick:0,paletteEffects:true});
const direct=[];
for(let n=0;n<5;n++){
 const before=packed(state),q=rt.chnaFrame(state,true);
 assert.deepEqual(packed(state),before);assert.equal(q.kind,'advanced',q.reason);
 const remote=q.events.find(e=>e.kind==='packed-sweep');
 const changed=q.state.world.exportEdits();
 assert.deepEqual(SceneWorld.fromEdits(catalog,changed).exportEdits(),changed);
 assert.deepEqual(q.state.globals.worldTime,state.globals.worldTime);
 direct.push({phaseBefore:state.chnaSweepPhase,phaseAfter:q.state.chnaSweepPhase,remote,changedHeaders:changed.length,
  moves:q.events.filter(e=>e.kind==='move').length});
 state=q.state;
}
assert.equal(direct[0].remote.executed,321);assert.equal(direct[0].phaseAfter,30);assert(direct[1].remote);
// The orphan header is still addressable in the original third table;
// test a packed snapshot round-trip without inventing an entry ID.
const orphan=new SceneWorld(catalog);orphan.editHeader(unlinked[0]);
assert.deepEqual(SceneWorld.fromEdits(catalog,orphan.exportEdits()).exportEdits(),orphan.exportEdits());
const staticAudit=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-audit-79.json',import.meta.url),'utf8'));
const seen=new Set(),media=[],palette=[],controls=[],counts={};
for(const row of staticAudit.references.rows){
 const g=scanChna(chapters,{chapter:row.chapter,sceneChapter:row.sceneChapter,offset:row.offset},raw=>catalog.entry(raw/2).headerByte14);
 for(const n of g.nodes){
  const key=n.chapter+'/'+n.offset;
  if(seen.has(key)||![2,3,4,5,6,0x14,0x2f,0x30,0x36,0x37,0x3c,0x3d,0x3e,0x42,0x58,0x59,0x75,0x76].includes(n.opcode))continue;
  seen.add(key);counts[n.opcode]=(counts[n.opcode]??0)+1;
  const op=n.opcode,i=inspectScript(chapters.get(n.chapter),n.offset,1)[0];
  if(op===0x75||op===0x76){
   for(const m of [{mode:0,currentCode:69,acceptedCode:55},{mode:1,currentCode:55,acceptedCode:55},{mode:1,currentCode:69,acceptedCode:55},{mode:1,currentCode:55,acceptedCode:69}]){
    const target=op===0x75?(m.mode!==1?i.operands[0]:undefined):
      m.mode===1&&m.currentCode!==m.acceptedCode?i.operands[m.acceptedCode===55?0:1]:undefined;
    const a=target===undefined?{chapter:n.chapter,kind:'offset',value:i.nextOffset}:resolveScriptId(target,n.sceneChapter,n.chapter);
    const expected=a.kind==='index'?chapters.get(a.chapter).entryOffset(a.value):a.value;
    const vm=new ScriptVM(chapters,{chapter:n.chapter,kind:'offset',value:n.offset},createScriptState(),
      {sceneChapter:n.sceneChapter,mediaState:m,instructionLimit:1});
    vm.run();assert.equal(vm.trace.length,1);assert.equal(vm.activeChapter,a.chapter);assert.equal(vm.scriptOffset,expected);
    media.push({opcode:op,chapter:n.chapter,offset:n.offset,mode:m,target:{chapter:a.chapter,offset:expected}});
   }
  }else if([2,3,4,5,6,0x58,0x59].includes(op)){
   const entry=catalog.entry(row.scene),source=seed(entry,5,row.reference);
   let s=rt.seedChna(source.s,source.player,source.camera,0,{paletteEffects:true});
   // Explicit altered test buffer, preserving original reference
   // and fade-base; distinguish every palette arithmetic branch.
   s.chnaPalette.current=s.chnaPalette.current.map((v,j)=>j%2===0?Math.min(63,v+7):Math.max(0,v-7));
   if(op===0x59){const q=rt.chnaCommand(s,5,0x58,[]);assert.equal(q.kind,'advanced');s=q.state;}
   const before=structuredClone(s.chnaPalette),q=rt.chnaCommand(s,5,op,i.operands);
   assert.equal(q.kind,'advanced',q.reason);
   const expected=before.current.slice();
   if(op>=2&&op<=5){
    const [at,count,raw]=i.operands,amount=raw&255;
    for(let j=at;j<at+count;j++){
     let value=expected[j],base=before.reference[j];
     if(op===2)value=value<amount?0:value-amount;
     if(op===3){value=(value+amount)&255;if(value>=64)value=63;}
     if(op===4){value=(value+amount)&255;if(value>=base)value=base;}
     if(op===5){value=value<amount?base:value-amount;if(value<=base)value=base;}
     expected[j]=value;
    }
   }else if(op===6)expected.splice(0,768,...before.reference);
   else if(op===0x59)expected.splice(0,768,...before.saved);
   assert.deepEqual(q.state.chnaPalette.current,expected);
   if(op===0x58){assert.deepEqual(q.state.chnaPalette.saved,before.fadeBase);assert.equal(q.state.chnaPalette.renderControl&128,128);}
   if(op===0x59)assert.equal(q.state.chnaPalette.renderControl&128,0);
   assert.deepEqual(s.chnaPalette,before);
   palette.push({opcode:op,chapter:n.chapter,offset:n.offset,scene:entry.id,operands:i.operands,
     changedBytes:expected.filter((v,j)=>v!==before.current[j]).length});
  }else if([0x36,0x37,0x3c,0x3d,0x3e,0x42,0x2f].includes(op)){
   const entry=catalog.entry(row.scene),source=seed(entry,5,row.reference);
   const s=rt.seedChna(source.s,source.player,source.camera,0,{controls:{control:0xa4,savedControl:0x10},elapsedSubtick:8});
   s.globals.elapsedTime={hours:1,minutes:23};
   const q=rt.chnaCommand(s,5,op,i.operands);assert.equal(q.kind,'advanced',q.reason);
   const c=q.state.chnaControls;
   if(op===0x36){assert.equal(c.control,0x84);assert.equal(c.hudX,i.operands[0]);assert.equal(c.hudY,i.operands[1]);}
   if(op===0x37)assert.equal(c.control,0xa4);
   if(op===0x3c)assert.equal(c.skipDialoguePause,true);
   if(op===0x3d){assert.equal(c.savedControl,0xa4);assert.equal(c.control,0xb4);}
   if(op===0x3e)assert.equal(c.control,0xb0);
   if(op===0x42)assert.equal(c.dialogueTimer,i.operands[0]);
   if(op===0x2f){assert.deepEqual(q.state.globals.elapsedTime,{hours:0,minutes:0});assert.equal(q.state.elapsedSubtick,0);}
   controls.push({opcode:op,chapter:n.chapter,offset:n.offset,operands:i.operands});
  }
 }
}
assert.equal(media.length,12);assert(palette.length>=230);assert(controls.length>=100);
const out={scope:'Original table, fixed-seed packed sweeps, isolated real instruction probes with explicit palette and media register seeds; not native DOS differential or natural campaign activation',
 table:{entries:rawHeaders.length,unique:new Set(rawHeaders).size,unlinked,handlers:PACKED_MAPW_HANDLERS.length},
 audit:{callbacks:passes.length,instructions:passes.reduce((s,e)=>s+e.executed,0),opcodes:totals},direct,staticCounts:counts,media,palette,controls};
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({table:out.table,audit:out.audit,direct:out.direct,media:media.length,palette:palette.length,controls:controls.length},null,2));
