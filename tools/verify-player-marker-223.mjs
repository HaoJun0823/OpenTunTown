import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {composeOriginalFieldFrame,renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {isOriginalFieldMarker,originalFieldMarkerCursor,originalFieldMarkerAnchor,isOriginalMarkerPlaceholder} from '../.lsk-check/src/core/scene/OriginalFieldMarker.js';
import {createHash} from 'node:crypto';
const [dir,input,out]=process.argv.slice(2);
assert(dir&&input&&out,'<original-dir> <checkpoint-or-json-list-of-paths> <report>');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):e.isFile()?[path.join(d,e.name)]:[]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const parsed=JSON.parse(fs.readFileSync(input,'utf8')),names=Array.isArray(parsed)?parsed:[input],rows=[];
const hash=v=>createHash('sha256').update(v).digest('hex');
for(const name of names){
 const s=res.restoreCheckpoint(fs.readFileSync(name,'utf8')),w=s.displayWorld,e=w.world.entry(w.entryId),map=res.loadMap(e);
 const save=s.exportCheckpoint(),camera=w.chnaCamera??{x:0,y:0},rects=[];
 for(const [slot,r] of e.entities.records.entries()){
   if(!isOriginalFieldMarker(r))continue;
   const f=w.actors[slot]?.pose??originalFieldMarkerCursor(r,res.animations)?.frame;
   if(!f)continue;
   const image=res.fieldSprite(f.spriteId,f.frameIndex);
   if(image.kind!=='frame'||!isOriginalMarkerPlaceholder(r,f,image.frame))continue;
   const p=originalFieldMarkerAnchor(map.grid,e.entities.prefixValues[slot]);
   const x=p.pixelX+f.offsetX-camera.x*8,y=p.pixelY+f.offsetY-camera.y*8;
   rects.push({slot,x,y,width:17,height:13});
 }
 const raw=composeOriginalFieldFrame(res,w),modern=composeOriginalFieldFrame(res,w,true,'subtle');
 let changed=0,before255=0,after255=0;
 for(let i=0;i<64000;i++){
   if(raw.indexed[i]===255)before255++;
   if(modern.indexed[i]===255)after255++;
   if(raw.indexed[i]!==modern.indexed[i]){
     changed++;const x=i%320,y=Math.floor(i/320);
     assert(rects.some(r=>x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height),'Changed non-marker pixel');
   }
 }
 assert.equal(s.exportCheckpoint(),save);
 const before=renderOriginalGameFrame(res,w).rgba,after=renderOriginalGameFrame(res,w,undefined,[],true,undefined,undefined,'subtle').rgba;
 const row={scene:w.entryId,frame:s.frameCount,markerRects:rects.length,changedPixels:changed,before255,after255,
    inputSha256:hash(save),nativeSha256:hash(before),subtleSha256:hash(after),unchangedCheckpoint:true};
 if(process.argv.includes('--private-raster')&&[156,519,364].includes(w.entryId)&&changed){
   fs.writeFileSync(out+'.'+w.entryId+'.before.rgba',before);fs.writeFileSync(out+'.'+w.entryId+'.after.rgba',after);
 }
 rows.push(row);
}
assert(rows.some(r=>r.changedPixels>0),'No visible placeholder witness');
assert(rows.some(r=>r.before255>r.after255),'No placeholder index255 reduction');
const report={scope:'Original resources, exact GF1256/WSK1025 solid placeholder; presentation-only comparison on real stable checkpoints. Original palette, other art, native raster and checkpoint are unchanged outside the original marker rectangles.',rows,
 totals:{checkpoints:rows.length,changed:rows.filter(r=>r.changedPixels).length,changedPixels:rows.reduce((n,r)=>n+r.changedPixels,0),removedIndex255:rows.reduce((n,r)=>n+r.before255-r.after255,0)}};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.totals));
