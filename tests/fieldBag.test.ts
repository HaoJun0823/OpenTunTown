import {describe,it,expect} from 'vitest';
import {organizeFieldBag,discardFieldBag,fieldDiscardOffer,bagSortGroup} from '../src/core/item/FieldBag.js';
import type {ItemDefinition} from '../src/core/item/ItemCatalog.js';
const flags=[0,0x400,0x1000,0x80|0x40,0x40,0x20,0,0x8000,0x100,0x2000,0x800,0x200];
const items={count:flags.length,definition(id:number):ItemDefinition{
 if(id<0||id>=flags.length)throw Error('Invalid item');
 const f=Array(13).fill(0);f[3]=flags[id];
 return {id,offset:0,name:'item'+id,description:'',rawName:[],rawDescription:[],fields:f,instructions:[],kind:id===9?'category':'definition'};
}};
describe('Native field bag stable passes',()=>{
 it('keeps native first-match priority and order within each pass',()=>{
  const bag=[1,7,3,2,11,10,4,8,5,9].map(id=>({id,count:2}));
  expect(organizeFieldBag(items,bag).map(s=>s.id)).toEqual([3,4,2,10,1,11,7,8,5,9]);
  expect(bagSortGroup(0x80|0x1000)).toBe(0);expect(bag[0].id).toBe(1);
  expect(organizeFieldBag(items,[])).toEqual([]);
 });
 it('is idempotent, keeps every real stack and does not alias the input',()=>{
  const bag=[{id:4,count:99},{id:3,count:1},{id:2,count:0}];
  const q=organizeFieldBag(items,bag);expect(organizeFieldBag(items,q)).toEqual(q);
  q[0].count=12;expect(bag[1].count).toBe(1);expect(q[2].count).toBe(0);
 });
 it('rejects protected, category, empty, invalid and missing items',()=>{
  const bag=[{id:5,count:1},{id:9,count:1},{id:3,count:0}];
  for(const id of [0,6,5,9,3,-1,12,1]){
   expect(fieldDiscardOffer(items,bag,id)).toBe(undefined);
   expect(()=>discardFieldBag(items,bag,id)).toThrow();
  }
  expect(bag).toEqual([{id:5,count:1},{id:9,count:1},{id:3,count:0}]);
 });
 it('removes exactly one from the source and applies the native post-discard sorting',()=>{
  const bag=[{id:5,count:1},{id:4,count:2},{id:3,count:1}];
  const q=discardFieldBag(items,bag,4);
  expect(q).toEqual({id:4,before:2,after:1,inventory:[{id:3,count:1},{id:4,count:1},{id:5,count:1}]});
  expect(discardFieldBag(items,q.inventory,3).inventory).toEqual([{id:4,count:1},{id:5,count:1}]);
  expect(bag[1].count).toBe(2);
 });
});
