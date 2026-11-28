import {describe,it,expect} from 'vitest';
import {lookupOriginalMap,lookupOriginalPartyFirst} from '../src/core/scene/OriginalEntityLookup.js';
import {originalBusyPathSlots,originalFreePathSlot,cancelOriginalPath,clearOriginalPath,detachOriginalPath,type OriginalPathCarrier} from '../src/core/scene/OriginalPathLeases.js';
const rows=(...ids:number[])=>ids.map(field00=>({field00}));
const carrier=(slot:number):OriginalPathCarrier=>({pathSlot:slot,path:{start:20,target:24,index:0,steps:[{offset:24,direction:6,cells:[24]}]}});
describe('Original selector banks and raw lookup fallback',()=>{
 it('uses first match including zero and duplicate IDs, not visibility or active party membership',()=>{
   const r=rows(0,7,7,0,1,8);
   expect(lookupOriginalMap(r,7)).toEqual({bank:'map',slot:1,miss:false});
   expect(lookupOriginalMap(r,0)).toEqual({bank:'map',slot:0,miss:false});
   expect(lookupOriginalMap(r,65535)).toEqual({bank:'map',slot:190,miss:true});
   expect(lookupOriginalMap(r,1,{field00:9})).toEqual({bank:'map',slot:190,miss:true});
   expect(lookupOriginalMap(r,9,{field00:9})).toEqual({bank:'map',slot:4,miss:false});
 });
 it('distinguishes independent party-first table and map-first bank, including cleared leader ID',()=>{
   const r=rows(0,0,0,0,1,8);
   expect(lookupOriginalPartyFirst([1],r,1)).toEqual({bank:'independent',slot:0,miss:false});
   expect(lookupOriginalMap(r,1)).toEqual({bank:'map',slot:4,miss:false});
   expect(lookupOriginalPartyFirst([0],r,0)).toEqual({bank:'independent',slot:0,miss:false});
   expect(lookupOriginalPartyFirst([1],r,8)).toEqual({bank:'map',slot:5,miss:false});
   expect(lookupOriginalPartyFirst([1],r,3)).toEqual({bank:'map',slot:190,miss:true});
 });
 it('rejects invalid operand words and any record bank overlapping the reserved scratch',()=>{
   expect(()=>lookupOriginalMap(rows(1),-1)).toThrow();
   expect(()=>lookupOriginalMap(rows(1),65536)).toThrow();
   expect(()=>lookupOriginalMap(rows(...Array(191).fill(0)),1)).toThrow();
 });
});
describe('Native path descriptor and busy-byte ownership',()=>{
 it('retains a canceled descriptor without reserving its busy byte',()=>{
   const a=carrier(0);cancelOriginalPath(a);
   expect(a).toEqual({stalePathSlot:0});
   expect(originalFreePathSlot([a])).toBe(0);
   const b=carrier(0);expect([...originalBusyPathSlots([a,b])]).toEqual([0]);
   clearOriginalPath(a);expect(a).toEqual({});
 });
 it('detaches an overwritten descriptor without freeing its allocation',()=>{
   const a=carrier(0),b=carrier(1);
   const pool=detachOriginalPath(a,[]);
   expect(a).toEqual({});expect(pool).toEqual([0]);
   expect(originalFreePathSlot([a,b],pool)).toBe(2);
   clearOriginalPath(b);expect(originalFreePathSlot([a,b],pool)).toBe(1);
 });
 it('uses all forty entries and rejects aliasing or malformed active descriptors',()=>{
   const a=Array.from({length:40},(_,i)=>carrier(i));
   expect(originalFreePathSlot(a)).toBe(undefined);
   expect(()=>originalBusyPathSlots(a,[4])).toThrow();
   expect(()=>originalBusyPathSlots([carrier(0),carrier(0)])).toThrow();
   expect(()=>originalBusyPathSlots([{pathSlot:0}])).toThrow();
   expect(()=>originalBusyPathSlots([carrier(40)])).toThrow();
 });
});
