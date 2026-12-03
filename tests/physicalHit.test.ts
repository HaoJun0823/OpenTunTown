import {describe,expect,it} from 'vitest';
import {OriginalRandom,readRandomStream} from '../src/core/battle/OriginalRandom.js';
import {newHitActor,resolvePhysicalHit,resolveStockHit,supportsStockHit,supportsRevivalHit,settleHit,type HitActor} from '../src/core/battle/PhysicalHit.js';
import type {ActionDefinition} from '../src/core/battle/BattleCatalog.js';

const action:ActionDefinition={id:1,offset:0,animation:1,basePower:0,field04:0,field06:0,flags:0x84000000,field0e:1071,field10:0,field14:4};
const actor=(overrides:Partial<HitActor>={})=>newHitActor({name:'Synthetic actor',hp:100,maxHp:100,attack:40,defense:4,actionId:1,
  actionParameter:18,effectMask:0,evadeWord:0,gauge:499,...overrides});
const counters=()=>({evadeCounter:0,criticalCounter:0,suppressRandom:false});
function rng(...words:number[]){
  const b=new Uint8Array(8192),v=new DataView(b.buffer);
  words.forEach((n,i)=>v.setUint32(i*4,n,true));return new OriginalRandom(b);
}
describe('Original executable random stream',()=>{
  it('uses unsigned dwords and wraps from 1FFC to 1000 rather than zero',()=>{
    const bytes=new Uint8Array(8192),v=new DataView(bytes.buffer);
    v.setUint32(0x1ffc,0xffffffff,true);v.setUint32(0x1000,123,true);
    const r=new OriginalRandom(bytes,0x1ffc);
    expect(r.draw(10)).toEqual({cursor:0x1ffc,word:0xffffffff,divisor:10,remainder:5,nextCursor:0x1000});
    expect(r.draw(10).remainder).toBe(3);
  });
  it('forks the cursor and owns its bytes, and rejects bad inputs',()=>{
    const bytes=new Uint8Array(8192);bytes[0]=7;
    const r=new OriginalRandom(bytes);bytes[0]=9;
    expect(r.fork().draw(10).remainder).toBe(7);expect(r.cursor).toBe(0);
    expect(()=>r.draw(0)).toThrow();expect(r.cursor).toBe(0);
    expect(()=>new OriginalRandom(bytes,1)).toThrow();expect(()=>new OriginalRandom(bytes,8192)).toThrow();
    expect(()=>readRandomStream(new Uint8Array(10))).toThrow();
  });
});
describe('Ordinary physical attack subset',()=>{
  it('applies defense, evasion and random bonus; delays HP field write until settle',()=>{
    const s=actor(),t=actor(),r=rng(3,5),c=counters();
    const hit=resolvePhysicalHit(s,t,action,r,c);
    expect(hit.amount).toBe(42);expect(hit.kind).toBe('damage');
    expect(hit.target.hp).toBe(100);expect(hit.target.shownHp).toBe(58);
    expect(hit.target.flags).toBe(0x80000008);expect(hit.nextCursor).toBe(8);
    expect(settleHit(hit.target).hp).toBe(58);expect(settleHit(hit.target).flags).toBe(0x80000000);
    expect(t.hp).toBe(100);expect(r.cursor).toBe(0);expect(c.evadeCounter).toBe(0);
  });
  it('commits prior pending damage before applying a second hit',()=>{
    const first=resolvePhysicalHit(actor(),actor(),action,rng(3,5),counters());
    const second=resolvePhysicalHit(first.source,first.target,action,rng(3,5),first.counters);
    expect(second.target.hp).toBe(58);expect(second.target.shownHp).toBe(16);
  });
  it('sets original lethal bit and zeroes gauge before final HP commit',()=>{
    const hit=resolvePhysicalHit(actor(),actor({hp:19,maxHp:19}),action,rng(3,5),counters());
    expect(hit.lethal).toBe(true);expect(hit.target.flags).toBe(0x8000000c);
    expect(hit.target.gauge).toBe(0);expect(hit.target.hp).toBe(19);expect(hit.target.shownHp).toBe(0);
    const settled=settleHit(hit.target);expect(settled.hp).toBe(0);expect(settled.flags).toBe(0x80000004);
    expect(()=>resolvePhysicalHit(actor(),hit.target,action,rng(3),counters())).toThrow();
  });
  it('misses on an even shared evasion counter, then bypasses and resets on an odd counter',()=>{
    const target=actor({evadeWord:0x01000000});
    const miss=resolvePhysicalHit(actor(),target,action,rng(0),counters());
    expect(miss.kind).toBe('miss');expect(miss.amount).toBe(0);expect(miss.nextCursor).toBe(4);
    expect(miss.counters.evadeCounter).toBe(1);expect(miss.target.effectMarker).toBe(0xa0000000);
    const hit=resolvePhysicalHit(miss.source,miss.target,action,rng(0,5),miss.counters);
    expect(hit.kind).toBe('damage');expect(hit.counters.evadeCounter).toBe(0);expect(hit.amount).toBe(42);
  });
  it('always misses at evasion byte >=10 and wraps shared counter as a byte',()=>{
    const hit=resolvePhysicalHit(actor(),actor({evadeWord:0x0a000000}),action,rng(9),{...counters(),evadeCounter:255});
    expect(hit.kind).toBe('miss');expect(hit.counters.evadeCounter).toBe(0);expect(hit.random.length).toBe(1);
  });
  it('immune target suppresses the bonus, but still consumes evasion draw',()=>{
    const hit=resolvePhysicalHit(actor(),actor({effectMask:0x80000000}),action,rng(3,5),counters());
    expect(hit.amount).toBe(0);expect(hit.nextCursor).toBe(4);
    expect(hit.counters.suppressRandom).toBe(false);
    expect(hit.target.shownHp).toBe(100);
  });
  it('retains the random suppression latch on an early miss, then clears it on the next hit',()=>{
    const miss=resolvePhysicalHit(actor(),actor({effectMask:0x80000000,evadeWord:0x0a000000}),action,rng(0),counters());
    expect(miss.counters.suppressRandom).toBe(true);
    const hit=resolvePhysicalHit(actor(),actor(),action,rng(3,5),miss.counters);
    expect(hit.amount).toBe(36);expect(hit.nextCursor).toBe(4);expect(hit.counters.suppressRandom).toBe(false);
  });
  it('applies effect bit group before the random bonus',()=>{
    const half=resolvePhysicalHit(actor(),actor({effectMask:0x40000000}),action,rng(3,5),counters());
    expect(half.afterResistance).toBe(18);expect(half.amount).toBe(24);
    const triple=resolvePhysicalHit(actor(),actor({effectMask:0x20000000}),action,rng(3,5),counters());
    expect(triple.amount).toBe(114);
  });
  it('recovery bit updates HP immediately and respects max HP',()=>{
    const hit=resolvePhysicalHit(actor(),actor({hp:90,effectMask:0x08000000}),action,rng(3,5),counters());
    expect(hit.kind).toBe('heal');expect(hit.amount).toBe(42);
    expect(hit.target.hp).toBe(100);expect(hit.target.shownHp).toBe(100);
    expect(hit.target.flags).toBe(0x80000018);
  });
  it('normal party preparation always draws mod10 and doubles at original counter thresholds',()=>{
    const c={...counters(),criticalCounter:8};
    const critical=resolvePhysicalHit(actor(),actor(),action,rng(8,3,5),c,'party',1);
    expect(critical.doubled).toBe(true);expect(critical.power).toBe(80);
    expect(critical.counters.criticalCounter).toBe(0);expect(critical.source.effectMarker).toBe(0x10000000);
    const regular=resolvePhysicalHit(actor(),actor(),action,rng(7,3,5),c,'party',1);
    expect(regular.doubled).toBe(false);expect(regular.random.length).toBe(3);
    const guaranteed=resolvePhysicalHit(actor(),actor(),action,rng(0,3,5),{...c,criticalCounter:13},'party',1);
    expect(guaranteed.doubled).toBe(true);
  });
  it('zero prepared power skips effect calculation and RNG on the direct path',()=>{
    const hit=resolvePhysicalHit(actor({attack:0}),actor(),action,rng(3,5),counters());
    expect(hit.kind).toBe('noop');expect(hit.random.length).toBe(0);expect(hit.target.hp).toBe(100);
  });
  it('rejects unknown action flags and unsupported actor statuses without consuming RNG',()=>{
    const r=rng(3,5),t=actor(),s=actor();
    expect(()=>resolvePhysicalHit(s,t,{...action,flags:0x84080000},r,counters())).toThrow();
    expect(()=>resolvePhysicalHit({...s,flags:0x81000000},t,action,r,counters())).toThrow();
    expect(r.cursor).toBe(0);expect(t.hp).toBe(100);
  });
});

