import {describe,it,expect} from 'vitest';
import {footprintRegions,labEntered,labPortal,labReturnPortal,labHitAllowed,labPosition} from '../src/compat/campaign/save/LabRoute.js';
import {removeEquippedUmbrella} from '../src/core/item/ScriptEquipment.js';
import {newUmbrellaClock,umbrellaReady,advanceUmbrellaClock} from '../src/compat/campaign/save/UmbrellaUpgrade.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
import type {TriggerRegion} from '../src/core/scene/SceneTriggers.js';

describe('Original lead footprint region scan @21DDB..21E2B',()=>{
 const grid=():TileGrid=>({width:8,height:6,dataOffset:16,cells:new Uint32Array(48),tileSize:8} as TileGrid);
 const regions:TriggerRegion[]=[
   {index:0,left:3,right:3,top:2,bottom:2,word:0x08000077,action:{kind:'script',scriptId:119}},
   {index:1,left:3,right:3,top:2,bottom:2,word:986,action:{kind:'portal',entryId:493}},
   {index:2,left:4,right:4,top:2,bottom:2,word:968,action:{kind:'portal',entryId:484}}
 ];
 it('uses the first bit28 footprint cell, not the anchor or all overlapping rectangles',()=>{
   const g=grid();g.cells[2*8+3]=0x10000000;g.cells[2*8+4]=0x10000000;
   expect(footprintRegions(g,regions,{x:2,y:2},3,1).map(r=>r.index)).toEqual([0,1]);
   expect(footprintRegions(g,regions,{x:4,y:2},3,1).map(r=>r.index)).toEqual([2]);
 });
 it('requires actual event marker and newly entered region',()=>{
   const g=grid();expect(footprintRegions(g,regions,{x:2,y:2},3,1)).toEqual([]);
   g.cells[19]=0x10000000;
   expect(labEntered(g,regions,{x:0,y:2},{x:1,y:2}).map(r=>r.index)).toEqual([0,1]);
   expect(labEntered(g,regions,{x:1,y:2},{x:2,y:2})).toEqual([]);
 });
 it('limits forward portal pairs to the original lab route',()=>{
   expect(labPortal(478,480)).toBe(true);expect(labPortal(484,493)).toBe(true);
   expect(labPortal(223,493)).toBe(false);expect(labPortal(493,495)).toBe(false);
 });
});
describe('Original CHNA 61 equipped umbrella removal',()=>{
 const eq=()=>[[152,6,6,6],[6,6,6,6],[6,6,6,6],[6,6,6,6],[151,218,6,6]];
 it('removes only the equipped hero umbrella without changing source',()=>{
   const before=eq(),r=removeEquippedUmbrella(before);
   expect(r.matched).toBe(true);expect(r.equipment[4]).toEqual([6,218,6,6]);expect(before[4][0]).toBe(151);
 });
 it('reports no equipped match and rejects invalid matrices',()=>{
   const before=eq();before[4][0]=6;expect(removeEquippedUmbrella(before).matched).toBe(false);
   expect(()=>removeEquippedUmbrella(before.slice(0,4))).toThrow();
   const bad=eq();bad[4][1]=151;expect(()=>removeEquippedUmbrella(bad)).toThrow();
 });
});
describe('Original umbrella numeric task clock',()=>{
 it('stops exactly at the one-hour elapsed threshold, with explicit daytime seed',()=>{
   const state=createScriptState();state.flags=[514];state.recordIds=[67,68];
   state.battle={source:'continuous-campaign-v49',completed:['202/1','202/2'],rngCursor:1552,creativePoints:8,
     slots:[0,1,2,3,4].map(slot=>({slot,entityId:slot===4?1:slot===0?435:0,active:slot===0||slot===4,
       hp:slot===4?25:slot===0?23:1,maxHp:slot===4?25:slot===0?23:1,mp:slot===4?8:slot===0?7:0,maxMp:slot===4?8:slot===0?7:0,
       level:slot===4||slot===0?3:1,experience:slot===4||slot===0?10:0,base:slot===4?[10,7,25]:slot===0?[8,5,20]:[0,0,0]}))};
   const seed=newUmbrellaClock(),early=advanceUmbrellaClock(state,seed,180);
   expect(umbrellaReady(early.clock)).toBe(false);expect(early.calls).toBe(180);expect(seed.elapsedMinutes).toBe(0);
   const r=advanceUmbrellaClock(early.state,early.clock,3600);
   expect(umbrellaReady(r.clock)).toBe(true);expect(early.calls+r.calls).toBe(990);
   expect([r.clock.elapsedHours,r.clock.elapsedMinutes,r.clock.elapsedSubtick]).toEqual([1,0,0]);
   expect(()=>advanceUmbrellaClock(r.state,r.clock,1)).toThrow();
   expect(()=>advanceUmbrellaClock(state,seed,-1)).toThrow();
 });
});

describe('Batch54 original return scope',()=>{
 it('permits exact reverse aliases only and preserves the forward scope',()=>{
   expect(labReturnPortal(493,495)).toBe(true);expect(labReturnPortal(495,485)).toBe(true);
   expect(labReturnPortal(485,481)).toBe(true);expect(labReturnPortal(481,479)).toBe(true);
   expect(labReturnPortal(479,477)).toBe(true);expect(labReturnPortal(477,202)).toBe(true);
   expect(labReturnPortal(493,202)).toBe(false);expect(labReturnPortal(484,493)).toBe(false);
   expect(labPortal(493,495)).toBe(false);
   const h:TriggerRegion={index:0,left:1,right:1,top:16,bottom:23,word:990,action:{kind:'portal',entryId:495}};
   expect(labHitAllowed(493,h,true)).toBe(true);expect(labHitAllowed(493,h)).toBe(false);
 });
 it('allows the actual west gate footprint only in the reverse scope',()=>{
   const g={width:80,height:25,dataOffset:16,cells:new Uint32Array(2000)} as TileGrid;
   expect(labPosition(481,g,{x:0,y:21},true)).toBe(true);
   expect(labPosition(481,g,{x:0,y:21})).toBe(false);
   expect(labPosition(481,g,{x:78,y:21},true)).toBe(false);
 });
});
