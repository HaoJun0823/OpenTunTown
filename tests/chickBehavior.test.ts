import {describe,it,expect} from 'vitest';
import {ChickBehaviorProgram,directChickStep} from '../src/compat/campaign/scene/ChickBehaviorProgram.js';
function fixture(){
 const b=new Uint8Array(512+0x800),v=new DataView(b.buffer),w=(p:number,n:number)=>v.setUint16(512+p,n,true);
 v.setUint16(0,0x5a4d,true);w(2,8);const start=0x500;
 w(8+2*499,start);w(8+2*500,start+138);
 // Synthetic program of equal length, with valid jump and self-edit.
 const words=[15,702,start+6,11,602,0x800b,438,0,12,0x3108,0,3,0x3348,0,7,8,start];
 words.forEach((n,i)=>w(start+2*i,n));
 return b;
}
describe('Original chick behavior primitives',()=>{
 it('decodes flag jumps, live delay edits, direct and marked movements',()=>{
   const p=new ChickBehaviorProgram(fixture());
   expect(p.instruction(0)).toEqual({pc:0,next:6,opcode:15,args:[702,0x506],jump:6});
   expect(p.instruction(6)).toEqual({pc:6,next:16,opcode:11,args:[602,0x800b,438,0]});
   expect(p.instruction(16).opcode).toBe(12);expect(p.instruction(22).opcode).toBe(3);
   expect(p.instruction(28).opcode).toBe(7);expect(p.instruction(30).jump).toBe(0);
   expect(()=>p.instruction(2)).toThrow();
 });
 it('rejects wrong flag or self field and non-instruction jumps',()=>{
   const a=fixture();new DataView(a.buffer).setUint16(512+0x502,701,true);
   expect(()=>new ChickBehaviorProgram(a)).toThrow();
   const b=fixture();new DataView(b.buffer).setUint16(512+0x50a,0x8008,true);
   expect(()=>new ChickBehaviorProgram(b)).toThrow();
   const c=fixture();new DataView(c.buffer).setUint16(512+0x504,0x502,true);
   expect(()=>new ChickBehaviorProgram(c)).toThrow();
 });
 it('moves vertically before horizontally, retaining a legal partial step',()=>{
   const calls:number[][]=[];
   expect(directChickStep({x:5,y:5},{x:6,y:6},(x,y)=>{calls.push([x,y]);return true;})).toEqual({x:6,y:6,direction:6,blocked:false,reached:true});
   expect(calls).toEqual([[5,6],[6,6]]);
   expect(directChickStep({x:5,y:5},{x:6,y:6},x=>x!==6)).toEqual({x:5,y:6,direction:2,blocked:true,reached:false});
   expect(directChickStep({x:5,y:5},{x:5,y:5},()=>false)).toEqual({x:5,y:5,direction:undefined,blocked:false,reached:true});
 });
});
