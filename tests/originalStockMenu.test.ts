import {describe,it,expect} from 'vitest';
import {originalStockTab,groupOriginalStockRows,initialStockMenuCache,advanceOriginalStockMenu,projectOriginalStockMenu,normalizeStockCache,originalStockConfirmReason,originalStockTargetEligible,originalPanelIndex,originalStockMenuGlyphs,originalStockRowAt,type StockMenuEntry} from '../src/core/battle/OriginalStockMenu.js';
const entry=(id:number,itemFlags=0x40):StockMenuEntry=>({id,name:'test',rawName:[],description:'',itemFlags,actionId:1,actionFlags:0xa0000005,mpCost:5,targets:['E0']});
describe('Original stock menu registers',()=>{
 it('31370 classifies with bit80 before bit40 and excludes only the remaining three bits',()=>{
   expect([0x80,0x40,0xc0,0x4080,0x4040,0x2000,0x100,0x8000,0,0x1001].map(originalStockTab)).toEqual([0,1,0,0,1,undefined,undefined,undefined,2,2]);
   const g=groupOriginalStockRows([entry(8),entry(6),entry(10,0x80),entry(8),entry(11,0x100),entry(12,0),entry(0),entry(13)]);
   expect(g.map(a=>a.map(x=>x.id))).toEqual([[10],[8,8],[12]]);
 });
 it('keeps a sentinel inside the original fifty DWORD category partition',()=>{
   expect(groupOriginalStockRows(Array.from({length:49},(_,i)=>entry(100+i)))[1].length).toBe(49);
   expect(()=>groupOriginalStockRows(Array.from({length:50},(_,i)=>entry(100+i)))).toThrow();
 });
 it('scrolls a single DWORD at the last visible row and remembers each tab cursor',()=>{
   const g=groupOriginalStockRows([...Array.from({length:9},(_,i)=>entry(100+i)),entry(12,0x80)]);
   let q=initialStockMenuCache(1);
   for(let i=0;i<8;i++)q=advanceOriginalStockMenu(q,g,{kind:'down'});
   expect(q.cursors[1]).toEqual({offsetBytes:12,row:5});
   expect(projectOriginalStockMenu('P2',true,q,g).rows.map(x=>x?.id)).toEqual([103,104,105,106,107,108]);
   const end=advanceOriginalStockMenu(q,g,{kind:'down'});expect(end).toEqual(q);
   q=advanceOriginalStockMenu(q,g,{kind:'tab',tab:0});q=advanceOriginalStockMenu(q,g,{kind:'row',row:3});
   q=advanceOriginalStockMenu(q,g,{kind:'tab',tab:1});expect(q.cursors[1]).toEqual({offsetBytes:12,row:5});
   for(let i=0;i<6;i++)q=advanceOriginalStockMenu(q,g,{kind:'up'});
   expect(q.cursors[1]).toEqual({offsetBytes:8,row:0});
   expect(q.cursors[0]).toEqual({offsetBytes:0,row:3});
 });
 it('bounds a stale bag cursor after an actual inventory removal',()=>{
   const q=initialStockMenuCache(0);q.cursors[0]={offsetBytes:12,row:5};
   const g=groupOriginalStockRows(Array.from({length:7},(_,i)=>entry(100+i,0x80)));
   expect(normalizeStockCache(q,g).cursors[0]).toEqual({offsetBytes:4,row:5});
   const empty=projectOriginalStockMenu('P0',false,q,[[],[],[]]);
   expect(empty.rows).toEqual([null,null,null,null,null,null]);expect(empty.canDown).toBe(false);
   expect(q.cursors[0].offsetBytes).toBe(12);
 });
 it('uses original low-word MP cost and battle enabled bit for confirmation',()=>{
   expect(originalStockConfirmReason(0xa000000a,10)).toBe(undefined);
   expect(originalStockConfirmReason(0xa000000a,9)).toBe('mp-insufficient');
   expect(originalStockConfirmReason(0x20000000,99)).toBe('battle-disabled');
 });
 it('32BEF uses active, hidden/type, defeat/revival and living self gates',()=>{
   const a={key:'P2',flags:0x80000000,entityType:0};
   expect(originalStockTargetEligible('P2',a,0x80000000)).toBe(false);
   expect(originalStockTargetEligible('P2',a,0xa0000000)).toBe(true);
   expect(originalStockTargetEligible('P0',{...a,flags:0x80000004},0x80000000)).toBe(false);
   expect(originalStockTargetEligible('P0',{...a,flags:0x80000004},0x80100000)).toBe(true);
   for(const target of [{...a,flags:0},{...a,flags:0x80080004},{...a,entityType:3}])
     expect(originalStockTargetEligible('P0',target,0xffffffff)).toBe(false);
 });
 it('computes palette-space SUB and unsigned clamp, not RGB opacity',()=>{
   const p=new Uint8Array(768);p.set([63,63,63],3);
   expect(originalPanelIndex(0,p,127)).toBe(127);
   expect(originalPanelIndex(1,p,127)).toBe(120);
   expect(originalPanelIndex(1,p,2)).toBe(2);
 });
 it('projects fixed panel, tabs, digits, cursor and original row picking',()=>{
   const g=groupOriginalStockRows([entry(8)]),v=projectOriginalStockMenu('P2',true,initialStockMenuCache(1),g,19);
   const glyphs=originalStockMenuGlyphs(v,{tabs:[221,223,225],colors:[159,95,127],skillTab:1,itemTab:1});
   expect(glyphs.slice(0,3)).toEqual([{frameIndex:296,x:96,y:44},{frameIndex:297,x:104,y:44},{frameIndex:297,x:112,y:44}]);
   expect(glyphs.some(g=>g.frameIndex===61&&g.x===184&&g.y===48)).toBe(true);
   expect(glyphs.at(-1)).toEqual({frameIndex:47,x:96,y:63,foreground:true});
   expect(originalStockRowAt(104,68)).toBe(0);expect(originalStockRowAt(208,163)).toBe(5);expect(originalStockRowAt(209,68)).toBe(undefined);
 });
});
