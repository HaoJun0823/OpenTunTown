import {describe,it,expect} from 'vitest';
import {projectSelectedSpeechAnchor} from '../src/core/graphics/OriginalSpeechAnchor.js';
import type {MapwWorldState} from '../src/core/scene/MapwWorldRuntime.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
import type {DialogueInstruction} from '../src/core/script/ChapterScripts.js';
const grid={width:50,height:30,dataOffset:100,cells:new Uint32Array(1500)} as TileGrid;
const offset=(x:number,y:number)=>100+200*y+4*x;
function seed(){
 const records=Array.from({length:8},(_,i)=>({field00:[9,0,0,0,0,1,7,7][i],field08:0}));
 const prefixValues=records.map((_,i)=>offset(i+10,10));
 const entry={entities:{records,prefixValues}};
 const w={entryId:5,world:{entry:()=>entry},chnaCamera:{x:3,y:2},leader:{offset:offset(20,12)},chnaLead:{id:1,frame:{offsetX:-3,offsetY:-12}},
  chnaParty:{count:1},actors:records.map(()=>({pose:{offsetX:-5,offsetY:-20}}))} as unknown as MapwWorldState;
 return {w,records,prefixValues};
}
function show(w:MapwWorldState,id:number){return projectSelectedSpeechAnchor({opcode:0x1d,speaker:'selected-entity',entitySelector:id} as DialogueInstruction,w,grid);}
describe('Original 1D field speech anchors',()=>{
 it('selects independent lead before duplicate map ID, uses +10 and ignores GF Y',()=>{
  const {w}=seed();expect(show(w,1)).toEqual({x:143,y:90,player:true,offsetY:-12});
 });
 it('uses the first matching map slot and live byte remainder and camera',()=>{
  const {w,prefixValues}=seed();prefixValues[6]+=1;
  expect(show(w,7)).toEqual({x:101,y:64,player:false,offsetY:-20});
  w.chnaCamera!.x=4;expect(show(w,7)).toEqual({x:93,y:64,player:false,offsetY:-20});
 });
 it('does not bypass a hidden first match or choose a duplicate when the independent lead is hidden',()=>{
  const {w,records}=seed();records[6].field08=3;expect(show(w,7)).toBe(undefined);
  w.chnaLeadHidden=true;expect(show(w,1)).toBe(undefined);
 });
 it('uses original miss fallback map slot0, not lead or scratch, only with a visible actor',()=>{
  const {w}=seed();expect(show(w,99)).toEqual({x:51,y:64,player:false,offsetY:-20});
  w.chnaParty!.count=0;expect(show(w,99)).toBe(undefined);
 });
 it('selects temporary lead from map slot4, and never projects its restored shadow',()=>{
  const {w,records}=seed();records[4].field00=1;w.chnaTemporaryLead={} as NonNullable<MapwWorldState['chnaTemporaryLead']>;
  expect(show(w,1)).toEqual({x:83,y:64,player:true,offsetY:-20});
  expect(show(w,0)).toBe(undefined);
  w.chnaTemporaryLead=undefined;w.chnaRestoredLead={record:{field00:7}} as NonNullable<MapwWorldState['chnaRestoredLead']>;
  expect(show(w,7)).toBe(undefined);
 });
 it('rejects invalid coordinates and missing pose without editing the caller state',()=>{
  const {w,prefixValues,records}=seed();const before=JSON.stringify([prefixValues,records,w.actors,w.chnaCamera]);show(w,7);
  expect(JSON.stringify([prefixValues,records,w.actors,w.chnaCamera])).toBe(before);
  prefixValues[6]=0;expect(show(w,7)).toBe(undefined);
  prefixValues[6]=offset(16,10);w.actors[6].pose=undefined;expect(show(w,7)).toBe(undefined);
  expect(projectSelectedSpeechAnchor({opcode:0x1b,speaker:'player',entitySelector:1} as DialogueInstruction,w,grid)).toBe(undefined);
 });
});
