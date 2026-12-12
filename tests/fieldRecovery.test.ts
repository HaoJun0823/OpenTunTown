import {describe,it,expect} from 'vitest';
import {quoteFieldRecovery,projectFieldRecovery,type FieldRecoveryDefinition} from '../src/core/item/FieldRecovery.js';
import {originalRecoveryPanel} from '../src/core/graphics/OriginalPdaUi.js';
import {OriginalRandom} from '../src/core/battle/OriginalRandom.js';
import type {ChnaPartyState,ChnaPartySlot} from '../src/core/scene/ChnaParty.js';
const actor=(id:number,level=10):ChnaPartySlot=>({id,hp:20,maxHp:100,mp:10,maxMp:70,equipment:[6,6,6,6,0],skills:[0],level,experience:0,base:[20,12,25],calculated:[20,12,25],actionId:1,effectMask:0,field6D871:200,field6D8AD:0});
const makeParty=():ChnaPartyState=>({count:1,slots:[actor(435,20),actor(1),actor(1),actor(1),actor(1,4)],creativePoints:2});
const hp:FieldRecoveryDefinition={id:331,name:'bandage',actionId:21,flags:0xe2000000,basePower:30,resource:'hp'};
const mp:FieldRecoveryDefinition={id:21,name:'MP',actionId:22,flags:0xe0010000,basePower:20,resource:'mp'};
const bag=[{id:331,count:2},{id:21,count:1}];
const random=()=>{const bytes=new Uint8Array(8192);new DataView(bytes.buffer).setUint32(0,19,true);return new OriginalRandom(bytes);};
describe('Original field single-target recovery projection',()=>{
 it('uses slot0 low-level word for the original one-draw bonus and keeps the quote pure',()=>{
  const p=makeParty(),before=structuredClone(p),r=random();
  const q=quoteFieldRecovery(hp,bag,p,4,r);
  expect(q.kind).toBe('ready');expect(q.draw?.divisor).toBe(12);
  expect(q.amount).toBe(38);expect(q.after).toBe(58);
  expect(r.cursor).toBe(0);expect(p).toEqual(before);
  expect(bag).toEqual([{id:331,count:2},{id:21,count:1}]);
 });
 it('atomically consumes a single stock and only changes the chosen resource and slot',()=>{
  const p=makeParty();p.slots[4].mp=60;
  const r=projectFieldRecovery(mp,bag,p,4,random());
  expect(r.quote.after).toBe(70);expect(r.randomCursor).toBe(4);
  expect(r.inventory).toEqual([{id:331,count:2}]);
  expect(r.party.slots[4].hp).toBe(20);
  expect(r.party.slots[0]).toEqual(p.slots[0]);expect(p.slots[4].mp).toBe(60);
 });
 it('applies the original HP resistance magnitude but blocks inverted or immune recovery',()=>{
  const p=makeParty();p.slots[4].effectMask=0x01000000;
  expect(quoteFieldRecovery(hp,bag,p,4,random()).amount).toBe(23);
  p.slots[4].effectMask=0x02000000;
  expect(quoteFieldRecovery(hp,bag,p,4,random()).kind).toBe('resisted');
  p.slots[4].effectMask=0x00200000;
  expect(()=>projectFieldRecovery(hp,bag,p,4,random())).toThrow();
 });
 it('guards full targets, missing stock, dormant slots and unsupported area actions without publication',()=>{
  const p=makeParty(),r=random();p.slots[4].hp=100;
  expect(quoteFieldRecovery(hp,bag,p,4,r).kind).toBe('full');
  expect(()=>projectFieldRecovery(hp,bag,p,4,r)).toThrow();
  expect(quoteFieldRecovery(hp,[],p,0,r).kind).toBe('missing');
  expect(()=>quoteFieldRecovery(hp,bag,p,1,r)).toThrow();
  expect(()=>quoteFieldRecovery({...hp,flags:0xf2000000},bag,p,0,r)).toThrow();
  expect(r.cursor).toBe(0);
 });
 it('honors original field HP restoration from zero and bounded stock consumption',()=>{
  const p=makeParty();p.slots[0].hp=0;
  const q=projectFieldRecovery(hp,[{id:331,count:1}],p,0,random());
  expect(q.party.slots[0].hp).toBe(38);expect(q.inventory).toEqual([]);
 });
 it('positions one to five active target rows opposite the selected bag column',()=>{
  const q=originalRecoveryPanel(0,[4,0,1,2,3]);
  expect(q.rect).toEqual({x:153,y:28,width:118,height:139});expect(q.coveredColumn).toBe(1);
  expect(q.rows.at(-1)?.rect).toEqual({x:167,y:130,width:93,height:23});
  expect(originalRecoveryPanel(1,[4]).rect.x).toBe(33);expect(originalRecoveryPanel(1,[4]).coveredColumn).toBe(0);
  expect(()=>originalRecoveryPanel(0,[4,2])).toThrow();
 });
});

