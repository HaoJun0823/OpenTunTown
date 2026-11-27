import {describe,it,expect} from 'vitest';
import {planClearLeadPath,nextLeadStep} from '../src/core/scene/ErrandLeadPath.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid=()=>({width:12,height:8,dataOffset:20,cells:new Uint32Array(96)}) as TileGrid;
const p=(x:number,y:number)=>20+4*(y*12+x);
describe('Original clear temporary lead path subset',()=>{
 it('retains vertical preference then combines the orthogonal junction only',()=>{
  const path=planClearLeadPath(grid(),p(6,2),p(2,4),3,1);
  expect(path.steps).toEqual([
   {offset:p(6,3),direction:2,cells:[p(6,3)]},
   {offset:p(5,4),direction:4,cells:[p(6,4),p(5,4)]},
   {offset:p(4,4),direction:4,cells:[p(4,4)]},
   {offset:p(3,4),direction:4,cells:[p(3,4)]},
   {offset:p(2,4),direction:4,cells:[p(2,4)]}
  ]);
 });
 it('handles upward/rightward routes and empty paths',()=>{
  const path=planClearLeadPath(grid(),p(2,5),p(4,4),1,1);
  expect(path.steps).toEqual([{offset:p(3,4),direction:6,cells:[p(2,4),p(3,4)]},
    {offset:p(4,4),direction:6,cells:[p(4,4)]}]);
  expect(planClearLeadPath(grid(),p(2,2),p(2,2),1,1).steps).toEqual([]);
 });
 it('rejects a blocked intermediate leg rather than inventing a detour',()=>{
  const g=grid();g.cells[4*12+6]=0x80000000;
  expect(()=>planClearLeadPath(g,p(6,2),p(2,4),1,1)).toThrow();
  expect(()=>planClearLeadPath(g,p(6,2),p(2,4),0,1)).toThrow();
 });
 it('validates cursor/position and does not expose the path cells by reference',()=>{
  const path=planClearLeadPath(grid(),p(4,3),p(2,3),1,1);
  const step=nextLeadStep(path,p(4,3))!;
  step.cells[0]=0;expect(path.steps[0].cells[0]).toBe(p(3,3));
  expect(()=>nextLeadStep(path,p(3,3))).toThrow();
  expect(nextLeadStep({...path,index:2},p(2,3))).toBe(undefined);
 });
});
