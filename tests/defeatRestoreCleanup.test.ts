import {describe,it,expect} from 'vitest';
import {describeDefeatCleanup,projectDefeatCleanup,DEFEAT_CLEARED_SLOT_FIELDS} from '../src/compat/campaign/save/DefeatRestoreCleanup.js';
import {SM_BASE,SM_LENGTH} from '../src/core/save/DosSave.js';
const set=(b:Uint8Array,a:number,n:number)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(a-SM_BASE,n,true);
const get=(b:Uint8Array,a:number)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(a-SM_BASE,true);
const byte=(b:Uint8Array,a:number)=>b[a-SM_BASE];
function seed(){
 const b=new Uint8Array(SM_LENGTH);set(b,0x6e141,0x24242424);set(b,0x5ac95,10);set(b,0x6d7cd,1);
 for(let i=0;i<5;i++){
   const o=4*i;set(b,0x5cef9+o,3);set(b,0x5bc39+o,400+i*4);
   set(b,0x64f19+o,0x12340001);set(b,0x67179+o,0xabcd0002);
   for(const a of DEFEAT_CLEARED_SLOT_FIELDS)set(b,a+o,a===0x5fdd9?4:123);
   set(b,0x61d19+o,0);set(b,0x62cb9+o,5);
 }
 set(b,0x5cef9+20,2);set(b,0x5a8c1,1000);set(b,0x6d7c9,320);
 b[0x5a72c-SM_BASE]=0xff;b[0x6ca22-SM_BASE]=0x94;
 return b;
}
describe('Ordinary defeat direct restore writes (not complete DOS restore)',()=>{
 it('maps four followers to the exact five-anchor lanes and never assumes the lead position',()=>{
   const p=describeDefeatCleanup(23728);
   expect(p.preparedAnchors).toEqual([23728,23728,23728,23728,23728]);
   expect(p.followerPositions.map(r=>r.anchorLane)).toEqual([0,1,3,4]);
   expect(p.leadPositionKnown).toBe(false);expect(p.complete).toBe(false);
 });
 it('applies only evidenced cleanup fields and preserves retained HP/MP/RNG and enemy types',()=>{
   const a=seed(),b=a.slice(),old=a.slice(),flags=[0x01000004,4,0,0x01000000,0xffffffff];
   const r=projectDefeatCleanup(a,b,23728,flags),out=r.bytes;
   expect(r.report.partyTypes).toEqual([17,3,3,3,3]);
   expect(r.report.retainedPersistentFlags).toEqual([0x01000000,0,0,0x01000000,0x01000000]);
   for(let i=0;i<5;i++){
     const o=i*4;for(const f of DEFEAT_CLEARED_SLOT_FIELDS)expect(get(out,f+o)).toBe(0);
     expect(get(out,0x64f19+o)).toBe(1);expect(get(out,0x67179+o)).toBe(2);
     expect(get(out,0x61d19+o)).toBe(0);expect(get(out,0x62cb9+o)).toBe(5);
     expect(get(out,0x5bc39+o)).toBe(i<4?23728:416);
   }
   expect(get(out,0x5a8c1)).toBe(1000);expect(get(out,0x5ab81)).toBe(23);
   expect(get(out,0x5cef9+20)).toBe(2);expect(get(out,0x6d7c9)).toBe(320);
   expect(byte(out,0x5a72c)).toBe(0xfc);expect(byte(out,0x6ca22)).toBe(0x94);
   expect(a).toEqual(old);expect(b).toEqual(old);
 });
 it('rejects invalid anchor, missing captured flags, a non-47 image and unsupported roster',()=>{
   const a=seed();
   expect(()=>describeDefeatCleanup(3)).toThrow();
   expect(()=>projectDefeatCleanup(a,a,23728,[0])).toThrow();
   const b=a.slice();set(b,0x5cef9,17);
   expect(()=>projectDefeatCleanup(a,b,23728,[0,0,0,0,0])).toThrow();
   const c=a.slice();set(c,0x6d7cd,5);
   expect(()=>projectDefeatCleanup(a,c,23728,[0,0,0,0,0])).toThrow();
 });
});