describe('Original formation protection before random bonus',()=>{
 const stock={...action,id:5,basePower:15,flags:0xa008000a};
 it('halves protected source and target independently before bonus, preserving RNG',()=>{
   const q=resolvePhysicalHit(actor(),actor(),action,rng(3,5),counters(),'direct',0,{sourceProtected:true,targetProtected:true});
   expect(q.amount).toBe(15);expect(q.random.length).toBe(2);expect(q.nextCursor).toBe(8);
   const h=resolveStockHit(actor(),actor(),stock,rng(5),counters(),{sourceProtected:false,targetProtected:true});
   expect(h.amount).toBe(13);expect(h.random.length).toBe(1);
 });
 it('leaves front-row or unprotected damage unchanged',()=>{
   const q=resolveStockHit(actor(),actor(),stock,rng(5),counters(),{sourceProtected:false,targetProtected:false});
   expect(q.amount).toBe(21);expect(q.nextCursor).toBe(4);
 });
});

describe('Original ORC status dispatch subset',()=>{
  const stock=(flags:number,field10:number,power=1):ActionDefinition=>({...action,id:80,flags,field10,basePower:power});
  it('35A40 consumes bonus then mod3, divides gauge by eight only on a nonzero roll, and never subtracts HP',()=>{
    const s=actor(),t=actor({gauge:999}),a=stock(0xa0020000,3),r=rng(5,2),before={...t};
    expect(supportsStockHit(a)).toBe(false);expect(supportsStockHit(a,true)).toBe(true);
    const hit=resolveStockHit(s,t,a,r,counters(),undefined,true);
    expect(hit.status).toEqual({kind:'gauge-reduce',selector:3,roll:2,before:999,after:124});
    expect(hit.random.map(x=>x.divisor)).toEqual([11,3]);expect(hit.kind).toBe('noop');
    expect(hit.target.hp).toBe(100);expect(hit.target.shownHp).toBe(100);expect(hit.target.gauge).toBe(124);
    expect(hit.target.flags).toBe(t.flags);expect(t).toEqual(before);expect(r.cursor).toBe(0);
    const miss=resolveStockHit(s,t,a,rng(5,0),counters(),undefined,true);
    expect(miss.target.gauge).toBe(999);expect(miss.kind).toBe('noop');expect(miss.random.length).toBe(2);
  });
  it('3597F consumes the original two-stage rolls and retains the initial HP hit, with a separate periodic effect',()=>{
    const a=stock(0xa0420000,1,13),hit=resolveStockHit(actor(),actor(),a,rng(5,2,37),counters(),undefined,true);
    expect(hit.status).toEqual({kind:'periodic-hit',selector:1,roll:2,applied:true,power:13,actionParameter:18,repeats:3,interval:237});
    expect(hit.random.map(x=>x.divisor)).toEqual([11,3,100]);expect(hit.amount).toBe(19);expect(hit.target.statusBits).toBe(1);
    expect(settleHit(hit.target).hp).toBe(81);
    const no=resolveStockHit(actor(),actor(),a,rng(5,0),counters(),undefined,true);
    expect(no.status?.kind).toBe('periodic-hit');expect(no.target.statusBits).toBe(undefined);expect(no.random.length).toBe(2);
  });
  it('35C67 consumes but discards mod120, marks bit11, and requests 200 effect callbacks without HP damage',()=>{
    const hit=resolveStockHit(actor(),actor(),stock(0xa0020000,12),rng(2,119),counters(),undefined,true);
    expect(hit.status).toEqual({kind:'slow',selector:12,discardedRoll:119,repeats:200});
    expect(hit.target.statusBits).toBe(0x800);expect(hit.kind).toBe('noop');
    expect(hit.target.hp).toBe(100);expect(hit.random.map(x=>x.divisor)).toEqual([11,120]);
  });
  it('uses source rather than target status for 35967, skips selector dispatch if random suppression remains set, and rejects unknown selectors',()=>{
    const a=stock(0xa0420000,1,8);
    const inhibited=resolveStockHit(actor({statusBits:1}),actor(),a,rng(2,1,30),counters(),undefined,true);
    expect(inhibited.status).toEqual({kind:'source-inhibited',selector:1});expect(inhibited.random.length).toBe(1);expect(inhibited.amount).toBe(11);
    const duplicate=resolveStockHit(actor(),actor({statusBits:1}),a,rng(2,1,30),counters(),undefined,true);
    expect(duplicate.status?.kind).toBe('periodic-hit');expect(duplicate.random.length).toBe(3);
    const suppressed=resolveStockHit(actor(),actor(),a,rng(2,1,30),{...counters(),suppressRandom:true},undefined,true);
    expect(suppressed.status).toBe(undefined);expect(suppressed.random.length).toBe(0);expect(suppressed.amount).toBe(8);
    expect(()=>resolveStockHit(actor(),actor(),stock(0xa0020000,13),rng(0),counters(),undefined,true)).toThrow();
  });
});

