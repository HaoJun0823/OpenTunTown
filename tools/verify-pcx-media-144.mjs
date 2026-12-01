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
const decoded=[],rejected=[];
for(const [name,bytes] of files){
 if(!name.endsWith('.PCX'))continue;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const w=v.getUint16(8,true)+1,h=v.getUint16(10,true)+1;
 if(w!==320||h!==200){assert.throws(()=>decodeOriginalPcx(bytes),/shape/);rejected.push({name,w,h});continue;}
 const q=decodeOriginalPcx(bytes);
 assert.equal(q.indices.length,64000);assert.equal(q.palette6.length,768);
 decoded.push({name,pixels:hash(q.indices),palette:hash(q.palette6)});
}
assert.equal(decoded.length,38);assert.equal(rejected.length,3);
const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};
function make(chapter,reference,extra={}){
 const seeded=res.seedRoom(5),script=seeded.script;
 let world=seeded.world;
 if(chapter===15){
   for(const op of [0x3d,0x58]){
     const q=res.runtime.chnaCommand(world,0,op,[]);assert.equal(q.kind,'advanced',q.reason);world=q.state;
   }
 }
 const state={...world,activeChapter:chapter,pendingScript:{scene:world.entryId,slot:0,reference,cause:'system'}};
 return {m:new ChnaWorldSession(res.runtime,state,res.chapters,script,{...seeds,...extra}),state,script};
}
const {m,state,script}=make(15,54594),initialPalette=state.chnaPalette.reference.slice();
const slides=[];let event=m.run(),waits=0;
for(let id=1;id<=12;id++){
 assert.equal(event.kind,'wait',event.reason);assert.equal(event.ticks,id===12?60000:3000);
 const f=m.currentMovieFrame,expected=res.loadPcx(id),w=m.worldDraft;
 assert(f);assert.equal(f.index,id);assert.deepEqual(f.indices,expected.indices);
 assert.deepEqual(w.chnaPalette.current,Array.from(expected.palette6));
 assert.deepEqual(w.chnaPalette.reference,initialPalette);
 assert.deepEqual(m.scriptDraft.inventory,script.inventory);
 assert.deepEqual(m.scriptDraft.flags,script.flags);
 const r=renderOriginalGameFrame(res,w,f,m.screenText);assert.equal(r.mode,'movie');
 const digest=hash(r.rgba);assert.equal(hash(renderOriginalGameFrame(res,m.worldDraft,m.currentMovieFrame).rgba),digest);
 // 32 two-DAC-unit steps, then a one-tick wait. The script,
 // not the test driver, changes the palette and loop variable.
 let steps=0;event=m.advance();waits++;
 for(;event.kind==='wait'&&event.ticks===20;steps++){
   assert(steps<40);assert.equal(m.currentMovieFrame.index,id);
   assert.deepEqual(m.currentMovieFrame.indices,expected.indices);
   event=m.advance();waits++;
 }
 assert.equal(steps,32);assert.equal(event.kind,'wait',event.reason);assert.equal(event.ticks,1);
 assert(m.worldDraft.chnaPalette.current.every(x=>x===0));
 slides.push({id,ticks:id===12?60000:3000,fadeSteps:steps,rgba:digest,indices:hash(f.indices)});
 event=m.advance();waits++;
}
assert.equal(event.kind,'end',event.reason);
assert.equal(event.returnMode,'main-loop');
assert.equal(m.trace.filter(t=>t.opcode===0x72).length,12);
assert.equal(m.trace.filter(t=>t.opcode===2).length,384);
assert.deepEqual(m.scriptDraft.flags,script.flags);assert.deepEqual(m.scriptDraft.inventory,script.inventory);
assert.equal(m.scriptDraft.money,script.money);
const finish=m.finish();assert.equal(finish.world.kind,'advanced',finish.world.reason);
const table=readOriginalDemoImages(files.get('TUNTOWN.EXE')),demo=make(1,9437),demoFrames=[];
let e=demo.m.run();assert.equal(e.kind,'wait',e.reason);
for(let i=0;i<table.length;i++){
 assert.deepEqual(e.demo,{index:i,count:21});assert.equal(e.ticks,table[i].delayTicks);
 const f=demo.m.currentMovieFrame,expected=decodeOriginalPcx(files.get(table[i].path),i);
 assert.deepEqual(f,expected);assert.deepEqual(demo.m.worldDraft.chnaPalette.current,Array.from(expected.palette6));
 assert.deepEqual(demo.m.worldDraft.chnaPalette.reference,Array.from(expected.palette6));
 assert.deepEqual(demo.m.run(),e);assert.deepEqual(demo.m.currentMovieFrame,f);
 demoFrames.push({index:i,path:table[i].path,ticks:e.ticks,rgba:hash(renderOriginalGameFrame(res,demo.m.worldDraft,f).rgba)});
 e=demo.m.advance();
}
assert.equal(e.kind,'end',e.reason);assert.equal(e.returnMode,'main-loop');
assert(demo.m.currentMovieFrame.indices.every(x=>x===0));
assert.equal(demo.m.worldDraft.chnaPresentation.fadeStep,5);
assert.deepEqual(JSON.parse(JSON.stringify(demo.m.scriptDraft)),JSON.parse(JSON.stringify(demo.script)));
assert.equal(demo.m.finish().world.kind,'advanced');
// Absent resources and invalid media state fail explicitly.
const missing=make(15,54594,{loadPcx:()=>{throw Error('Missing original PCX diagnostic');}});
assert.equal(missing.m.run().kind,'stopped');assert.throws(()=>missing.m.finish());
const missingDemo=make(1,9437,{loadDemoImages:()=>{throw Error('Missing original demo diagnostic');}});
assert.equal(missingDemo.m.run().kind,'stopped');assert.throws(()=>missingDemo.m.finish());
const report={scope:'Actual original PCX files and original CHNA15 numbered image tail / CHNA1 demo entry, diagnostic scene5 presentation seed, explicit prior 3D/58 save registers for ending tail. Not natural ending reachability or DOS DAC timing.',decoded,rejected,slides,demo:demoFrames,waits,
 ending:{returnMode:event.returnMode,fadeSteps:384,images:12},missingResourcesStop:true};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({decoded:decoded.length,rejected:rejected.length,slides:slides.length,demo:demoFrames.length,waits,ending:report.ending}));
