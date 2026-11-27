import {describe,it,expect} from 'vitest';
import {planPostBaseStreet} from '../src/compat/campaign/save/PostBaseRoute.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
import type {TriggerRegion} from '../src/core/scene/SceneTriggers.js';
const grid=():TileGrid=>({width:234,height:30,dataOffset:20,cells:new Uint32Array(234*30)});
const region=(index:number,scriptId:number,x:number):TriggerRegion=>({index,left:x,right:x,top:25,bottom:28,word:0x8000000|scriptId,action:{kind:'script',scriptId}});
describe('Post-base Web route guide',()=>{
 it('goes around real hard tiles in adjacent steps without editing collision',()=>{
   const g=grid();g.cells[26*234+65]=0x80000000;
   const before=g.cells.slice(),route=planPostBaseStreet(g,[region(0,239,62)],{x:69,y:26});
   let p={x:69,y:26};
   for(const n of route){expect(Math.abs(n.x-p.x)+Math.abs(n.y-p.y)).toBe(1);p={x:n.x,y:n.y};}
   expect(p).toEqual({x:58,y:26});expect(route.length).toBe(13);expect(g.cells).toEqual(before);
 });
 it('refuses unsupported intervening events rather than skipping them',()=>{
   expect(()=>planPostBaseStreet(grid(),[region(0,247,65)],{x:69,y:26})).toThrow();
 });
 it('has no further route at the verified stop',()=>{
   expect(planPostBaseStreet(grid(),[],{x:58,y:26})).toEqual([]);
   expect(()=>planPostBaseStreet(grid(),[],{x:57,y:26})).toThrow();
 });
});
