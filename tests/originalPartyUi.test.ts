import {describe,it,expect} from 'vitest';
import {originalPartyLayout,visiblePartySkills,partyRemainingExperience} from '../src/core/graphics/OriginalPartyUi.js';
import type {ChnaPartyState,ChnaPartySlot} from '../src/core/scene/ChnaParty.js';
import type {EquipmentUiTables} from '../src/core/graphics/OriginalEquipmentUi.js';
const tables:EquipmentUiTables={statFrames:[167,167,167],digitBases:[180,180,180],toolbar:Array.from({length:8},(_,i)=>({frame:36+i,x:30+25*i,y:14}))};
const actor=(id:number):ChnaPartySlot=>({id,hp:90,maxHp:100,mp:12,maxMp:20,equipment:[6,6,6,6,0],skills:[9,15,6,135,0,17],level:8,experience:120,base:[20,12,25],calculated:[22,13,26],actionId:1,effectMask:0,field6D871:200,field6D8AD:0});
const party:ChnaPartyState={count:2,slots:[actor(435),actor(600),actor(1),actor(1),actor(1)],creativePoints:6};
describe('Read-only original party status presentation',()=>{
 it('shows only active slots in leader-first order and original panels',()=>{
  const q=originalPartyLayout(party,3,'status',0,tables,500,()=>150);
  expect(q.party?.slot).toBe(4);expect(q.portraits.map(x=>x.slot)).toEqual([4,0,1]);
  expect(q.party?.remainingExperience).toBe(30);
  expect(q.glyphs.some(x=>x.bank==='menu2'&&x.frame===6&&x.x===52&&x.y===58)).toBe(true);
  expect(q.toolbar[1].rect.y).toBe(11);
  expect(q.party?.skillIds).toEqual([9,15,135]);
 });
 it('honors the skill terminator, empty marker and duplicate order',()=>{
  expect(visiblePartySkills([9,6,9,15,0,135])).toEqual([9,9,15]);
  expect(visiblePartySkills([0,9])).toEqual([]);
  expect(visiblePartySkills([6,135])).toEqual([135]);
 });
 it('uses the original seven-row skill overlay and clamps page bounds',()=>{
  const p=structuredClone(party);p.slots[4].skills=[9,10,11,12,13,14,15,16,17,18,0];
  const old=structuredClone(p);
  const q=originalPartyLayout(p,4,'skills',9,tables,500);
  expect(q.page).toBe(1);expect(q.pages).toBe(2);expect(q.rows.map(r=>r.index)).toEqual([7,8,9]);
  expect(q.rows[0].rect).toEqual({x:130,y:41,width:100,height:16});
  expect(q.glyphs.some(g=>g.bank==='menu2'&&g.frame===0&&g.x===120&&g.y===36)).toBe(true);
  expect(p).toEqual(old);
 });
 it('keeps missing or terminal growth thresholds distinct from zero remaining experience',()=>{
  expect(partyRemainingExperience(120,150)).toBe(30);
  expect(partyRemainingExperience(150,150)).toBe(0);
  expect(partyRemainingExperience(151,150)).toBe(undefined);
  expect(partyRemainingExperience(120,59999)).toBe(undefined);
  expect(partyRemainingExperience(120)).toBe(undefined);
 });
});