describe('Original zero HP and revival registers',()=>{
  const revive:ActionDefinition={...action,id:45,basePower:30,flags:0xe2100000};
  const bandage:ActionDefinition={...revive,id:21,flags:0xe2000000};
  it('does not synthesize the defeat bit merely from a clean zero-HP source or target in shared mode',()=>{
    const zero=actor({hp:0}),r=rng(3,5);
    expect(()=>resolvePhysicalHit(zero,actor(),action,r,counters())).toThrow();
    const hit=resolvePhysicalHit(zero,actor(),action,r,counters(),'direct',0,undefined,true);
    expect(hit.source.hp).toBe(0);expect(hit.source.flags).toBe(0x80000000);
    expect(hit.amount).toBe(42);expect(hit.target.shownHp).toBe(58);
    const struck=resolvePhysicalHit(actor(),zero,action,r,counters(),'direct',0,undefined,true);
    expect(struck.lethal).toBe(true);expect(settleHit(struck.target).flags).toBe(0x80000004);
    const miss=resolvePhysicalHit(actor(),{...zero,evadeWord:0x0a000000},action,r,counters(),'direct',0,undefined,true);
    expect(miss.kind).toBe('miss');expect(settleHit(miss.target).hp).toBe(0);expect(settleHit(miss.target).flags&4).toBe(0);
    expect(r.cursor).toBe(0);
  });
  it('admits HP0 without defeat bit to normal recovery, but only native revival flags admit defeated targets',()=>{
    const zero=actor({hp:0}),dead={...zero,flags:0x80000004,gauge:0};
    expect(supportsRevivalHit(revive)).toBe(true);expect(supportsStockHit(revive)).toBe(false);
    expect(supportsStockHit(revive,true)).toBe(true);expect(supportsRevivalHit(bandage)).toBe(false);
    expect(()=>resolveStockHit(actor(),dead,bandage,rng(2),counters(),undefined,true)).toThrow();
    expect(()=>resolveStockHit(dead,actor(),revive,rng(2),counters(),undefined,true)).toThrow();
    const ordinary=resolveStockHit(actor(),zero,bandage,rng(2),counters(),undefined,true);
    expect(ordinary.target.hp).toBe(33);expect(ordinary.revived).toBe(undefined);
    const hit=resolveStockHit(actor(),dead,revive,rng(2),counters(),undefined,true);
    expect(hit.kind).toBe('heal');expect(hit.revived).toBe(true);expect(hit.target.hp).toBe(33);
    expect(hit.target.flags&4).toBe(0);expect(hit.target.gauge).toBe(0);
    expect(hit.random.map(x=>x.divisor)).toEqual([11]);expect(dead.hp).toBe(0);expect(dead.flags).toBe(0x80000004);
  });
  it('applies revival only in the actual recovery branch, respects immunity and caps HP',()=>{
    const dead={...actor({hp:0,maxHp:10}),flags:0x80000004,gauge:0};
    const capped=resolveStockHit(actor(),dead,revive,rng(2),counters(),undefined,true);
    expect(capped.target.hp).toBe(10);expect(capped.revived).toBe(true);
    // Original recovery resistance first bit suppresses bonus,
    // still executes the recovery callback and clears flag4.
    const immune=resolveStockHit(actor(),{...dead,effectMask:0x02000000},revive,rng(2),counters(),undefined,true);
    expect(immune.target.hp).toBe(0);expect(immune.revived).toBe(true);
    expect(immune.random.length).toBe(0);expect(immune.target.flags&4).toBe(0);
    const reversed=resolveStockHit(actor(),{...dead,effectMask:0x00200000},revive,rng(2),counters(),undefined,true);
    expect(reversed.kind).toBe('damage');expect(reversed.revived).toBe(undefined);
    expect(reversed.target.flags&4).toBe(4);expect(reversed.lethal).toBe(true);
  });
});

