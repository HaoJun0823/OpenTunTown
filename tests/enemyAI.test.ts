import {describe,expect,it} from 'vitest';
import {OriginalRandom} from '../src/core/battle/OriginalRandom.js';
import {planEnemyAction,consumeEnemyStock,unpackEnemyStocks,type EnemyAIProfile} from '../src/core/battle/EnemyAI.js';
import {newHitActor,resolveStockHit,supportsStockHit} from '../src/core/battle/PhysicalHit.js';
import type {ActionDefinition} from '../src/core/battle/BattleCatalog.js';

function random(...words:number[]){
  const b=new Uint8Array(8192),v=new DataView(b.buffer);
  words.forEach((n,i)=>v.setUint32(i*4,n,true));return new OriginalRandom(b);
}
function profile(behaviorWord=0,hp=30):EnemyAIProfile{
  return {hp,maxHp:30,behaviorWord,normalAction:1,stocks:unpackEnemyStocks([0,0,0,0,0,0,0,0])};
}
const choose=(p:EnemyAIProfile,...words:number[])=>planEnemyAction(p,random(...words));
const stock=(p:EnemyAIProfile,index:number,id:number,count:number)=>{
  p.stocks=p.stocks.map((s,i)=>i===index?{itemId:id,count}:s);return p;
};
describe('Enemy AI selection from original ORC fields',()=>{
  it('unpacks seven ordered ID/count dwords without collapsing repeated IDs',()=>{
    const slots=unpackEnemyStocks([0x01020304,0x20138,0x10138,0,0x4008d,0,0x1014b,0]);
    expect(slots.map(s=>[s.itemId,s.count])).toEqual([[312,2],[312,1],[0,0],[141,4],[0,0],[331,1],[0,0]]);
    expect(()=>unpackEnemyStocks([1,2])).toThrow();
  });
  it('takes normal attack when the first probability comparison fails',()=>{
    const r=random(4),d=planEnemyAction(profile(3),r);
    expect(d.kind).toBe('normal');expect(d.draws.map(x=>x.remainder)).toEqual([4]);
    expect(d.nextCursor).toBe(4);expect(r.cursor).toBe(0);
  });
  it('uses inclusive first threshold, consumes mod3 and retains first available slot even on odd remainder',()=>{
    const p=stock(stock(profile(3),0,280,2),1,312,4),d=choose(p,3,9,1);
    expect(d.kind).toBe('stock');
    if(d.kind==='stock'){
      expect([d.group,d.index,d.itemId,d.before,d.after]).toEqual(['first',0,280,2,1]);
      expect(d.draws.map(x=>x.divisor)).toEqual([10,10,3]);
      const updated=consumeEnemyStock(p.stocks,d);
      expect(updated[0].count).toBe(1);expect(updated[1].count).toBe(4);expect(p.stocks[0].count).toBe(2);
      expect(()=>consumeEnemyStock(updated,d)).toThrow();
    }
  });
  it('uses second group preference, skips empty slots and avoids mod3 when only the last slot remains',()=>{
    const p=stock(stock(profile(0x0503),0,280,1),4,141,2),d=choose(p,0,4);
    expect(d.kind).toBe('stock');if(d.kind==='stock')expect([d.group,d.index,d.itemId]).toEqual(['second',4,141]);
    expect(d.draws.map(x=>x.divisor)).toEqual([10,10]);
  });
  it('falls back to second group after an empty first group and then to normal if both are empty',()=>{
    const d=choose(stock(profile(3),3,141,1),0,9,2);
    expect(d.kind).toBe('stock');if(d.kind==='stock')expect(d.index).toBe(3);
    const empty=choose(profile(0),0,0);
    expect(empty.kind).toBe('normal');expect(empty.draws.length).toBe(2);
  });
  it('prefers the low-HP recovery group before any probability roll',()=>{
    const d=choose(stock(profile(0x090000,10),5,331,1),2);
    expect(d.kind).toBe('stock');if(d.kind==='stock')expect([d.group,d.itemId]).toEqual(['recovery',331]);
    expect(d.draws.map(x=>x.divisor)).toEqual([3]);
  });
  it('uses the original low-HP retreat chance and mod3 outcome',()=>{
    const exit=choose(profile(0x030000,10),2,2);
    expect(exit.kind).toBe('retreat');if(exit.kind==='retreat')expect(exit.halveGauge).toBe(true);
    const delay=choose(profile(0x030000,10),2,1);
    expect(delay.kind).toBe('delay');
    const noExit=choose(profile(0x030000,10),3,9);
    expect(noExit.kind).toBe('normal');expect(noExit.draws.length).toBe(2);
  });
  it('unconditional retreat byte >=10 bypasses HP and recovery stock checks',()=>{
    const d=choose(stock(profile(0x0a0000,10),5,331,1),2);
    expect(d.kind).toBe('retreat');if(d.kind==='retreat')expect(d.halveGauge).toBe(false);
    expect(d.draws.map(x=>x.divisor)).toEqual([3]);
  });
  it('recognizes zero normal action and rejects bad source profiles before drawing',()=>{
    const p=profile();p.normalAction=0;expect(choose(p,9).kind).toBe('idle');
    const r=random(5);expect(()=>planEnemyAction({...p,hp:0},r)).toThrow();expect(r.cursor).toBe(0);
  });
});
const action=(flags:number,basePower=10):ActionDefinition=>({id:23,offset:0,animation:1,basePower,flags,field04:0,field06:0,field0e:0,field10:0,field14:0});
const actor=(overrides={})=>newHitActor({name:'Test',hp:30,maxHp:30,attack:99,defense:99,actionId:1,actionParameter:0,
  effectMask:0,evadeWord:0xff000000,gauge:999,...overrides});
