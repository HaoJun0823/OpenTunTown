import {describe,it,expect} from 'vitest';
import {copyOriginalPathPool,writeOriginalPathBuffer,freeOriginalPathBuffer,readOriginalPathStep,commitOriginalPathStep,originalPoolFree,originalPoolBusy,resetOriginalPathPool,type OriginalPathPool} from '../src/core/scene/OriginalPathPool.js';
import {planOriginalMarkedPath} from '../src/core/scene/OriginalMarkedPath.js';
import {searchOriginalScratchPath,stepOriginalScratchPath,proveRawScratchSearchFailure} from '../src/core/scene/OriginalScratchPath.js';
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
 it('executes same-address raw scratch searches without dereferencing a fake tile',()=>{
   const s=scratch(),pool:OriginalPathPool={};
   expect(searchOriginalScratchPath(s,pool,grid,0,0,0)).toEqual({allocated:true,found:true,attempts:0});
   expect(s.position).toBe(0);expect(s.target).toBe(0);expect(s.behaviorPc).toBe(4);
   expect(s.pathDescriptor).toBe(256);expect(pool[0]!.bytes?.[0]).toBe(255);
   stepOriginalScratchPath(s,pool,grid,0,0);
   expect(s.pathDescriptor).toBe(256);expect(pool[0]!.busy).toBe(true);
   expect(s.screenX).toBe((((0-grid.dataOffset)>>>0)%(grid.width*4))*2);
   expect(s.screenY).toBe((Math.floor(((0-grid.dataOffset)>>>0)/(grid.width*4))*8)>>>0);
 });
 it('uses raw wrapping addresses and independent screen registers for a zero-footprint carrier',()=>{
   const s=scratch(),pool:OriginalPathPool={};
   s.position=0;s.target=at(4,4);s.screenX=8;s.screenY=0;s.behaviorPc=4;s.pathDescriptor=256;
   writeOriginalPathBuffer(pool,0,[8,4,255]);
   stepOriginalScratchPath(s,pool,grid,0,0);
   expect(s.position).toBe((-grid.width*4-4)>>>0);
   expect(s.screenX).toBe(0);expect(s.screenY).toBe(0xfffffff8);
   expect(s.occupancy).toBe(s.position);expect(s.direction).toBe(4);expect(s.behaviorPc).toBe(2);
   expect(pool[0]!.cursor).toBe(2);
   expect(()=>readOriginalPathStep({...pool,0:{...pool[0]!,cursor:0}},0,grid,0)).toThrow();
   stepOriginalScratchPath(s,pool,grid,0,0);
   expect(s.position).toBe(at(4,4));expect(s.pathDescriptor).toBe(0);expect(pool[0]!.busy).toBe(false);
 });
 it('consumes FF in the same offscreen call rather than rechecking the arrived target',()=>{
   const s=scratch(),pool:OriginalPathPool={};
   s.position=at(2,2);s.target=at(3,2);s.screenX=512;s.screenY=16;s.behaviorPc=4;s.pathDescriptor=256;
   writeOriginalPathBuffer(pool,0,[6,255]);
   stepOriginalScratchPath(s,pool,grid,0,0);
   expect(s.position).toBe(at(3,2));expect(s.pathDescriptor).toBe(0);
   expect(pool[0]!.busy).toBe(false);expect(s.screenX).toBe(24);
   expect(s.behaviorPc).toBe(2);
 });
 it('places a raw scratch target on a genuinely full pool without attempting a search',()=>{
   const s=scratch(),pool:OriginalPathPool={};
   for(let i=0;i<40;i++)writeOriginalPathBuffer(pool,i,[255]);
   expect(searchOriginalScratchPath(s,pool,grid,0xfffffff8,0,0).allocated).toBe(false);
   expect(s.position).toBe(0xfffffff8);expect(s.target).toBe(0);expect(s.occupancy).toBe(s.position);
   expect(originalPoolBusy(pool).length).toBe(40);
 });
 it('keeps stale descriptor cancellation transactional on an unknown raw search',()=>{
   const s=scratch(),pool:OriginalPathPool={};
   writeOriginalPathBuffer(pool,0,[6,255]);s.pathDescriptor=256;s.behaviorPc=8;s.target=12;
   const before=structuredClone({s,pool});
   expect(()=>searchOriginalScratchPath(s,pool,grid,at(3,3),0,0)).toThrow();
   expect({s,pool}).toEqual(before);
 });
 it('proves the failure branch for the actual final-map geometry without claiming DOS residual memory',()=>{
   const g={width:160,height:30,dataOffset:16,cells:new Uint32Array(4800)},s=scratch(),pool:OriginalPathPool={};
   const proof=proveRawScratchSearchFailure(g,0,14076);
   expect(proof).toEqual({kind:'raw-target-unreachable',originX:60,originY:6710886,maxDepth:499,minRawOffset:-319596,maxRawOffset:396,residualMemory:'unmodeled'});
   const before=structuredClone(s);
   expect(()=>searchOriginalScratchPath(s,pool,g,14076,0,0)).toThrow();expect(s).toEqual(before);
   const q=searchOriginalScratchPath(s,pool,g,14076,0,0,true);
   expect(q).toEqual({allocated:true,found:false,attempts:null,proof});
   expect(s.position).toBe(14076);expect(s.target).toBe(14076);expect(s.behaviorPc).toBe(4);
   expect(s.pathDescriptor).toBe(0);expect(s.screenX).toBe(1240);expect(s.screenY).toBe(168);
   expect(originalPoolBusy(pool)).toEqual([]);expect(pool[0]!.bytes).toBe(undefined);
   expect(searchOriginalScratchPath(s,pool,g,14076,0,0,true)).toEqual({allocated:true,found:true,attempts:0});
 });
 it('does not prove failure for a potentially reachable raw target or an out-of-allocation read',()=>{
   const g={width:160,height:30,dataOffset:16,cells:new Uint32Array(4800)};
   expect(proveRawScratchSearchFailure(g,0,16)).toBe(undefined);
   expect(proveRawScratchSearchFailure(g,1,14076)).toBe(undefined);
   expect(proveRawScratchSearchFailure({...g,heightFlags:0x08000000},0,14076)).toBe(undefined);
   const wide={width:200,height:30,dataOffset:16,cells:new Uint32Array(6000)};
   expect(proveRawScratchSearchFailure(wide,0,14076)).toBe(undefined);
   const s=scratch(),pool:OriginalPathPool={};
   expect(()=>searchOriginalScratchPath(s,pool,g,16,0,0,true)).toThrow();expect(s).toEqual(scratch());expect(pool).toEqual({});
 });
 it('rejects unsafe raw origin searches instead of emulating unspecified DOS memory',()=>{
   const s=scratch(),pool:OriginalPathPool={};
   expect(()=>searchOriginalScratchPath(s,pool,grid,at(3,3),0,0)).toThrow(`origin=0, target=${at(3,3)}, dataOffset=20, width=12, height=10`);expect(pool).toEqual({});
 });
});
