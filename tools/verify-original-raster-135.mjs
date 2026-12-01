import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive,blitIndexedFrame} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {parseTileSet} from '../.lsk-check/src/core/graphics/MapGraphics.js';
import {blitOriginalSprite,originalSpriteMode} from '../.lsk-check/src/core/graphics/OriginalSpriteRaster.js';
import {decodeOriginalMenuSprites} from '../.lsk-check/src/core/graphics/OriginalMenuSprites.js';
import {readOriginalLeData} from '../.lsk-check/src/core/resource/OriginalLeData.js';
import {originalHitGlyphs} from '../.lsk-check/src/core/battle/OriginalHitNumbers.js';
const read=n=>new Uint8Array(fs.readFileSync(path.join(process.argv[2],n))),hash=b=>createHash('sha256').update(b).digest('hex');
const scenes=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK')),b=new BattleCatalog(read('ORC.EXE')),c=new AnimationCatalog(read('MAPZ.EXE'));
const exe=read('TunTown.EXE'),t=readOriginalLeData(exe,0x55bb8,15),tv=new DataView(t.buffer,t.byteOffset,t.byteLength),seedTint=[t[0],t[1],t[2],tv.getUint32(3,true),tv.getUint32(7,true),tv.getUint32(11,true)];
const counts={},blocks=[...new Set(scenes.ids.map(i=>scenes.entry(i).mapBlock))],samples=[];
for(const block of blocks){const lookup=maps.decode(block+3);counts[lookup.length]=(counts[lookup.length]??0)+1;if(lookup.length===69632&&samples.length<3)samples.push({block,lookup,palette:parseTileSet(maps.decode(block)).palette6});}
const ids=new Set([0x441]);for(let i=0;i<b.actionCount;i++){const a=b.action(i);if([1,11,15].includes(a.animation)&&a.field0e)ids.add(a.field0e);}
const sprites=new Map(),getFrame=f=>{if(!sprites.has(f.spriteId))sprites.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));return sprites.get(f.spriteId).frame(f.frameIndex);};
const totals={selectors:ids.size,cases:0,frames:0,tintFrames:0,ordinaryFrames:0,changedFrames:0,lookupPixels:0,remapChecks:0,blendChecks:0},results=[];
const grid={width:40,height:25,dataOffset:20,cells:new Uint32Array(1000)},camera={x:0,y:0};
for(const id of ids)for(const direction of [0,2,4,6]){
 let cursor,tint=seedTint,frames=0,changedFrames=0,mapped=0,tinted=0;
 let f={spriteId:0,frameIndex:0,frameWord:0,flipX:false,offsetX:-999,offsetY:-999,footprintWidth:999,footprintHeight:999,tileOffsetX:0,tileOffsetY:0};
 for(;frames<512;){
   const q=c.battleStep(id,0,direction,f,{phaseWord:0x120000,movementWord:0,tint},cursor);cursor=q.cursor;f=cursor.frame;tint=q.battleRegisters.tint??tint;frames++;
   const s=samples[(id+direction+frames)%samples.length],im=getFrame(f),mode=originalSpriteMode({screenX:8,screenY:8,footprintWidth:f.footprintWidth,frameWord:f.frameWord,renderFlags:q.battleRegisters.renderFlags??0},grid,camera);
   // Full sprite on a diagnostic index ramp; actual resource
   // palette, raw source pixels, and direct independently written
   // byte arithmetic oracle. No DOS pixel equivalence claim.
   const base=Uint8Array.from({length:im.width*im.height},(_,i)=>(i*29+id)&255),dst=base.slice(),old=base.slice(),expected=base.slice();
   const r=blitOriginalSprite(dst,im.width,im.height,im,0,0,mode,s.lookup,s.palette,tint);
   assert.equal(r.partial,undefined);
   for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){
     const j=y*im.width+x,i=y*im.width+(f.flipX?im.width-1-x:x),kind=im.kinds[i],col=im.indices[i];
     if(kind===0)continue;
     if(kind===2){expected[j]=s.lookup[base[j]];continue;}
     if(mode.kind==='tint'&&col>=224&&col<=247){
       const k=Math.floor((col-224)/8),p=3*base[j],light=Math.floor((s.palette[p]+2*s.palette[p+1]+s.palette[p+2]+tint[k+3])/32);
       let v=(tint[k]-light+(col-224)%8+256)%256;
       if(v>tint[k])v=tint[k];const lo=(tint[k]-7+256)%256;if(v<lo)v=lo;expected[j]=v;
     }else expected[j]=col;
   }
   assert.deepEqual(dst,expected);
   blitIndexedFrame(old,im.width,im.height,im,0,0,s.lookup.subarray(0,256),f.flipX);
   if(hash(dst)!==hash(old))changedFrames++;
   mapped+=r.lookupPixels;if(mode.kind==='tint')tinted++;
   // Independent real MT palette remap and two-input blend
   // check on the first frame of every stream/direction.
   if(frames===1){
     for(const special of [{kind:'remap',table:1,flipX:f.flipX},{kind:'blend',flipX:false}]){
       const dest=base.slice(),oracle=base.slice(),v=blitOriginalSprite(dest,im.width,im.height,im,0,0,special,s.lookup,s.palette,tint);
       assert.equal(v.partial,undefined);
       for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){
         const j=y*im.width+x,i=y*im.width+(special.flipX?im.width-1-x:x);
         if(im.kinds[i]===0)continue;
         const color=im.kinds[i]===2?253:im.indices[i];
         oracle[j]=special.kind==='blend'?s.lookup[color*256+base[j]]:im.kinds[i]===2?s.lookup[base[j]]:s.lookup[65792+color];
       }
       assert.deepEqual(dest,oracle);totals[special.kind==='blend'?'blendChecks':'remapChecks']++;
     }
   }
   if(cursor.cycleEnd)break;
 }
 assert(frames<512);totals.cases++;totals.frames+=frames;totals.tintFrames+=tinted;totals.ordinaryFrames+=frames-tinted;totals.changedFrames+=changedFrames;totals.lookupPixels+=mapped;
 results.push({id,direction,frames,tinted,changedFrames,mapped});
}
const menu=decodeOriginalMenuSprites(read('WSK/MENU.WSK')),o=readOriginalLeData(exe,0x5211f,30),ov=new DataView(o.buffer,o.byteOffset,o.byteLength),offsets=Array.from({length:15},(_,i)=>ov.getInt16(i*2,true));
const glyphIds=new Set();let glyphChecks=0;
for(const marker of [0,0x80000000,0x40000000,0x20000000])for(const amount of [0,7,15,123,999])for(let step=0;step<30;step++){
 const gs=originalHitGlyphs({slot:0,screenX:50,screenY:80,offsetX:0,timer:step<<16,amount,marker},offsets);
 for(const g of gs){const f=menu.frame(g.frameIndex);assert(f.width&&f.height);glyphIds.add(g.frameIndex);glyphChecks++;}
}
assert.equal(totals.cases,156);assert.equal(totals.frames,4160); // one cycle, unlike 133's extra initial-cycle release draw
assert(totals.changedFrames>0&&totals.tintFrames>0);
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Real original GF/MT, three actual map palettes, independent indexed-pixel oracle, synthetic background ramp; not DOS full-raster differential.',lookupSizes:counts,seedTint,totals,glyph:{menuFrames:menu.count,glyphChecks,uniqueGlyphs:glyphIds.size,offsets},results},null,2)+'\n');
console.log(JSON.stringify({lookupSizes:counts,totals,glyphChecks,uniqueGlyphs:glyphIds.size}));
