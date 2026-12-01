import {describe,it,expect} from 'vitest';
import {initialOriginalTargetPreview,advanceOriginalTargetPreview,originalTargetMarkerSlots,originalTargetMarkerGlyphs,originalTargetRemapFlags} from '../src/core/battle/OriginalTargetPreview.js';
const box={key:'E0',slot:20,screenX:100,screenY:80,offsetX:-4,offsetY:-10,frameWord:0,width:32,height:24};
describe('Original target highlight projection',()=>{
 it('increments valid hover counter modulo15 and toggles native corner bank independently',()=>{
   let q=initialOriginalTargetPreview();
   for(let i=0;i<30;i++){
     expect(q.counter).toBe(i%15);expect(q.cornerPhase).toBe(i%2?4:0);
     expect(originalTargetRemapFlags(0x20000,q.counter)).toBe(q.counter>=10?0x30000:0x20000);
     q=advanceOriginalTargetPreview(q,true);
   }
   expect(advanceOriginalTargetPreview({counter:12,cornerPhase:4},false)).toEqual({counter:12,cornerPhase:0});
 });
 it('marks the selected original group using type, exit and revival rules separately from anchor',()=>{
   const row=(slot:number,side:'party'|'enemy',flags=0x80000000,entityType=0,active=true)=>({key:side+slot,slot,side,flags,entityType,active});
   const rows=[row(1,'party'),row(0,'party',0x80000004),row(2,'party',0x80200000),row(5,'enemy'),row(3,'party',0x80000000,3),row(4,'party',0x80000000,0,false)];
   expect(originalTargetMarkerSlots('ABCD',rows,0x10000000)).toEqual([1]);
   expect(originalTargetMarkerSlots('ABCD',rows,0x10100000)).toEqual([0,1]);
   expect(originalTargetMarkerSlots('FALL',rows,0x10000000)).toEqual([5]);
   expect(originalTargetMarkerSlots('party1',rows,0)).toEqual([1]);
 });
 it('uses actual 12x7 corner art and original ordered offsets',()=>{
   expect(originalTargetMarkerGlyphs(box,0)).toEqual([
     {frameIndex:142,x:96,y:70,slot:20},{frameIndex:144,x:96,y:87,slot:20},
     {frameIndex:143,x:116,y:70,slot:20},{frameIndex:145,x:116,y:87,slot:20}]);
   expect(originalTargetMarkerGlyphs(box,4).map(x=>x.frameIndex)).toEqual([146,148,147,149]);
 });
 it('keeps signed normal origins and clamps only packed unsigned origins',()=>{
   expect(originalTargetMarkerGlyphs({...box,screenX:2,screenY:3},0)[0]).toEqual({frameIndex:142,x:-2,y:-7,slot:20});
   expect(originalTargetMarkerGlyphs({...box,frameWord:0x1800},0)[0]).toEqual({frameIndex:142,x:0,y:0,slot:20});
   expect(originalTargetMarkerGlyphs({...box,screenX:160,screenY:150,frameWord:0x1800},0)[0]).toEqual({frameIndex:142,x:28,y:12,slot:20});
 });
});