const counters=()=>({evadeCounter:0,criticalCounter:0,suppressRandom:false});
describe('Selected single-target stock action numeric subset',()=>{
  it('uses the action base power without normal attack addition, physical defense or evasion',()=>{
    const hit=resolveStockHit(actor(),actor(),action(0xa0000014),random(1),counters());
    expect(hit.amount).toBe(12);expect(hit.target.shownHp).toBe(18);
    expect(hit.random.map(d=>d.divisor)).toEqual([2]);expect(hit.nextCursor).toBe(4);
  });
  it('applies three elemental effect masks in the original group positions',()=>{
    for(const [flag,bit] of [[0xa1000000,0x80000],[0xa0800000,0x2000],[0xa0200000,0x80]]){
      const reduced=resolveStockHit(actor(),actor({effectMask:bit>>>1}),action(flag),random(0),counters());
      expect(reduced.afterResistance).toBe(5);expect(reduced.amount).toBe(6);
      const immune=resolveStockHit(actor(),actor({effectMask:bit}),action(flag),random(0),counters());
      expect(immune.amount).toBe(0);expect(immune.random.length).toBe(0);
    }
  });
  it('inverts recovery-group effect bit as in 32456 and caps actual HP',()=>{
    const hit=resolveStockHit(actor(),actor({hp:15}),action(0xe2000000,30),random(0),counters());
    expect(hit.kind).toBe('heal');expect(hit.amount).toBe(31);expect(hit.target.hp).toBe(30);
    const reversed=resolveStockHit(actor(),actor({effectMask:0x00200000}),action(0xe2000000,10),random(0),counters());
    expect(reversed.kind).toBe('damage');expect(reversed.target.shownHp).toBe(19);
  });
  it('normalizes the stock scheduling bit without adding physical defense or evasion',()=>{
    for(const flags of [0x80000000,0x80080000,0xa0080004]){
      const hit=resolveStockHit(actor(),actor(),action(flags,20),random(1),counters());
      expect(hit.amount).toBe(22);expect(hit.random.length).toBe(1);
      expect(hit.target.shownHp).toBe(8);
    }
  });
  it('rejects status, area and unsupported actions rather than silently using ordinary attacks',()=>{
    for(const flags of [0x88480000,0xb1000000,0xa0420000,0x84000000]){
      expect(supportsStockHit(action(flags))).toBe(false);
      expect(()=>resolveStockHit(actor(),actor(),action(flags),random(0),counters())).toThrow();
    }
  });
});
