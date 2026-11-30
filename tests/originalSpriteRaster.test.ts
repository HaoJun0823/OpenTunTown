import {describe,it,expect} from 'vitest';
import {originalSpriteMode,originalTintIndex,blitOriginalSprite} from '../src/core/graphics/OriginalSpriteRaster.js';
import {decodeSpriteFrame} from '../src/core/graphics/SpriteArchive.js';
const grid={width:8,height:8,dataOffset:20,cells:new Uint32Array(64)};
const reg={screenX:8,screenY:16,footprintWidth:3,frameWord:0,renderFlags:0};
const camera={x:1,y:1};
const palette=new Uint8Array(768),lookup=new Uint8Array(69632);
for(let s=0;s<256;s++)for(let d=0;d<256;d++)lookup[s*256+d]=(s+d+17)&255;
for(let t=0;t<16;t++)for(let c=0;c<256;c++)lookup[65536+t*256+c]=(c+t+7)&255;
// MT row: literal FE and FD; repeated FE (transparent), repeated
// FD (background transform), repeated E2 (color).
const frame=decodeSpriteFrame(Uint8Array.from([1,0,5,0,77,84,130,254,253,1,254,1,253,1,226,255]));
describe('Native indexed raster dispatch and color transforms',()=>{
 it('selects explicit modes in native priority and probes the footprint center',()=>{
   grid.cells[3*8+3]=0x00600000;
   expect(originalSpriteMode(reg,grid,camera)).toEqual({kind:'remap',flipX:false,table:2});
   grid.cells[3*8+3]=0x01600000;
   expect(originalSpriteMode(reg,grid,camera)).toEqual({kind:'remap',flipX:false,table:11});
   expect(originalSpriteMode({...reg,frameWord:0xc400,renderFlags:0x20000},grid,camera)).toEqual({kind:'remap',flipX:true,table:1});
   expect(originalSpriteMode({...reg,frameWord:0xa000,renderFlags:0x20000},grid,camera)).toEqual({kind:'blend',flipX:false});
   expect(originalSpriteMode({...reg,frameWord:0x8000,renderFlags:0x20000},grid,camera)).toEqual({kind:'tint',flipX:true});
   expect(originalSpriteMode({...reg,renderFlags:0x10000},grid,camera)).toEqual({kind:'remap',flipX:false,table:5});
   expect(originalSpriteMode({...reg,screenY:-1},grid,camera)).toEqual({kind:'normal',flipX:false});
   expect(originalSpriteMode({...reg,frameWord:0x4000},grid,camera)).toEqual({kind:'row-displacement',flipX:false});
 });
 it('normal and remap preserve literal FE/FD and transform only repeat FD as background',()=>{
   const dst=new Uint8Array(5).fill(10);
   blitOriginalSprite(dst,5,1,frame,0,0,{kind:'normal',flipX:false},lookup,palette);
   expect([...dst]).toEqual([254,253,10,27,226]);
   dst.fill(10);
   const r=blitOriginalSprite(dst,5,1,frame,0,0,{kind:'remap',flipX:true,table:2},lookup,palette);
   expect([...dst]).toEqual([235,27,10,6,7]);expect(r.lookupPixels).toBe(4);
 });
 it('uses two-input source/background table, including repeat FD as a source',()=>{
   const dst=new Uint8Array(5).fill(10);
   blitOriginalSprite(dst,5,1,frame,0,0,{kind:'blend',flipX:false},lookup,palette);
   expect([...dst]).toEqual([25,24,10,24,253]);
 });
 it('computes original F6 luminance, byte wrap and unsigned clamp, not RGB alpha',()=>{
   palette.set([16,24,32],30);
   const tint:[number,number,number,number,number,number]=[55,79,119,128,128,128];
   // (16+48+32+128)/32=7 -> 55-7+2=50
   expect(originalTintIndex(226,10,palette,tint)).toBe(50);
   expect(originalTintIndex(232,10,palette,tint)).toBe(72);
   expect(originalTintIndex(247,10,palette,tint)).toBe(119);
   expect(originalTintIndex(15,10,palette,tint)).toBe(15);
   expect(originalTintIndex(224,10,palette,[3,79,119,128,128,128])).toBe(252);
   const dst=new Uint8Array(5).fill(10);
   const r=blitOriginalSprite(dst,5,1,frame,-1,0,{kind:'tint',flipX:true},lookup,palette,tint);
   expect([...dst]).toEqual([27,10,253,254,10]);expect(r.lookupPixels).toBe(1);
 });
 it('reports missing remap data and unsupported raw special branches',()=>{
   const dst=new Uint8Array(5).fill(10);
   expect(blitOriginalSprite(dst,5,1,frame,0,0,{kind:'remap',flipX:false,table:5},lookup.slice(0,65536),palette).partial).toBe('Original source remap table unavailable in map block');
   const raw=decodeSpriteFrame(Uint8Array.from([1,0,2,0,1,2]));
   const q=blitOriginalSprite(dst,5,1,raw,0,0,{kind:'tint',flipX:true},lookup,palette);
   expect(q.partial).toBe('Original special mode requires MT stream');
   expect([...dst.slice(0,2)]).toEqual([1,2]);
 });
});
