import {describe,it,expect} from 'vitest';
import {MapwArchive} from '../src/core/scene/MapwArchive.js';
// Synthetic, non-monotone directory with a shared loop and a branch.
// No original resource bytes are embedded in the fixture.
function fixture(){
 const bytes=new Uint8Array(512+46),v=new DataView(bytes.buffer);
 v.setUint16(0,0x5a4d,true);
 const set=(p:number,n:number)=>v.setUint16(512+p,n,true);
 [44,8,44,0xffff,16,14,16,0,15,702,28,3,22,0,1,8,14,0,0,0,0,0,0xffff].forEach((n,i)=>set(2*i,n));
 // code: 14 loop; 16 branch to 28; 22 path search; 28 stop
 return bytes;
}
describe('General original MAPW archive',()=>{
 it('derives the directory boundary and retains shared nonmonotone program starts',()=>{
   const a=new MapwArchive(fixture());
   expect(a.count).toBe(3);expect(a.codeStart).toBe(14);expect(a.codeEnd).toBe(44);
   expect(a.ids).toEqual([1,2,3]);expect([a.start(1),a.start(2),a.start(3)]).toEqual([16,14,16]);
   expect(a.scan(2).instructions).toEqual([{address:14,opcode:0,operands:[],next:16,targets:[14]}]);
   expect(()=>a.start(0)).toThrow();expect(()=>a.start(4)).toThrow();
 });
 it('follows both original branch targets and retains typed operands',()=>{
   const a=new MapwArchive(fixture()),s=a.scan(1);
   expect(s.complete).toBe(true);expect(s.instructions.map(i=>i.address)).toEqual([16,22,28]);
   expect(s.instructions[0]).toEqual({address:16,opcode:15,operands:[702,28],next:22,targets:[22,28]});
   expect(a.scan(3).instructions).toEqual(s.instructions);
 });
 it('reports unsupported layouts without guessing a word width',()=>{
   const b=fixture();new DataView(b.buffer).setUint16(512+22,0x1234,true);
   const s=new MapwArchive(b).scan(1);
   expect(s.complete).toBe(false);
   expect(s.issues).toEqual([{address:22,opcode:0x1234,reason:'unknown-layout'}]);
   expect(s.instructions.map(i=>i.address)).toEqual([16,28]);
 });
 it('rejects bad targets, overlaps, budgets and invalid directory extent',()=>{
   const b=fixture();new DataView(b.buffer).setUint16(512+20,24,true);
   expect(new MapwArchive(b).scan(1).issues[0].reason).toBe('overlap');
   const c=fixture();new DataView(c.buffer).setUint16(512+20,9,true);
   expect(new MapwArchive(c).scan(1).issues[0].reason).toBe('invalid-target');
   expect(new MapwArchive(fixture()).scan(1,1).issues[0].reason).toBe('budget');
   const d=fixture();new DataView(d.buffer).setUint16(512+10,15,true);
   expect(()=>new MapwArchive(d)).toThrow();
 });
});
