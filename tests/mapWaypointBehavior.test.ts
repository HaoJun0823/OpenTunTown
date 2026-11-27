import {describe,it,expect} from 'vitest';
import {RiceWaypointProgram,clearWaypointStep} from '../src/core/scene/MapWaypointBehavior.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
function fixture(){
 const bytes=new Uint8Array(512+0x8072),v=new DataView(bytes.buffer);
 v.setUint16(0,0x5a4d,true);v.setUint16(514,8,true);
 v.setUint16(512+8+437*2,0x804c,true);v.setUint16(512+8+438*2,0x8072,true);
 [0x50a4,0x57e8,0x5f54,0x4d24,0x5100,0x5bc0].forEach((target,i)=>{
  v.setUint16(512+0x804c+6*i,12,true);v.setUint32(512+0x804e+6*i,target,true);
 });
 return {bytes,v};
}
const grid=()=>({width:12,height:8,dataOffset:20,cells:new Uint32Array(96)}) as TileGrid;
const pos=(x:number,y:number)=>20+4*(y*12+x);
describe('Original MAPW438 clear waypoint subset',()=>{
 it('reads six dword targets from exact directory and retains valid boundaries',()=>{
  const p=new RiceWaypointProgram(fixture().bytes);
  expect(p.waypoints).toEqual([0x50a4,0x57e8,0x5f54,0x4d24,0x5100,0x5bc0]);
  expect(p.instruction(0)).toEqual({target:0x50a4,next:6});expect(p.instruction(36)).toBe(undefined);
  expect(()=>p.instruction(2)).toThrow();const a=p.waypoints;a[0]=0;expect(p.waypoints[0]).toBe(0x50a4);
 });
 it('rejects unsupported directory, opcode, or terminator',()=>{
  const f=fixture();f.v.setUint16(512+0x804c,19,true);
  expect(()=>new RiceWaypointProgram(f.bytes)).toThrow();
  const g=fixture();g.v.setUint16(512+0x8070,2,true);
  expect(()=>new RiceWaypointProgram(g.bytes)).toThrow();
  const h=fixture();h.v.setUint16(514,10,true);expect(()=>new RiceWaypointProgram(h.bytes)).toThrow();
 });
 it('moves vertical then horizontal by one cell and uses final direction',()=>{
  const g=grid();
  expect(clearWaypointStep(g,pos(5,2),pos(2,3),2,1,6)).toEqual({position:pos(4,3),direction:4,arrived:false});
  expect(clearWaypointStep(g,pos(4,3),pos(4,4),2,1,6)).toEqual({position:pos(4,4),direction:2,arrived:true});
  expect(clearWaypointStep(g,pos(4,3),pos(4,3),2,1,6)).toEqual({position:pos(4,3),direction:6,arrived:true});
 });
 it('stops on intermediate blocked vertical leg rather than jumping diagonally',()=>{
  const g=grid();g.cells[3*12+5]=0x80000000;
  expect(()=>clearWaypointStep(g,pos(5,2),pos(2,3),1,1,6)).toThrow();
 });
 it('rejects horizontal leg occupancy and out-of-bounds target',()=>{
  const g=grid();g.cells[3*12+4]=0x20000000;
  expect(()=>clearWaypointStep(g,pos(5,2),pos(2,3),1,1,6)).toThrow();
  expect(()=>clearWaypointStep(g,pos(5,2),pos(2,9),1,1,6)).toThrow();
 });
});

describe('MAPW carrying waypoints',()=>{
 function carry(){
   const original=fixture(),bytes=new Uint8Array(512+0x8082);bytes.set(original.bytes);
   const v=new DataView(bytes.buffer);
   v.setUint16(512+8+439*2,0x807a,true);v.setUint16(512+8+440*2,0x8082,true);
   for(const [at,target] of [[0x8072,0x5654],[0x807a,0x59f4]]){
     v.setUint16(512+at,12,true);v.setUint32(512+at+2,target,true);v.setUint16(512+at+6,1,true);
   }
   return {bytes,v};
 }
 it('reads exact 439/440 targets and rejects missing or unknown carrying programs',()=>{
   const program=new RiceWaypointProgram(carry().bytes);
   expect(program.carryTarget(439)).toBe(0x5654);expect(program.carryTarget(440)).toBe(0x59f4);
   expect(()=>program.carryTarget(438)).toThrow();
   expect(()=>new RiceWaypointProgram(fixture().bytes).carryTarget(439)).toThrow();
 });
 it('rejects mismatched stop opcode or directory',()=>{
   const c=carry();c.v.setUint16(512+0x8078,0,true);
   expect(()=>new RiceWaypointProgram(c.bytes)).toThrow();
   const d=carry();d.v.setUint16(512+8+440*2,0x8080,true);
   expect(()=>new RiceWaypointProgram(d.bytes)).toThrow();
 });
});
