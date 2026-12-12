import {originalPdaMapMarker,originalPdaMapCenter} from '../src/core/graphics/OriginalJournalUi.js';
import {originalSystemLayout} from '../src/core/graphics/OriginalSystemUi.js';
import {describe,it,expect} from 'vitest';
import {OriginalRecordCatalog,originalRecordWindow,originalPdaMapOffset,originalPdaMapCrop,originalPdaMapHit,decodeOriginalPdaMap} from '../src/core/graphics/OriginalJournalUi.js';
import {originalJournalLayout} from '../src/core/graphics/OriginalPdaUi.js';
describe('Original journal resource boundaries',()=>{
 it('preserves directory alias and row order, rejecting interior text pointers',()=>{
  const bytes=new Uint8Array(52),v=new DataView(bytes.buffer);
  bytes.set([68,79,77,79],4);v.setUint32(12,20,true);v.setUint32(16,40,true);
  [32,36,32].forEach((n,i)=>v.setUint32(20+i*4,n,true));
  bytes.set([32,32,36,36,0xa4,0x40,36,36],32);
  const c=new OriginalRecordCatalog(bytes);
  expect(c.count).toBe(3);expect(c.record(0).text).toBe('  ');expect(c.record(1).text).toBe('一');expect(c.record(2).offset).toBe(32);
  c.record(1).raw[0]=0;expect(c.record(1).raw).toEqual([164,64]);
  v.setUint32(28,33,true);expect(()=>new OriginalRecordCatalog(bytes)).toThrow();
 });
 it('clips seven visible original rows without sorting, dropping blanks or grouping continuation IDs',()=>{
  const ids=[128,127,4,9,2,63,141,1,145];
  expect(originalRecordWindow(ids,-5).rows.map(r=>r.id)).toEqual(ids.slice(0,7));
  const w=originalRecordWindow(ids,99);expect(w.offset).toBe(2);expect(w.rows.map(r=>r.id)).toEqual(ids.slice(2));
  expect(w.rows[6].rect).toEqual({x:51,y:138,width:208,height:16});
  expect(originalRecordWindow([],12)).toEqual({offset:0,last:0,rows:[]});
 });
 it('clamps the crop to the exact native 384 by 272 pan range',()=>{
  const image={width:704,height:472,indices:Uint8Array.from({length:704*472},(_,i)=>i%251),palette6:new Uint8Array(768)};
  expect(originalPdaMapOffset(800,-1)).toEqual({x:384,y:0});
  const crop=originalPdaMapCrop(image,999,999);
  expect(crop.length).toBe(64000);
  expect(crop[0]).toBe(image.indices[272*704+384]);expect(crop[63999]).toBe(image.indices.at(-1));
  expect(()=>decodeOriginalPdaMap(new Uint8Array(897))).toThrow();
 });
 it('preserves inclusive first-match ordering and the distinct native map background',()=>{
  const regions=[{index:0,left:1,right:3,top:2,bottom:4,itemId:60},{index:1,left:3,right:7,top:4,bottom:8,itemId:61}];
  expect(originalPdaMapHit(regions,3,4)?.index).toBe(0);expect(originalPdaMapHit(regions,7,8)?.index).toBe(1);expect(originalPdaMapHit(regions,0,0)).toBe(undefined);
  const tables={toolbar:Array.from({length:8},(_,i)=>({frame:36+i,x:35+i*24,y:14})),statFrames:[],digitBases:[]};
  const r=originalJournalLayout('records',tables,5,[127,128]);
  expect(r.toolbar[5].rect.y).toBe(11);expect(r.rows.length).toBe(2);expect(r.glyphs[0].frame).toBe(50);
  const m=originalJournalLayout('map',tables,5,[],0,384,272);
  expect(m.toolbar[6].rect.y).toBe(11);expect(m.glyphs[0].frame).toBe(2);expect(m.map).toEqual({x:384,y:272});
 });
});

describe('Original PDA system and position',()=>{
 it('uses the native area selector, not an overlapping region index',()=>{
  const anchors=[{x:275,y:232},{x:498,y:110}];
  expect(originalPdaMapMarker(anchors,0,64,96)).toEqual({selector:0,anchor:{x:275,y:232},x:194,y:121});
  expect(originalPdaMapCenter(anchors[0])).toEqual({x:115,y:135});
  expect(originalPdaMapCenter({x:703,y:471})).toEqual({x:384,y:272});
  expect(originalPdaMapMarker(anchors,-1,0,0)).toBe(undefined);
  expect(originalPdaMapMarker(anchors,2,0,0)).toBe(undefined);
 });
 it('keeps six native system cells and uses separate disabled audio frames',()=>{
  const tables={toolbar:Array.from({length:8},(_,i)=>({frame:36+i,x:35+i*24,y:14})),statFrames:[],digitBases:[]};
  const q=originalSystemLayout(tables,500,{effectsEnabled:false,musicEnabled:true,settings:false});
  expect(q.toolbar[7].rect.y).toBe(11);
  expect(q.system?.controls.map(c=>c.command)).toEqual(['load','effects','music','save','settings','exit']);
  expect(q.glyphs.slice(-6).map(g=>g.frame)).toEqual([25,31,32,27,35,37]);
  expect(q.system?.controls[5].rect).toEqual({x:206,y:96,width:78,height:62});
  const p=originalSystemLayout(tables,500,{effectsEnabled:true,musicEnabled:false,settings:false});
  expect(p.glyphs.slice(-6).map(g=>g.frame)).toEqual([25,29,34,27,35,37]);
  const settings=originalSystemLayout(tables,500,{effectsEnabled:true,musicEnabled:true,settings:true});
  expect(settings.glyphs.some(g=>g.bank==='menu2'&&g.frame===25)).toBe(false);
 });
});
