import {describe,it,expect} from 'vitest';
import {enterBattleClockControl,restoreBattleClockControl,advanceToRecoveryPulse} from '../src/core/time/WorldRecoveryClock.js';
import {DefeatRecoverySession,type DefeatRecoveryPlan} from '../src/compat/campaign/save/DefeatRecoverySession.js';
import type {BattleSettlement} from '../src/core/battle/BattleSettlement.js';
import {ChapterScripts,CHAPTER_HEADER_SIZE,CHAPTER_ENTRY_COUNT} from '../src/core/script/ChapterScripts.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import type {ProgressSlot} from '../src/core/battle/WebBattleProgress.js';
const scenario=(hour=6,minute=9,subtick=17,control=4)=>({hour,minute,subtick,control,elapsedHours:0,elapsedMinutes:0,elapsedSubtick:0});
const slots=():ProgressSlot[]=>Array.from({length:5},(_,slot)=>({slot,entityId:slot===0?435:slot===4?1:0,
 active:slot===0||slot===4,hp:slot===0?12:slot===4?19:1,maxHp:slot===0?19:slot===4?21:1,
 mp:slot===0||slot===4?5:0,maxMp:slot===0||slot===4?5:0,level:1,experience:slot===0||slot===4?2:0,
 base:slot===0?[6,4,20]:slot===4?[8,6,25]:[0,0,0]}));
const fixture=()=>{
 const s=createScriptState(130);s.flags=[504];s.recordIds=[63];s.inventory=[{id:331,count:1}];s.audio={current:[43,0,0,0,0,4095,0,0,0,0]};
 s.battle={source:'continuous-campaign-v30',slots:slots(),rngCursor:168,creativePoints:2,completed:['202/1']};
 const r:BattleSettlement={sceneId:202,encounterId:2,initialCursor:168,outcome:1,actions:9,rngCursor:320,
  party:s.battle.slots.map(x=>({sourceSlot:x.slot,entityId:x.entityId,eligible:false,hp:x.active?0:x.hp,maxHp:x.maxHp})),
  enemyReset:[{entityId:562,sceneEntityIndex:52,hpBefore:36,hpAfter:45,type3OnVictory:false},{entityId:545,sceneEntityIndex:53,hpBefore:40,hpAfter:40,type3OnVictory:false}],
  inventoryAfter:[]};
 const plan={sceneId:202,encounterId:2,rngCursor:320,enemyReset:r.enemyReset,
  retainedParty:r.party.map(({sourceSlot,entityId,hp,maxHp})=>({sourceSlot,entityId,hp,maxHp})),
  retreatTile:{x:77,y:25},geometry:{leadCandidate:{lead:{x:77,y:24},camera:{x:59,y:5},leadOffset:22792}},retreatReplay:{sweeps:23},complete:false} as DefeatRecoveryPlan;
 const items={definition:(id:number)=>{const fields=Array<number>(13).fill(0);if(id===151){fields[6]=1;fields[11]=13;}if(id===218)fields[7]=2;return {fields};}} as unknown as ItemCatalog;
 const ids=[[6,6,6,6],[6,6,6,6],[6,6,6,6],[6,6,6,6],[151,218,6,6]];
 // Synthetic exact 3-command suffix; no original assets in unit tests.
 const data=new Uint8Array(CHAPTER_HEADER_SIZE+0x4fd1);data[0]=77;data[1]=90;
 const v=new DataView(data.buffer,CHAPTER_HEADER_SIZE);
 for(let i=0;i<CHAPTER_ENTRY_COUNT;i++)v.setUint16(i*2,0x4fb1,true);
 const words=[0x2a,4,0,0,0,0,4095,0,0,0,0,0xb,507,1,0x4040,0xffff];
 words.forEach((w,i)=>v.setUint16(0x4fb1+2*i,w,true));
 // Directory is byte aligned at odd offsets, final sentinel is the last two bytes.
 const chapters=new Map([[2,new ChapterScripts(data)]]);
 return {s,r,plan,items,ids,chapters,make:()=>new DefeatRecoverySession(s,r,plan,items,ids,chapters)};
};
describe('Original battle control and clock pulse',()=>{
 it('round trips every captured byte, preserving unrelated live bits',()=>{
   for(let a=0;a<256;a++)for(let b=0;b<256;b++){
     const entry=enterBattleClockControl(a),out=restoreBattleClockControl(b,entry.captured);
     if(entry.control!==(a|20)||out!==((b&235)|(a&20)))throw new Error('Incorrect control masks');
   }
   expect(()=>restoreBattleClockControl(-1,0)).toThrow();
 });
 it('advances to a real original pulse, not a simulated instant refill',()=>{
   const p=slots().map(s=>({...s,hp:0})),r=advanceToRecoveryPulse(scenario(),p,1);
   expect(r.calls).toBe(1);expect(r.pulse.kind).toBe('day-recovery');expect(r.party[4].hp).toBe(1);expect(p[4].hp).toBe(0);
   const slow=advanceToRecoveryPulse(scenario(6,0,0,4),p,1);expect(slow.calls).toBe(180);
 });
});
describe('Unified isolated battle2 defeat recovery',()=>{
 it('retains actual bag delta, zero HP, MP, economy and recalculated stats without committing',()=>{
   const {s,r,make}=fixture(),before=structuredClone(s),result=make().snapshot;
   expect(result.slots[0].hp).toBe(0);expect(result.slots[4].hp).toBe(0);expect(result.slots[4].mp).toBe(5);
   expect(result.inventory).toEqual([]);expect(result.consumedBandages).toBe(1);
   expect(result.money).toBe(130);expect(result.rngCursor).toBe(320);expect(result.creativePoints).toBe(2);
   expect(result.slots[4].calculated).toEqual([9,8,25]);expect(result.slots[4].actionId).toBe(13);
   expect(result.commitAllowed).toBe(false);expect(result.clock).toBe(undefined);expect(s).toEqual(before);expect(r.inventoryAfter).toEqual([]);
 });
 it('rejects unrelated added or removed inventory, wrong roster and mismatched plan',()=>{
   const f=fixture();f.r.inventoryAfter=[{id:151,count:1}];expect(()=>f.make()).toThrow();
   f.r.inventoryAfter=[];f.r.party[4].hp=1;expect(()=>f.make()).toThrow();
   f.r.party[4].hp=0;f.plan.rngCursor=316;expect(()=>f.make()).toThrow();
 });
 it('runs isolated suffix exactly once before enabling an explicit clock seed',()=>{
   const {s,make}=fixture(),d=make();expect(()=>d.stepClock()).toThrow();
   expect(()=>d.startClockExperiment(scenario(),'test',4)).toThrow();
   const out=d.finishSuffix();expect(out.flags.includes(507)).toBe(true);expect(out.trace?.map(t=>t.opcode)).toEqual([42,11,16448]);
   expect(out.inventory).toEqual([]);expect(s.flags.includes(507)).toBe(false);expect(()=>d.finishSuffix()).toThrow();
 });
 it('supports actual pulse and reset on all five numeric slots, never writes baseline',()=>{
   const {s,make}=fixture(),d=make();d.finishSuffix();d.startClockExperiment(scenario(6,9,17,20),'day',4);
   expect(d.stepClock().slots.filter(s=>s.active).map(s=>s.hp)).toEqual([1,1]);
   expect(d.resetClock().slots.filter(s=>s.active).map(s=>s.hp)).toEqual([0,0]);
   expect(d.snapshot.clock).toBe(undefined);expect(d.snapshot.flags.includes(507)).toBe(true);expect(s.battle!.slots[4].hp).toBe(19);
 });
 it('does not turn the original forced hour loop into healing, respects evening drain',()=>{
   const d=fixture().make();d.finishSuffix();d.startClockExperiment(scenario(20,29,16,20),'evening',0);
   expect(d.stepClock().lastPulse?.kind).toBe('evening-drain');
   const r=d.forceHourLoop();expect(r.hours).toEqual([21,22,23,24,0,1,2,3,4,5,6]);
   expect(r.snapshot.slots.filter(s=>s.active).map(s=>s.hp)).toEqual([0,0]);
 });
 it('snapshots and caller inputs cannot mutate the active recovery session',()=>{
   const f=fixture(),d=f.make();const out=d.snapshot;out.slots[4].hp=999;out.flags.push(507);out.leadCandidate.lead.x=99;
   f.plan.geometry!.leadCandidate.lead.x=1;f.s.inventory[0].count=99;
   expect(d.snapshot.slots[4].hp).toBe(0);expect(d.snapshot.flags.includes(507)).toBe(false);expect(d.snapshot.leadCandidate.lead.x).toBe(77);
 });
});

