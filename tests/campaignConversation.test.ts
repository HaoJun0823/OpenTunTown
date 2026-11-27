import {describe,it,expect} from 'vitest';
import {nearbyCampaignNpcs,verifyNpcEnd} from '../src/compat/campaign/save/CampaignConversation.js';
import type {SceneEntry,SceneCatalog} from '../src/core/scene/SceneCatalog.js';
import type {EntityRecord} from '../src/core/scene/EntityRecords.js';
import {SceneWorld,type SceneScriptSnapshot} from '../src/core/scene/SceneWorld.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid:TileGrid={width:40,height:25,dataOffset:20,cells:new Uint32Array(1000)};
function original():SceneEntry{
 const records=Array.from({length:12},()=>({field00:0,field08:3,field14:0,field06:0} as EntityRecord));
 const prefixValues=Array(12).fill(20);
 records[7]={...records[7],field00:157,field08:0,field14:227,field06:769};
 records[8]={...records[8],field00:432,field08:0,field14:487,field06:769};
 records[9]={...records[9],field00:999,field08:0,field14:300,field06:257};
 records[10]={...records[10],field08:7,field14:33569};
 records[11]={...records[11],field00:998,field08:0,field14:0x8001,field06:257};
 prefixValues[7]=20+4*(23*40+11);prefixValues[8]=20+4*(23*40+26);
 prefixValues[9]=20+4*(23*40+16);prefixValues[11]=prefixValues[9];
 return {id:205,headerOffset:61322,entities:{records,prefixValues,nextOffset:0}} as SceneEntry;
}
function world(){
 const catalog={entry:()=>original(),entryForHeader:()=>original()} as unknown as SceneCatalog;
 return new SceneWorld(catalog);
}
describe('Committed NPC conversation policy',()=>{
 it('uses actual anchors, visible manual references and a bounded range',()=>{
  expect(nearbyCampaignNpcs(original(),grid,{x:17,y:23}).map(n=>[n.slot,n.distance,n.supported])).toEqual([[9,1,false],[7,4,true]]);
  expect(nearbyCampaignNpcs(original(),grid,{x:22,y:23}).map(n=>n.slot)).toEqual([8]);
 });
 it('does not identify arbitrary actor replacements as verified NPCs',()=>{
  const e=original();e.entities.records[7].field00=999;
  expect(nearbyCampaignNpcs(e,grid,{x:17,y:23}).find(n=>n.slot===7)?.supported).toBe(false);
  e.entities.records[7].field08=3;
  expect(nearbyCampaignNpcs(e,grid,{x:17,y:23}).some(n=>n.slot===7)).toBe(false);
 });
 it('requires the actual first-talk actor-reference change and preserves the original world',()=>{
  const w=world(),s:SceneScriptSnapshot={world:w,entryId:205,transitionCount:0};
  const t=nearbyCampaignNpcs(w.entry(205),grid,{x:17,y:23}).find(n=>n.slot===7)!;
  const state=createScriptState(520),next=w.fork();
  expect(()=>verifyNpcEnd(s,state,t,s,state)).toThrow();
  next.editHeader(61322).records[7].field14=228;
  const result=verifyNpcEnd(s,state,t,{...s,world:next},state);
  expect(result.world.entry(205).entities.records[7].field14).toBe(228);
  expect(w.entry(205).entities.records[7].field14).toBe(227);
  expect(()=>verifyNpcEnd(s,state,t,{...s,world:next},{...state,money:540})).toThrow();
  expect(()=>verifyNpcEnd(s,state,t,{...s,world:next,transitionCount:1},state)).toThrow();
 });
 it('requires the original repeat-branch toggle without changing other state',()=>{
  const w=world();w.editHeader(61322).records[7].field14=228;
  const s:SceneScriptSnapshot={world:w,entryId:205,transitionCount:0};
  const t=nearbyCampaignNpcs(w.entry(205),grid,{x:17,y:23}).find(n=>n.slot===7)!;
  const state={...createScriptState(520),flags:[842,843]};
  expect(verifyNpcEnd(s,state,t,s,{...state,flags:[842]}).state.flags).toEqual([842]);
  expect(()=>verifyNpcEnd(s,state,t,s,state)).toThrow();
 });
});
