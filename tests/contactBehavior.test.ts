import {describe,it,expect} from 'vitest';
import {ContactBehaviorProgram} from '../src/compat/campaign/scene/ContactBehaviorProgram.js';
import {originalContactProximity,rectanglesIntersect} from '../src/compat/campaign/scene/ContactActorRuntime.js';
function fixture(words:number[],id=9){
 const b=new Uint8Array(512+Math.max(256,8+2*id+128)),v=new DataView(b.buffer);
 v.setUint16(0,0x5a4d,true);v.setUint16(514,8,true);
 const start=id===9?128:8+2*id;
 v.setUint16(512+8+2*(id-1),start,true);
 words.forEach((w,i)=>v.setUint16(512+start+2*i,w,true));return b;
}
describe('Ordinary contact behavior subset',()=>{
 it('reads reachable instructions instead of the next nonmonotone directory entry',()=>{
   const b=fixture([29,2,30,31,32,12644,0,0]),p=new ContactBehaviorProgram(b);
   expect(p.instruction(9,0)).toEqual({offset:0,next:4,opcode:29,args:[2]});
   expect(p.instruction(9,4)).toEqual({offset:4,next:6,opcode:30,args:[]});
   expect(p.instruction(9,6)).toEqual({offset:6,next:8,opcode:31,args:[]});
   expect(p.instruction(9,8)).toEqual({offset:8,next:14,opcode:32,args:[12644,0]});
   expect(p.instruction(9,14)).toEqual({offset:14,next:0,opcode:0,args:[]});
   expect(()=>p.instruction(9,10)).toThrow();
 });
 it('rejects unknown opcode or GF variant, and owns source data',()=>{
   expect(()=>new ContactBehaviorProgram(fixture([29,3,0])).instruction(9,0)).toThrow();
   expect(()=>new ContactBehaviorProgram(fixture([99,0])).instruction(9,0)).toThrow();
   const b=fixture([31,0]),p=new ContactBehaviorProgram(b);b.fill(0);
   expect(p.instruction(9,0).opcode).toBe(31);
 });
 it('uses original one-before/two-after contact footprint and not a radius',()=>{
   const a={x:165,y:18,width:3,height:1};
   expect(originalContactProximity(a,{x:168,y:20,width:3,height:1})).toBe(true);
   expect(originalContactProximity(a,{x:170,y:20,width:3,height:1})).toBe(false);
   expect(originalContactProximity(a,{x:168,y:21,width:3,height:1})).toBe(false);
   expect(originalContactProximity(a,{x:161,y:18,width:3,height:1})).toBe(false);
   expect(originalContactProximity(a,{x:162,y:18,width:3,height:1})).toBe(true);
   expect(rectanglesIntersect(a,{x:168,y:18,width:3,height:1})).toBe(false);
 });
});

describe('Original MAPW445 contact chase',()=>{
 it('reads the two signed lead-relative targets and original path executor',()=>{
   const p=new ContactBehaviorProgram(fixture([19,65535,16,28,19,65535,65516,28,0],445));
   expect(p.instruction(445,0)).toEqual({offset:0,next:6,opcode:19,args:[65535,16]});
   expect(p.instruction(445,6)).toEqual({offset:6,next:8,opcode:28,args:[]});
   expect(p.instruction(445,8)).toEqual({offset:8,next:14,opcode:19,args:[65535,65516]});
   expect(p.instruction(445,14)).toEqual({offset:14,next:16,opcode:28,args:[]});
   expect(p.instruction(445,16)).toEqual({offset:16,next:0,opcode:0,args:[]});
 });
 it('rejects unreviewed relative operands and contexts',()=>{
   expect(()=>new ContactBehaviorProgram(fixture([19,65535,20,0],445)).instruction(445,0)).toThrow();
   expect(()=>new ContactBehaviorProgram(fixture([19,65535,16,0])).instruction(9,0)).toThrow();
   expect(()=>new ContactBehaviorProgram(fixture([28,0])).instruction(9,0)).toThrow();
 });
});

describe('Original MAPW20 ordinary patrol',()=>{
 it('decodes both original absolute targets and loops without reading next entry',()=>{
   const p=new ContactBehaviorProgram(fixture([32,0x3658,0,32,0x2d30,0,0],20));
   expect(p.instruction(20,0)).toEqual({offset:0,next:6,opcode:32,args:[0x3658,0]});
   expect(p.instruction(20,6)).toEqual({offset:6,next:12,opcode:32,args:[0x2d30,0]});
   expect(p.instruction(20,12)).toEqual({offset:12,next:0,opcode:0,args:[]});
   expect(()=>p.instruction(20,14)).toThrow();
 });
});

describe('Reviewed ordinary duck path instructions',()=>{
 it('decodes marked path request and single-step execution',()=>{
   const p=new ContactBehaviorProgram(fixture([3,0x3058,0,7,0],509));
   expect(p.instruction(509,0)).toEqual({offset:0,next:6,opcode:3,args:[0x3058,0]});
   expect(p.instruction(509,6)).toEqual({offset:6,next:8,opcode:7,args:[]});
   expect(p.instruction(509,8)).toEqual({offset:8,next:0,opcode:0,args:[]});
   expect(()=>p.instruction(509,4)).toThrow();
   expect(()=>new ContactBehaviorProgram(fixture([3,1,0,7,0])).instruction(9,0)).toThrow();
 });
});
