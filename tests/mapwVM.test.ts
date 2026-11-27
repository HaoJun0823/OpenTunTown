import {describe,it,expect} from 'vitest';
import {MapwArchive,MAPW_LAYOUTS,MAPW_HANDLERS} from '../src/core/scene/MapwArchive.js';
import {MapwVM,MAPW_EXECUTABLE_CONTROL_OPS,MAPW_SERVICES,type MapwState} from '../src/core/scene/MapwVM.js';
const origin=10;
/** One synthetic directory entry, no commercial resource bytes. */
function fixture(words:number[],bank:'MAPW'|'MAPWA'='MAPW'){
 const end=origin+2*words.length,b=new Uint8Array(512+end+2),v=new DataView(b.buffer);
 v.setUint16(0,0x5a4d,true);
 [end,8,end,0xffff,origin,...words,0xffff].forEach((n,i)=>v.setUint16(512+2*i,n,true));
 return new MapwArchive(b,bank);
}
function seed(id=1):MapwState{return {actor:{programId:id,pc:0,delay:3,remainingDelay:0},
 globals:{flags:[],variables:Array(15).fill(0),worldTime:{hour:6,minute:29},elapsedTime:{hours:0,minutes:29},
 mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}}};}
function next(vm:MapwVM,s:MapwState,expected:string){const r=vm.step(s);expect(r.kind).toBe(expected);return r.state;}
describe('All original MAPW dispatcher layouts',()=>{
 it('covers all 33 original handlers with mutually exclusive runtime responsibilities',()=>{
   expect(Object.keys(MAPW_LAYOUTS).length).toBe(33);
   expect(MAPW_HANDLERS.length).toBe(33);
   expect([...MAPW_EXECUTABLE_CONTROL_OPS,...Object.keys(MAPW_SERVICES).map(Number)].sort((a,b)=>a-b)).toEqual(Array.from({length:33},(_,i)=>i));
 });
 it('consumes only the words used by original variable-width handlers',()=>{
   const a=fixture([10,3,10,0x8007,2,11,0x8000,0xffff,438,0x5678,0x1234,
     11,602,9999,0x14,2,19,0xffff,0xfffc,26,4,18,12,0,0,1]);
   const s=a.scan(1);expect(s.complete).toBe(true);
   expect(s.instructions.map(i=>[i.opcode,i.operands.length])).toEqual([[10,1],[10,2],[11,5],[11,4],[19,2],[26,0],[4,0],[18,0],[12,2],[1,0]]);
 });
 it('decodes wait self edges and branch fall-through separately',()=>{
   const a=fixture([9,6,30,6,7,0,origin+16,4,1]);
   const s=a.scan(1);expect(s.complete).toBe(true);
   expect(s.instructions[0].targets).toEqual([origin,origin+6]);
   expect(s.instructions[1].targets).toEqual([origin+14,origin+16]);
 });
 it('retains the alternate-bank STOP prelude outside the actual directory',()=>{
   const b=new Uint8Array(512+16),v=new DataView(b.buffer);
   v.setUint16(0,0x5a4d,true);
   [14,8,14,0xffff,12,1,0,0xffff].forEach((n,i)=>v.setUint16(512+2*i,n,true));
   const a=new MapwArchive(b,'MAPWA');
   expect(a.ids).toEqual([5001]);expect(a.codeStart).toBe(10);
   expect(a.start(5001)).toBe(12);expect(a.scan(5001).complete).toBe(true);
 });
 it('sign-extends a negative relative cursor before fetching original code',()=>{
   // Two directory entries: ID1 starts at 16, ID2 starts at 12.
   // ID1 jumps backward to the other entry, where STOP disables ID1.
   const b=new Uint8Array(512+22),v=new DataView(b.buffer);
   v.setUint16(0,0x5a4d,true);
   [20,8,20,0xffff,16,12,1,4,8,12,0xffff].forEach((n,i)=>v.setUint16(512+2*i,n,true));
   const vm=new MapwVM(new MapwArchive(b)),s=seed();
   const a=next(vm,s,'advanced');expect(a.actor.pc).toBe(0xfffc);
   expect(next(vm,a,'stopped').actor.programId).toBe(0);
 });
 it('selects the second original behavior bank by global program ID',()=>{
   const a=fixture([1]),b=fixture([4,1],'MAPWA'),vm=new MapwVM(a,b);
   expect(b.ids).toEqual([5001]);expect(()=>b.start(1)).toThrow();
   const s=next(vm,seed(5001),'advanced');expect(s.actor.pc).toBe(2);
   expect(next(vm,s,'stopped').actor.programId).toBe(0);
   expect(new MapwVM(a).step(seed(5001)).kind).toBe('blocked');
 });
});
describe('Original MAPW common control execution',()=>{
 it('loops, stops and consumes a no-op without changing shared globals',()=>{
   const vm=new MapwVM(fixture([4,0])),s=seed();
   const a=next(vm,s,'advanced');expect(a.actor.pc).toBe(2);
   expect(next(vm,a,'advanced')).toEqual(s);
   expect(next(new MapwVM(fixture([1])),s,'stopped').actor).toEqual({...s.actor,programId:0,pc:0});
 });
 it('waits for absolute time at the same PC then advances at equality',()=>{
   const vm=new MapwVM(fixture([9,6,30,1])),s=seed();
   expect(next(vm,s,'waiting')).toEqual(s);
   s.globals.worldTime.minute=30;
   expect(next(vm,s,'advanced').actor.pc).toBe(6);
   s.globals.worldTime={hour:7,minute:0};
   expect(next(vm,s,'advanced').actor.pc).toBe(6);
 });
 it('branches by world time and by independent elapsed time',()=>{
   for(const [op,x] of [[6,6],[24,0]]){
     const vm=new MapwVM(fixture([op,x,30,origin+10,4,1])),s=seed();
     expect(next(vm,s,'advanced').actor.pc).toBe(8);
     if(op===6)s.globals.worldTime.minute=30;else s.globals.elapsedTime.minutes=30;
     expect(next(vm,s,'advanced').actor.pc).toBe(10);
   }
   const vm=new MapwVM(fixture([25,0,30,1])),s=seed();
   expect(next(vm,s,'waiting')).toEqual(s);s.globals.elapsedTime.minutes=30;
   expect(next(vm,s,'advanced').actor.pc).toBe(6);
 });
 it('uses actual flag set/clear and true-branch semantics on shared state',()=>{
   const vm=new MapwVM(fixture([14,702,2,15,702,origin+14,4,14,702,0,1])),s=seed();
   const a=next(vm,s,'advanced');expect(a.globals.flags).toEqual([702]);expect(s.globals.flags).toEqual([]);
   const b=next(vm,a,'advanced');expect(b.actor.pc).toBe(14);
   expect(next(vm,b,'advanced').globals.flags).toEqual([]);
   a.globals.flags=[];expect(next(vm,a,'advanced').actor.pc).toBe(12);
 });
 it('uses dword increment/decrement, literal word assignment and comparison',()=>{
   const vm=new MapwVM(fixture([21,4,20,4,22,4,0x4141,23,4,0x4141,origin+24,4,1])),s=seed();
   const a=next(vm,s,'advanced');expect(a.globals.variables[1]).toBe(0xffffffff);
   const b=next(vm,a,'advanced');expect(b.globals.variables[1]).toBe(0);
   const c=next(vm,b,'advanced');expect(c.globals.variables[1]).toBe(0x4141);
   expect(next(vm,c,'advanced').actor.pc).toBe(24);
   c.globals.variables[1]=0;expect(next(vm,c,'advanced').actor.pc).toBe(22);
   const bad=new MapwVM(fixture([20,2,1]));expect(bad.step(s).kind).toBe('blocked');
 });
 it('writes the raw palette parameters and honors original map bit4000',()=>{
   const vm=new MapwVM(fixture([5,97,92,162,0x1237,1])),s=seed();
   expect(next(vm,s,'advanced').globals.palette).toEqual({base:[97,92,162],target:[97,92,162],transition:55});
   s.globals.mapFlags=0x4000;
   expect(next(vm,s,'advanced').globals.palette).toEqual({base:[97,92,162],target:[128,128,128],transition:55});
 });
 it('uses absolute jumps and retains original relative PC representation',()=>{
   const vm=new MapwVM(fixture([8,origin+4,8,origin])),s=seed();
   const a=next(vm,s,'advanced');expect(a.actor.pc).toBe(4);expect(next(vm,a,'advanced')).toEqual(s);
   expect(new MapwVM(fixture([8,8])).step(s).kind).toBe('blocked');
 });
 it('blocks at every external service with unchanged PC and globals',()=>{
   for(const [op,args] of [[2,[6]],[3,[24,0]],[7,[]],[10,[3]],[11,[0x8000,8,22,3]],
     [12,[24,0]],[13,[602,22,604,22]],[16,[]],[17,[315]],[18,[]],[19,[0xffff,4]],[26,[0xffff,4]],
     [27,[23]],[28,[]],[29,[2]],[30,[]],[31,[]],[32,[24,0]]] as [number,number[]][]){
     const vm=new MapwVM(fixture([op,...args,1])),s=seed();
     const q=vm.step(s);expect(q.kind).toBe('service-required');expect(q.state).toEqual(s);
     expect(vm.tickControl(s).state).toEqual(s);
   }
 });
 it('models the original high-byte countdown without executing extra instructions',()=>{
   const vm=new MapwVM(fixture([4,1])),s=seed();
   const a=vm.tickControl(s);expect(a.kind).toBe('advanced');expect(a.state.actor.remainingDelay).toBe(3);
   let b=a.state;
   for(let i=2;i>=0;i--){const q=vm.tickControl(b);expect(q.kind).toBe('delay');expect(q.state.actor.remainingDelay).toBe(i);expect(q.state.actor.pc).toBe(2);b=q.state;}
   const q=vm.tickControl(b);expect(q.kind).toBe('stopped');expect(q.state.actor.programId).toBe(0);
 });
 it('never runs a cursor at an operand boundary or silently skips unknown data',()=>{
   const vm=new MapwVM(fixture([14,7,1,440,1])),s=seed();
   const a=next(vm,s,'advanced');expect(a.actor.pc).toBe(6);expect(vm.step(a).kind).toBe('blocked');
   s.actor.pc=2;expect(vm.step(s).kind).toBe('blocked');
   s.actor.programId=0;expect(vm.step(s).kind).toBe('inactive');
 });
});
