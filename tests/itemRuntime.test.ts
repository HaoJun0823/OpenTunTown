import {PdaCombinationCatalog} from '../src/core/item/PdaCombination.js';
import {describe,expect,it} from 'vitest';
import {ItemCatalog,calculateEquipment} from '../src/core/item/ItemCatalog.js';
function bytes(){
  // Three directory IDs, two distinct definitions; numeric fields are explicitly
  // synthetic, not original retail item parameters.
  const a=new Uint8Array(96),v=new DataView(a.buffer);
  a.set([68,79,77,79],4);v.setUint32(8,24,true);
  v.setUint32(24,36,true);v.setUint32(28,50,true);v.setUint32(32,36,true);
  let p=36;
  const word=(n:number)=>{v.setUint16(p,n,true);p+=2;};
  word(0);a.set([0xa4,0x40,36,36],p);p+=4;word(6);word(0xffff);word(0x4040);
  p=50;word(0);a.set([0xa4,0x47,36,36],p);p+=4;
  word(5);v.setUint32(p,0x80000002,true);p+=4;
  word(7);word(3);word(8);word(2);word(11);word(13);
  word(0x4040);
  return a;
}
describe('Original item definition interpreter',()=>{
  it('derives a nonduplicated directory boundary and retains alias IDs',()=>{
    const c=new ItemCatalog(bytes());
    expect(c.count).toBe(3);expect(c.uniqueCount).toBe(2);
    expect(c.definition(0).offset).toBe(c.definition(2).offset);
    expect(c.definition(0).name).toBe('一');
    expect(c.definition(1).fields[5]).toBe(0x80000002);
    expect(c.definition(1).fields[11]).toBe(13);
  });
  it('recalculates signed modifiers, OR flags and last nonzero selector',()=>{
    const c=new ItemCatalog(bytes());
    const result=calculateEquipment(c,[10,10,10],[0,1,2,1]);
    expect(result).toEqual({stats:[8,16,14],effectMask:0x80000002,actionId:13});
  });
  it('uses original underflow bit test and requires four equipment slots',()=>{
    const c=new ItemCatalog(bytes());
    expect(calculateEquipment(c,[0,0,0],[0,0,0,0]).stats).toEqual([0,0,0]);
    expect(()=>calculateEquipment(c,[0,0,0],[0])).toThrow();
  });
  it('rejects unknown item opcodes, bad directory pointers and missing text terminators',()=>{
    const a=bytes();new DataView(a.buffer).setUint16(36,13,true);expect(()=>new ItemCatalog(a)).toThrow();
    const b=bytes();new DataView(b.buffer).setUint32(28,20,true);expect(()=>new ItemCatalog(b)).toThrow();
    const c=bytes();c[41]=0;expect(()=>new ItemCatalog(c)).toThrow();
  });
});

describe('Original PDA combination table',()=>{
  function catalog(){
    const raw=new Uint8Array(20+18+2),v=new DataView(raw.buffer);
    raw.set([68,79,77,79],4);v.setUint32(16,20,true);v.setUint32(8,raw.length,true);
    // Entirely synthetic: same-material recipe and two unordered
    // duplicates with different results.
    [1,1,2,1,2,3,2,1,4,65535].forEach((n,i)=>v.setUint16(20+2*i,n,true));
    const items={count:7,definition:(id:number)=>({id,name:String(id),kind:'definition',
      fields:Array.from({length:13},(_,i)=>i===3?0x100:i===12&&id===3?2:0)})} as unknown as ItemCatalog;
    return new PdaCombinationCatalog(raw,items);
  }
  it('takes the first unordered pair, requires two units for equal IDs, and does not debit points',()=>{
    const c=catalog();
    expect(c.uniqueCount).toBe(2);expect(c.conflictingRows).toBe(1);
    expect(c.match(2,1)?.result).toBe(3);expect(c.match(1,2)?.requiredLevel).toBe(2);
    expect(()=>c.combine([{id:1,count:1}],1,1,1)).toThrow();
    const bag=[{id:1,count:2},{id:2,count:99}];
    const q=c.combine(bag,1,1,1);
    expect(q.inventory).toEqual([{id:2,count:99}]);expect(q.atCap).toBe(true);expect(q.creativePointsSpent).toBe(0);
    expect(bag).toEqual([{id:1,count:2},{id:2,count:99}]);
    expect(()=>c.combine([{id:1,count:1},{id:2,count:1}],1,2,1)).toThrow();
    expect(c.combine([{id:1,count:1},{id:2,count:1}],2,1,2).inventory).toEqual([{id:3,count:1}]);
  });
});
