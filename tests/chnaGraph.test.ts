import {describe,it,expect} from 'vitest';
import {ChapterScripts,inspectScript} from '../src/core/script/ChapterScripts.js';
import {CHNA_HANDLERS} from '../src/core/script/ChnaOpcodes.js';
import {scanChna} from '../src/core/script/ChnaGraph.js';
import {ScriptVM,createScriptState} from '../src/core/script/ScriptVM.js';
import {originalHorizontalFacing,originalHorizontalFacingX} from '../src/core/scene/OriginalHorizontalFacing.js';
const END=0x4040,origin=3400;
function chapter(blocks:number[][]){
 const b=new Uint8Array(512+3400+blocks.reduce((s,x)=>s+2*x.length,0)+2),v=new DataView(b.buffer);
 v.setUint16(0,0x5a4d,true);
 for(let i=0;i<1700;i++)v.setUint16(512+2*i,origin,true);
 let p=origin;
 blocks.forEach((block,i)=>{v.setUint16(512+2*i,p,true);for(const w of block){v.setUint16(512+p,w,true);p+=2;}});
 v.setUint16(512+p,65535,true);return new ChapterScripts(b);
}
describe('Original CHNA dispatch layout and branch graphs',()=>{
 it('records all 119 native handlers and the new fixed-width layouts',()=>{
  expect(CHNA_HANDLERS.length).toBe(119);
  const rows=[
    [0x16,3],
    [0x17,4],
    [0x22,1],
    [0x36,2],
    [0x37,0],
    [0x44,3],
    [0x45,4],
    [0x4a,1],
    [0x4b,1],
    [0x4c,1],
    [0x50,0],
    [0x51,0],
    [0x54,1],
    [0x5a,1],
    [0x5b,0],
    [0x5c,0],
    [0x5d,0],
    [0x5f,1],
    [0x60,0],
    [0x62,1],
    [0x63,2],
    [0x64,10],
    [0x65,1],
    [0x66,1],
    [0x67,0],
    [0x68,0],
    [0x69,1],
    [0x6b,0],
    [0x6d,0],
    [0x6e,0],
    [0x6f,0],
    [0x71,0],
    [0x72,1],
    [0x73,2],
    [0x74,2],
    [0x75,1],
    [0x76,2],
  ];
  for(const [op,n] of rows){
   const ch=chapter([[op,...Array(n).fill(0),END]]),i=inspectScript(ch,origin,1)[0];
   expect(i.kind).toBe('command');if(i.kind!=='command')throw new Error('wrong layout');
   expect(i.operands.length).toBe(n);expect(i.nextOffset).toBe(origin+2+2*n);
  }
 });
 it('decodes extra battle registers and optional TS word without consuming the next instruction',()=>{
  for(const words of [[0x70,3,4,8,1,END],[0x70,3,4,8,0x5354,1,END]]){
   const i=inspectScript(chapter([words]),origin,1)[0];
   expect(i.kind).toBe('command');if(i.kind!=='command')throw new Error('wrong layout');
   expect(i.operands.length).toBe(words.length-2);
   expect(i.nextOffset).toBe(origin+2*(words.length-1));
  }
 });
 it('consumes an explicit CD probe, updates the accepted count, and retains the original fallback',()=>{
  const c=chapter([[0x74,69,1,0x76,1,2,0x0b,42,1,END],[0x0b,43,1,END],[0x0b,44,1,END]]);
  const state={mode:1,currentCode:55,acceptedCode:55};
  for(const [count,flag] of [[0,43],[55,43],[69,42]]){
   const vm=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{
    sceneChapter:1,mediaState:state,cdProbe:()=>count?{kind:'toc',trackCount:count}:{kind:'no-drive'}});
   expect(vm.run().kind).toBe('end');expect(vm.snapshot.flags).toEqual([flag]);
   expect(vm.mediaSnapshot?.acceptedCode).toBe(count===69?69:55);
  }
  const noProbe=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,mediaState:state});
  expect(noProbe.run().kind).toBe('stopped');expect(noProbe.snapshot.flags).toEqual([]);
  expect(state).toEqual({mode:1,currentCode:55,acceptedCode:55});
 });
 it('includes a possible nested timed battle script edge without treating it as a result',()=>{
  const c=chapter([[0x70,600,2,9,1,END],[END],[0x0b,43,1,END]]);
  const g=scanChna(new Map([[1,c]]),{chapter:1,sceneChapter:1,offset:origin});
  expect(g.complete).toBe(true);expect(g.nodes[0].successors.map(x=>x.offset)).toEqual([origin+10,c.entryOffset(1),c.entryOffset(2)]);
  const d=chapter([[0x70,1,2,9,1,END],[END],[END]]);
  expect(scanChna(new Map([[1,d]]),{chapter:1,sceneChapter:1,offset:origin}).nodes[0].successors.length).toBe(2);
 });
 it('decodes direct glyph text through raw $$ and leaves the following word untouched',()=>{
  const ch=chapter([[0x5e,10,20,0xa4a4,0x2424,0x2a2a,END]]),i=inspectScript(ch,origin,1)[0];
  expect(i.kind).toBe('command');if(i.kind!=='command')throw new Error('wrong layout');expect(i.nextOffset).toBe(origin+10);
  expect(ch.word(i.nextOffset)).toBe(0x2a2a);
 });
 it('random selection branches to original CHNA references, not to table operand addresses',()=>{
  const c=chapter([[0x0d,3,1,2,1],[0x0b,42,1,END],[0x0b,43,1,END]]);
  const graph=scanChna(new Map([[1,c]]),{chapter:1,sceneChapter:1,offset:origin});
  expect(graph.complete).toBe(true);
  expect(graph.nodes[0].successors.map(s=>s.offset)).toEqual([c.entryOffset(1),c.entryOffset(2),c.entryOffset(1)]);
  const stream=new Uint8Array(8192),view=new DataView(stream.buffer);view.setUint32(0,4,true);
  const vm=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,random:{stream,cursor:0}});
  expect(vm.run().kind).toBe('end');expect(vm.snapshot.flags).toEqual([43]);expect(vm.randomCursor).toBe(4);
  expect(vm.randomDraws[0].remainder).toBe(1);
  const noRng=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1});
  expect(noRng.run().kind).toBe('stopped');expect(noRng.snapshot.flags).toEqual([]);
 });
 it('takes both world-time branches at exact threshold and retains explicit missing-clock failure',()=>{
  const c=chapter([[0x16,7,30,1,0x0b,42,1,END],[0x0b,43,1,END]]);
  const chapters=new Map([[1,c]]);
  for(const [hour,minute,flag] of [[7,29,42],[7,30,43],[8,0,43]]){
   const vm=new ScriptVM(chapters,{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,worldTime:{hour,minute}});
   expect(vm.run().kind).toBe('end');expect(vm.snapshot.flags).toEqual([flag]);
  }
  const vm=new ScriptVM(chapters,{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1});
  expect(vm.run().kind).toBe('stopped');
  const graph=scanChna(chapters,{chapter:1,sceneChapter:1,offset:origin});expect(graph.complete).toBe(true);
  expect(graph.nodes[0].successors.map(s=>s.offset)).toEqual([origin+8,c.entryOffset(1)]);
 });
 it('keeps active chapter distinct from scene chapter on a map GO transition',()=>{
  const c=chapter([[0x27,10,0x474f,1,END],[END]]),d=chapter([[END],[0x0b,77,1,END]]);
  const g=scanChna(new Map([[1,c],[2,d]]),{chapter:1,sceneChapter:1,offset:origin},raw=>{expect(raw).toBe(10);return 2;});
  expect(g.complete).toBe(true);expect(g.nodes[0].successors).toEqual([{chapter:2,sceneChapter:2,offset:d.entryOffset(1)}]);
  expect(scanChna(new Map([[1,c],[2,d]]),{chapter:1,sceneChapter:1,offset:origin}).complete).toBe(false);
 });
 it('follows both battle return routes and stops a nonreturning script stack reset',()=>{
  const c=chapter([[0x1f,9,1,0x6e,0xffff],[END]]);
  const g=scanChna(new Map([[1,c]]),{chapter:1,sceneChapter:1,offset:origin});
  expect(g.complete).toBe(true);expect(g.nodes[0].successors.map(s=>s.offset)).toEqual([origin+6,c.entryOffset(1)]);
  expect(g.nodes.find(n=>n.opcode===0x6e)?.successors).toEqual([]);
 });
 it('reports original scene-update service without allowing an ordinary dialogue advance to bypass it',()=>{
  const c=chapter([[0x1e,0x0b,42,1,END]]);
  const vm=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,requestWorldUpdates:true});
  const e=vm.run();expect(e).toEqual({kind:'wait',ticks:0,frame:'update',requiresWorldUpdate:true});
  expect(()=>vm.advance()).toThrow();expect(vm.run()).toBe(e);expect(vm.snapshot.flags).toEqual([]);
 });
 it('uses native clamped unsigned sprite screen-X and right-facing equality',()=>{
  expect(originalHorizontalFacingX(2,-6,24)).toBe(0);
  expect(originalHorizontalFacingX(6,-7,16)).toBe(25);
  expect(originalHorizontalFacing(25,25)).toBe(6);
  expect(originalHorizontalFacing(26,25)).toBe(4);
 });
});
