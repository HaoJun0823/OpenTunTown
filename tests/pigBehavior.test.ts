import {describe,it,expect} from 'vitest';
import {PigBehaviorProgram} from '../src/compat/campaign/scene/PigBehaviorProgram.js';
import {huntElapsed,huntExpired,type PigHuntRun} from '../src/compat/campaign/save/PigHuntRuntime.js';
function fixture(){
 const b=new Uint8Array(512+0x8100),v=new DataView(b.buffer);v.setUint16(0,0x5a4d,true);
 const set=(p:number,n:number)=>v.setUint16(512+p,n,true);set(2,8);
 for(const [id,start] of [[415,0x7efc],[416,0x7f0e],[424,0x7f5c],[425,0x7f3c],[426,0x7f4e]])set(8+2*(id-1),start);
 [3,28540,0,7,0].forEach((x,i)=>set(0x7efc+i*2,x));
 [12,35432,0,0].forEach((x,i)=>set(0x7f4e+i*2,x));
 [22,20,1,8,0x7f5c].forEach((x,i)=>set(0x7f5c+i*2,x));
 return {b,set};
}
describe('Bounded original pig MAPW decoder',()=>{
 it('decodes path setup and wait at exact original byte offsets',()=>{
  const p=new PigBehaviorProgram(fixture().b);
  expect(p.instruction(415,0)).toEqual({offset:0,next:6,opcode:3,args:[28540,0]});
  expect(p.instruction(415,6).opcode).toBe(7);expect(p.instruction(415,8).opcode).toBe(0);
 });
 it('handles a non-monotone directory and a reachable loop',()=>{
  const p=new PigBehaviorProgram(fixture().b);
  expect(p.instruction(426,0).args).toEqual([35432,0]);expect(p.instruction(424,6).args).toEqual([0x7f5c]);
 });
 it('rejects an unknown opcode, wrong original entry, and interior cursor',()=>{
  const x=fixture();x.set(0x7efc,99);expect(()=>new PigBehaviorProgram(x.b)).toThrow();
  const y=fixture();y.set(8+2*414,0x7efe);expect(()=>new PigBehaviorProgram(y.b)).toThrow();
  expect(()=>new PigBehaviorProgram(fixture().b).instruction(415,2)).toThrow();
 });
 it('does not expose mutable operand arrays',()=>{
  const p=new PigBehaviorProgram(fixture().b),c=p.instruction(415,0);c.args[0]=1;
  expect(p.instruction(415,0).args).toEqual([28540,0]);
 });
 it('checks elapsed rather than absolute world hours for expiry',()=>{
  const r:PigHuntRun={clock:{hour:11,minute:0,subtick:0,elapsedHours:2,elapsedMinutes:59,elapsedSubtick:17,control:4},sweeps:0,actors:[],captured:[],indoorSweeps:0,transfers:0};
  expect(huntExpired(r)).toBe(false);expect(huntElapsed(r)).toEqual({hours:2,minutes:59,subtick:17});
  r.clock.elapsedHours=3;r.clock.elapsedMinutes=0;r.clock.elapsedSubtick=0;expect(huntExpired(r)).toBe(true);
 });
});