describe('Original field area HP owner',()=>{
 const area:FieldRecoveryDefinition={id:244,name:'red',actionId:27,flags:0xf2000000,basePower:40,resource:'hp',area:true};
 const stock=[{id:244,count:2}];
 it('calculates once and writes the same clamped amount into all five physical slots',()=>{
  const p=makeParty(),r=random(),before=structuredClone(p);
  p.slots[4].hp=95;
  const q=projectFieldRecovery(area,stock,p,0,r);
  expect(q.quote.amount).toBe(48);expect(q.quote.draw?.divisor).toBe(12);
  expect(q.quote.area?.activeChanged).toBe(2);
  expect(q.quote.area?.dormantChanged).toBe(3);
  expect(q.party.slots.map(a=>a.hp)).toEqual([68,68,68,68,100]);
  expect(q.inventory).toEqual([{id:244,count:1}]);
  expect(q.randomCursor).toBe(4);expect(r.cursor).toBe(0);
  expect(p.slots[0]).toEqual(before.slots[0]);
  expect(p.slots[4].hp).toBe(95);expect(stock[0].count).toBe(2);
 });
 it('preserves the native final-slot consumption test when the protagonist is full',()=>{
  const p=makeParty();p.slots[4].hp=100;
  const q=projectFieldRecovery(area,stock,p,4,random());
  expect(q.quote.kind).toBe('ready');expect(q.quote.area?.stockConsumed).toBe(0);
  expect(q.party.slots.map(a=>a.hp)).toEqual([68,68,68,68,100]);
  expect(q.inventory).toEqual(stock);expect(q.randomCursor).toBe(4);
 });
 it('uses only the selected reference resistance for the shared amount',()=>{
  const p=makeParty();p.slots[0].effectMask=0x01000000;p.slots[4].effectMask=0x02000000;
  const q=projectFieldRecovery(area,stock,p,0,random());
  expect(q.quote.amount).toBe(28);expect(q.party.slots.map(a=>a.hp)).toEqual([48,48,48,48,48]);
  expect(quoteFieldRecovery(area,stock,p,4,random()).kind).toBe('resisted');
 });
 it('rejects hidden-only recovery, missing stock and invalid dormant reference without publication',()=>{
  const p=makeParty(),r=random();p.slots[4].hp=p.slots[0].hp=100;
  const before=structuredClone(p);
  expect(quoteFieldRecovery(area,stock,p,4,r).kind).toBe('full');
  expect(()=>projectFieldRecovery(area,stock,p,4,r)).toThrow();
  expect(quoteFieldRecovery(area,[],p,0,r).kind).toBe('missing');
  expect(()=>projectFieldRecovery(area,stock,p,2,r)).toThrow();
  expect(p).toEqual(before);expect(r.cursor).toBe(0);
 });
 it('handles a solo zero-HP leader and preserves original dormant slots without extra draws',()=>{
  const p=makeParty();p.count=0;p.slots[4].hp=0;
  const q=projectFieldRecovery(area,stock,p,4,random());
  expect(q.party.slots[4].hp).toBe(48);expect(q.quote.area?.activeChanged).toBe(1);
  expect(q.quote.area?.dormantChanged).toBe(4);
  expect(q.quote.area?.stockConsumed).toBe(1);
 });
});
