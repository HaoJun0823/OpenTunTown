import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),initial=res.initialRegisters();


import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const witnesses=JSON.parse(fs.readFileSync(process.argv[3],'utf8')).found;
const results=[];
for(const w of [...new Map(witnesses.map(x=>[x.scene+':'+x.slot,x])).values()]){
 const s=res.diagnosticRoom(w.scene).displayWorld,entry=s.world.entry(w.scene),r=entry.entities.records[w.slot];
 const map=res.loadMap(entry),pos=(entry.entities.prefixValues[w.slot]-map.grid.dataOffset)/4;
 // Explicit render-probe seed: same real bound row, frame, camera.
 // Not a natural story event or an injected production special case.
 s.chnaCamera={x:Math.max(0,Math.min(map.grid.width-40,pos%map.grid.width-20)),y:Math.max(0,Math.min(map.grid.height-25,Math.floor(pos/map.grid.width)-12))};
 const f={spriteId:r.field00,frameIndex:r.field02&1023,frameWord:r.field02,flipX:!!(r.field02&32768),
   offsetX:r.signed05,offsetY:r.signed04,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255,tileOffsetX:0,tileOffsetY:0};
 const q=res.animations.begin(w.id,w.direction,f);
 s.actors[w.slot]={...s.actors[w.slot],cursor:q.cursor,pose:q.cursor.frame,prepared:true};
 const before=renderOriginalGameFrame(res,s,undefined,[],false),after=renderOriginalGameFrame(res,s);
 assert(after.overlays>0);
 let changed=0;for(let i=0;i<after.rgba.length;i+=4)if(after.rgba.slice(i,i+4).some((v,k)=>v!==before.rgba[i+k]))changed++;
 assert(changed>0,'Actual overlay must change visible pixels');
 results.push({scene:w.scene,slot:w.slot,animation:w.id,overlays:after.overlays,changedPixels:changed,before:hash(before.rgba),after:hash(after.rgba)});
}
fs.writeFileSync(process.argv[4],JSON.stringify({scope:'Original resource, explicit render-probe camera and actual bound GF pose; not natural campaign/DOS reference.',results},null,2)+'\n');
console.log(JSON.stringify(results));
