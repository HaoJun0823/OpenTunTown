import {describe,it,expect} from 'vitest';
import {normalizeCombinationSelection,chooseCombinationMaterial,previewCombination} from '../src/core/graphics/OriginalCombinationUi.js';
import {originalPdaLayout} from '../src/core/graphics/OriginalPdaUi.js';
import type {EquipmentUiTables} from '../src/core/graphics/OriginalEquipmentUi.js';
const bag=[{id:450,count:3},{id:451,count:2},{id:452,count:1},{id:331,count:99}];
const material=(id:number)=>id>=450&&id<=452;
describe('Original combination view selection',()=>{
 it('selects only real material stacks, keeps selections read-only and permits two copies',()=>{
  expect(chooseCombinationMaterial(bag,{},331,material)).toEqual({});
  const a=chooseCombinationMaterial(bag,{},450,material);
  expect(a).toEqual({first:450});
  expect(chooseCombinationMaterial(bag,a,450,material)).toEqual({first:450,second:450});
  expect(chooseCombinationMaterial(bag,{first:452},452,material)).toEqual({first:452});
  expect(chooseCombinationMaterial(bag,{first:450,second:451},452,material)).toEqual({first:452});
  expect(bag.map(x=>x.count)).toEqual([3,2,1,99]);
 });
 it('clears stale selections after a real inventory exchange',()=>{
  expect(normalizeCombinationSelection([{id:450,count:1}],{first:450,second:450},material)).toEqual({first:450});
  expect(normalizeCombinationSelection([],{first:450,second:451},material)).toEqual({});
 });
 it('uses the original match owner for the result and level gate',()=>{
  const recipe={offset:20,first:450,second:452,result:161,firstName:'a',secondName:'b',resultName:'c',requiredLevel:2,selectable:true};
  const match=(a:number,b:number)=>a===450&&b===452?recipe:undefined;
  expect(previewCombination({first:450},1,match).kind).toBe('incomplete');
  expect(previewCombination({first:450,second:451},1,match).kind).toBe('unmatched');
  expect(previewCombination({first:450,second:452},1,match)).toEqual({kind:'level',recipe});
  expect(previewCombination({first:450,second:452},2,match)).toEqual({kind:'ready',recipe});
 });
 it('projects original left and right panel and seven rows per page',()=>{
  const t:EquipmentUiTables={statFrames:[167,167,167],digitBases:[180,180,180],toolbar:Array.from({length:8},(_,i)=>({frame:36+i,x:30+25*i,y:14}))};
  const q=originalPdaLayout('combination',9,1,t,500,0);
  expect(q.rows.map(r=>r.index)).toEqual([7,8]);
  expect(q.rows[0].rect).toEqual({x:48,y:41,width:101,height:16});
  expect(q.glyphs.some(g=>g.bank==='menu2'&&g.frame===7&&g.x===169&&g.y===36)).toBe(true);
  expect(q.toolbar[4].rect.y).toBe(11);
 });
});
