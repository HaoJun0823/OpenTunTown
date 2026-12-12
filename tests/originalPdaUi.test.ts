import {describe,it,expect} from 'vitest';
import {originalPdaLayout,pdaPage,pdaBagCountGlyphs} from '../src/core/graphics/OriginalPdaUi.js';
import type {EquipmentUiTables} from '../src/core/graphics/OriginalEquipmentUi.js';
const tables:EquipmentUiTables={statFrames:[167,167,167],digitBases:[180,180,180],
 toolbar:Array.from({length:8},(_,i)=>({frame:36+i,x:30+25*i,y:14}))};
describe('Original resource PDA browsing geometry',()=>{
 it('uses the native interleaved two-column seven-row bag layout',()=>{
  const q=originalPdaLayout('bag',27,0,tables,520,3);
  expect(q.rows.length).toBe(14);
  expect(q.rows.slice(0,3).map(r=>r.rect)).toEqual([
    {x:53,y:42,width:103,height:16},{x:159,y:42,width:103,height:16},
    {x:53,y:58,width:103,height:16}]);
  expect(q.rows.at(-1)?.rect.y).toBe(138);
  expect(q.toolbar[0].rect.y).toBe(11);
  expect(q.glyphs.some(g=>g.bank==='menu2'&&g.frame===47&&g.x===44&&g.y===34)).toBe(true);
 });
 it('clamps all inventory pages, preserving original index order',()=>{
  expect(pdaPage(29,2,14)).toEqual({page:2,pages:3,indices:[28]});
  expect(pdaPage(1,10,14)).toEqual({page:0,pages:1,indices:[0]});
  expect(pdaPage(0,-1,7)).toEqual({page:0,pages:1,indices:[]});
 });
 it('uses two six-row research pages with source category indices',()=>{
  const q=originalPdaLayout('development',12,1,tables,520,3);
  expect(q.rows.map(r=>r.index)).toEqual([6,7,8,9,10,11]);
  expect(q.rows.map(r=>r.rect.y)).toEqual([58,74,90,106,122,138]);
  expect(q.toolbar[3].rect.y).toBe(11);
  expect(q.glyphs.some(g=>g.bank==='menu2'&&g.frame===0&&g.x===164&&g.y===36)).toBe(true);
 });
 it('bounds seven-row unlocked product pages, including empty results',()=>{
  const q=originalPdaLayout('manufacture',10,1,tables,520,3);
  expect(q.rows.map(r=>r.index)).toEqual([7,8,9]);
  expect(q.rows[0].rect).toEqual({x:174,y:42,width:100,height:16});
  expect(originalPdaLayout('manufacture',0,5,tables,520,0).rows).toEqual([]);
  expect(()=>pdaPage(-1,0,7)).toThrow();
 });
 it('keeps double-digit bag counts clear of the next item and scrollbar',()=>{
  const r={x:159,y:138,width:103,height:16};
  expect(pdaBagCountGlyphs(99,r)).toEqual([{bank:'menu',frame:121,x:242,y:140},{bank:'menu',frame:121,x:250,y:140}]);
  expect(pdaBagCountGlyphs(1,r)).toEqual([{bank:'menu',frame:113,x:250,y:140}]);
  expect(()=>pdaBagCountGlyphs(100,r)).toThrow();
 });
});
