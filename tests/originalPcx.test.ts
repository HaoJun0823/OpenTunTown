import {describe,it,expect} from 'vitest';
import {decodeOriginalPcx,originalPcxPath} from '../src/core/graphics/OriginalPcx.js';
function bytes(){
 const header=new Uint8Array(128),v=new DataView(header.buffer);
 header.set([10,5,1,8]);v.setUint16(8,319,true);v.setUint16(10,199,true);
 header[65]=1;v.setUint16(66,320,true);
 const stream:number[]=[];
 for(let y=0;y<200;y++){
   stream.push(0xc0,0,0,0,0);
   for(let i=0;i<5;i++)stream.push(0xff,y);
 }
 const palette=new Uint8Array(769);palette[0]=12;palette.set([255,127,3],4);
 const data=new Uint8Array(128+stream.length+769);
 data.set(header);data.set(stream,128);data.set(palette,128+stream.length);return data;
}
describe('Original full-screen PCX',()=>{
 it('formats a bounded original numbered movie path',()=>{
   expect(originalPcxPath(12)).toBe('MVE/S0012.PCX');
   expect(()=>originalPcxPath(10000)).toThrow();
   expect(()=>originalPcxPath(-1)).toThrow();
 });
 it('implements the native C0 literal, >C0 repeat, exact scanline and DAC shift',()=>{
   const b=bytes(),f=decodeOriginalPcx(b,3);
   expect(f.index).toBe(3);expect(f.written).toBe(64000);expect(f.indices.length).toBe(64000);
   expect(Array.from(f.indices.slice(320,327))).toEqual([192,0,0,0,0,1,1]);
   expect(f.indices[63999]).toBe(199);
   expect(Array.from(f.palette6.slice(3,6))).toEqual([63,31,0]);
   f.indices[0]=0;expect(decodeOriginalPcx(b).indices[0]).toBe(192);
 });
 it('rejects unsupported dimensions and row overflow rather than clipping silently',()=>{
   const b=bytes();b[8]=0;
   expect(()=>decodeOriginalPcx(b)).toThrow(/shape/);
   const q=bytes();q[128]=0xff;q[129]=0; // length grows by 61 in first row
   expect(()=>decodeOriginalPcx(q)).toThrow();
 });
 it('requires an exact trailer and rejects truncated stream',()=>{
   const b=bytes();b[b.length-769]=0;
   expect(()=>decodeOriginalPcx(b)).toThrow(/marker/);
   expect(()=>decodeOriginalPcx(bytes().slice(0,-100))).toThrow();
 });
});
