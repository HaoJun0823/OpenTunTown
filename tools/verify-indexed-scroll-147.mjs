import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalGameFrame,composeOriginalFieldFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const res=new OriginalGameResources(files);

const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};
function make(scene,chapter,reference,extra={}){
 const {world,script}=res.seedRoom(scene);
 const state={...world,activeChapter:chapter,pendingScript:{scene:world.entryId,slot:0,reference,cause:'system'}};
 return {m:new ChnaWorldSession(res.runtime,state,res.chapters,script,{...seeds,...extra}),state,script};
}
const cases=[[14,35630],[14,50453],[16,10579]],results=[];
for(const [chapter,offset] of cases){
 const captures=[];
 const {m,state}=make(5,chapter,offset,{captureFieldIndices:s=>{const b=composeOriginalFieldFrame(res,s).indexed;captures.push(b.slice());return b;}});
 let e=m.run();console.log(chapter,offset,e);
 for(let j=0;j<2;j++){
  assert.equal(e.kind,'wait',JSON.stringify(e));assert.equal(e.requiresWorldUpdate,true);
  e=m.advanceWorldFrame();console.log('frame',e);assert.equal(e.kind,'wait',JSON.stringify(e));assert.equal(e.frame,'present');
  const f=m.currentScrollFrame,b=captures[j];assert.equal(captures.length,j+1);assert.equal(b.length,64000);
  for(let i=0;i<64000;i++)assert.equal(f.indices[i],i<63037?b[i+963]:b[i]);
  assert.deepEqual(f.unknownIndices,[63037,63038,63039]);assert.deepEqual(m.run(),e);assert.equal(captures.length,j+1);
  const frame=renderOriginalGameFrame(res,m.worldDraft,undefined,[],true,f);assert.equal(frame.mode,'scroll');
  results.push({chapter,offset:offset+2+j*4,drawHash:hash(b),renderHash:hash(frame.rgba),unknownPixels:f.unknownIndices.length});
  e=m.advance();
 }
}
const {m}=make(5,14,35632,{captureFieldIndices:s=>composeOriginalFieldFrame(res,s).indexed});
const stopped=m.run();assert.equal(stopped.kind,'stopped');assert.match(stopped.reason,/owned indexed field draw/);
console.log(results);
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Bounded diagnostic field context with original CHNA instruction slices, not natural campaign or DOS pixel equivalence.',scene:5,results,unownedBlocked:true},null,2)+'\n');
