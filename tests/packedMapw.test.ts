import {describe,it,expect} from 'vitest';
import {MapwArchive} from '../src/core/scene/MapwArchive.js';
import {PACKED_MAPW_HANDLERS,stepPackedMapw} from '../src/core/scene/PackedMapw.js';
import type {MapwGlobals} from '../src/core/scene/MapwVM.js';
import type {EntityRecord,EntitySection} from '../src/core/scene/EntityRecords.js';
import {createChnaPalette,applyChnaPalette} from '../src/core/scene/ChnaPalette.js';
import {ChapterScripts} from '../src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../src/core/script/ScriptVM.js';
function archive(words:number[]){
 const end=10+2*words.length,b=new Uint8Array(512+end+2),v=new DataView(b.buffer);
 v.setUint16(0,0x5a4d,true);[end,8,end,65535,10,...words,65535].forEach((n,i)=>v.setUint16(512+i*2,n,true));
 return new MapwArchive(b);
}
function globals():MapwGlobals{return {flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:1,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};}
function record():EntityRecord{return {field00:7,field02:0,signed04:0,signed05:0,field06:257,field08:0,field09:0,field10:2,field11:5,field12:1,field14:0,field16:1,field18:0,field20:0};}
function setup(words:number[]){
 const a=archive([...words,0,0,0,0]),sec:EntitySection={records:[record(),record()],prefixValues:[20,24],nextOffset:0},g=globals(),calls:{kind:string;args:number[]}[]=[];
 return {a,sec,g,calls,step:()=>stepPackedMapw(a,sec,0,g,{edit:args=>calls.push({kind:'edit',args}),transfer:args=>calls.push({kind:'transfer',args}),forceNextSweep:()=>calls.push({kind:'force',args:[]})})};
}
describe('Native off-map MAPW dispatcher',()=>{
 it('covers every native 33-entry handler with exact packed PC progression',()=>{
  expect(PACKED_MAPW_HANDLERS.length).toBe(33);
  const rows:[number[],number][]=[
   [[0],0],[[1],0],[[2,6],4],[[3,123,0],6],[[4],2],[[5,120,121,122,3],10],
   [[6,11,0,10],8],[[7],2],[[8,10],0],[[9,11,0],0],
   [[10,0x8001,2],6],[[11,0,14,7,42],10],[[12,111,1],6],
   [[13,0,7,2,7],10],[[14,42,1],6],[[15,42,10],6],
   [[16],2],[[17,42],4],[[18,12,44,0],8],[[19,65535,3],6],
   [[20,0],4],[[21,0],4],[[22,0,7],6],[[23,0,0,10],0],
   [[24,1,0,10],0],[[25,2,0],0],[[26],2],[[27,23],4],[[28],2],
   [[29,4],4],[[30],2],[[31],2],[[32,56,0],6]
  ];
  rows.forEach(([words,pc],op)=>{expect(words[0]).toBe(op);const f=setup(words),q=f.step();expect(q.opcode).toBe(op);expect(q.nextPc).toBe(pc);expect(f.sec.records[0].field20).toBe(pc);});
 });
 it('directly writes the packed anchor for 3/12/32, never invokes live collision or path services',()=>{
  for(const op of [3,12,32]){const f=setup([op,0x1234,0x5678]);f.step();expect(f.sec.prefixValues[0]).toBe(0x56781234);expect(f.calls).toEqual([]);}
 });
 it('honors native forced next pass, byte truncation, and no delay decrement',()=>{
  const f=setup([2,0x106]);f.step();expect(f.sec.records[0].field10).toBe(6);expect(f.sec.records[0].field11).toBe(5);
  expect(f.calls).toEqual([{kind:'force',args:[]}]);
 });
 it('honors shared flag, variable, absolute and elapsed time branches, and current-map palette flag',()=>{
  const a=setup([14,42,1]);a.step();expect(a.g.flags).toEqual([42]);
  const b=setup([15,42,10]);b.g.flags=[42];expect(b.step().nextPc).toBe(0);
  const c=setup([21,0]);c.step();expect(c.g.variables[0]).toBe(0xffffffff);
  const d=setup([5,1,2,3,0x105]);d.g.mapFlags=0x4000;d.step();expect(d.g.palette).toEqual({base:[1,2,3],target:[128,128,128],transition:5});
  const e=setup([9,10,0]);expect(e.step().nextPc).toBe(6);
  const f=setup([25,1,0]);expect(f.step().nextPc).toBe(6);
 });
 it('uses distinct native no-op and skip layouts, including 19 and 26',()=>{
  expect(setup([19,1]).step().nextPc).toBe(2);expect(setup([26,65535,7]).step().nextPc).toBe(2);
  const f=setup([18,3,123,0]);f.step();expect(f.sec.prefixValues[0]).toBe(20);
  expect(setup([29,4]).step().nextPc).toBe(4);
 });
 it('consumes variable-width packed record edits and invokes native transfer',()=>{
  const f=setup([11,2,65535,7,0x1234,1]);expect(f.step().nextPc).toBe(12);
  expect(f.calls).toEqual([{kind:'edit',args:[2,65535,7,0x1234,1]}]);
  const g=setup([13,0,7,2,8]);expect(g.step().nextPc).toBe(10);expect(g.calls).toEqual([{kind:'transfer',args:[0,7,2,8]}]);
 });
 it('uses original shared bank patch and rejects inactive/malformed data',()=>{
  const f=setup([3,42,0]);stepPackedMapw(f.a,f.sec,0,f.g,{edit:()=>{},transfer:()=>{},forceNextSweep:()=>{}},[{bank:'MAPW',address:10,target:999}]);expect(f.sec.prefixValues[0]).toBe(999);
  const bad=setup([99]);expect(()=>bad.step()).toThrow();
  const hidden=setup([1]);hidden.sec.records[0].field08=3;expect(()=>hidden.step()).toThrow();
 });
});
describe('Native CHNA palette buffers',()=>{
 it('executes 02..05 byte arithmetic, including overflow and original reference bounds',()=>{
   const original=createChnaPalette(Array(768).fill(30));
   const a=applyChnaPalette(original,2,[2,2,50]);expect(a.current.slice(0,5)).toEqual([30,30,0,0,30]);
   const b=applyChnaPalette(original,3,[0,1,250]);expect(b.current[0]).toBe(24);
   const c=applyChnaPalette(a,4,[2,2,40]);expect(c.current.slice(2,4)).toEqual([30,30]);
   const d=applyChnaPalette(b,5,[0,1,30]);expect(d.current[0]).toBe(30);
   expect(original.current[2]).toBe(30);expect(()=>applyChnaPalette(original,2,[767,2,1])).toThrow();
 });
 it('copies the reference for 06 and the original fade base for 58/59',()=>{
   const original=createChnaPalette(Array(768).fill(40)),dark=applyChnaPalette(original,2,[0,768,20]);
   expect(applyChnaPalette(dark,6,[]).current).toEqual(original.reference);
   const saved=applyChnaPalette(dark,0x58,[]);expect(saved.saved).toEqual(original.fadeBase);expect(saved.renderControl).toBe(128);
   const restored=applyChnaPalette(saved,0x59,[]);expect(restored.current).toEqual(original.current);expect(restored.renderControl).toBe(0);
   expect(restored.reference).toEqual(restored.fadeBase);expect(()=>applyChnaPalette(original,0x59,[])).toThrow();
 });
});
function chapter(blocks:number[][]){
 const b=new Uint8Array(512+3400+blocks.reduce((s,x)=>s+2*x.length,0)+2),v=new DataView(b.buffer);
 v.setUint16(0,0x5a4d,true);
 for(let i=0;i<1700;i++)v.setUint16(512+2*i,3400,true);
 let p=3400;blocks.forEach((block,i)=>{v.setUint16(512+2*i,p,true);for(const w of block){v.setUint16(512+p,w,true);p+=2;}});
 v.setUint16(512+p,65535,true);return new ChapterScripts(b);
}
describe('Original CHNA media conditions',()=>{
 it('executes 75 in both explicit native modes',()=>{
  const c=chapter([[0x75,1,0x0b,42,1,0x4040],[0x0b,77,1,0x4040]]);
  for(const [mode,flag] of [[0,77],[1,42]]){const vm=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,mediaState:{mode,currentCode:0,acceptedCode:0}});expect(vm.run().kind).toBe('end');expect(vm.snapshot.flags).toEqual([flag]);}
 });
 it('executes 76 equal/fallthrough and both mismatch branches using native accepted code',()=>{
  const c=chapter([[0x76,1,2,0x0b,42,1,0x4040],[0x0b,77,1,0x4040],[0x0b,88,1,0x4040]]);
  for(const [mode,currentCode,acceptedCode,flag] of [[0,0,55,42],[1,55,55,42],[1,69,55,77],[1,55,69,88]]){
   const vm=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,mediaState:{mode,currentCode,acceptedCode}});expect(vm.run().kind).toBe('end');expect(vm.snapshot.flags).toEqual([flag]);
  }
  const missing=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1});expect(missing.run().kind).toBe('stopped');
 });
});
