import {describe,it,expect} from 'vitest';
import {OriginalInterludeSession,type OriginalInterludeContext,type OriginalInterludeFrame} from '../src/core/battle/OriginalInterludeSession.js';
import {ChapterScripts} from '../src/core/script/ChapterScripts.js';
import {createScriptState,type ChnaWorldService} from '../src/core/script/ScriptVM.js';
const END=0x4040;
function chapter(blocks:number[][]){
 const bytes=new Uint8Array(512+3400+2*blocks.flat().length+2),v=new DataView(bytes.buffer);
 v.setUint16(0,0x5a4d,true);
 for(let i=0;i<1700;i++)v.setUint16(512+i*2,3400,true);
 let p=3400;
 blocks.forEach((b,i)=>{v.setUint16(512+i*2,p,true);for(const w of b){v.setUint16(512+p,w,true);p+=2;}});
 v.setUint16(512+p,65535,true);return new ChapterScripts(bytes);
}
function frame(flags=[0x80000000,0x80000000,0x80000000]):OriginalInterludeFrame{
 return {rows:flags.map((f,slot)=>({slot,flags:f})),registers:{modeByte:0x91,currentOffset:24,secondary:0x12345678}};
}
function context(blocks:number[][],owner:Partial<ChnaWorldService>={}):OriginalInterludeContext{
 return {chapters:new Map([[1,chapter(blocks)]]),sceneChapter:1,activeChapter:1,
  script:createScriptState(),random:{stream:new Uint8Array(8192),cursor:0},
  service:{sceneId:4,command:()=>undefined,frame:()=>{throw Error('unexpected field frame')},cameraValue:()=>0,...owner}};
}
describe('Original 30285/30305 cooperative interlude owner',()=>{
 it('holds counter on a busy slot, preserves prefix writes, then enters and restores the exact native register widths',()=>{
   const s=new OriginalInterludeSession({counter:3,reference:0}),c=context([[END]]);
   const initial=frame([0x80000000,0x80200000,0x80000000]);
   let q=s.outerBoundary(initial,0,c);expect(q.kind).toBe('countdown');expect(s.state.counter).toBe(2);
   q=s.outerBoundary(initial,0,c);expect(q.kind).toBe('deferred');expect(q.marked).toEqual([0]);
   expect(q.rows.map(r=>r.flags)).toEqual([0x84000000,0x80200000,0x80000000]);
   expect(q.registers).toEqual(initial.registers);expect(s.suspended).toBe(false);
   q=s.outerBoundary({rows:q.rows.map((r,i)=>i===1?{...r,flags:0x80000000}:r),registers:q.registers},0,c);
   expect(q.kind).toBe('script-required');expect(q.registers).toEqual({modeByte:0x93,currentOffset:8,secondary:0x12345678});
   expect(q.marked).toEqual([0,1,2]);expect(s.state.counter).toBe(2);
   expect(()=>s.outerBoundary(q,0,c)).toThrow();expect(()=>s.finish(q)).toThrow();
   expect(s.run().kind).toBe('end');
   const end=s.finish({rows:q.rows.map((r,i)=>i===2?{...r,flags:0x04000000}:r),
      registers:{modeByte:0xff,currentOffset:44,secondary:999}});
   expect(end.registers).toEqual({modeByte:0xfd,currentOffset:24,secondary:0x12345678});
   expect(end.rows.map(r=>r.flags)).toEqual([0x80000000,0x80000000,0x04000000]);
   expect(end.state).toEqual({counter:0,reference:0});expect(s.suspended).toBe(false);
   expect(()=>s.finish(q)).toThrow();expect(initial.rows[0].flags).toBe(0x80000000);
 });
 it('uses the inherited EBX bit without examining the scan row bit',()=>{
   const s=new OriginalInterludeSession({counter:2,reference:0}),f=frame([0x80200000,0x80080000]);
   const q=s.outerBoundary(f,0x80000,context([[END]]));
   expect(q.kind).toBe('script-required');expect(q.marked).toEqual([]);expect(q.rows).toEqual(f.rows);
 });
 it('shares live flags, variables and RNG across a suspended 5C without consuming any outer count',()=>{
   const s=new OriginalInterludeSession({counter:2,reference:0});
   let calls=0;
   const c=context([[0x0b,5,1,0x5c,0x0c,6,1,0x0b,8,1,END],[0x0b,9,1,END]],{
     battleAction:()=> 'frame-required',
     resumeBattleAction:(req,script,rng)=>{
       calls++;expect(req).toBe('frame-required');expect(script.flags).toEqual([5]);expect(rng).toBe(0);
       return {kind:'advanced',flags:[5,6],variables:[7,...Array(14).fill(0)],randomCursor:4};
     }
   });
   const q=s.outerBoundary(frame(),0,c);
   expect(s.run().kind).toBe('battle-action');expect(s.run().kind).toBe('battle-action');expect(calls).toBe(0);
   expect(s.state.counter).toBe(2);expect(()=>s.finish(q)).toThrow();
   expect(s.advance().kind).toBe('end');expect(calls).toBe(1);expect(s.state.counter).toBe(2);
   const prepared=s.previewFinish(q);
   expect(s.suspended).toBe(true);expect(s.state.counter).toBe(2);expect(s.event?.kind).toBe('end');
   expect(s.previewFinish(q)).toEqual(prepared);
   const end=s.finish(q);expect(end).toEqual(prepared);expect(end.script.flags).toEqual([5,6,9]);expect(end.script.variables[0]).toBe(7);
   expect(end.randomCursor).toBe(4);expect(c.script.flags).toEqual([]);
 });
 it('rejects invalid frame results without consuming the callback cursor or publishing any script result',()=>{
   const s=new OriginalInterludeSession({counter:2,reference:0});
   let good=false;
   const c=context([[0x5c,0x0b,9,1,END]],{battleAction:()=> 'frame-required',
     resumeBattleAction:()=>({kind:'advanced',flags:good?[2]:[1600],variables:Array(15).fill(0),randomCursor:4})});
   const q=s.outerBoundary(frame(),0,c);s.run();
   expect(()=>s.advance()).toThrow();expect(s.event?.kind).toBe('battle-action');expect(s.scriptSnapshot?.flags).toEqual([]);
   expect(s.randomCursor).toBe(0);expect(()=>s.finish(q)).toThrow();
   good=true;expect(s.advance().kind).toBe('end');expect(s.finish(q).script.flags).toEqual([2,9]);
 });
 it('fails closed on unowned frames, battle recursion and nonreturning escapes',()=>{
   for(const block of [[0x5c,END],[0x1f,1,0,END],[0x6e,END]]){
     const s=new OriginalInterludeSession({counter:2,reference:0});
     const q=s.outerBoundary(frame(),0,context([block]));
     expect(s.run().kind).toBe('stopped');expect(()=>s.finish(q)).toThrow();expect(s.state.counter).toBe(2);
   }
 });
 it('preserves unprojected saved dwords without assigning invented register values',()=>{
   const s=new OriginalInterludeSession({counter:2,reference:0}),f=frame();
   const q=s.outerBoundary({...f,registers:{modeByte:1,currentOffset:null,secondary:null}},0,context([[END]]));
   expect(q.registers).toEqual({modeByte:3,currentOffset:8,secondary:null});
   expect(s.run().kind).toBe('end');
   expect(s.finish(q).registers).toEqual({modeByte:1,currentOffset:null,secondary:null});
 });
 it('does not accept sparse native scan banks or out-of-range control registers',()=>{
   const s=new OriginalInterludeSession({counter:2,reference:0}),c=context([[END]]),f=frame();
   expect(()=>s.outerBoundary({...f,rows:[{slot:1,flags:0}]},0,c)).toThrow();
   expect(()=>s.outerBoundary({...f,registers:{...f.registers,modeByte:256}},0,c)).toThrow();
   expect(s.suspended).toBe(false);expect(s.state.counter).toBe(2);
 });
});
