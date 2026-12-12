import {describe,it,expect} from 'vitest';
import {probeOriginalField,scanOriginalFieldContact,originalContactSlot,increasingResidentOverlap} from '../src/core/scene/OriginalFieldContact.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
import type {EntityRecord,EntitySection} from '../src/core/scene/EntityRecords.js';
const grid=():TileGrid=>({width:10,height:10,dataOffset:20,cells:new Uint32Array(100)});
const pos=(x:number,y:number)=>20+4*(y*10+x);
describe('Original live field contact scan',()=>{
 it('retains soft bit25 and gives hard bit27/31 and strict25 precedence',()=>{
  const g=grid();g.cells[32]=0x02000001;g.cells[33]=0x02000002;
  expect(probeOriginalField(g,2,3,3,1,false)).toEqual({allowed:true,flags:0x02000000,cell:pos(3,3)});
  expect(probeOriginalField(g,2,3,3,1,true)).toEqual({allowed:false,flags:0x02000001,cell:pos(2,3)});
  g.cells[34]=0x80000000;expect(probeOriginalField(g,2,3,3,1,false)).toEqual({allowed:false,flags:0x80000000,cell:pos(4,3)});
  g.cells[33]=0x08000000;expect(probeOriginalField(g,2,3,3,1,false)).toEqual({allowed:false,flags:0x08000000,cell:pos(3,3)});
  expect(probeOriginalField(g,10,3,2,1,false)).toEqual({allowed:false,flags:0});
  expect(probeOriginalField(g,9,9,2,1,false)).toEqual({allowed:false,flags:0});
 });
 it('reads the contiguous footprint across a row without moving the anchor out of bounds',()=>{
  const g=grid();
  expect(probeOriginalField(g,9,3,2,2,false)).toEqual({allowed:true,flags:0});
  g.cells[40]=0x08000000;
  expect(probeOriginalField(g,9,3,2,2,false)).toEqual({allowed:false,flags:0x08000000,cell:pos(0,4)});
  g.cells[40]=0;
  g.cells[50]=0x02000000;
  expect(probeOriginalField(g,9,3,2,2,false)).toEqual({allowed:true,flags:0x02000000,cell:pos(0,5)});
  expect(probeOriginalField(g,9,3,2,2,true)).toEqual({allowed:false,flags:0x02000000,cell:pos(0,5)});
 });
 it('scans center through distance four, then the native orthogonal probes in order',()=>{
  const g=grid(),lead={offset:pos(4,5),width:1,height:1};
  g.cells[1*10+4]=0x08000000;g.cells[4*10+3]=0x02000000;g.cells[4*10+5]=0x02000000;
  expect(scanOriginalFieldContact(g,lead,0,false)).toEqual({cell:pos(4,1),flags:0x08000000,step:4,side:undefined});
  g.cells[14]=0;expect(scanOriginalFieldContact(g,lead,0,false)).toEqual({cell:pos(3,4),flags:0x02000000,step:1,side:4});
  g.cells[43]=0;expect(scanOriginalFieldContact(g,lead,0,false)).toEqual({cell:pos(5,4),flags:0x02000000,step:1,side:6});
  g.cells[45]=0;expect(scanOriginalFieldContact(g,lead,0,false)).toBe(undefined);
 });
 it('chooses first eligible original slot, respecting type and live high contact word',()=>{
  const g=grid(),record=(id:number,type:number,ref:number,contact:number):EntityRecord=>({field00:id,field02:0,signed04:0,signed05:0,field06:257,field08:type,field09:0,field10:0,field11:0,field12:0,field14:ref,field16:0,field18:contact,field20:0});
  const e:EntitySection={prefixValues:Array(9).fill(pos(3,3)),records:[...Array.from({length:5},()=>record(0,0,0,0)),record(1,3,10,0),record(2,0,0,0),record(3,16,0,0x8042),record(4,0,19,0)],nextOffset:0};
  expect(originalContactSlot(g,e,pos(4,4),i=>e.records[i].field18)).toBe(7);
  expect(originalContactSlot(g,e,pos(4,4),()=>0)).toBe(8);
  expect(originalContactSlot(g,e,pos(5,4),()=>0)).toBe(undefined);
 });
 it('optional resident avoidance blocks increasing footprint overlap but permits leaving it',()=>{
  const g=grid(),record=(id:number,type:number):EntityRecord=>({field00:id,field02:0,signed04:0,signed05:0,field06:257,field08:type,field09:0,field10:0,field11:0,field12:0,field14:0,field16:0,field18:0,field20:0});
  const e:EntitySection={prefixValues:[...Array(5).fill(pos(3,3)),pos(5,3),pos(6,3)],records:[...Array.from({length:5},()=>record(2,0)),record(3,0),record(4,12)],nextOffset:0};
  expect(increasingResidentOverlap(g,e,{offset:pos(3,3),width:2,height:1},4,3)).toBe(5);
  expect(increasingResidentOverlap(g,e,{offset:pos(4,3),width:2,height:1},3,3)).toBe(undefined);
  expect(increasingResidentOverlap(g,e,{offset:pos(5,3),width:1,height:1},6,3)).toBe(undefined);
 });
});
