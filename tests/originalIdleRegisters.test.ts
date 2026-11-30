import {describe,it,expect} from 'vitest';
import {advanceOriginalIdleRegisters,chooseOriginalStance,originalMainScanClock} from '../src/core/battle/OriginalIdleRegisters.js';
import {ORIGINAL_DEFEND,ORIGINAL_REST,applyOriginalStanceAmount} from '../src/core/battle/OriginalStance.js';
import {newHitActor,resolvePhysicalHit,resolveStockHit} from '../src/core/battle/PhysicalHit.js';
import {OriginalRandom} from '../src/core/battle/OriginalRandom.js';
import type {BattleActionActor} from '../src/core/battle/OriginalBattleAction.js';
import type {ActionDefinition} from '../src/core/battle/BattleCatalog.js';
const source=newHitActor({name:'test',hp:80,maxHp:100,attack:40,defense:0,actionId:1,actionParameter:12,effectMask:0,evadeWord:0,gauge:999});
const frame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1};
const pose:BattleActionActor={slot:2,id:1,type:0,position:20,target:20,home:20,direction:6,animation:1,variant:2,phaseWord:0x0202,movementWord:1,flags:source.flags,hp:80,maxHp:100,frame,actionKind:1,actionBits:0,actionWord:0,savedAnimation:0,targetLocks:0};
describe('Original post-dispatch gauge and stance registers',()=>{
 it('increments the actual byte before each scan and resets after the 50th',()=>{
   let counter=0;for(let i=1;i<=150;i++){const q=originalMainScanClock(counter);expect(q.clock).toBe((i-1)%50+1);counter=q.after;}expect(counter).toBe(0);
   expect(originalMainScanClock(255)).toEqual({clock:0,after:0});
 });
 it('applies original phase17 confirmation without healing or advancing RNG',()=>{
   const a=chooseOriginalStance(source,pose,'rest');
   expect(a.actor).toEqual({...source,gauge:0,flags:0x80020000});
   expect(a.pose.variant).toBe(8);expect(a.pose.phaseWord).toBe(2);expect(a.pose.flags>>>0).toBe(0x80020000);
   expect(pose.variant).toBe(2);expect(source.gauge).toBe(999);
   expect(()=>chooseOriginalStance({...source,gauge:998},pose,'defend')).toThrow();
 });
 it('regenerates only the current HP word at the clock boundary',()=>{
   const a=chooseOriginalStance(source,pose,'rest');
   const q=advanceOriginalIdleRegisters(a.actor,a.pose,40,999,49);expect(q.actor.hp).toBe(80);
   const r=advanceOriginalIdleRegisters(q.actor,q.pose,40,999,50);
   expect(r.actor.hp).toBe(84);expect(r.actor.shownHp).toBe(80);expect(r.actor.previousHp).toBe(80);
   expect(r.pose.hp).toBe(84);expect(r.actor.gauge).toBe(20);
 });
 it('clears either stance when the gauge crosses cap, restoring variant2 and saved animation',()=>{
   for(const stance of ['defend','rest'] as const){
     const a=chooseOriginalStance(source,pose,stance);
     const q=advanceOriginalIdleRegisters({...a.actor,gauge:998},{...a.pose,savedAnimation:0x80001},40,999,49);
     expect(q.actor.gauge).toBe(999);expect(q.actor.flags).toBe(0x80000000);expect(q.pose.variant).toBe(2);
     expect(q.pose.savedAnimation).toBe(0x20001);expect(q.event?.stanceCleared).toBe(true);
   }
 });
 it('skips nonzero phases, hidden, inactive and exit/bit22/defeat registers',()=>{
   const a=chooseOriginalStance(source,pose,'rest');
   for(const p of [{...a.pose,phaseWord:16<<16},{...a.pose,type:3},{...a.pose,flags:0},...([4,0x200000,0x400000].map(bit=>({...a.pose,flags:(a.pose.flags|bit)>>>0})))])
     expect(advanceOriginalIdleRegisters(a.actor,p,40,999,50).actor).toEqual(a.actor);
 });
 it('does the native quarter subtraction and one-time half addition in order',()=>{
   expect(applyOriginalStanceAmount(31,ORIGINAL_DEFEND)).toEqual({amount:24,flags:ORIGINAL_DEFEND});
   expect(applyOriginalStanceAmount(31,ORIGINAL_REST)).toEqual({amount:46,flags:0});
   expect(applyOriginalStanceAmount(31,ORIGINAL_DEFEND|ORIGINAL_REST)).toEqual({amount:36,flags:0});
   expect(applyOriginalStanceAmount(0xffffffff,ORIGINAL_DEFEND).amount).toBe(0);
 });
 it('changes actual hit arithmetic after formation, before the same random bonus; lethal clears stance',()=>{
   const a:ActionDefinition={id:1,offset:0,animation:1,basePower:5,field04:0,field06:0,flags:0x84000000,field0e:0,field10:0,field14:0};
   const rng=new OriginalRandom(new Uint8Array(8192)),c={evadeCounter:0,criticalCounter:0,suppressRandom:false};
   const normal=resolvePhysicalHit(source,source,a,rng,c,'direct',0,undefined,true);
   const defend=resolvePhysicalHit(source,{...source,flags:0x80040000},a,rng,c,'direct',0,undefined,true);
   const rest=resolvePhysicalHit(source,{...source,flags:0x80020000},a,rng,c,'direct',0,undefined,true);
   const base=normal.afterResistance;
   expect(defend.amount).toBe(normal.amount-(base>>>2));expect(defend.target.flags&ORIGINAL_DEFEND).toBe(ORIGINAL_DEFEND);
   expect(rest.amount).toBe(normal.amount+(base>>>1));expect(rest.target.flags&ORIGINAL_REST).toBe(0);
   expect(defend.random).toEqual(normal.random);expect(rest.random).toEqual(normal.random);
   const lethal=resolvePhysicalHit(source,{...source,hp:1,flags:0x80040000},a,rng,c,'direct',0,undefined,true);
   expect(lethal.lethal).toBe(true);expect(lethal.target.flags&ORIGINAL_DEFEND).toBe(0);
 });
 it('does not alter MP recovery or consume rest flags on evasion',()=>{
   const rng=new OriginalRandom(new Uint8Array(8192)),c={evadeCounter:0,criticalCounter:0,suppressRandom:false};
   const a:ActionDefinition={id:1,offset:0,animation:11,basePower:5,field04:0,field06:0,flags:0xe0010000,field0e:0,field10:0,field14:0};
   const t={...source,mp:0,maxMp:100,flags:0x80020000};
   const q=resolveStockHit(source,t,a,rng,c,undefined,true);expect(q.target.flags&ORIGINAL_REST).toBe(ORIGINAL_REST);
   const miss=resolvePhysicalHit(source,{...source,evadeWord:0x0a000000,flags:0x80020000},{...a,animation:1,flags:0x84000000},rng,c,'direct',0,undefined,true);
   expect(miss.kind).toBe('miss');expect(miss.target.flags&ORIGINAL_REST).toBe(ORIGINAL_REST);
 });
});
