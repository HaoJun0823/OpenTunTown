import {describe,it,expect} from 'vitest';
import {equipmentPage,originalEquipmentLayout,projectEquipmentItemName,type EquipmentUiTables} from '../src/core/graphics/OriginalEquipmentUi.js';
import {ChainFont} from '../src/core/graphics/ChainFont.js';
const tables:EquipmentUiTables={statFrames:[167,167,167],digitBases:[180,180,180],
 toolbar:Array.from({length:8},(_,i)=>({frame:36+i,x:30+25*i,y:14}))};
const party=[{slot:0,portrait:202,calculated:[6,4,20]},{slot:4,portrait:200,calculated:[9,8,25]}];
describe('Native resource equipment presentation',()=>{
 it('projects leader-first live portrait strip, fixed four rows and five candidates',()=>{
  const q=originalEquipmentLayout(party,{slot:4,equipmentSlot:1,page:0},12,tables,520);
  expect(q.party.map(x=>x.slot)).toEqual([4,0]);expect(q.party[0].selected).toBe(true);
  expect(q.equipment.map(x=>x.rect.y)).toEqual([78,94,110,126]);
  expect(q.candidates.map(x=>x.index)).toEqual([0,1,2,3,4]);
  expect(q.glyphs.slice(0,2)).toEqual([{bank:'menu2',frame:50,x:0,y:0},{bank:'menu2',frame:2,x:0,y:0}]);
  expect(q.glyphs.some(g=>g.frame===200&&g.x===47&&g.y===32)).toBe(true);
  expect(q.glyphs.some(g=>g.frame===23&&g.bank==='menu2'&&g.x===52&&g.y===73)).toBe(true);
  expect(q.glyphs.some(g=>g.frame===22&&g.bank==='menu2'&&g.x===156&&g.y===73)).toBe(true);
  expect(q.toolbar[2].rect).toEqual({x:80,y:11,width:24,height:21});
 });
 it('clamps pages after inventory change and never exposes an invalid candidate index',()=>{
  expect(equipmentPage(12,2)).toEqual({page:2,pages:3,start:10,end:12});
  expect(equipmentPage(4,9)).toEqual({page:0,pages:1,start:0,end:4});
  expect(equipmentPage(0,-3)).toEqual({page:0,pages:1,start:0,end:0});
 });
 it('falls back to the active lead if selection disappears and clamps the gear slot',()=>{
  const q=originalEquipmentLayout(party,{slot:3,equipmentSlot:9,page:99},1,tables);
  expect([q.slot,q.equipmentSlot,q.page]).toEqual([4,3,0]);
  expect(party.map(a=>a.slot)).toEqual([0,4]);
 });
 it('renders only known raw font codes within the item row, never truncates identity',()=>{
  const bytes=new Uint8Array(34);bytes[0]=1;bytes[2]=0xb5;bytes[3]=0x4c;bytes.fill(255,4);
  const font=new ChainFont(bytes),style={ink:170,shadow:161,plain:false};
  const rect={x:78,y:79,width:80,height:16};
  const q=projectEquipmentItemName([0xb5,0x4c],rect,font,style)!;
  expect(q.glyphs[0].code).toBe(0xb54c);expect(q.glyphs[0].x).toBe(78);
  expect(projectEquipmentItemName([0xa4,0x40],rect,font,style)).toBe(undefined);
  expect(projectEquipmentItemName([0xb5,0x4c],{...rect,width:15},font,style)).toBe(undefined);
 });
});
