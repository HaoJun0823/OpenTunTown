import {describe,it,expect} from 'vitest';
import {originalMapLoadRenderControl} from '../src/core/scene/ChnaPalette.js';
import {OriginalIndexedScroll,ORIGINAL_VISIBLE_BYTES} from '../src/core/graphics/OriginalIndexedScroll.js';
const pattern=()=>Uint8Array.from({length:ORIGINAL_VISIBLE_BYTES},(_,i)=>(i*37+Math.floor(i/320))&255);
function reference(src:Uint8Array){
 const out=src.slice();
 for(let d=0;d<63040;d+=4)for(let b=0;b<4;b++)out[d+b]=out[963+d+b];
 return out;
}
describe('Original CHNA71 indexed scroll',()=>{
 it('copies all 15760 dwords including the three tail bytes and leaves the last 960 pixels intact',()=>{
   const visible=pattern(),tail=new Uint8Array([13,97,201]);
   const arena=new Uint8Array(64003);arena.set(visible);arena.set(tail,64000);
   const before=arena.slice(),owner=new OriginalIndexedScroll(visible,tail),q=owner.shift();
   expect(q.indices).toEqual(reference(arena).slice(0,64000));expect(q.unknownIndices).toEqual([]);
   expect(q.indices.slice(63037,63040)).toEqual(tail);expect(q.indices.slice(63040)).toEqual(before.slice(63040,64000));
   expect(owner.read(64000)).toBe(13);expect(visible).toEqual(pattern());expect(tail).toEqual(new Uint8Array([13,97,201]));
   expect(owner.shift().indices).toEqual(reference(reference(arena)).slice(0,64000));
 });
 it('keeps unknown native bytes unknown even when the presentation holds previous pixels',()=>{
   const v=pattern(),owner=new OriginalIndexedScroll(v),q=owner.shift();
   expect(q.unknownIndices).toEqual([63037,63038,63039]);
   expect(q.indices.slice(63037,63040)).toEqual(v.slice(63037,63040));
   expect(owner.read(63037)).toBe(undefined);expect(owner.read(64002)).toBe(undefined);
   const r=owner.shift();expect(r.unknownIndices).toEqual([62074,62075,62076,63037,63038,63039]);
   expect(owner.read(62074)).toBe(undefined);expect(owner.read(63036)).toBe(v[63999]);
   const fresh=v.map(n=>n^255);owner.redraw(fresh);
   expect(owner.read(62074)).toBe(fresh[62074]);expect(owner.shift().unknownIndices).toEqual([63037,63038,63039]);
 });
 it('retains a known arena tail across field redraws and protects the presentation snapshot',()=>{
   const v=pattern(),tail=new Uint8Array([4,5,6]),owner=new OriginalIndexedScroll(v,tail);
   const shifted=owner.shift();shifted.indices.fill(0);shifted.unknownIndices.push(1);
   const fresh=v.map(n=>n^255);owner.redraw(fresh);
   expect(owner.shift().indices.slice(63037,63040)).toEqual(tail);expect(owner.read(64002)).toBe(6);
 });
 it('rejects short buffers, incomplete tail seeds and invalid reads without inventing memory',()=>{
   expect(()=>new OriginalIndexedScroll(new Uint8Array(63999))).toThrow();
   expect(()=>new OriginalIndexedScroll(pattern(),new Uint8Array(2))).toThrow();
   const owner=new OriginalIndexedScroll(pattern());expect(()=>owner.read(64003)).toThrow();
   expect(()=>owner.redraw(new Uint8Array(1))).toThrow();expect(owner.read(123)).toBe(pattern()[123]);
 });
});

it('clears image-mode and release bits only on map load after release',()=>{
 for(let i=0;i<256;i++)expect(originalMapLoadRenderControl(i)).toBe(i&2?i&252:i);
});