describe('Original status selector extensions',()=>{
  const stock=(flags:number,field10:number,power=1):ActionDefinition=>({...action,id:80,flags,field10,basePower:power});
  it('35ABA halves attack only after a nonzero mod3 and requests the actual mod120+100 duration',()=>{
    const a=stock(0xa0020000,5);
    const hit=resolveStockHit(actor(),actor({statusBits:0x800}),a,rng(5,2,119),counters(),undefined,true);
    expect(hit.status).toEqual({kind:'attack-reduce',selector:5,roll:2,applied:true,repeats:219});
    expect(hit.random.map(x=>x.divisor)).toEqual([11,3,120]);
    expect(hit.target.statusBits).toBe(0x810);expect(hit.target.hp).toBe(100);expect(hit.kind).toBe('noop');
    const zero=resolveStockHit(actor(),actor(),a,rng(5,0),counters(),undefined,true);
    expect(zero.status).toEqual({kind:'attack-reduce',selector:5,roll:0,applied:false});
    expect(zero.random.length).toBe(2);expect(zero.kind).toBe('noop');
    const inhibited=resolveStockHit(actor({statusBits:0x10}),actor(),a,rng(5),counters(),undefined,true);
    expect(inhibited.status).toEqual({kind:'source-inhibited',selector:5});expect(inhibited.kind).toBe('damage');
  });
  it('35BED/35BFC/35C0B enter the shared periodic routine using separate target bits',()=>{
    for(const [selector,flags,mask] of [[8,0xa1020000,0x80],[9,0xa0820000,0x100],[10,0xa0220000,0x200]]){
      const a=stock(flags,selector,10);
      const hit=resolveStockHit(actor(),actor({statusBits:1}),a,rng(5,1,20),counters(),undefined,true);
      expect(hit.status).toEqual({kind:'periodic-hit',selector,roll:1,applied:true,power:10,actionParameter:18,repeats:2,interval:220});
      expect(hit.target.statusBits).toBe(1|mask);expect(settleHit(hit.target).hp).toBe(84);
      expect(hit.random.map(x=>x.divisor)).toEqual([11,3,100]);
      expect(resolveStockHit(actor({statusBits:mask}),actor(),a,rng(5),counters(),undefined,true).status).toEqual({kind:'source-inhibited',selector});
    }
    expect(()=>resolveStockHit(actor(),actor(),stock(0xa0420000,8,10),rng(5),counters(),undefined,true)).toThrow();
  });
  it('35938 clears only the low selector mask, bypasses source inhibition, and still performs HP recovery',()=>{
    for(const mask of [1,2,0x80,0x100]){
      const a=stock(0xa2020000,0x8000|mask),bits=0x10000383;
      const hit=resolveStockHit(actor({statusBits:mask}),actor({hp:80,statusBits:bits}),a,rng(5),counters(),undefined,true);
      expect(hit.status).toEqual({kind:'clear-status',mask,before:bits,after:bits&~mask});
      expect(hit.target.statusBits).toBe(bits&~mask);expect(hit.target.hp).toBe(87);expect(hit.kind).toBe('heal');
      expect(hit.random.map(x=>x.divisor)).toEqual([11]);
      const suppressed=resolveStockHit(actor(),actor({hp:80,statusBits:bits,effectMask:0x02000000}),a,rng(5),counters(),undefined,true);
      expect(suppressed.status).toBe(undefined);expect(suppressed.target.statusBits).toBe(bits);expect(suppressed.random.length).toBe(0);
    }
    expect(()=>resolveStockHit(actor(),actor(),stock(0xa2020000,0x8200),rng(0),counters(),undefined,true)).toThrow();
  });
});

