import {describe,it,expect} from 'vitest';
import {orderOriginalFieldActors,ghostHallRailMask,behindGhostHallRail} from '../src/core/scene/OriginalFieldDepth.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid:TileGrid={width:56,height:25,dataOffset:13640,cells:new Uint32Array(56*25)};
const pos=(x:number,y:number)=>grid.dataOffset+4*(y*grid.width+x);
describe('Original field row windows and scoped modern railing',()=>{
 it('uses slot order within the scan row and handles native post-row types',()=>{
  const a=(slot:number,type:number,x:number,y:number)=>({slot,type,offset:pos(x,y)});
  const actors=[a(9,12,1,1),a(8,0,10,12),a(5,0,12,12),a(-1,0,11,12),a(0,17,1,18),a(6,20,14,12),a(7,7,2,12)];
  expect(orderOriginalFieldActors(actors,grid,{x:0,y:0,width:320,height:200}).map(a=>a.slot)).toEqual([0,-1,5,8,6,9]);
  expect(actors.map(a=>a.slot)).toEqual([9,8,5,-1,0,6,7]);
 });
 it('does not apply the authored repair to another map or an unmatched grid',()=>{
  expect(ghostHallRailMask(245,grid,{x:0,y:0,width:320,height:200})).toEqual([]);
  expect(ghostHallRailMask(244,grid,{x:0,y:0,width:320,height:200})).toEqual([]);
 });
 it('only masks actors behind the front rail, never below it',()=>{
  expect(behindGhostHallRail(224,112,3)).toBe(true);
  expect(behindGhostHallRail(224,176,3)).toBe(false);
  expect(behindGhostHallRail(80,80,3)).toBe(false);
  expect(behindGhostHallRail(176,136,3)).toBe(false);
 });
});
