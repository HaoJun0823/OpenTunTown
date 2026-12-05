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
const [d,out]=process.argv.slice(2);
if(!d||!out)throw Error('Usage: node tools/verify-repair-inputs-196.mjs <private directory> <report.json>');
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
const mapProjections=[];
for(const row of meta.scenes){
 const grid=parseTileGrids(block('SMMAP-'+(row.mapBlock+1)))[row.gridIndex],goal=grid.dataOffset+4*(grid.width*(grid.height-1)+grid.width-1);
 const q=proveRawScratchSearchFailure(grid,0,goal);
 mapProjections.push({scene:row.scene,goal,proof:q??null});
}
const digits=readOriginalDiagnosticDigits(exe),r=catalog.entry(7).entities.records[7],archive=new SpriteArchive(block('WSK-10'));
const frames=animations.sequence(r.field16,0,r.field00).frames;
assert.ok(frames.every(f=>archive.nativeFieldDrawRejection(f.frameIndex)?.entry===0x21541));
const values=originalFieldOffsetDiagnosticValues(r.field00,r.field16,7);assert.deepEqual(values,[10,9,0,28]);
const pixels=new Uint8Array(64000).fill(99);paintOriginalFieldOffsetDiagnostic(pixels,digits,values);
const expected=new Uint8Array(64000).fill(99);
// Independent per-pixel reference to the original ten decimal divisors.
for(const [i,v] of values.entries())for(let k=0;k<10;k++){
 const digit=Math.floor(v/10**(9-k))%10;
 for(let y=0;y<11;y++)for(let x=0;x<8;x++){
  const yy=[150,160,180,190][i]+y;if(yy>=200)continue;
  expected[yy*320+100+k*8+x]=((digits.rows[digit*11+y]>>(7-x))&1)?digits.ink:digits.background;
 }
}
assert.deepEqual(pixels,expected);
const report={scope:'Original resources; isolated CHNA52 calls, control-flow proof only; not DOS memory execution or full finale.',
 filesVerified:Object.keys(meta.files).length,exeSha256:sha(exe),
 finale:{scene:893,chapter:15,proof,searches,commands,wholeEnding:'NOT RUN',residualMemory:'unmodeled'},mapProjections,
 diagnostic:{scene:7,slot:7,values,rows:11,digits:10,ink:digits.ink,background:digits.background,pixelsChanged:pixels.filter(v=>v!==99).length,rasterSha256:sha(pixels),nativeMessageWait:'NOT IMPLEMENTED',bottomRow:'clipped at host height'}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({filesVerified:report.filesVerified,finale:{proof,searches,commands},mapProjections,diagnostic:report.diagnostic},null,2));