describe('Original remaining timed selectors',()=>{
 const stock=(flags:number,field10:number):ActionDefinition=>({...action,id:80,flags,field10,basePower:1});
 it('359D7 uses ORC67499 bit15 before mod3 and mod120; even immunity suppresses HP damage',()=>{
   const a=stock(0xa0020000,2);
   const hit=resolveStockHit(actor(),actor(),a,rng(5,2,119),counters(),undefined,true);
   expect(hit.status).toEqual({kind:'gauge-lock',selector:2,immune:false,roll:2,applied:true,repeats:219});
   expect(hit.kind).toBe('noop');expect(hit.target.statusBits).toBe(2);
   expect(hit.target.gauge).toBe(499);expect(hit.random.map(x=>x.divisor)).toEqual([11,3,120]);
   const blocked=resolveStockHit(actor(),actor({statusGuard:0x8000}),a,rng(5,2,119),counters(),undefined,true);
   expect(blocked.status).toEqual({kind:'gauge-lock',selector:2,immune:true,applied:false});
   expect(blocked.random.map(x=>x.divisor)).toEqual([11]);expect(blocked.kind).toBe('noop');
   const zero=resolveStockHit(actor(),actor(),stock(0x80020000,2),rng(5,0),counters(),undefined,true);
   expect(zero.status).toEqual({kind:'gauge-lock',selector:2,immune:false,roll:0,applied:false});
   expect(zero.kind).toBe('noop');expect(zero.random.length).toBe(2);
   expect(resolveStockHit(actor({statusBits:2}),actor(),a,rng(5),counters(),undefined,true).status)
     .toEqual({kind:'source-inhibited',selector:2});
 });
 it('35A75 and 35C1A allocate fixed countdowns without extra selector RNG or HP subtraction',()=>{
   for(const [selector,kind,repeats,mask] of [[4,'evade-boost',250,8],[11,'haste',300,0x400]] as const){
     const a=stock(0xa0020000,selector);
     const q=resolveStockHit(actor(),actor(),a,rng(5),counters(),undefined,true);
     expect(q.status).toEqual({kind,selector,repeats});
     expect(q.target.statusBits).toBe(mask);expect(q.target.hp).toBe(100);expect(q.kind).toBe('noop');
     expect(q.random.map(d=>d.divisor)).toEqual([11]);
     const inhibited=resolveStockHit(actor({statusBits:mask}),actor(),a,rng(5),counters(),undefined,true);
     expect(inhibited.status).toEqual({kind:'source-inhibited',selector});expect(inhibited.kind).toBe('damage');
   }
 });
});

