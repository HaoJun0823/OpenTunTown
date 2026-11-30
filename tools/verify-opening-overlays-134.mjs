import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),initial=res.initialRegisters();


import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const b=res.boot();
for(let i=0;b.phase==='boot'&&i<1000;i++)b.advance();
assert.equal(b.phase,'menu');b.selectTitle(0);
const results=[];
let steps=0;
while(b.phase==='boot'&&steps<5000){
 const e=b.event,w=b.displayWorld;
 if(e.kind!=='movie'&&!b.movieFrame&&!(w.chnaPresentation?.mapImageArchive!==undefined&&w.chnaPresentation?.mapImageIndex!==undefined)){
   const v=renderOriginalGameFrame(res,w,b.movieFrame,b.screenText);
   if(v.overlays){
     const old=renderOriginalGameFrame(res,w,b.movieFrame,b.screenText,false);
     const rows=[];
     const entry=w.world.entry(w.entryId);
     for(const [slot,r] of entry.entities.records.entries()){
       const a=w.actors[slot];
       if(!a?.cursor||!a.pose||!r.field00||[3,8,9,10,11,13,14].includes(r.field08)||
          slot<5&&slot>=(w.chnaParty?.count??0)&&!(slot===4&&w.chnaTemporaryLead))continue;
       const layers=res.animations.fieldOverlays(a.cursor);
       if(layers.length)rows.push({slot,id:r.field00,animation:a.cursor.id,sprite:a.pose.spriteId,base:a.pose.frameIndex,layers});
     }
     if(w.leader&&w.chnaLead?.cursor&&!w.chnaLeadHidden&&!w.chnaTemporaryLead){
       const layers=res.animations.fieldOverlays(w.chnaLead.cursor);
       if(layers.length)rows.push({slot:-1,id:w.chnaLead.id,animation:w.chnaLead.cursor.id,sprite:w.chnaLead.frame.spriteId,base:w.chnaLead.frame.frameIndex,layers});
     }
     let changedPixels=0;for(let i=0;i<v.rgba.length;i+=4)if(v.rgba[i]!==old.rgba[i]||v.rgba[i+1]!==old.rgba[i+1]||v.rgba[i+2]!==old.rgba[i+2])changedPixels++;
     assert(changedPixels>0);
     results.push({step:steps,scene:w.entryId,event:e.kind,trace:b.trace.slice(-2).map(t=>({offset:t.offset,opcode:t.opcode})),rows,changedPixels});
   }
 }
 b.advance(e.kind==='choice'?0:undefined);steps++;
}
assert.equal(b.phase,'field');assert.equal(steps,3159);
assert.equal(results.length,6);
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Actual pristine new-game opening, FE overlay comparison on six callback boundaries, not DOS differential.',steps,results},null,2)+'\n');
console.log(JSON.stringify(results));
