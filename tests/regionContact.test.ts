import {describe,it,expect} from 'vitest';
import {firstRegionCell} from '../src/core/scene/SceneTriggers.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
describe('Original footprint region cell',()=>{
 const g:TileGrid={width:8,height:4,dataOffset:20,cells:new Uint32Array(32)};
 g.cells[1*8+4]=0x10000000;g.cells[2*8+2]=0x10000000;
 it('uses first row-major bit28 cell, not the anchor or last matching cell',()=>{
  expect(firstRegionCell(g,2,1,3,2)).toEqual({x:4,y:1,offset:68});
 });
 it('normalizes the actual wrapped dword to its physical region cell',()=>{
  const h:TileGrid={width:8,height:4,dataOffset:20,cells:new Uint32Array(32)};
  h.cells[8]=0x10000000;h.cells[15]=0x10000000;
  expect(firstRegionCell(h,7,0,2,2)).toEqual({x:0,y:1,offset:52});
  h.cells[7]=0x10000000;
  expect(firstRegionCell(h,7,0,2,2)).toEqual({x:7,y:0,offset:48});
 });
 it('ignores other bits and validates the entire candidate footprint',()=>{
  g.cells[0]=0x80000000;
  expect(firstRegionCell(g,0,0,2,1)).toBe(undefined);
  expect(()=>firstRegionCell(g,7,3,2,1)).toThrow();
  expect(()=>firstRegionCell(g,8,0,1,1)).toThrow();
  expect(()=>firstRegionCell(g,1.5,0,1,1)).toThrow();
 });
});