describe('Original level-gated withdrawal and equipment physical status',()=>{
 const induce:ActionDefinition={...action,id:39,basePower:1,flags:0xa0020000,field10:6};
 const weapon:ActionDefinition={...action,id:40,flags:0x84020000,field10:7};
 it('35B17 uses low-word level, checks immunity before RNG, and ORs the live retreat-rate byte only on success',()=>{
   const target=actor({actionParameter:18,evadeWord:0x01030009,statusBits:0x80});
   for(const [level,guard,roll,applied,drawCount] of [[17,0,0,false,1],[18,0,1,false,2],
     [18,0,0,true,2],[28,0,0,true,2],[29,0,4,true,1],[29,0x8000,0,false,1]] as const){
     const src=actor({actionParameter:0x10000|level});
     const hit=resolveStockHit(src,{...target,statusGuard:guard},induce,rng(3,roll),counters(),undefined,true);
     expect(hit.status?.kind).toBe('retreat-induce');
     if(hit.status?.kind!=='retreat-induce')throw Error('Missing original status');
     expect(hit.status.applied).toBe(applied);expect(hit.status.sourceLevel).toBe(level);expect(hit.status.targetLevel).toBe(18);
     expect(hit.random.length).toBe(drawCount);expect(hit.kind).toBe('noop');expect(hit.amount).toBe(0);
     expect(hit.target.gauge).toBe(applied?999:499);expect(hit.target.evadeWord).toBe(applied?0x010b0009:0x01030009);
     expect(hit.target.statusBits).toBe(0x80);expect(hit.target.hp).toBe(100);
   }
   const inhibited=resolveStockHit(actor({statusBits:0x20}),target,induce,rng(0),counters(),undefined,true);
   expect(inhibited.status).toEqual({kind:'source-inhibited',selector:6});expect(inhibited.kind).toBe('damage');
 });
 it('35B8A is physical damage plus a conditional phase23 allocation, not a no-HP stock effect',()=>{
   const src=actor({actionId:40});
   expect(supportsStockHit(weapon,true)).toBe(false);
   expect(()=>resolvePhysicalHit(src,actor(),weapon,rng(9,3,0,99),counters())).toThrow();
   const hit=resolvePhysicalHit(src,actor(),weapon,rng(9,3,0,99),counters(),'direct',0,undefined,true);
   expect(hit.status).toEqual({kind:'gauge-lock',selector:7,immune:false,roll:0,applied:true,repeats:129});
   expect(hit.kind).toBe('damage');expect(hit.power).toBe(40);expect(hit.amount).toBe(40);expect(hit.target.shownHp).toBe(60);
   expect(hit.target.statusBits).toBe(64);expect(hit.random.map(x=>x.divisor)).toEqual([10,11,5,100]);
   const immune=resolvePhysicalHit(src,actor({statusGuard:0x8000}),weapon,rng(9,3,0,99),counters(),'direct',0,undefined,true);
   expect(immune.status).toEqual({kind:'gauge-lock',selector:7,immune:true,applied:false});expect(immune.amount).toBe(40);
   expect(immune.random.map(x=>x.divisor)).toEqual([10,11]);
   const miss=resolvePhysicalHit(src,actor({evadeWord:0x0a000000}),weapon,rng(9,3,0,99),counters(),'direct',0,undefined,true);
   expect(miss.kind).toBe('miss');expect(miss.status).toBe(undefined);expect(miss.random.length).toBe(1);
   const failed=resolvePhysicalHit(src,actor(),weapon,rng(9,3,1,99),counters(),'direct',0,undefined,true);
   expect(failed.status).toEqual({kind:'gauge-lock',selector:7,immune:false,roll:1,applied:false});expect(failed.amount).toBe(40);
 });
});

