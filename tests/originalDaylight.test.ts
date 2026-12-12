import {describe,it,expect} from 'vitest';
import {advanceOriginalDaylight,createOriginalDaylight,validOriginalDaylight,originalDaylightPalette,fieldDaylightBlock,advanceFieldDaylight,displayFieldDaylight,resetFieldDaylight} from '../src/core/scene/OriginalDaylight.js';
import type {MapwWorldState} from '../src/core/scene/MapwWorldRuntime.js';
function world():MapwWorldState{
 const base=Array.from({length:768},(_,i)=>i%64);
 return {globals:{mapFlags:0,palette:{base:[148,109,21],target:[148,109,21],transition:50}},
 chnaPalette:{current:base.slice(),reference:base.slice(),fadeBase:base,renderControl:0},
 chnaPresentation:{daylight:createOriginalDaylight()}} as unknown as MapwWorldState;
}
describe('Original daylight callbacks and bounded field projection',()=>{
 it('retains partial byte counter and steps all three channels independently',()=>{
  const q=createOriginalDaylight();
  const a=advanceOriginalDaylight(q,[148,109,21],50,49);
  expect(a).toEqual({current:[128,128,128],counter:49});
  expect(advanceOriginalDaylight(a,[148,109,21],50,1)).toEqual({current:[129,127,127],counter:0});
  expect(q).toEqual(createOriginalDaylight());
 });
 it('handles interval zero, byte wrap and changed intervals without overshooting',()=>{
  expect(advanceOriginalDaylight({current:[1,2,3],counter:255},[0,3,3],0,10)).toEqual({current:[0,3,3],counter:0});
  expect(advanceOriginalDaylight({current:[10,20,30],counter:100},[11,19,30],50,1)).toEqual({current:[11,19,30],counter:0});
  expect(advanceOriginalDaylight({current:[10,20,30],counter:255},[11,19,30],50,1)).toEqual({current:[10,20,30],counter:0});
 });
 it('matches independent signed-floor arithmetic for all ordinary coefficient and DAC values',()=>{
  const base=Array.from({length:768},(_,i)=>i%64);
  for(let c=0;c<=255;c++){
   const q=originalDaylightPalette(base,[c,c,c]);
   expect(q).toEqual(base.map(v=>Math.min(63,Math.floor(v*c/128))));
  }
  expect(originalDaylightPalette(base,[128,128,128])).toEqual(base);
 });
 it('projects from immutable palette base, with no compounding or raw palette mutation',()=>{
  const w=world(),raw=structuredClone(w);
  advanceFieldDaylight(w);advanceFieldDaylight(w);
  expect(w.chnaPresentation!.daylight).toEqual({current:[129,127,127],counter:10});
  const a=displayFieldDaylight(w),b=displayFieldDaylight(w);
  expect(a.chnaPalette!.current).toEqual(b.chnaPalette!.current);
  expect(a.chnaPalette!.current).not.toEqual(w.chnaPalette!.current);
  expect(w.chnaPalette).toEqual(raw.chnaPalette);
  expect(w.globals).toEqual(raw.globals);
 });
 it('does not apply or advance over indoor maps, image owners or CHNA palette effects',()=>{
  for(const reason of ['map-4000','presentation-owner','script-tone-target','script-palette','unsupported-tone']){
   const w=world();
   if(reason==='map-4000')w.globals.mapFlags|=0x4000;
   if(reason==='presentation-owner')w.chnaPalette!.renderControl=128;
   if(reason==='script-tone-target')w.globals.palette.target=[10,20,30];
   if(reason==='script-palette')w.chnaPalette!.current[0]=63;
   if(reason==='unsupported-tone')w.globals.palette.base=w.globals.palette.target=[256,128,128];
   expect(fieldDaylightBlock(w)).toBe(reason);
   advanceFieldDaylight(w);expect(w.chnaPresentation!.daylight).toEqual(createOriginalDaylight());
   expect(displayFieldDaylight(w)).toBe(w);
  }
 });
 it('resets only enabled state at palette load and preserves legacy default',()=>{
  const w=world();
  resetFieldDaylight(w);expect(w.chnaPresentation!.daylight).toEqual({current:[148,109,21],counter:0});
  w.globals.mapFlags=0x4000;resetFieldDaylight(w);expect(w.chnaPresentation!.daylight).toEqual(createOriginalDaylight());
  delete w.chnaPresentation!.daylight;advanceFieldDaylight(w);resetFieldDaylight(w);
  expect(displayFieldDaylight(w)).toBe(w);expect(w.chnaPresentation!.daylight).toBe(undefined);
 });
 it('rejects malformed saved registers and invalid projection inputs',()=>{
  for(const q of [null,[],{}, {current:[1,2],counter:1},{current:[1,2,3],counter:256},{current:[-1,2,3],counter:1},{current:[1,2,3],counter:1,extra:1}])expect(validOriginalDaylight(q)).toBe(false);
  expect(validOriginalDaylight(createOriginalDaylight())).toBe(true);
  expect(()=>advanceOriginalDaylight(createOriginalDaylight(),[1,2,3],256,1)).toThrow();
  expect(()=>originalDaylightPalette([0],[128,128,128])).toThrow();
 });
});
