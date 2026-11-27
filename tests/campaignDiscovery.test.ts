import {describe,it,expect} from 'vitest';
import {discoveryAt,verifyDiscoveryEnd,BRUSH} from '../src/compat/campaign/save/CampaignDiscovery.js';
import type {SceneEntry,SceneCatalog} from '../src/core/scene/SceneCatalog.js';
import type {EntityRecord} from '../src/core/scene/EntityRecords.js';
import {SceneWorld,type SceneScriptSnapshot} from '../src/core/scene/SceneWorld.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid:TileGrid={width:234,height:30,dataOffset:20,cells:new Uint32Array(234*30)};
function original():SceneEntry{
 const records=Array.from({length:76},()=>({field00:0,field08:3,field14:0,field06:0} as EntityRecord));
 const prefixValues=Array(76).fill(20);
 records[75]={...records[75],field08:7,field14:33640,field16:1256};
 prefixValues[75]=20+4*(24*234+193);
 return {id:202,headerOffset:58358,entities:{records,prefixValues,nextOffset:0}} as SceneEntry;
}
function world(){
 return new SceneWorld({entry:()=>original(),entryForHeader:()=>original()} as unknown as SceneCatalog);
}
describe('Persistent original discovery transaction',()=>{
 it('uses the original invisible actor reference only on the exact anchor',()=>{
  expect(discoveryAt(original(),grid,{x:193,y:24})?.reference).toBe(872);
  expect(discoveryAt(original(),grid,{x:192,y:24})).toBe(undefined);
  expect(discoveryAt(original(),grid,{x:193,y:23})).toBe(undefined);
 });
 it('rejects hidden, unrelated, and mismatched discovery records',()=>{
  const e=original();
  e.entities.records[75].field08=3;
  expect(discoveryAt(e,grid,{x:193,y:24})).toBe(undefined);
  e.entities.records[75].field08=7;e.entities.records[75].field14=33569;
  expect(discoveryAt(e,grid,{x:193,y:24})).toBe(undefined);
 });
 it('requires counted inventory and precise hide mutation, not journal insertion',()=>{
  const w=world(),s:SceneScriptSnapshot={world:w,entryId:202,transitionCount:0};
  const t=discoveryAt(w.entry(202),grid,{x:193,y:24})!,state=createScriptState(520);
  state.recordIds=[62];
  const next=w.fork();next.editHeader(BRUSH.header).records[BRUSH.slot].field08=3;
  const end={...state,inventory:[{id:152,count:1}]};
  expect(verifyDiscoveryEnd(s,state,t,{...s,world:next},end).state.inventory).toEqual([{id:152,count:1}]);
  expect(w.entry(202).entities.records[75].field08).toBe(7);
  expect(state.inventory).toEqual([]);
  expect(()=>verifyDiscoveryEnd(s,state,t,s,end)).toThrow();
  expect(()=>verifyDiscoveryEnd(s,state,t,{...s,world:next},{...state,recordIds:[62,152]})).toThrow();
  expect(()=>verifyDiscoveryEnd(s,state,t,{...s,world:next},{...end,inventory:[{id:152,count:2}]})).toThrow();
 });
 it('rejects an attempt to award an already collected item',()=>{
  const w=world(),s:SceneScriptSnapshot={world:w,entryId:202,transitionCount:0};
  const t=discoveryAt(w.entry(202),grid,{x:193,y:24})!,state=createScriptState(520);
  state.inventory=[{id:152,count:1}];
  const next=w.fork();next.editHeader(BRUSH.header).records[BRUSH.slot].field08=3;
  expect(()=>verifyDiscoveryEnd(s,state,t,{...s,world:next},state)).toThrow();
 });
});
