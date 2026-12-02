import {describe,it,expect} from 'vitest';
import {PdaDevelopmentCatalog,newDevelopment,type DevelopmentProduct} from '../src/core/item/PdaDevelopment.js';
import {ContinuousCampaign,type CampaignResources} from '../src/compat/campaign/save/ContinuousCampaign.js';
const catalog=()=>{
 const rows:DevelopmentProduct[]=[
  {row:0,group:0,stage:1,id:151,name:'Umbrella',priceRaw:100,price:100,materials:[]},
  {row:2,group:0,stage:1,id:331,name:'Bandage',priceRaw:0x80c8,price:200,materials:[]},
  {row:18,group:1,stage:1,id:269,name:'Battery',priceRaw:0x800a,price:10,materials:[{id:501,count:2}]}
 ];
 // Test only the numeric transaction. Real LE decoding and every row
 // are separately exercised by verify-pda-development.mjs.
 return Object.assign(Object.create(PdaDevelopmentCatalog.prototype),{
   costs:Array.from({length:12},()=>[1,3,20,35,85,105]),rows
 }) as PdaDevelopmentCatalog;
};
const unlocked=()=>{
 const dev=catalog(),state=newDevelopment();state.groups[0].stage=1;state.groups[1].stage=1;
 return {dev,state};
};
describe('Original production history and repeat fees',()=>{
 it('charges the first bandage fee once, then repeats free',()=>{
  const {dev,state}=unlocked(),r=dev.manufacture(state,[],200,2,41);
  expect(r.money).toBe(0);expect(r.totalPrice).toBe(200);expect(r.inventory).toEqual([{id:331,count:41}]);
  expect(r.development.produced).toEqual([2]);expect(r.development.repeats).toEqual([{row:2,count:40}]);
  expect(state.produced).toEqual([]);expect(state.repeats).toBe(undefined);
 });
 it('permits lifetime repeat production beyond a full stack after consumption',()=>{
  const {dev,state}=unlocked(),first=dev.manufacture(state,[],200,2,99);
  const next=dev.manufacture(first.development,[{id:331,count:29}],0,2,20);
  expect(next.inventory).toEqual([{id:331,count:49}]);expect(next.money).toBe(0);
  expect(next.development.repeats).toEqual([{row:2,count:118}]);
  expect(()=>dev.manufacture(next.development,next.inventory,0,2,51)).toThrow();
  expect(first.development.repeats).toEqual([{row:2,count:98}]);
  expect(()=>dev.validate({...next.development,repeats:[{row:2,count:0x100000000}]})).toThrow();
 });
 it('charges repeat products without price bit15 each time',()=>{
  const {dev,state}=unlocked(),r=dev.manufacture(state,[],300,0,3);
  expect(r.money).toBe(0);expect(r.totalPrice).toBe(300);expect(r.inventory).toEqual([{id:151,count:3}]);
  expect(r.development.repeats).toEqual([{row:0,count:2}]);
 });
 it('consumes first materials but not repeat materials',()=>{
  const {dev,state}=unlocked(),bag=[{id:501,count:2}],r=dev.manufacture(state,bag,10,18,2);
  expect(r.money).toBe(0);expect(r.inventory).toEqual([{id:269,count:2}]);expect(bag).toEqual([{id:501,count:2}]);
  expect(dev.quote(r.development,18).materials).toEqual([]);expect(dev.quote(r.development,18).price).toBe(0);
 });
 it('rejects whole batches on inventory cap, lack of money or material',()=>{
  const {dev,state}=unlocked(),r=dev.manufacture(state,[],200,2,98),before=structuredClone(r);
  expect(()=>dev.manufacture(r.development,r.inventory,0,2,2)).toThrow();expect(r).toEqual(before);
  expect(()=>dev.manufacture(state,[],299,0,3)).toThrow();
  expect(()=>dev.manufacture(state,[{id:501,count:1}],10,18,2)).toThrow();
  expect(state.produced).toEqual([]);
 });
 it('rejects malformed histories and invalid quantities',()=>{
  const {dev,state}=unlocked();
  expect(()=>dev.manufacture(state,[],200,2,0)).toThrow();
  expect(()=>dev.manufacture(state,[],200,2,100)).toThrow();
  expect(()=>dev.validate({...state,repeats:[{row:2,count:1}]})).toThrow();
  expect(()=>dev.validate({...state,produced:[2],repeats:[{row:2,count:0}]})).toThrow();
  expect(()=>dev.validate({...state,produced:[2],repeats:[{row:2,count:1},{row:2,count:1}]})).toThrow();
 });
 it('rejects completed victory journal without matching resources or exact format',()=>{
  expect(()=>ContinuousCampaign.restoreBattleTwoVictory('{}',{} as CampaignResources)).toThrow();
  const res={battleCatalog:{},randomStream:new Uint8Array(4)} as CampaignResources;
  expect(()=>ContinuousCampaign.restoreBattleTwoVictory('{"format":"OpenTunTown-battle2-victory","version":2}',res)).toThrow();
 });
});
