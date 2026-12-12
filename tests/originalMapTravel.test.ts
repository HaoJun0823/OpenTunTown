import {describe,it,expect} from 'vitest';
import {originalMapTravelUnlocked,originalMapTravelDestination,originalPdaMapHit} from '../src/core/graphics/OriginalJournalUi.js';
describe('Original map travel selectors',()=>{
 it('uses MSB-first flag1, not the numeric bit index 30',()=>{
   expect(originalMapTravelUnlocked([0,30,1596])).toBe(false);
   expect(originalMapTravelUnlocked([1])).toBe(true);
   expect(originalMapTravelUnlocked([])).toBe(false);
 });
 it('resolves only an indexed raw destination and preserves repeated entries',()=>{
   const table=[952,402,1166,1166];
   expect(originalMapTravelDestination(table,0)).toBe(952);
   expect(originalMapTravelDestination(table,2)).toBe(originalMapTravelDestination(table,3));
   for(const i of [-1,4,952,1.5,NaN,Infinity])expect(originalMapTravelDestination(table,i)).toBe(undefined);
 });
 it('rejects misaligned, reserved and out-of-range word selectors',()=>{
   for(const n of [-2,0,2,7,9,65536,Infinity,NaN])expect(originalMapTravelDestination([n],0)).toBe(undefined);
 });
 it('keeps first inclusive rectangle priority for overlapping map locations',()=>{
   const a={index:0,left:10,right:20,top:10,bottom:20,itemId:1},b={index:1,left:15,right:30,top:15,bottom:30,itemId:2};
   expect(originalPdaMapHit([a,b],20,20)?.index).toBe(0);
   expect(originalPdaMapHit([a,b],21,21)?.index).toBe(1);
   expect(originalPdaMapHit([a,b],9,10)).toBe(undefined);
 });
});
