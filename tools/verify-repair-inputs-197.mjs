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
if(!d||!out)throw Error('Usage: node tools/verify-repair-inputs-197.mjs <private directory> <report.json>');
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
const scratch={...initial},pool={},searches=[];
for(const i of ins){
 const q=searchOriginalScratchPath(scratch,pool,g,i.operands[1],0,0,true);
 searches.push({selector:i.operands[0],...q,position:scratch.position,target:scratch.target,descriptor:scratch.pathDescriptor,busy:Object.values(pool).filter(p=>p.busy).length});
}
assert.deepEqual(searches.map(x=>x.found),[false,true,true,true]);
assert.equal(searches[0].attempts,null);assert.ok(searches[0].proof);
assert.equal(searches[3].busy,1);
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:0,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[0,0,0],target:[0,0,0],transition:0}};
const vm=new Proxy({}, {get(){throw Error('MAPW not supplied');}});
const rt=new MapwWorldRuntime(vm,{loadGrid:()=>g,animations,validateFrame:()=>{throw Error('No complete WSK archive');},projectProvenScratchFailure:true});
let state=rt.create(new SceneWorld(catalog),893,globals,undefined,{lookupScratch:initial});
const commands=[];
for(const i of ins){
 const q=rt.chnaCommand(state,0,i.opcode,i.operands);
 assert.equal(q.kind,'advanced',q.reason);state=q.state;
 commands.push({offset:i.offset,selector:i.operands[0],events:q.events,position:state.lookupScratch.position});
}
assert.ok(commands[0].events.some(e=>e.kind==='path-search'&&e.proof?.kind==='raw-target-unreachable'));
assert.ok(commands.every(q=>q.position===14076));

// The real 39 temporary-lead step precedes these 53 calls. It is
// deliberately not executed in this no-lead isolation fixture.
const steps=inspectScript(chapter,50917,4);
assert.deepEqual(steps.map(i=>[i.offset,i.opcode,i.operands]),[
 [50917,0x53,[566]],[50921,0x53,[26]],[50925,0x53,[543]],[50929,0x53,[600]]]);
const stepResults=[];
for(let repetition=0;repetition<3;repetition++)for(const i of steps){
 const prior=state.lookupScratch.position,q=rt.chnaCommand(state,0,i.opcode,i.operands);
 assert.equal(q.kind,'advanced',q.reason);state=q.state;
 assert.equal(state.lookupScratch.position,14076);
 assert.equal(state.lookupScratch.pathDescriptor,256);
 assert.equal(state.lookupScratch.animationCursor,0);
 assert.equal(state.lookupScratch.occupancy,14076);
 assert.equal(state.pathPool[0].busy,true);
 assert.ok(!q.events.some(e=>e.kind==='move'));
 stepResults.push({repetition,offset:i.offset,selector:i.operands[0],from:prior,to:state.lookupScratch.position,descriptor:state.lookupScratch.pathDescriptor,busy:state.pathPool[0].busy});
}
const next=inspectScript(chapter,50933,2);
assert.deepEqual(next.map(i=>[i.opcode,i.operands]),[[0x0f,[]],[0x21,[1,50945]]]);
// Resource-backed pointer verification. A valid first frame's raw
// extent must agree with strict decoding. The actual out-of-block
// requests must still reject, even though field drawing has a native
// diagnostic return.
const archive=new SpriteArchive(block('WSK-10')),actual=archive.frame(0),extent=archive.nativePointerExtent(0);
assert.deepEqual(extent,{width:actual.width,height:actual.height});
const r=catalog.entry(7).entities.records[7];
const frameIndices=[...new Set(animations.sequence(r.field16,0,r.field00).frames.map(x=>x.frameIndex))];
const pointerGuards=frameIndices.map(index=>{
 assert.equal(archive.nativeFieldDrawRejection(index)?.entry,0x21541);
 assert.throws(()=>archive.nativePointerExtent(index),/outside decoded block/);
 return {index,offset:archive.nativeFieldDrawRejection(index).offset,guard:'PASS'};
});
const font=new ChainFont(f('CHAIN.DSK')),defaultData=readOriginalDrawDiagnostic(exe);
assert.equal(defaultData.debugByte,0);
assert.deepEqual(defaultData.startupStyle,{ink:170,shadow:161,flags:0});
assert.equal(defaultData.messages[0x21541].text,'二號有錯誤！');
assert.equal(defaultData.messages[0x215e6].text,'有錯誤！');
// Explicit gate inputs (not an actual SETUP.SAV file from this installation).
const setup=new Uint8Array(17).fill(48);setup[13]=49;
const debugData=readOriginalDrawDiagnostic(exe,setup);
assert.equal(debugData.debugByte,1);
const diagnostic=[];
for(const entry of [0x21541,0x215e6]){
 const a=new Uint8Array(64000).fill(99);
 assert.equal(paintOriginalDrawDiagnosticText(a,font,defaultData,entry).enabled,false);
 assert.ok(a.every(n=>n===99));
 assert.equal(paintOriginalDrawDiagnosticText(a,font,debugData,entry,1).enabled,false);
 assert.ok(a.every(n=>n===99));
 const q=paintOriginalDrawDiagnosticText(a,font,debugData,entry);
 assert.equal(q.requiresInput,true);
 // Independent reference using raw CHAIN.DSK rows and native linear
 // word/byte writes rather than the projected glyph layer.
 const b=new Uint8Array(64000).fill(99),rawFont=f('CHAIN.DSK'),v=new DataView(rawFont.buffer,rawFont.byteOffset,rawFont.byteLength),count=v.getUint16(0,true);
 const glyphCodes=debugData.messages[entry].tokens.map(t=>(t.raw[0]<<8)|t.raw[1]);
 let left=68;
 for(const c of glyphCodes){
   let index=0;for(let j=0;j<count;j++)if(v.getUint16(2+2*j,false)===c){index=j;break;}
   const at=2+2*count+index*30;
   for(let row=0;row<15;row++){
     const bits=v.getUint16(at+2*row,false);
     for(let col=0;col<16;col++)if(bits&(0x8000>>>col)){
       const pos=(100+row)*320+left+col;
       b[pos]=170;b[pos+1]=161;b[pos+320]=161;b[pos+321]=161;
     }
   }
   left+=16;
 }
 assert.deepEqual(a,b);
 diagnostic.push({entry,message:q.message,codes:glyphCodes,changedPixels:a.filter(n=>n!==99).length,sha256:sha(a),defaultGate:'silent',explicitDebugGate:'requiresInput',suppressedGate:'silent'});
}
const report={scope:'Isolated original resource commands and raster checks; no full ending, native DOS execution or SETUP file supplied',
 filesVerified:Object.keys(meta.files).length,exeSha256:sha(exe),
 ending:{scene:893,initialization:commands,stepResults,followingInstructions:next.map(i=>({offset:i.offset,opcode:i.opcode,operands:i.operands})),temporaryLead39:'NOT RUN',loopCondition:'NOT RUN',wholeEnding:'NOT RUN'},
 pointer:{validFrame:extent,unsafeIndices:pointerGuards},
 diagnostic:{initialDebugByte:defaultData.debugByte,explicitGateTest:'synthetic setup byte13',cases:diagnostic,midDrawSuspendResume:'NOT IMPLEMENTED'}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({filesVerified:report.filesVerified,ending:{pathInitializations:commands.length,pathSteps:stepResults.length,next:report.ending.followingInstructions},pointer:report.pointer,diagnostic:report.diagnostic},null,2));
