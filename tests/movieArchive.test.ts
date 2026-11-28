import {describe,it,expect} from 'vitest';
import {decodeMovieFrame,movieRgba,MovieArchive,MOVIE_PIXELS} from '../src/core/graphics/MovieArchive.js';
import {selectOriginalInstall,REQUIRED_INSTALL_PATHS} from '../src/core/resource/OriginalInstall.js';
const palette=()=>Uint8Array.from({length:768},(_,i)=>i%64);
const packet=(n:number,v:number)=>Array.from({length:Math.floor(n/127)},()=>[127,v]).flat().concat(n%127?[n%127,v]:[]);
const delta=(prefix:number[],rest:number,value:number,first=false)=>Uint8Array.from([
 ...prefix,...packet(rest,value),255,...(first?palette():[]),0
]);
describe('Original indexed movie packets',()=>{
 it('decodes literal, repeat and skip without mutating the prior framebuffer',()=>{
   const before=new Uint8Array(MOVIE_PIXELS).fill(9);
   const f=decodeMovieFrame(delta([0x82,1,2,3,7,2,254],MOVIE_PIXELS-7,254,true),before,true);
   expect(Array.from(f.indices.slice(0,8))).toEqual([1,2,7,7,7,9,9,9]);
   expect(f.written).toBe(5);expect(f.skipped).toBe(MOVIE_PIXELS-5);
   expect(f.palette6).toEqual(palette());expect(f.padding).toBe(1);
   expect(before.every(n=>n===9)).toBe(true);
 });
 it('reads full OMOD frames with an independent first-frame DAC palette',()=>{
   const bytes=new Uint8Array(4+MOVIE_PIXELS+768);bytes.set([79,77,79,68]);bytes.fill(35,4,4+MOVIE_PIXELS);
   bytes.set(palette(),4+MOVIE_PIXELS);
   const f=decodeMovieFrame(bytes,new Uint8Array(MOVIE_PIXELS),true);
   expect(f.kind).toBe('full');expect(f.written).toBe(MOVIE_PIXELS);
   expect(f.indices.every(n=>n===35)).toBe(true);expect(f.palette6).toEqual(palette());
 });
 it('rejects truncation, missing terminators, incomplete and overflowing frames',()=>{
   const prior=new Uint8Array(MOVIE_PIXELS);
   expect(()=>decodeMovieFrame(Uint8Array.of(0x82,1),prior,false)).toThrow();
   expect(()=>decodeMovieFrame(Uint8Array.of(1,4),prior,false)).toThrow();
   expect(()=>decodeMovieFrame(Uint8Array.of(255),prior,false)).toThrow();
   expect(()=>decodeMovieFrame(delta([],MOVIE_PIXELS+1,4),prior,false)).toThrow();
 });
 it('rejects invalid palette and unexpected tails',()=>{
   const prior=new Uint8Array(MOVIE_PIXELS);
   const b=delta([],MOVIE_PIXELS,1,true);b[b.length-2]=64;
   expect(()=>decodeMovieFrame(b,prior,true)).toThrow();
   expect(()=>decodeMovieFrame(delta([],MOVIE_PIXELS,1),prior,true)).toThrow();
   const d=delta([],MOVIE_PIXELS,1);
   expect(()=>decodeMovieFrame(Uint8Array.from([...d,0]),prior,false)).toThrow();
 });
 it('converts VGA palette to opaque RGBA at native dimensions',()=>{
   const p=new Uint8Array(768);p.set([63,31,0],3);
   const indices=new Uint8Array(MOVIE_PIXELS).fill(1);
   const data=movieRgba(indices,p);
   expect(data.length).toBe(256000);expect(Array.from(data.slice(0,4))).toEqual([255,125,0,255]);
   expect(()=>movieRgba(new Uint8Array(3),p)).toThrow();
 });
 it('validates archive order and encoding rather than treating raw data as a movie',()=>{
   const bytes=new Uint8Array(12);new DataView(bytes.buffer).setUint32(0,8,true);new DataView(bytes.buffer).setUint32(4,12,true);
   const a=new MovieArchive(bytes);expect(a.count).toBe(1);expect(a.index).toBe(-1);
   expect(()=>a.next(1)).toThrow();expect(()=>a.next(0)).toThrow();expect(a.index).toBe(-1);
 });
});
describe('Original optional movie resource selection',()=>{
 it('selects V0003 and V0004 only from the same installation root',()=>{
   const files=[...REQUIRED_INSTALL_PATHS.map(path=>({path:'CHS/TunTown/'+path,value:0})),
     {path:'CHS/TunTown/MVE/V0003.LSK',value:1},{path:'OTHER/MVE/V0003.LSK',value:2},
     {path:'CHS/TunTown/MVE/V0004.LSK',value:3},{path:'OTHER/MVE/V0004.LSK',value:4}];
   const selected=selectOriginalInstall(files).files;
   expect(selected.find(x=>x.name==='V0003.LSK')?.value).toBe(1);
   expect(selected.find(x=>x.name==='V0004.LSK')?.value).toBe(3);
 });
});

describe('Native explicitly requested delta replay',()=>{
 function archive(frames:Uint8Array[]){
   const table=4*(frames.length+1),size=table+frames.reduce((n,b)=>n+12+b.length,0);
   const data=new Uint8Array(size),v=new DataView(data.buffer);let at=table;
   frames.forEach((b,i)=>{
     v.setUint32(i*4,at,true);data.set([89,74,95,50],at);
     v.setUint32(at+4,b.length,true);v.setUint32(at+8,12+b.length,true);
     data.set(b,at+12);at+=12+b.length;
   });
   v.setUint32(frames.length*4,at,true);return new MovieArchive(data);
 }
 it('keeps the current pixels through a backward delta and never decodes hidden frames',()=>{
   const a=archive([delta([],MOVIE_PIXELS,1,true),
      delta([1,2],MOVIE_PIXELS-1,254),delta([1,254,1,3],MOVIE_PIXELS-2,254)]);
   expect(()=>a.applyRequested(1)).toThrow();
   a.next(0);expect(Array.from(a.applyRequested(2).indices.slice(0,3))).toEqual([1,3,1]);
   expect(()=>a.next(1)).toThrow();
   expect(Array.from(a.applyRequested(1).indices.slice(0,3))).toEqual([2,3,1]);
   expect(a.applyRequested(1).palette6).toEqual(palette());
   expect(()=>a.applyRequested(0)).toThrow();expect(()=>a.applyRequested(3)).toThrow();
   a.reset();expect(a.next(0).indices[0]).toBe(1);
 });
});
