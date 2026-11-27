import {describe,it,expect} from 'vitest';
import {projectBattleRestoreTransfer} from '../src/core/save/BattleRestoreTransfer.js';
import {SM_BASE,SM_LENGTH} from '../src/core/save/DosSave.js';
const set=(b:Uint8Array,a:number,v:number)=>new DataView(b.buffer).setUint32(a-SM_BASE,v,true);
const get=(b:Uint8Array,a:number)=>new DataView(b.buffer).getUint32(a-SM_BASE,true);
function seed(){
  const b=new Uint8Array(SM_LENGTH);set(b,0x6e141,0x24242424);set(b,0x5ac95,10);
  set(b,0x5fdd9+4*7,2);return b;
}
describe('Isolated battle restore memory transfer',()=>{
  it('retains all 66 array words for marked entity and five party slots only',()=>{
    const a=seed(),b=a.slice();
    for(let j=0;j<66;j++){
      const addr=0x5ac99+j*800;
      if(addr!==0x5fdd9){set(b,addr+4*7,j+1);set(b,addr+4*3,j+1);set(b,addr+4*8,j+1);}
    }
    const r=projectBattleRestoreTransfer(a,b);
    expect(r.report.retainedSlots).toEqual([7]);expect(r.report.arrayCount).toBe(66);
    expect(r.report.tailBytes).toBe(5930);
    for(let j=0;j<66;j++){
      const addr=0x5ac99+j*800;if(addr===0x5fdd9)continue;
      expect(get(r.bytes,addr+4*7)).toBe(j+1);expect(get(r.bytes,addr+4*3)).toBe(j+1);
      expect(get(r.bytes,addr+4*8)).toBe(0);
    }
  });
  it('copies postbattle globals and actual direction from 5B609 to 5A801 without touching baseline',()=>{
    const a=seed(),b=a.slice();
    set(b,0x6ca1e,777);set(b,0x6d7c9,92);set(b,0x5b609,6);set(b,0x5a801,4);
    const r=projectBattleRestoreTransfer(a,b);
    expect(get(r.bytes,0x6ca1e)).toBe(777);expect(get(r.bytes,0x6d7c9)).toBe(92);
    expect(get(r.bytes,0x5a801)).toBe(6);expect(get(a,0x6ca1e)).toBe(0);
  });
  it('rejects layout/count mismatch, wrong length and early tail sentinel',()=>{
    const a=seed(),b=a.slice();set(b,0x5fdd9+4*8,2);
    expect(()=>projectBattleRestoreTransfer(a,b)).toThrow();
    const c=a.slice();set(c,0x5ac95,11);expect(()=>projectBattleRestoreTransfer(a,c)).toThrow();
    const d=a.slice();set(d,0x6ca1a,0x2424);expect(()=>projectBattleRestoreTransfer(a,d)).toThrow();
    expect(()=>projectBattleRestoreTransfer(a,a.slice(0,100))).toThrow();
  });
});