describe('Batch46 recovered retry roster',()=>{
 it('requires suffix, explicit clock, and positive HP in both active slots',()=>{
   const d=fixture().make();expect(()=>d.retryState()).toThrow();
   d.finishSuffix();expect(()=>d.retryState()).toThrow();
   d.startClockExperiment(scenario(6,9,17,20),'day',4);expect(()=>d.retryState()).toThrow();
   d.stepClock();const s=d.retryState();
   expect(s.battle!.slots.filter(x=>x.active).map(x=>x.hp)).toEqual([1,1]);
   expect(s.battle!.rngCursor).toBe(320);expect(s.inventory).toEqual([]);
   expect(s.flags.includes(507)).toBe(true);
 });
 it('caps restored HP through repeated original clock pulses and keeps baseline unchanged',()=>{
   const f=fixture(),d=f.make();d.finishSuffix();d.startClockExperiment(scenario(6,9,17,20),'day',4);
   for(let i=0;i<21;i++)d.stepClock();
   const s=d.retryState();expect(s.battle!.slots[0].hp).toBe(19);expect(s.battle!.slots[4].hp).toBe(21);
   expect(s.battle!.slots[4].experience).toBe(2);expect(s.battle!.creativePoints).toBe(2);
   s.battle!.slots[4].hp=0;expect(d.retryState().battle!.slots[4].hp).toBe(21);
   expect(f.s.battle!.rngCursor).toBe(168);expect(f.s.inventory).toEqual([{id:331,count:1}]);
 });
});
