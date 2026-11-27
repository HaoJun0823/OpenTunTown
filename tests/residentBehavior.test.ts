import {describe,it,expect} from 'vitest';
import {ResidentBehaviorProgram,residentTimeReached} from '../src/compat/campaign/scene/ResidentBehaviorProgram.js';
function fixture(){
 const b=new Uint8Array(512+0x600),v=new DataView(b.buffer),word=(p:number,n:number)=>v.setUint16(512+p,n,true);
 v.setUint16(0,0x5a4d,true);word(2,8);
 // 3 [target low,high], 7, 6 [hour,min,absolute branch], 8 [absolute loop], 13 [source selector,ID,dest selector,ID], 0.
 let p=0x500;
 for(const id of [542,543]){
   const start=p;word(8+2*(id-1),start);
   const words=[3,0xca0,0,7,6,12,30,start+20,8,start,13,660,id-542+1034,606,id-542+1034,0];
   for(const n of words){word(p,n);p+=2;}
 }
 word(8+2*543,p);
 return b;
}
describe('Reviewed ordinary resident programs',()=>{
 it('decodes absolute time branch/loop and original header selector transfer',()=>{
   const p=new ResidentBehaviorProgram(fixture());
   expect(p.instruction(542,0)).toEqual({pc:0,next:6,opcode:3,args:[0xca0,0]});
   expect(p.instruction(542,6)).toEqual({pc:6,next:8,opcode:7,args:[]});
   expect(p.instruction(542,8)).toEqual({pc:8,next:16,opcode:6,args:[12,30,0x514],jump:20});
   expect(p.instruction(542,16)).toEqual({pc:16,next:20,opcode:8,args:[0x500],jump:0});
   expect(p.instruction(542,20)).toEqual({pc:20,next:30,opcode:13,args:[660,1034,606,1034]});
   expect(p.instruction(542,30)).toEqual({pc:30,next:0,opcode:0,args:[]});
   expect(()=>p.instruction(542,2)).toThrow();
 });
 it('rejects an absolute jump into operand words and an unrelated transfer ID',()=>{
   const b=fixture(),v=new DataView(b.buffer);
   v.setUint16(512+0x500+14,0x502,true);expect(()=>new ResidentBehaviorProgram(b)).toThrow();
   const c=fixture();new DataView(c.buffer).setUint16(512+0x500+24,1035,true);
   expect(()=>new ResidentBehaviorProgram(c)).toThrow();
 });
 it('compares world hour first, then minute, retaining hour 24',()=>{
   expect(residentTimeReached({hour:12,minute:29},12,30)).toBe(false);
   expect(residentTimeReached({hour:12,minute:30},12,30)).toBe(true);
   expect(residentTimeReached({hour:13,minute:0},12,30)).toBe(true);
   expect(residentTimeReached({hour:11,minute:59},12,0)).toBe(false);
   expect(residentTimeReached({hour:24,minute:0},23,59)).toBe(true);
 });
});
