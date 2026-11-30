import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {readOriginalLeData} from '../.lsk-check/src/core/resource/OriginalLeData.js';
import {readOriginalRowDisplacement,planOriginalRowDisplacement} from '../.lsk-check/src/core/graphics/OriginalRowDisplacement.js';
import {decodeOriginalMenuSprites} from '../.lsk-check/src/core/graphics/OriginalMenuSprites.js';
import {blitOriginalSprite} from '../.lsk-check/src/core/graphics/OriginalSpriteRaster.js';
import {blitIndexedFrame} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const read=n=>new Uint8Array(fs.readFileSync(path.join(process.argv[2],n)));
const exe=read('TunTown.EXE'),wave=readOriginalRowDisplacement(exe),menu=decodeOriginalMenuSprites(read('WSK/MENU.WSK'));
const byteTable=readOriginalLeData(exe,0x55375+0x108,0x18c-0x108+4),table=new DataView(byteTable.buffer,byteTable.byteOffset,byteTable.byteLength);
assert.equal(wave.offsets.length,34);assert.equal(wave.initialPhase,0);
const wsk=new LskArchive(read('WSK/WSK.LSK'));
const candidates=[{bank:'MENU.WSK',index:47,frame:menu.frame(47)},
 {bank:'WSK.LSK',sprite:237,index:0,frame:new SpriteArchive(wsk.decode(237)).frame(0)}];
const cases=[],palette=new Uint8Array(768),lookup=new Uint8Array(65536).fill(19);
let comparedPixels=0,changedFrames=0,edgeGuards=0;
for(const c of candidates){
 const f=c.frame;
 for(let phase=0;phase<34;phase++)for(const [x,y] of [[96,63],[-5,40],[319,50],[50,-5],[40,195],[400,50],[40,-300],[0,0]]){
   const base=Uint8Array.from({length:64000},(_,i)=>i&255),dst=base.slice(),expected=base.slice(),ordinary=base.slice();
   let local=phase*4+0x108,visible=false,guard=false;
   if(x<320&&x+f.width>0){
     for(let yy=Math.max(0,-y);yy<Math.min(f.height,200-y);yy++){
       visible=true;
       const delta=table.getInt32(local-0x108,true);
       for(let xx=Math.max(0,-x);xx<Math.min(f.width,320-x);xx++){
         const i=yy*f.width+xx,j=(y+yy)*320+x+xx+delta;
         if(!f.kinds[i])continue;
         if(j<0||j>=64000){guard=true;continue;}
         expected[j]=f.kinds[i]===2?253:f.indices[i];
       }
       local+=4;if(local>=0x18c)local=0x108;
     }
   }
   const q=blitOriginalSprite(dst,320,200,f,x,y,{kind:'row-displacement',flipX:false},lookup,palette,undefined,wave,phase);
   assert.deepEqual(dst,expected);
   assert.equal(q.nextRowPhase,visible?(phase+1)%34:phase);
   assert.equal(!!q.partial,guard);
   blitIndexedFrame(ordinary,320,200,f,x,y,lookup.subarray(0,256));
   if(!ordinary.every((v,i)=>v===dst[i]))changedFrames++;
   comparedPixels+=dst.length;edgeGuards+=Number(guard);
   cases.push({bank:c.bank,sprite:c.sprite,index:c.index,phase,x,y,next:q.nextRowPhase,changed:q.changed,guard});
 }
}
for(const id of [129,130,131,132,...Array.from({length:12},(_,i)=>388+i)]){
 const f=menu.frame(id);assert(f.width>0&&f.height>0);
}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Actual menu frame 47 used by native 31878/336FD; original WSK237 frame0 explicit second raster probe. Real table, synthetic background, independently written per-pixel oracle; not a natural row-mode activation or DOS differential.',wave,totals:{cases:cases.length,comparedPixels,changedFrames,edgeGuards,menuGlyphs:16},cases},null,2)+'\n');
console.log(JSON.stringify({cases:cases.length,comparedPixels,changedFrames,edgeGuards}));
