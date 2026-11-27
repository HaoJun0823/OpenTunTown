import {describe,it,expect} from 'vitest';
import {planOriginalMarkedPath} from '../src/core/scene/OriginalMarkedPath.js';
import {planClearLeadPath} from '../src/core/scene/ErrandLeadPath.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid=():TileGrid=>({width:12,height:10,dataOffset:20,cells:new Uint32Array(120)});
const at=(x:number,y:number)=>20+4*(x+12*y);
describe('Original marked path hard collision subset',()=>{
 it('matches the clear straight and vertical-first path',()=>{
   const g=grid();
   for(const target of [at(8,4),at(8,6),at(3,2)]){
     const r=planOriginalMarkedPath(g,at(2,4),target,1,1);
     expect(r.path).toEqual(planClearLeadPath(g,at(2,4),target,1,1));
     expect(r.backtracks).toBe(0);
   }
 });
 it('detours and shortens without modifying map words',()=>{
   const g=grid();g.cells[4*12+5]=0x80000000;
   const before=g.cells.slice(),r=planOriginalMarkedPath(g,at(2,4),at(8,4),1,1);
   expect(r.rawLength).toBe(12);expect(r.shortcuts).toBe(1);
   expect(r.path?.steps.flatMap(s=>s.cells)).toEqual([at(3,4),at(4,4),at(4,3),at(5,3),at(6,3),at(6,4),at(7,4),at(8,4)]);
   expect(g.cells).toEqual(before);
 });
 it('exhausts the marked search without inventing an unreachable path',()=>{
   const g=grid();for(let y=0;y<10;y++)g.cells[y*12+5]=0x80000000;
   const before=g.cells.slice(),r=planOriginalMarkedPath(g,at(2,4),at(8,4),1,1);
   expect(r.path).toBe(undefined);expect(r.backtracks>0).toBe(true);expect(g.cells).toEqual(before);
 });
 it('rejects blocked starts and respects full footprint at every anchor',()=>{
   const g=grid();g.cells[4*12+3]=0x80000000;
   expect(()=>planOriginalMarkedPath(g,at(2,4),at(8,4),2,1)).toThrow();
   const q=planOriginalMarkedPath(g,at(2,3),at(8,4),2,1);
   expect(q.path?.steps.at(-1)?.offset).toBe(at(8,4));
   expect(q.path?.steps.flatMap(s=>s.cells).every(n=>{
     const k=(n-20)/4;return !(g.cells[k]&0x80000000)&&!(g.cells[k+1]&0x80000000);
   })).toBe(true);
 });
});

it('explicit original blocked-anchor mode can leave but never clear the terrain',()=>{
 const g=grid();g.cells[4*12+2]=0x80000000;const before=g.cells.slice();
 expect(()=>planOriginalMarkedPath(g,at(2,4),at(8,4),1,1)).toThrow();
 const r=planOriginalMarkedPath(g,at(2,4),at(8,4),1,1,true);
 expect(r.path?.steps.at(-1)?.offset).toBe(at(8,4));expect(g.cells).toEqual(before);
});

describe('Original random-search directional premarks',()=>{
 it('applies bit28 as scratch direction restrictions only on request',()=>{
   const g=grid();g.cells[4*12+2]=0x10000000;
   const before=g.cells.slice();
   expect(planOriginalMarkedPath(g,at(2,4),at(5,4),1,1,true).path?.target).toBe(at(5,4));
   expect(planOriginalMarkedPath(g,at(2,4),at(5,4),1,1,true,{markRestricted:true}).path).toBe(undefined);
   expect(planOriginalMarkedPath(g,at(2,4),at(2,4),1,1,true,{markRestricted:true}).path?.steps).toEqual([]);
   expect(g.cells).toEqual(before);
 });
});
