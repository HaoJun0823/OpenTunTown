import {describe,it,expect} from 'vitest';
import {planOriginalEffectTick} from '../src/core/battle/OriginalEffectClock.js';
import {nativeEffectPhase,nativeEffectLocks,seedNativeEffect,type BattleStatusEffect} from '../src/core/battle/BattleEffectPool.js';
import {OriginalRandom} from '../src/core/battle/OriginalRandom.js';
import {newHitActor} from '../src/core/battle/PhysicalHit.js';
import type {RuntimeActor} from '../src/core/battle/BattleRuntime.js';
import {AnimationCatalog} from '../src/core/scene/Animation.js';
import {OriginalBattleActionRuntime} from '../src/core/battle/OriginalBattleAction.js';

const grid={width:24,height:12,dataOffset:20,cells:new Uint32Array(288)};
const at=(x:number,y:number)=>20+4*(y*24+x);
const random=new OriginalRandom(new Uint8Array(8192));
const counters={evadeCounter:0,criticalCounter:0,suppressRandom:true};
const base={attack:16,gaugeRate:12,evadeWord:0};
function actor(key:string,slot:number,sceneEntityIndex=slot+5):RuntimeActor{
 return {...newHitActor({name:key,hp:1000,maxHp:1000,attack:8,defense:10,actionId:1,actionParameter:1,
   effectMask:0,evadeWord:0x0a000000,gauge:40}),key,slot,side:key.startsWith('P')?'party':'enemy',
   entityId:slot+1,entityType:0,active:true,sceneEntityIndex,positionOffset:at(8,4),gaugeCap:999,gaugeRate:6,statusBits:0x381};
}
function effect(kind:BattleStatusEffect['kind'],remaining=2,interval=0,target='E0'):BattleStatusEffect{
 return {poolSlot:0,kind,target,remaining,interval,elapsed:0,power:8,actionParameter:1,native:seedNativeEffect(at(4,4))};
}
const pose=()=>({flags:0x80000000,footprintWidth:2,direction:4});
const draw=(r:ReturnType<typeof seedNativeEffect>)=>({registers:{...r,draws:r.draws+1},frames:[],sounds:[]});
function phaseOf(effect:BattleStatusEffect):number{
 const native=effect.native;if(!native)throw new Error('Expected original native effect registers');
 return native.phaseWord>>>16;
}
const tick=(roster:RuntimeActor[],effects:BattleStatusEffect[],n=1,p=pose)=>planOriginalEffectTick(roster,effects,random,counters,n,()=>base,p,draw,6,4);
describe('Native type7 phase5/22..26 lifecycle',()=>{
 it('arms then executes, then expires through a further phase5 scan for every nonperiodic kind',()=>{
   for(const kind of ['gauge-lock','evade-boost','attack-reduce','haste','slow'] as const){
     const a=actor('E0',0),e=effect(kind,1),first=tick([a],[e]);
     const locked=first.effects[0];
     expect(phaseOf(locked)).toBe(nativeEffectPhase(kind));
     expect(locked.remaining).toBe(1);expect(locked.native?.locked).toBe(true);
     expect(locked.native?.targetPosition).toBe(a.positionOffset-16);
     expect(nativeEffectLocks(first.effects,'E0')).toBe(1);
     expect(first.roster[0].gauge).toBe(a.gauge);
     const second=tick(first.roster,first.effects,2);
     expect(second.effects[0].remaining).toBe(0);expect(phaseOf(second.effects[0])).toBe(5);
     expect(nativeEffectLocks(second.effects,'E0')).toBe(0);expect(second.events).toEqual([]);
     expect(second.roster[0].gauge).toBe(kind==='gauge-lock'?0:40);
     const third=tick(second.roster,second.effects,3),last=tick(third.roster,third.effects,4);
     expect(last.effects).toEqual([]);expect(last.events[0]).toEqual({kind:'expired',tick:4,poolSlot:0,target:'E0',effectKind:kind,reason:'finished'});
     expect(last.roster[0].gaugeRate).toBe(12);expect(last.roster[0].attack).toBe(16);
     expect(last.roster[0].evadeWord).toBe(0);expect(last.roster[0].statusBits).toBe(0);
     expect(e.remaining).toBe(1);expect(e.native?.scans).toBe(0);expect(a.statusBits).toBe(0x381);
   }
 });
 it('waits exactly interval scans and consumes periodic power only in phase22',()=>{
   const a=actor('E0',0),e=effect('periodic-hit',2,3);
   const one=tick([a],[e]);expect(one.effects[0].elapsed).toBe(1);expect(one.events).toEqual([]);
   const two=tick(one.roster,one.effects,2),three=tick(two.roster,two.effects,3);
   expect(phaseOf(three.effects[0])).toBe(22);expect(three.effects[0].remaining).toBe(2);
   expect(three.roster[0].hp).toBe(1000);
   const four=tick(three.roster,three.effects,4);
   expect(four.effects[0].remaining).toBe(1);expect(four.effects[0].elapsed).toBe(0);
   expect(four.effects[0].native?.phaseWord).toBe(5<<16);expect(four.events[0].kind).toBe('pulse');
   expect(four.roster[0].hp<1000).toBe(true);expect(random.cursor).toBe(0);
 });
 it('waits on original target bit28 without consuming a repeat or allocating another lock',()=>{
   const a=actor('E0',0),e=effect('gauge-lock');
   const blocked=tick([a],[e],1,()=>({...pose(),flags:0x90000000}));
   expect(blocked.effects[0].elapsed).toBe(1);expect(phaseOf(blocked.effects[0])).toBe(5);
   expect(blocked.effects[0].remaining).toBe(2);expect(nativeEffectLocks(blocked.effects,'E0')).toBe(0);
   const q=tick(blocked.roster,blocked.effects,2);expect(phaseOf(q.effects[0])).toBe(23);
 });
 it('checks periodic cure bits at phase22, but nonperiodic effects retain their actual repeats after a cure',()=>{
   const a=actor('E0',0);a.statusBits=0;
   const p=tick([a],[effect('periodic-hit',3,1)]),q=tick(p.roster,p.effects,2);
   expect(q.effects).toEqual([]);expect(q.events[0].kind).toBe('expired');
   expect(q.roster[0].hp).toBe(a.hp);
   const lock=tick([a],[effect('gauge-lock',3)]),r=tick(lock.roster,lock.effects,2);
   expect(r.effects[0].remaining).toBe(2);expect(r.roster[0].gauge).toBe(0);
 });
 it('uses ORC order for retargeting; a periodic effect expires against its original target instead',()=>{
   const old=actor('E0',0,8),first=actor('E1',1,20),later=actor('E2',2,6);old.flags|=4;
   const q=tick([later,old,first],[effect('slow')]);expect(q.effects[0].target).toBe('E1');
   const p=tick([later,old,first],[effect('periodic-hit',3,1)]);
   expect(p.effects[0].target).toBe('E0');expect(p.effects[0].remaining).toBe(0);
   const last=tick(p.roster,p.effects,2);expect(last.effects).toEqual([]);expect(last.roster.find(x=>x.key==='E1')?.hp).toBe(1000);
 });
 it('scans the appended pool in index order and keeps simultaneous target locks independent',()=>{
   const a=actor('E0',0),e=effect('slow'),f={...effect('haste'),poolSlot:4};
   const q=tick([a],[f,e]);expect(q.effects.map(x=>x.poolSlot)).toEqual([0,4]);
   expect(nativeEffectLocks(q.effects,'E0')).toBe(2);
   const r=tick(q.roster,q.effects,2);expect(nativeEffectLocks(r.effects,'E0')).toBe(0);
   expect(r.effects.map(x=>x.remaining)).toEqual([1,1]);
 });
 it('rejects an invalid effect clock or draw atomically',()=>{
   const a=actor('E0',0),e=effect('haste');e.native!.locked=true;
   expect(()=>tick([a],[e])).toThrow();expect(e.native?.scans).toBe(0);
   e.native!.locked=false;
   expect(()=>planOriginalEffectTick([a],[e],random,counters,1,()=>base,pose,()=>{throw Error('bad GF');},6,4)).toThrow();
   expect(e.elapsed).toBe(0);expect(a.gauge).toBe(40);expect(random.cursor).toBe(0);
 });
});
describe('Anonymous GF404 gate',()=>{
 it('draws actual direction-independent frame bytes without progressing effect phase or repeats',()=>{
   const b=new Uint8Array(4096),v=new DataView(b.buffer);
   v.setUint32(0,8,true);b.set([68,79,77,79],4);
   v.setUint32(8+4*403,1700,true);
   for(let d=0;d<4;d++)v.setUint32(1700+4*d,1800,true);
   [0xfd,1,41,0,0,0x0101,0xffff].forEach((n,i)=>v.setUint16(1800+2*i,n,true));
   const rt=new OriginalBattleActionRuntime(new AnimationCatalog(b),grid,()=>{});
   const r=seedNativeEffect(at(4,4));r.phaseWord=(23<<16)|2;
   const q=rt.advanceEffectGF(r);
   expect(q.registers.phaseWord>>>16).toBe(23);expect(q.registers.scans).toBe(0);
   expect(q.registers.frame?.frameIndex).toBe(41);expect(q.registers.draws).toBe(1);
   const next=rt.advanceEffectGF(q.registers);expect(next.frames.length).toBe(0);expect(next.registers.draws).toBe(1);
   expect(r.frame).toBe(undefined);
 });
});
