import {describe,it,expect} from 'vitest';
import {advanceOriginalHitDisplay,originalHitDisplayPending} from '../src/core/battle/OriginalHitDisplay.js';
import {newHitActor,settleHit,resolveStockHit} from '../src/core/battle/PhysicalHit.js';
import {OriginalRandom} from '../src/core/battle/OriginalRandom.js';
import type {ActionDefinition} from '../src/core/battle/BattleCatalog.js';
const seed=()=>({...newHitActor({name:'HP display',hp:100,maxHp:100,attack:10,defense:0,actionId:1,
 actionParameter:1,effectMask:0,evadeWord:0,gauge:30}),hpDisplayWord:0});
const damage=()=>({...seed(),shownHp:30,flags:0x80000008});
const step=(a:ReturnType<typeof seed>,n:number,mode:'numbers'|'bars'='numbers')=>{
 for(let i=0;i<n;i++)a=advanceOriginalHitDisplay(a,mode);return a;
};
describe('Native HP display 12F27 and 32239',()=>{
 it('number mode commits target HP at exactly 10, keeps pending flag until 30',()=>{
  const a=damage(),nine=step(a,9);
  expect(nine.hp).toBe(100);expect(nine.hpDisplayWord).toBe(9<<16);
  const ten=step(nine,1);expect(ten.hp).toBe(30);expect(ten.previousHp).toBe(100);
  expect(originalHitDisplayPending(ten)).toBe(true);
  const end=step(ten,20);expect(end.hp).toBe(30);expect(end.flags).toBe(0x80000000);
  expect(end.hpDisplayWord).toBe(30<<16);expect(step(end,5)).toEqual(end);
  expect(a.hp).toBe(100);
 });
 it('bar mode uses native displacement words and commits HP at 7, then shrinks the trailing value',()=>{
  const a=damage(),six=step(a,6,'bars');
  expect(six.hp).toBe(100);expect(six.hpDisplayWord).toBe((6<<16)|0xffff);
  const seven=step(six,1,'bars');expect(seven.hp).toBe(30);expect(seven.previousHp).toBe(100);
  const eight=step(seven,1,'bars');expect(eight.previousHp).toBe(91);expect(eight.hp).toBe(30);
  const done=step(eight,100,'bars');expect(done.previousHp).toBe(30);
  expect(done.flags).toBe(0x80000000);expect(done.hp).toBe(30);
 });
 it('recovery flags take the number mode and do not apply healing twice',()=>{
  const a={...seed(),hp:80,shownHp:80,previousHp:80,flags:0x80000018};
  const q=step(a,10,'bars');expect(q.hp).toBe(80);expect(q.hpDisplayWord).toBe(10<<16);
  expect(step(q,20,'bars').flags).toBe(0x80000000);
 });
 it('defeat bit is independent of pending display and survives its end',()=>{
  const a={...damage(),shownHp:0,gauge:0,flags:0x8000000c};
  const q=step(a,10);expect(q.hp).toBe(0);expect(q.flags).toBe(0x8000000c);
  expect(step(q,20).flags).toBe(0x80000004);
 });
 it('32239 resets the word unconditionally and settles previous damage before another hit',()=>{
  const t=step(damage(),4),q=settleHit(t);
  expect(q.hp).toBe(30);expect(q.previousHp).toBe(30);expect(q.hpDisplayWord).toBe(0);
  expect(settleHit({...seed(),hpDisplayWord:30<<16}).hpDisplayWord).toBe(0);
  const action:ActionDefinition={id:1,offset:0,animation:11,basePower:5,field04:0,field06:0,flags:0x80000000,field0e:0,field10:0,field14:0};
  const hit=resolveStockHit(seed(),t,action,new OriginalRandom(new Uint8Array(8192)),{evadeCounter:0,criticalCounter:0,suppressRandom:true});
  expect(hit.target.hp).toBe(30);expect(hit.target.shownHp).toBe(25);
  expect(hit.target.hpDisplayWord).toBe(0);expect(step({...hit.target,hpDisplayWord:0},10).hp).toBe(25);
 });
 it('preserves native special-reset pending and trailing HP independently of the new cap',()=>{
  const a={...damage(),hp:5,maxHp:5,nativeHpReset:true as const};
  expect(step(a,10).hp).toBe(30);expect(step(a,7,'bars').hp).toBe(30);
  expect(settleHit(a).hp).toBe(30);expect(settleHit(a).previousHp).toBe(30);
  const {nativeHpReset,...unmarked}=a;expect(()=>settleHit(unmarked)).toThrow();
 });
 it('absent native register retains compatibility path; invalid pending inputs reject without mutation',()=>{
  const a=damage();const {hpDisplayWord,...legacy}=a;
  expect(advanceOriginalHitDisplay(legacy,'numbers')).toEqual(legacy);
  const invalid={...a,hpDisplayWord:-1};expect(()=>advanceOriginalHitDisplay(invalid,'numbers')).toThrow();
  expect(invalid.hpDisplayWord).toBe(-1);
 });
});
