import {describe,it,expect} from 'vitest';
import {scale2xRgba} from '../src/player/DisplayFilters.js';
import {isOriginalMarkerPlaceholder,paintModernFieldMarker} from '../src/core/scene/OriginalFieldMarker.js';
import type {EntityRecord} from '../src/core/scene/EntityRecords.js';
describe('Player presentation only',()=>{
 it('uses the exact Scale2x corner rule and never mutates the original RGBA',()=>{
   const a=new Uint8ClampedArray(3*3*4),v=new Uint32Array(a.buffer);
   v.set([1,2,1,2,3,4,1,4,1]);const before=a.slice(),out=scale2xRgba(a,3,3),words=new Uint32Array(out.buffer);
   expect([words[14],words[15],words[20],words[21]]).toEqual([2,3,3,4]);
   expect(a).toEqual(before);expect(out.length).toBe(144);
 });
 it('preserves a uniform opaque frame',()=>{
   const a=new Uint8ClampedArray([10,20,30,255]);
   expect(Array.from(scale2xRgba(a,1,1))).toEqual([...a,...a,...a,...a]);
   expect(()=>scale2xRgba(a,2,2)).toThrow();
 });
 it('matches only the anonymous original GF1256/WSK1025 solid placeholder',()=>{
   const r={field00:0,field08:7,field14:0x8001,field16:1256,field09:0,field12:0,field18:0} as EntityRecord;
   const f={spriteId:1025,frameIndex:0},image={width:17,height:13,format:'MT',indices:new Uint8Array(221).fill(255),kinds:new Uint8Array(221).fill(1)};
   expect(isOriginalMarkerPlaceholder(r,f,image)).toBe(true);
   expect(isOriginalMarkerPlaceholder({...r,field00:1},f,image)).toBe(false);
   expect(isOriginalMarkerPlaceholder(r,{...f,spriteId:1026},image)).toBe(false);
   image.indices[0]=254;expect(isOriginalMarkerPlaceholder(r,f,image)).toBe(false);
 });
 it('paints a bounded small glint without changing pixels outside the original marker',()=>{
   const pixels=new Uint8Array(20*20).fill(255),pal=new Uint8Array(768);
   pal.set([9,9,7,63,49,13,63,62,44],3);
   paintModernFieldMarker(pixels,20,20,1,2,pal);
   expect(pixels.filter(x=>x!==255).length).toBe(25);
   expect(pixels[0]).toBe(255);expect(pixels[19*20+19]).toBe(255);
   for(let i=0;i<pixels.length;i++)if(pixels[i]!==255)expect((i%20>=6&&i%20<=12&&Math.floor(i/20)>=5&&Math.floor(i/20)<=11)).toBe(true);
 });
});
