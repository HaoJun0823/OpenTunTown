import {describe,it,expect} from 'vitest';
import {DisplayResourceCache} from '../src/core/resource/DisplayResourceCache.js';
describe('Bounded decoded display resources',()=>{
 it('evicts the least-recently-used projection and decodes again on demand',()=>{
   const c=new DisplayResourceCache<string,object>(2,12);
   let loads=0;const get=(k:string)=>c.getOrCreate(k,()=>({value:{k,n:++loads},bytes:4}));
   const a=get('a'),b=get('b');expect(get('a')).toBe(a);
   get('c');expect(c.get('b')).toBe(undefined);expect(c.get('a')).toBe(a);
   expect(get('b')).not.toBe(b);expect(loads).toBe(4);expect(c.snapshot().entries).toBe(2);
 });
 it('bounds retained payload, including oversized values, without invalidating borrowed projections',()=>{
   const c=new DisplayResourceCache<number,Uint8Array>(10,12);
   const a=c.getOrCreate(1,()=>({value:new Uint8Array(8).fill(7),bytes:8}));
   const big=c.getOrCreate(2,()=>({value:new Uint8Array(16),bytes:16}));
   expect(big.length).toBe(16);expect(c.get(2)).toBe(undefined);
   c.getOrCreate(3,()=>({value:new Uint8Array(8),bytes:8}));
   expect(c.get(1)).toBe(undefined);expect(a[0]).toBe(7);expect(c.snapshot().bytes).toBe(8);
   c.clear();expect(c.snapshot().bytes).toBe(0);expect(c.snapshot().entries).toBe(0);
 });
 it('does not mutate the cache on a decoder failure or invalid size',()=>{
   const c=new DisplayResourceCache<string,string>(1,10);
   c.getOrCreate('ok',()=>({value:'ok',bytes:1}));
   expect(()=>c.getOrCreate('bad',()=>{throw Error('decode');})).toThrow();
   expect(()=>c.getOrCreate('bad',()=>({value:'bad',bytes:-1}))).toThrow();
   expect(c.get('ok')).toBe('ok');expect(c.snapshot().evictions).toBe(0);
 });
});
