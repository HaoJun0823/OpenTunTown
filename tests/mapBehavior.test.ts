import {describe,it,expect} from 'vitest';
import {RiceBehaviorProgram} from '../src/compat/campaign/scene/MapBehavior.js';
function fixture(){
  const start=0x72ea,end=0x74da,bytes=new Uint8Array(512+end),v=new DataView(bytes.buffer);
  v.setUint16(0,0x5a4d,true);v.setUint16(514,8,true);
  v.setUint16(512+8+380*2,start,true);v.setUint16(512+8+381*2,end,true);
  const words=[11,0x8000,16,435,242,11,0x8000,0x800b,435,1,19,65535,65516,28,28];
  for(let i=0;i<116;i++)words.push(2,6);
  words.push(0);
  words.forEach((n,i)=>v.setUint16(512+start+i*2,n,true));
  return {bytes,v,start,end};
}
describe('Original MAPW behavior decoder',()=>{
  it('decodes signed displacements, exact command lengths and loop origin',()=>{
    const p=new RiceBehaviorProgram(fixture().bytes);
    expect(p.instruction(0)).toEqual({offset:0,next:10,opcode:11,field:16,value:242});
    expect(p.instruction(20)).toEqual({offset:20,next:26,opcode:19,displacement:-20});
    expect(p.instruction(26)).toEqual({offset:26,next:28,opcode:28});
    expect(p.instructions.at(-1)).toEqual({offset:494,next:0,opcode:0});
    expect(()=>p.instruction(1)).toThrow();
  });
  it('copies returned instructions instead of exposing mutable decoder state',()=>{
    const p=new RiceBehaviorProgram(fixture().bytes),c=p.instruction(0);
    if(c.opcode===11)c.value=254;
    expect(p.instruction(0)).toEqual({offset:0,next:10,opcode:11,field:16,value:242});
  });
  it('rejects incompatible directory, unknown actor, malformed target and early stop',()=>{
    const f=fixture();f.v.setUint16(512+8+380*2,f.start+2,true);
    expect(()=>new RiceBehaviorProgram(f.bytes)).toThrow();
    const a=fixture();a.v.setUint16(512+a.start+6,466,true);
    expect(()=>new RiceBehaviorProgram(a.bytes)).toThrow();
    const b=fixture();b.v.setUint16(512+b.start+24,3,true);
    expect(()=>new RiceBehaviorProgram(b.bytes)).toThrow();
    const c=fixture();c.v.setUint16(512+c.start,0,true);
    expect(()=>new RiceBehaviorProgram(c.bytes)).toThrow();
  });
});

describe('Original MAPW454 road return',()=>{
  function road(){
    const bytes=new Uint8Array(512+0x871c);bytes.set(fixture().bytes);
    const v=new DataView(bytes.buffer),w=(p:number,n:number)=>v.setUint16(512+p,n,true);
    w(8+2*453,0x870a);w(8+2*454,0x871c);
    [3,26804,0,7,3,28020,0,7,1].forEach((n,i)=>w(0x870a+2*i,n));
    return {bytes,w};
  }
  it('reads both original absolute road return targets',()=>{
    expect(new RiceBehaviorProgram(road().bytes).roadReturnTargets()).toEqual([26804,28020]);
  });
  it('rejects altered target or terminator',()=>{
    const a=road();a.w(0x870c,26808);expect(()=>new RiceBehaviorProgram(a.bytes).roadReturnTargets()).toThrow();
    const b=road();b.w(0x871a,0);expect(()=>new RiceBehaviorProgram(b.bytes).roadReturnTargets()).toThrow();
  });
});
