import {describe,it,expect} from 'vitest';
import {inspectSimpleDiscovery} from '../src/core/item/DiscoveryProgram.js';
import {ChapterScripts} from '../src/core/script/ChapterScripts.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import type {SceneEntry} from '../src/core/scene/SceneCatalog.js';
import type {EntityRecord} from '../src/core/scene/EntityRecords.js';
const words=(...v:number[])=>v.flatMap(n=>[n&255,n>>>8]);
const found=[181,111,178,123,197,75,168,234,164,108],full=[170,171,171,126,196,230,164,119,186,161,161,73];
const end=0x4040;
function make(fail=3402,hide=3,item=152){
 const b=new Uint8Array(512+3600),v=new DataView(b.buffer);
 b.set([77,90]);for(let i=0;i<1700;i++)v.setUint16(512+i*2,3450,true);
 // 3402 is a direct offset into chapter 8.
 b.set([...words(0,6,1),...full,36,36,...words(end)],512+3402);
 b.set([...words(0,5,1),...found,36,36,42,42,...words(0x41,300,0x33,0,item,fail,1,hide,end)],512+3450);
 v.setUint16(b.length-2,65535,true);return new ChapterScripts(b);
}
const entry=()=>{
 const records=Array.from({length:76},()=>({field00:0,field08:3} as EntityRecord));
 records[75]={...records[75],field08:7,field06:0,field14:33640,field16:1256};
 return {headerOffset:58358,headerByte14:2,entities:{records,prefixValues:Array(76).fill(100)}} as SceneEntry;
};
const items={count:600,definition:(id:number)=>({name:id===152?'鐵刷子':'different',kind:'definition'})} as ItemCatalog;
describe('Read-only original discovery program recognizer',()=>{
 it('recognizes only the actual dialogue, counted transfer, hide and failure pattern',()=>{
   const result=inspectSimpleDiscovery(entry(),75,new Map([[8,make()]]),items);
   expect(result?.itemId).toBe(152);expect(result?.reference).toBe(872);
   expect(result?.chapter).toBe(8);expect(result?.positionOffset).toBe(100);
   expect(result?.waitTicks).toBe(300);expect(result?.failureOffset).toBe(3402);
 });
 it('rejects another item name, hidden state or different success/failure branches',()=>{
   expect(inspectSimpleDiscovery(entry(),75,new Map([[8,make(3402,3,153)]]),items)).toBe(undefined);
   expect(inspectSimpleDiscovery(entry(),75,new Map([[8,make(3402,2)]]),items)).toBe(undefined);
   expect(inspectSimpleDiscovery(entry(),75,new Map([[8,make(100,3)]]),items)).toBe(undefined);
   const e=entry();e.entities.records[75].field08=3;
   expect(inspectSimpleDiscovery(e,75,new Map([[8,make()]]),items)).toBe(undefined);
 });
});
