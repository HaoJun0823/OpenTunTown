import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {parseTileGrids} from '../.lsk-check/src/core/graphics/MapGraphics.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwWorldRuntime} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {readOriginalLookupScratch} from '../.lsk-check/src/core/scene/OriginalLookupScratch.js';
import {ChapterScripts,inspectScript,readDialogue} from '../.lsk-check/src/core/script/ChapterScripts.js';
const [d,out]=process.argv.slice(2);
if(!d||!out)throw new Error('Usage: node tools/verify-repair-inputs-194.mjs <extracted-private-input-directory> <report.json>');
const f=n=>new Uint8Array(fs.readFileSync(path.join(d,n)));
const sha=a=>createHash('sha256').update(a).digest('hex');
const m=JSON.parse(fs.readFileSync(path.join(d,'repair-inputs.json'),'utf8'));
for(const [n,v] of Object.entries(m.files)){
 const a=f(n);assert.equal(a.length,v.bytes,n);assert.equal(sha(a),v.sha256,n);
}
const exe=f('TunTown.EXE');
assert.equal(sha(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
function block(n){const a=f('fragments/'+n+'.block'),b=new Uint8Array(a.length+8),v=new DataView(b.buffer);v.setUint32(0,8,true);v.setUint32(4,b.length,true);b.set(a,8);return new LskArchive(b).decode(0);}
const s=block('WSK-10'),archive=new SpriteArchive(s);
const c=new SceneCatalog(f('MAPA.EXE')),a=new AnimationCatalog(f('MAPZ.EXE')),e=c.entry(7),r=e.entities.records[7];
assert.equal(archive.count,1);archive.frame(0);
const directions=[];
for(const dir of [0,2,4,6]){
 const seq=a.sequence(r.field16,dir,r.field00);
 const frames=seq.frames.map(x=>{
  assert.equal(x.spriteId,10);const q=archive.nativeFieldDrawRejection(x.frameIndex);assert.ok(q);
  assert.throws(()=>archive.frame(x.frameIndex));
  return {index:x.frameIndex,...q};
 });
 assert.deepEqual(frames.map(x=>x.index),[6,7,8,6,9,10]);directions.push({direction:dir,frames});
}
const grid=parseTileGrids(block('SMMAP-1'))[0];
const reject=f=>{assert.equal(f.spriteId,10);assert.ok(archive.nativeFieldDrawRejection(f.frameIndex));};
const strict=f=>archive.frame(f.frameIndex);
const globals={flags:[],variables:[],worldTime:{hour:0,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[0,0,0],target:[0,0,0],transition:0}};
// No MAPW supplied: trap every VM access. Only actual actor GF preparation
// and explicitly invoked CHNA 56 animation services are in scope.
const vm=new Proxy({}, {get(){throw new Error('MAPW not supplied');}});
const rt=new MapwWorldRuntime(vm,{loadGrid:()=>grid,animations:a,validateFrame:strict,validateFieldFrame:reject});
let state=rt.create(new SceneWorld(c),7,globals);
const observed=[];
let q=rt.prepare(state,7);
assert.equal(q.kind,'prepared',JSON.stringify(q.reason));state=q.state;
observed.push(state.actors[7].pose.frameIndex);
for(let i=0;i<11;i++){
 q=rt.chnaCommand(state,7,0x56,[10]);assert.equal(q.kind,'advanced',q.reason);
 state=q.state;observed.push(state.actors[7].pose.frameIndex);
}
assert.deepEqual(observed,[6,7,8,6,9,10,6,7,8,6,9,10]);
const strictRt=new MapwWorldRuntime(vm,{loadGrid:()=>grid,animations:a,validateFrame:strict});
assert.equal(strictRt.prepare(strictRt.create(new SceneWorld(c),7,globals),7).kind,'blocked');
const ch=new ChapterScripts(f('CHNA7.EXE'));
assert.equal(ch.entryOffset(65),50574);
const start=51186,word=readDialogue(ch.data,start,8192,'word'),panel=readDialogue(ch.data,start,8192,'panel');
assert.equal(word.nextOffset,51264);assert.equal(panel.nextOffset,51264);
assert.equal(word.tokens.filter(t=>t.kind==='unknown').length,8);
assert.equal(panel.tokens.filter(t=>t.kind==='unknown').length,0);
assert.equal(panel.text,word.tokens.filter(t=>t.kind!=='format'&&t.kind!=='unknown').map(t=>t.value).join(''));
const ins=inspectScript(ch,51180,5);
assert.equal(ins[0].kind,'dialogue');assert.equal(ins[0].nextOffset,51264);assert.equal(ins[1].opcode,0x1c);
const scratch=readOriginalLookupScratch(exe);assert.ok(Object.values(scratch).every(x=>x===0));
const maps=m.scenes.map(x=>{
 const g=parseTileGrids(block('SMMAP-'+(x.mapBlock+1)))[x.gridIndex],stride=g.width*4,delta=(scratch.position-g.dataOffset)>>>0;
 return {scene:x.scene,width:g.width,height:g.height,dataOffset:g.dataOffset,stride,initialPosition:scratch.position,unsignedY:Math.floor(delta/stride),unsignedX:(delta%stride)>>>2,firstNegativeYProbe:-stride};
});
const report={scope:'Private original resource fragments; no complete install, native execution, or natural replay',filesVerified:Object.keys(m.files).length,exeSha256:sha(exe),
 scene7:{frameCount:archive.count,directions,animationServiceFrames:observed,strictPrepareStillBlocked:true,diagnosticOverlay:'not reproduced',pointerExtent:'strict/unresolved'},
 dialogue765:{entryOffset:ch.entryOffset(65),start,nextOffset:panel.nextOffset,wordUnknown:8,panelUnknown:0,textSha256:sha(Buffer.from(panel.text)),nextOpcode:ins[1].opcode},
 scratch190:{zeroRegisters:Object.keys(scratch).length,maps,status:'raw DOS pre-map memory remains unknown; no path substitution'}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log('Private input verification PASS: '+out);
