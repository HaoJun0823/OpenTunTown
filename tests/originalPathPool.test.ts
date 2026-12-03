import {describe,it,expect} from 'vitest';
import {copyOriginalPathPool,writeOriginalPathBuffer,freeOriginalPathBuffer,readOriginalPathStep,commitOriginalPathStep,originalPoolFree,originalPoolBusy,resetOriginalPathPool,type OriginalPathPool} from '../src/core/scene/OriginalPathPool.js';
import {planOriginalMarkedPath} from '../src/core/scene/OriginalMarkedPath.js';
import {searchOriginalScratchPath,stepOriginalScratchPath} from '../src/core/scene/OriginalScratchPath.js';
import type {OriginalLookupScratch} from '../src/core/scene/OriginalEntityLookup.js';
const grid={width:12,height:10,dataOffset:20,cells:new Uint32Array(120)};
const at=(x:number,y:number)=>20+4*(12*y+x);
const scratch=():OriginalLookupScratch=>({position:0,target:0,screenX:0,offsetX:0,direction:0,previousDirection:0,animation:0,screenY:0,footprint:0,type:0,occupancy:0,behavior:0,behaviorPc:0,pathDescriptor:0,animationCursor:0,flags:0});
describe('Original shared 500-byte path buffers',()=>{
 it('copies active, released, failed and absent native slots without retaining mutable aliases',()=>{
   const pool:OriginalPathPool={};writeOriginalPathBuffer(pool,0,[6,255]);
   writeOriginalPathBuffer(pool,7,[4,2,255]);freeOriginalPathBuffer(pool,7);pool[7]!.cursor=1;
   writeOriginalPathBuffer(pool,39,undefined);pool[5]=undefined;
   const expected=structuredClone(pool),copy=copyOriginalPathPool(pool);
   expect(copy).toEqual(expected);expect(copy[7]!.bytes).not.toBe(pool[7]!.bytes);
   copy[0]!.bytes![0]=8;copy[0]!.busy=false;copy[7]!.cursor=2;delete copy[39];
   expect(pool).toEqual(expected);
 });
 it('isolates a copied pool across native cursor, release and reallocation operations',()=>{
   const pool:OriginalPathPool={};writeOriginalPathBuffer(pool,0,[6,8,255]);
   const copy=copyOriginalPathPool(pool),step=readOriginalPathStep(copy,0,grid,at(2,2));
   if(step.kind!=='move')throw Error();commitOriginalPathStep(copy,0,step);
   freeOriginalPathBuffer(copy,0);writeOriginalPathBuffer(copy,0,[2,255]);
   expect(pool[0]!.cursor).toBe(0);expect(pool[0]!.busy).toBe(true);expect(pool[0]!.bytes![0]).toBe(6);
 });
 it('keeps zeroed shortcut gaps, groups only adjacent orthogonal legs, consumes FF separately',()=>{
   const pool:OriginalPathPool={};writeOriginalPathBuffer(pool,0,[6,0,8,4,2,255]);
   expect(pool[0]!.bytes?.length).toBe(500);
   const a=readOriginalPathStep(pool,0,grid,at(3,3));expect(a).toEqual({kind:'move',offset:at(4,3),direction:6,cells:[at(4,3)],cursor:1});
   if(a.kind!=='move')throw Error();commitOriginalPathStep(pool,0,a);
   const b=readOriginalPathStep(pool,0,grid,a.offset);expect(b).toEqual({kind:'move',offset:at(3,2),direction:4,cells:[at(4,2),at(3,2)],cursor:4});
   if(b.kind!=='move')throw Error();commitOriginalPathStep(pool,0,b);
   const c=readOriginalPathStep(pool,0,grid,b.offset);if(c.kind!=='move')throw Error();commitOriginalPathStep(pool,0,c);
   expect(c.offset).toBe(at(3,3));expect(readOriginalPathStep(pool,0,grid,c.offset)).toEqual({kind:'end'});
   expect(originalPoolBusy(pool)).toEqual([0]);
 });
 it('reuses the same shared cursor from different actor anchors even when busy is false',()=>{
   const pool:OriginalPathPool={};writeOriginalPathBuffer(pool,0,[6,6,8,255]);
   const a=readOriginalPathStep(pool,0,grid,at(2,2));if(a.kind!=='move')throw Error();commitOriginalPathStep(pool,0,a);
   freeOriginalPathBuffer(pool,0);
   const b=readOriginalPathStep(pool,0,grid,at(7,7));expect(b).toEqual({kind:'move',offset:at(8,6),direction:0,cells:[at(8,7),at(8,6)],cursor:3});
   if(b.kind!=='move')throw Error();commitOriginalPathStep(pool,0,b);
   expect(readOriginalPathStep(pool,0,grid,at(1,1))).toEqual({kind:'end'});
   writeOriginalPathBuffer(pool,0,[4,255]);expect(pool[0]!.cursor).toBe(0);
   expect(readOriginalPathStep(pool,0,grid,at(5,5))).toEqual({kind:'move',offset:at(4,5),direction:4,cells:[at(4,5)],cursor:1});
 });
 it('clears busy bytes on reload without erasing buffers or advancing the shared cursor',()=>{
   const pool:OriginalPathPool={};writeOriginalPathBuffer(pool,0,[6,6,255]);
   const step=readOriginalPathStep(pool,0,grid,at(2,2));if(step.kind!=='move')throw Error();commitOriginalPathStep(pool,0,step);
   const reset=resetOriginalPathPool(pool);
   expect(originalPoolBusy(reset)).toEqual([]);expect(reset[0]!.cursor).toBe(1);expect(reset[0]!.bytes).toEqual(pool[0]!.bytes);
   expect(pool[0]!.busy).toBe(true);
   writeOriginalPathBuffer(reset,0,undefined);expect(()=>readOriginalPathStep(reset,0,grid,at(2,2))).toThrow();
 });
 it('preserves the actual shortened planner bytes rather than reconstructing a grouped path',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[4*12+5]=0x80000000;
   const q=planOriginalMarkedPath(g,at(2,4),at(8,4),1,1);
   expect(q.rawBytes?.length).toBe(q.rawLength+1);expect(q.rawBytes?.includes(0)).toBe(true);
   const pool:OriginalPathPool={};writeOriginalPathBuffer(pool,0,q.rawBytes);
   let pos=at(2,4);const got=[];
   for(let i=0;i<500;i++){const step=readOriginalPathStep(pool,0,g,pos);if(step.kind==='end')break;
      got.push({offset:step.offset,direction:step.direction,cells:step.cells});commitOriginalPathStep(pool,0,step);pos=step.offset;}
   expect(got).toEqual(q.path?.steps);expect(pos).toBe(at(8,4));
 });
 it('does not advance or read outside the allocated bytes or the decoded grid',()=>{
   const pool:OriginalPathPool={};writeOriginalPathBuffer(pool,0,[8,255]);
   expect(()=>readOriginalPathStep(pool,0,grid,at(2,0))).toThrow();expect(pool[0]!.cursor).toBe(0);
   expect(()=>writeOriginalPathBuffer(pool,1,[1,255])).toThrow();
   expect(()=>writeOriginalPathBuffer(pool,1,[6])).toThrow();
   expect(()=>writeOriginalPathBuffer(pool,1,Array(501).fill(255))).toThrow();
 });
});
describe('Native reserved scratch raw path state',()=>{
 it('handles the real prescan exhaustion and subsequent valid zero-footprint scratch path',()=>{
   const pool:OriginalPathPool={},s=scratch();
   for(let i=0;i<40;i++)writeOriginalPathBuffer(pool,i,[255]);
   expect(originalPoolFree(pool)).toBe(undefined);
   expect(searchOriginalScratchPath(s,pool,grid,at(3,3),0,0)).toEqual({allocated:false,found:false,attempts:0});
   expect(s.position).toBe(at(3,3));expect(s.target).toBe(0);expect(s.behaviorPc).toBe(0);expect(s.screenX).toBe(24);
   freeOriginalPathBuffer(pool,2);
   expect(searchOriginalScratchPath(s,pool,grid,at(5,3),0,0).found).toBe(true);
   expect(s.pathDescriptor).toBe(3<<8);expect(s.behaviorPc).toBe(4);
   stepOriginalScratchPath(s,pool,grid,0,0);expect(s.position).toBe(at(4,3));expect(pool[2]!.cursor).toBe(1);
   stepOriginalScratchPath(s,pool,grid,0,0);expect(s.position).toBe(at(5,3));
   stepOriginalScratchPath(s,pool,grid,0,0);expect(s.pathDescriptor).toBe(3<<8);expect(pool[2]!.busy).toBe(true);
 });
 it('rejects unsafe raw origin searches instead of emulating unspecified DOS memory',()=>{
   const s=scratch(),pool:OriginalPathPool={};
   expect(()=>searchOriginalScratchPath(s,pool,grid,at(3,3),0,0)).toThrow(`origin=0, target=${at(3,3)}, dataOffset=20, width=12, height=10`);expect(pool).toEqual({});
 });
});
