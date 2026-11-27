import {describe,it,expect} from 'vitest';
import {exchangeInventory,INVENTORY_LIMIT} from '../src/core/item/InventoryExchange.js';
import {equipmentCandidates,projectEquipmentExchange} from '../src/core/item/EquipmentExchange.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
const items={definition(id:number){
 const fields=Array(13).fill(0);
 if(id===152){fields[3]=0x1006;fields[6]=1;}
 else if(id===200){fields[3]=0x800|2;fields[7]=2;}
 else if(id===153){fields[3]=0x1001;fields[6]=3;}
 else if(id!==6)throw new Error('Unknown test item');
 return {fields,name:id===152?'鐵刷子':''};
}} as ItemCatalog;
describe('Shared original inventory exchange',()=>{
 it('uses the first matching slot and does not merge other original duplicates',()=>{
   const bag=[{id:152,count:2},{id:152,count:1},{id:200,count:1}];
   expect(exchangeInventory(bag,152,200)).toEqual([{id:152,count:1},{id:152,count:1},{id:200,count:2}]);
   expect(bag).toEqual([{id:152,count:2},{id:152,count:1},{id:200,count:1}]);
 });
 it('uses empty aliases and missing source without side effects',()=>{
   const bag=[{id:152,count:1}];
   expect(exchangeInventory(bag,152,6)).toEqual([]);
   expect(exchangeInventory([],6,152)).toEqual(bag);
   expect(exchangeInventory(bag,200,152)).toBe(undefined);
   expect(exchangeInventory(bag,152,152)).toEqual(bag);
 });
 it('keeps the original first zero-count slot behavior and caps at 99',()=>{
   expect(exchangeInventory([{id:152,count:0}],152,6)).toEqual([]);
   expect(exchangeInventory([{id:152,count:99}],0,152)).toEqual([{id:152,count:99}]);
 });
 it('rejects invalid IDs and a full bounded Web inventory without altering input',()=>{
   expect(()=>exchangeInventory([],65535,152)).toThrow();
   const full=Array.from({length:INVENTORY_LIMIT},(_,i)=>({id:1000+i,count:1}));
   expect(()=>exchangeInventory(full,0,152)).toThrow();
   expect(full.length).toBe(INVENTORY_LIMIT);
   expect(exchangeInventory(full,1000,152)?.length).toBe(INVENTORY_LIMIT);
 });
});
describe('Original equipment filter and exchange',()=>{
 it('requires both character compatibility and equipment category',()=>{
   const bag=[{id:152,count:1},{id:153,count:1},{id:200,count:1}];
   expect(equipmentCandidates(items,bag,2,0)).toEqual([152,6]);
   expect(equipmentCandidates(items,bag,2,1)).toEqual([200,6]);
   expect(equipmentCandidates(items,bag,1,0)).toEqual([153,6]);
   expect(equipmentCandidates(items,bag,2,2)).toEqual([6]);
   expect(()=>equipmentCandidates(items,bag,2,4)).toThrow();
 });
 it('previews then exchanges one item and recalculates from original base',()=>{
   const bag=[{id:152,count:1}],equipment=[6,6,6,6];
   const result=projectEquipmentExchange(items,bag,[6,4,20],equipment,2,0,152);
   expect(result.before.stats).toEqual([6,4,20]);expect(result.after.stats).toEqual([7,4,20]);
   expect(result.equipment).toEqual([152,6,6,6]);expect(result.inventory).toEqual([]);
   expect(bag).toEqual([{id:152,count:1}]);expect(equipment).toEqual([6,6,6,6]);
   const removed=projectEquipmentExchange(items,result.inventory,[6,4,20],result.equipment,2,0,6);
   expect(removed.after.stats).toEqual([6,4,20]);expect(removed.inventory).toEqual(bag);
   expect(removed.equipment).toEqual(equipment);
 });
 it('exchanges equipped item back into the bag on a valid replacement',()=>{
   const result=projectEquipmentExchange(items,[{id:153,count:1}],[6,4,20],[152,6,6,6],1,0,153);
   expect(result.inventory).toEqual([{id:152,count:1}]);
   expect(result.equipment).toEqual([153,6,6,6]);expect(result.after.stats).toEqual([9,4,20]);
 });
 it('rejects missing items, wrong slots, incompatible members',()=>{
   expect(()=>projectEquipmentExchange(items,[],[6,4,20],[6,6,6,6],2,0,152)).toThrow();
   expect(()=>projectEquipmentExchange(items,[{id:152,count:1}],[6,4,20],[6,6,6,6],2,1,152)).toThrow();
   expect(()=>projectEquipmentExchange(items,[{id:152,count:1}],[6,4,20],[6,6,6,6],1,0,152)).toThrow();
 });
});
