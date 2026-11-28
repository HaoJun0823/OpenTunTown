import {describe,it,expect} from 'vitest';
import {originalPointerOrigin,pickOriginalActor,originalTalkFacing,originalMouseDirections} from '../src/core/scene/OriginalActorPointer.js';
describe('Original WSK mouse selection bounds',()=>{
 const boxes=[{slot:9,x:169,y:139,width:56,height:32},{slot:10,x:225,y:139,width:56,height:32}];
 it('uses inclusive original expanded bounds and first matching slot',()=>{
   expect(pickOriginalActor(boxes,159,129)).toBe(9);
   expect(pickOriginalActor(boxes,220,166)).toBe(9);
   expect(pickOriginalActor(boxes,221,166)).toBe(10);
   expect(pickOriginalActor(boxes,250,150)).toBe(10);
   expect(pickOriginalActor(boxes,158,129)).toBe(undefined);
   expect(pickOriginalActor(boxes,190,167)).toBe(undefined);
 });
 it('clamps only the original unsigned near-negative range',()=>{
   expect(originalPointerOrigin(-21)).toBe(0);expect(originalPointerOrigin(-1)).toBe(0);
   expect(originalPointerOrigin(-22)).toBe(0xffffffea);
   expect(originalPointerOrigin(8)).toBe(8);
 });
 it('rejects invalid original native viewport coordinates',()=>{
   for(const [x,y] of [[320,0],[0,200],[-1,0],[0,-1],[1.5,1],[NaN,2]])
     expect(()=>pickOriginalActor(boxes,x,y)).toThrow();
 });
});

describe('Original field pointer direction projections',()=>{
 const lead={x:144,y:136,offsetX:-10,offsetY:-53};
 it('uses the native anchor band for up/down facing and drawn X outside the band',()=>{
   const actor=(x:number,y:number)=>({x,y,offsetX:-8,offsetY:-48});
   expect(originalTalkFacing(lead,actor(160,120))).toBe(0);
   expect(originalTalkFacing(lead,actor(160,155))).toBe(2);
   expect(originalTalkFacing(lead,actor(96,136))).toBe(4);
   expect(originalTalkFacing(lead,actor(224,136))).toBe(6);
 });
 it('uses independent native directional thresholds and keeps the central dead zone',()=>{
   expect(originalMouseDirections(164,144,144,136)).toEqual([]);
   expect(originalMouseDirections(165,144,144,136)).toEqual([6]);
   expect(originalMouseDirections(119,144,144,136)).toEqual([4]);
   expect(originalMouseDirections(144,91,144,136)).toEqual([0]);
   expect(originalMouseDirections(144,145,144,136)).toEqual([2]);
   expect(originalMouseDirections(165,145,144,136)).toEqual([2,6]);
   expect(()=>originalMouseDirections(10,10,0,0)).toThrow();
 });
});
