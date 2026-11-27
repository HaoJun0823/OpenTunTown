import {tickWorldRecovery,type WorldRecoveryClock,type RecoveryPulse} from '../../../core/time/WorldRecoveryClock.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {cloneBattleProgress} from '../../../core/battle/WebBattleProgress.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';

export interface CampaignWorldTime{
 clock:WorldRecoveryClock;calls:number;pulses:RecoveryPulse[];
}
/** Explicit Web schedule: a caller chooses how many numeric counter
 * updates to execute. The DOS real-time scheduler and unrelated NPC
 * behaviors are not inferred from elapsed wall time. Pure draft. */
export function advanceCampaignWorldTime(s:SceneScriptSnapshot,state:ScriptState,seed:CampaignWorldTime,calls:number){
 if(!state.battle||!s.recruitedFollower||!Number.isSafeInteger(calls)||calls<1||calls>3600||
    !Number.isSafeInteger(seed.calls)||seed.calls<0||seed.calls+calls>65536)
   throw new Error('Invalid campaign world counter budget');
 const draft=cloneScriptState(state),b=draft.battle!,run=structuredClone(seed);
 const f=s.recruitedFollower,old=b.slots[0];
 if(old.entityId!==f.entityId||old.hp!==f.profile.hp||old.mp!==f.profile.mp||
    old.maxHp!==f.profile.maxHp||old.maxMp!==f.profile.maxMp)
   throw new Error('Original carried follower profile mismatch');
 for(let i=0;i<calls;i++){
   const r=tickWorldRecovery(run.clock,b.slots,b.slots[4].level);
   run.clock=r.clock;run.calls++;
   for(let j=0;j<5;j++){b.slots[j].hp=r.party[j].hp;b.slots[j].mp=r.party[j].mp;}
   if(b.slots.some(q=>q.active&&q.hp===0))throw new Error('World drain defeat recovery not migrated');
   if(r.pulse)run.pulses.push(r.pulse);
 }
 draft.battle=cloneBattleProgress(b);
 const q=b.slots[0],snapshot={...s,recruitedFollower:{...structuredClone(f),profile:{...f.profile,hp:q.hp,mp:q.mp}}};
 return {snapshot,state:draft,run};
}
