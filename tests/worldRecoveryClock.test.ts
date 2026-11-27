import {describe,it,expect} from 'vitest';
import {tickWorldRecovery,projectHourAdvanceLoop,type WorldRecoveryClock} from '../src/core/time/WorldRecoveryClock.js';
const clock=(extra:Partial<WorldRecoveryClock>={}):WorldRecoveryClock=>({hour:12,minute:9,subtick:17,elapsedHours:0,elapsedMinutes:59,elapsedSubtick:17,control:4,...extra});
const party=()=>Array.from({length:5},()=>({hp:5,maxHp:10,mp:3,maxMp:4}));
describe('Original world time / recovery',()=>{
 it('recovers at exact ten-minute boundary and saturates HP/MP',()=>{
  const c=clock(),p=party(),r=tickWorldRecovery(c,p,9);
  expect(r.party[0]).toEqual({hp:10,maxHp:10,mp:4,maxMp:4});
  expect(r.pulse?.amount).toBe(5);expect(r.clock.minute).toBe(10);
  expect(r.clock.elapsedHours).toBe(1);expect(r.clock.elapsedMinutes).toBe(0);
  expect(p[0].hp).toBe(5);expect(c.minute).toBe(9);
 });
 it('does not recover on ordinary counter update',()=>expect(tickWorldRecovery(clock({subtick:0}),party(),1).pulse).toBe(undefined));
 it('drains only HP when original control bit is cleared during daytime',()=>{
  const r=tickWorldRecovery(clock({control:0}),party(),1);
  expect(r.pulse?.kind).toBe('evening-drain');expect(r.party[0].hp).toBe(4);expect(r.party[0].mp).toBe(3);
 });
 it('clears recovery at 21h and enables it at 6h',()=>{
  expect(tickWorldRecovery(clock({hour:20,minute:59,subtick:16}),party(),1).clock.control).toBe(0);
  expect(tickWorldRecovery(clock({hour:5,minute:57,subtick:12,control:0}),party(),1).clock.control).toBe(4);
 });
 it('preserves original evening and overnight counter rates',()=>{
  expect(tickWorldRecovery(clock({hour:19,minute:1,subtick:16}),party(),1).clock.minute).toBe(2);
  expect(tickWorldRecovery(clock({hour:21,minute:1,subtick:14}),party(),1).clock.minute).toBe(2);
  expect(tickWorldRecovery(clock({hour:22,minute:1,subtick:12}),party(),1).clock.minute).toBe(3);
  expect(tickWorldRecovery(clock({hour:3,minute:1,subtick:12}),party(),1).clock.minute).toBe(4);
 });
 it('rejects unsupported input before mutation',()=>{
  expect(()=>tickWorldRecovery(clock({minute:60}),party(),1)).toThrow();
  expect(()=>tickWorldRecovery(clock(),party(),0)).toThrow();
  expect(()=>tickWorldRecovery(clock(),party().slice(1),1)).toThrow();
 });
});

describe('World counter register side effects and forced hour advance',()=>{
 it('uses last slot MP and recovery amount as elapsed counter operands after a recovery pulse',()=>{
   const p=party(),r=tickWorldRecovery(clock({elapsedSubtick:13,elapsedMinutes:10}),p,9);
   expect(r.clock.elapsedSubtick).toBe(17);expect(r.clock.elapsedMinutes).toBe(10);
   const crossed=tickWorldRecovery(clock({elapsedSubtick:14,elapsedMinutes:10}),p,9);
   expect(crossed.clock.elapsedSubtick).toBe(0);expect(crossed.clock.elapsedMinutes).toBe(15);
 });
 it('halves drain inside the original five-slot loop, with minimum one',()=>{
   const p=Array.from({length:5},()=>({hp:40,maxHp:40,mp:3,maxMp:4}));
   const r=tickWorldRecovery(clock({control:0,elapsedSubtick:0,elapsedMinutes:0}),p,63);
   expect(r.pulse?.slotAmounts).toEqual([16,8,4,2,1]);
   expect(r.party.map(s=>s.hp)).toEqual([24,32,36,38,39]);
   expect(r.clock.elapsedSubtick).toBe(0);expect(r.clock.elapsedMinutes).toBe(1);
 });
 it('uses level-derived EDX even on a night-idle pulse',()=>{
   const r=tickWorldRecovery(clock({hour:22,minute:8,subtick:12,control:0,elapsedSubtick:12,elapsedMinutes:0}),party(),9);
   expect(r.pulse?.kind).toBe('night-idle');expect(r.clock.elapsedMinutes).toBe(5);
 });
 it('advances from 20 through hour24, midnight, and 6 without inventing healing',()=>{
   const p=party(),c=clock({hour:20,control:4});
   const r=projectHourAdvanceLoop(c,p,1);
   expect(r.hours).toEqual([21,22,23,24,0,1,2,3,4,5,6]);
   expect(r.clock.hour).toBe(6);expect(r.clock.minute).toBe(0);expect(r.clock.control&4).toBe(4);
   expect(r.party).toEqual(p);expect(r.complete).toBe(false);expect(c.hour).toBe(20);
 });
 it('during daylight the original loop runs once, not until next dawn',()=>{
   const r=projectHourAdvanceLoop(clock({hour:12,control:4}),party(),1);
   expect(r.hours).toEqual([13]);expect(r.clock.hour).toBe(13);
 });
});
