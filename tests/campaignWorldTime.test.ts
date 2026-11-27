import {describe,it,expect} from 'vitest';
import {advanceCampaignWorldTime,type CampaignWorldTime} from '../src/compat/campaign/save/CampaignWorldTime.js';
import {createScriptState,type ScriptState} from '../src/core/script/ScriptVM.js';
import type {SceneScriptSnapshot} from '../src/core/scene/SceneWorld.js';
import type {ProgressSlot} from '../src/core/battle/WebBattleProgress.js';

function fixture(){
 const slots:ProgressSlot[]=Array.from({length:5},(_,i)=>({
  slot:i,entityId:i===0?435:i===4?1:0,active:i===0||i===4,
  hp:i===0?18:i===4?6:1,maxHp:i===0?28:i===4?31:1,
  mp:i===0?0:i===4?15:0,maxMp:i===0?10:i===4?15:0,
  level:i===0||i===4?5:1,experience:i===0||i===4?48:0,base:[0,0,0]
 }));
 const state:ScriptState={...createScriptState(239),battle:{source:'continuous-campaign-v49',rngCursor:4440,creativePoints:35,slots,
 completed:['202/1','202/2','202/2@517','222/4','300/15','300/16','300/17']}};
 const s={recruitedFollower:{entityId:435,profile:{hp:18,maxHp:28,mp:0,maxMp:10}}} as unknown as SceneScriptSnapshot;
 const seed:CampaignWorldTime={clock:{hour:10,minute:10,subtick:0,elapsedHours:2,elapsedMinutes:22,elapsedSubtick:0,control:4},calls:0,pulses:[]};
 return {s,state,seed};
}
describe('Committed campaign world-time transaction',()=>{
 it('uses original 10-minute pulses and keeps carried follower in sync',()=>{
  const {s,state,seed}=fixture(),r=advanceCampaignWorldTime(s,state,seed,1620);
  expect(r.run.pulses.length).toBe(9);expect(r.run.clock.hour).toBe(11);expect(r.run.clock.minute).toBe(40);
  expect(r.state.battle!.slots[0].hp).toBe(28);expect(r.state.battle!.slots[0].mp).toBe(10);
  expect(r.state.battle!.slots[4].hp).toBe(31);expect(r.snapshot.recruitedFollower!.profile.hp).toBe(28);
  expect(state.battle!.slots[0].hp).toBe(18);expect(s.recruitedFollower!.profile.mp).toBe(0);expect(seed.calls).toBe(0);
  expect(r.state.money).toBe(239);expect(r.state.battle!.rngCursor).toBe(4440);
 });
 it('combines batches without losing a partial minute or changing pulse history',()=>{
  const {s,state,seed}=fixture(),a=advanceCampaignWorldTime(s,state,seed,179),b=advanceCampaignWorldTime(a.snapshot,a.state,a.run,1);
  const c=advanceCampaignWorldTime(s,state,seed,180);
  expect(b.state).toEqual(c.state);expect(b.run).toEqual(c.run);expect(b.snapshot).toEqual(c.snapshot);
  expect(a.run.pulses.length).toBe(0);expect(b.run.pulses.length).toBe(1);
 });
 it('fails closed on unsupported drain defeat, invalid counts or a mismatched follower',()=>{
  const {s,state,seed}=fixture();
  expect(()=>advanceCampaignWorldTime(s,state,seed,0)).toThrow();
  expect(()=>advanceCampaignWorldTime(s,state,seed,3601)).toThrow();
  s.recruitedFollower!.profile.hp=17;
  expect(()=>advanceCampaignWorldTime(s,state,seed,1)).toThrow();
  s.recruitedFollower!.profile.hp=18;state.battle!.slots[4].hp=1;
  seed.clock={...seed.clock,hour:12,minute:9,subtick:17,control:0};
  expect(()=>advanceCampaignWorldTime(s,state,seed,1)).toThrow();
  expect(state.battle!.slots[4].hp).toBe(1);expect(seed.calls).toBe(0);
 });
});
