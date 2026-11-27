import {describe,it,expect} from 'vitest';
import {originalPointerOrigin,pickOriginalActor} from '../src/core/scene/OriginalActorPointer.js';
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