describe('Original phase11 physical stock power and defense',()=>{
 const stock={...action,id:3,animation:11,basePower:55,flags:0xa400001e};
 it('uses ORC stock power rather than adding attack or drawing party critical',()=>{
   const s=actor({attack:200}),t=actor({defense:10});
   const c={...counters(),criticalCounter:13};
   const hit=resolveStockHit(s,t,stock,rng(9,4),c,undefined,true);
   expect(hit.power).toBe(55);expect(hit.afterDefense).toBe(45);
   expect(hit.amount).toBe(50);expect(hit.doubled).toBe(false);
   expect(hit.random.map(x=>x.divisor)).toEqual([10,11]);
   expect(hit.counters.criticalCounter).toBe(13);
   expect(hit.target.shownHp).toBe(50);expect(t.hp).toBe(100);
 });
 it('preserves physical evasion and rejects unverified mixed or normal-attack stock shapes',()=>{
   const hit=resolveStockHit(actor(),actor({evadeWord:0x0a000000}),stock,rng(9),counters(),undefined,true);
   expect(hit.kind).toBe('miss');expect(hit.random.length).toBe(1);
   expect(supportsStockHit(stock,false)).toBe(false);
   expect(supportsStockHit({...stock,animation:15},true)).toBe(false);
   expect(supportsStockHit({...stock,flags:0xa480001e},true)).toBe(false);
 });
});
