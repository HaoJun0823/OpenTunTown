import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {parseTileGrids} from '../.lsk-check/src/core/graphics/MapGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwWorldRuntime} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {ChapterScripts,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {readOriginalLookupScratch} from '../.lsk-check/src/core/scene/OriginalLookupScratch.js';
import {proveRawScratchSearchFailure,searchOriginalScratchPath} from '../.lsk-check/src/core/scene/OriginalScratchPath.js';
import {readOriginalDiagnosticDigits,originalFieldOffsetDiagnosticValues,paintOriginalFieldOffsetDiagnostic} from '../.lsk-check/src/core/graphics/OriginalDiagnosticDigits.js';
import {fingerprint} from '../.lsk-check/src/core/save/WebCheckpoint.js';
import {readOriginalDrawDiagnostic,planOriginalDrawDiagnostic,paintOriginalDrawDiagnosticText} from '../.lsk-check/src/core/graphics/OriginalDrawDiagnostic.js';
import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {readDialogue} from '../.lsk-check/src/core/script/ChapterScripts.js';
const [d,out]=process.argv.slice(2);
if(!d||!out)throw Error('Usage: node tools/verify-repair-inputs-198.mjs <private directory> <report.json>');
const f=n=>new Uint8Array(fs.readFileSync(path.join(d,n))),sha=a=>createHash('sha256').update(a).digest('hex');
const meta=JSON.parse(fs.readFileSync(path.join(d,'repair-inputs.json'),'utf8'));
for(const [n,v] of Object.entries(meta.files)){const a=f(n);assert.equal(a.length,v.bytes);assert.equal(sha(a),v.sha256);}
const exe=f('TunTown.EXE');assert.equal(sha(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
assert.equal(fingerprint(exe),'6c117-e429b23b');
function block(n){const a=f('fragments/'+n+'.block'),b=new Uint8Array(a.length+8),v=new DataView(b.buffer);v.setUint32(0,8,true);v.setUint32(4,b.length,true);b.set(a,8);return new LskArchive(b).decode(0);}
const catalog=new SceneCatalog(f('MAPA.EXE')),animations=new AnimationCatalog(f('MAPZ.EXE'));
const initial=readOriginalLookupScratch(exe);
assert.ok(Object.values(initial).every(n=>n===0));
const chapter=new ChapterScripts(f('CHNAF.EXE')),ins=inspectScript(chapter,50883,4);
assert.deepEqual(ins.map(i=>i.operands),[[600,14076,0],[26,14076,0],[566,14076,0],[543,14076,0]]);
const scene=catalog.entry(893),g=parseTileGrids(block('SMMAP-'+(scene.mapBlock+1)))[scene.gridIndex];
const proof=proveRawScratchSearchFailure(g,0,14076);
assert.ok(proof);assert.equal(proof.maxRawOffset,396);

import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {readOriginalLeData} from '../.lsk-check/src/core/resource/OriginalLeData.js';
import {readOriginalScriptRegisters,SM_BASE,SM_LENGTH} from '../.lsk-check/src/core/save/DosSave.js';
import {readWorldRecoveryClock} from '../.lsk-check/src/core/time/WorldRecoveryClock.js';
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {blitActorCaption,paintScreenText,projectScreenText} from '../.lsk-check/src/core/graphics/ScreenText.js';
import {expandVgaPalette} from '../.lsk-check/src/core/graphics/MapGraphics.js';

const initialData=readOriginalLeData(exe,SM_BASE,SM_LENGTH);
const scriptState=readOriginalScriptRegisters(initialData).state,clock=readWorldRecoveryClock(initialData);
const u=a=>new DataView(readOriginalLeData(exe,a,4).buffer).getUint32(0,true);
const palette=[0x6ca3f,0x6ca47,0x6ca4f].map(a=>new DataView(readOriginalLeData(exe,a,2).buffer).getUint16(0,true));
const globals={flags:scriptState.flags,variables:scriptState.variables,worldTime:{hour:clock.hour,minute:clock.minute},elapsedTime:{hours:clock.elapsedHours,minutes:clock.elapsedMinutes},mapFlags:scene.flags,palette:{base:palette,target:palette,transition:0}};
const missingPixels=new Set();
const vm=new Proxy({}, {get(){throw Error('MAPW not supplied');}});
const rt=new MapwWorldRuntime(vm,{loadGrid:()=>g,animations,validateFrame:f=>{
 // Only GF/position validation is being attempted in this isolated
 // harness. All pixel availability is separately recorded as NOT RUN.
 missingPixels.add(f.spriteId+':'+f.frameIndex);
},projectProvenScratchFailure:true});
const fp=u(0x5ab01),initialFrame={spriteId:u(0x5a9c1)>>>16,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:fp>>>8,footprintHeight:fp&255};
const pose=animations.begin(23,scene.direction,initialFrame,true).cursor;
const player={id:u(0x5a741),animation:23,direction:scene.direction,frame:pose.frame,cursor:pose};
const lead={offset:scene.spawnOffset,width:pose.frame.footprintWidth,height:pose.frame.footprintHeight};
const tile=offsetToTile(g,lead.offset),camera={x:Math.max(0,Math.min(g.width-40,tile.x-18)),y:Math.max(0,Math.min(g.height-25,tile.y-12))};
let world=rt.create(new SceneWorld(catalog),893,globals,lead,{lookupScratch:initial,activeChapter:15,viewportX:camera.x*8});
world=rt.seedChna(world,player,camera,0);
world={...world,pendingScript:{scene:893,slot:0,reference:50877,cause:'system'}};
const owner=new ChnaWorldSession(rt,world,new Map([[15,chapter]]),scriptState);
let e=owner.run(),waits=0;const positions=[];
while(e.kind==='wait'&&waits<600){
 const w=owner.worldDraft;
 positions.push({position:w.world.entry(893).entities.prefixValues[4],target:w.actors[4].target,scratch:w.lookupScratch.position});
 waits++;
 e=owner.advanceWorldFrame();
}
const trace=owner.trace;

assert.equal(e.kind,'stopped');
assert.match(e.reason,/Explicit original VGA palette seed required/);
assert.equal(waits,154);
assert.ok(positions.every(q=>q.target===14076&&q.scratch===14076));
assert.equal(positions.at(-1).position,14076);
const arrival=trace.filter(x=>x.opcode===0x21);
const leadChecks=arrival.filter(x=>x.offset===50935);
assert.equal(leadChecks.length,154);
assert.ok(leadChecks.slice(0,-1).every(x=>x.detail==='Original shared path arrival 1: false'));
assert.deepEqual(arrival.slice(-5).map(x=>[x.offset,x.detail]),[
 [50935,'Original shared path arrival 1: true'],[50945,'Original shared path arrival 566: true'],
 [50955,'Original shared path arrival 26: true'],[50965,'Original shared path arrival 543: true'],
 [50975,'Original shared path arrival 600: true']]);
assert.equal(trace.filter(x=>x.offset===50941&&x.opcode===0x10).length,153);
assert.equal(trace.filter(x=>x.offset===50915&&x.opcode===0x39).length,154);
assert.equal(trace.filter(x=>x.opcode===0x53).length,616);
assert.deepEqual(trace.slice(-3).map(x=>[x.offset,x.opcode]),[[50985,0x3b],[50987,0x3a],[50989,0x58]]);
const end=owner.worldDraft;
assert.equal(end.chnaTemporaryLead,undefined);
assert.equal(end.leader.offset,14076);
assert.equal(end.chnaRestoredLead.position,14076);
assert.equal(end.chnaLead.animation,23);
assert.equal(end.lookupScratch.position,14076);
assert.equal(end.lookupScratch.target,14076);
assert.equal(end.lookupScratch.pathDescriptor,512);
assert.equal(end.pathPool[1].busy,true);
const pathSearches=owner.events.filter(x=>x.kind==='path-search');
assert.equal(pathSearches.length,5);
assert.equal(pathSearches.filter(x=>x.proof?.kind==='raw-target-unreachable').length,1);
assert.equal(world.leader.offset,scene.spawnOffset);
assert.equal(world.lookupScratch.position,0);
assert.equal(world.chnaTemporaryLead,undefined);
assert.throws(()=>owner.finish(),/not at fresh/);
const font=new ChainFont(f('CHAIN.DSK')),rawFont=f('CHAIN.DSK'),fv=new DataView(rawFont.buffer,rawFont.byteOffset,rawFont.byteLength),count=fv.getUint16(0,true);
const diag=readOriginalDrawDiagnostic(exe),raster=[];
for(const entry of [0x21541,0x215e6]){
 const dialogue=diag.messages[entry];
 const q=projectScreenText({opcode:0x5e,x:68,y:100,dialogue},{ink:170,shadow:161,plain:false});
 const expected=new Uint8Array(64000).fill(99);
 let left=68;
 for(const t of dialogue.tokens){
   const code=(t.raw[0]<<8)|t.raw[1];
   let gi=0;for(let i=0;i<count;i++)if(fv.getUint16(2+i*2,false)===code){gi=i;break;}
   for(let y=0;y<15;y++){
     const bits=fv.getUint16(2+2*count+gi*30+y*2,false);
     for(let x=0;x<16;x++)if(bits&(0x8000>>>x)){
       const a=(100+y)*320+left+x;
       expected[a]=170;expected[a+1]=161;expected[a+320]=161;expected[a+321]=161;
     }
   }
   left+=16;
 }
 const indexed=new Uint8Array(64000).fill(99);
 blitActorCaption(indexed,320,200,font,q.layer.glyphs);
 assert.deepEqual(indexed,expected);
 const palette6=new Uint8Array(768);
 for(let i=0;i<palette6.length;i++)palette6[i]=i%64;
 const colors=expandVgaPalette(palette6);
 const rgba=new Uint8ClampedArray(256000);
 const ref=new Uint8ClampedArray(256000);
 for(let i=0;i<64000;i++){
   rgba.set([colors[297],colors[298],colors[299],255],i*4);
   const c=expected[i]*3;ref.set([colors[c],colors[c+1],colors[c+2],255],i*4);
 }
 paintScreenText(rgba,palette6,font,[q.layer]);
 assert.deepEqual(rgba,ref);
 raster.push({entry,message:dialogue.text,changedPixels:expected.filter(v=>v!==99).length,indexedSha256:sha(indexed),rgbaSha256:sha(rgba)});
}
const report={scope:'Original CHNA script control flow and real MAPA/MAPZ/grid, explicit scene-spawn geometry fixture; WSK pixel validation deferred, no full ending or DOS trace',
 filesVerified:Object.keys(meta.files).length,exeSha256:sha(exe),
 finale:{scene:893,start:50877,fixture:'original scene spawn; not postbattle anchor',startPosition:scene.spawnOffset,target:14076,waits,leadSteps:154,scratchSteps:616,backEdges:153,
 arrivalChecks:arrival.length,falseLeadChecks:153,trueChecks:arrival.slice(-5),
 pathSearches,positions,restoredLead:end.leader,restoredSlot:end.chnaRestoredLead.position,
 unverifiedWskFrames:[...missingPixels].sort(),renderedFrames:0,terminal:e,terminalReason:'intentionally absent VGA palette seed; loop and lead restoration already completed',fullEnding:'NOT RUN'},
 raster:{cases:raster,reference:'independent native-order CHAIN word renderer; synthetic palette only for RGBA comparison'}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({filesVerified:report.filesVerified,finale:{...report.finale,positions:undefined,pathSearches:undefined},raster:report.raster},null,2));
