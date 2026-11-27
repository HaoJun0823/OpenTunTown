import {describe,it,expect} from 'vitest';
import {applyVerifiedVictory,cloneBattleProgress,type WebBattleProgress} from '../src/core/battle/WebBattleProgress.js';
import type {BattleSettlement} from '../src/core/battle/BattleSettlement.js';
import {cloneScriptState,createScriptState} from '../src/core/script/ScriptVM.js';
const progress=():WebBattleProgress=>({
  source:'original-resource-test',rngCursor:0,creativePoints:0,completed:[],
  slots:Array.from({length:5},(_,i)=>({slot:i,entityId:i===0?435:i===4?1:0,
    active:i===0||i===4,hp:21,maxHp:21,mp:5,maxMp:5,level:1,experience:0,base:[8,6,25]}))
});
const receipt=():BattleSettlement=>({
  sceneId:78,encounterId:1,initialCursor:0,outcome:2,actions:10,rngCursor:156,
  enemyReset:[{entityId:465,sceneEntityIndex:34,hpBefore:0,hpAfter:20,type3OnVictory:true},
    {entityId:466,sceneEntityIndex:35,hpBefore:0,hpAfter:15,type3OnVictory:true}],
  reward:{money:20,totalExperience:4,experiencePerSurvivor:2,creativePoints:3,survivors:2},
  party:progress().slots.map(s=>({sourceSlot:s.slot,entityId:s.entityId,eligible:s.active,hp:s.active?12:21,maxHp:21,
    ...(s.active?{growth:{complete:true,experienceBefore:0,experienceAfter:2,levelBefore:1,levelAfter:1,
      hpIncrease:0,mpIncrease:0,attackIncrease:0,defenseIncrease:0,rateIncrease:0,learning:[]}}:{})}))
});
describe('Native Web victory state',()=>{
  it('persists HP, experience, creative points and RNG without mutating seed',()=>{
    const p=progress(),n=applyVerifiedVictory(p,receipt());
    expect(n.slots[0].hp).toBe(12);expect(n.slots[4].experience).toBe(2);
    expect(n.creativePoints).toBe(3);expect(n.rngCursor).toBe(156);expect(n.completed).toEqual(['78/1']);
    expect(p).toEqual(progress());
  });
  it('applies a supported numerical level increase and refills HP and MP',()=>{
    const r=receipt();Object.assign(r.party[0].growth!,{levelAfter:2,hpIncrease:3,mpIncrease:2,attackIncrease:1,defenseIncrease:1,rateIncrease:1});
    const p=applyVerifiedVictory(progress(),r);
    expect(p.slots[0]).toEqual({...progress().slots[0],hp:24,maxHp:24,mp:7,maxMp:7,level:2,experience:2,base:[9,7,26]});
  });
  it('rejects duplicate application, other encounters, defeat and edited starting RNG',()=>{
    const p=progress(),r=receipt(),n=applyVerifiedVictory(p,r);
    for(const bad of [{...r,encounterId:2},{...r,outcome:1 as const},{...r,initialCursor:4}])
      expect(()=>applyVerifiedVictory(p,bad)).toThrow();
    expect(()=>applyVerifiedVictory(n,r)).toThrow();
  });
  it('rejects mixed survivors, stale growth and unimplemented skill insertion',()=>{
    const r=receipt();r.party[0].eligible=false;
    expect(()=>applyVerifiedVictory(progress(),r)).toThrow();
    const stale=receipt();stale.party[4].growth!.experienceBefore=1;
    expect(()=>applyVerifiedVictory(progress(),stale)).toThrow();
    const skill=receipt();skill.party[4].growth!.learning.push({level:2,itemId:9});
    expect(()=>applyVerifiedVictory(progress(),skill)).toThrow();
  });
  it('rejects impossible growth increments and nonnumeric rewards',()=>{
    const r=receipt();r.party[0].growth!.attackIncrease=1;
    expect(()=>applyVerifiedVictory(progress(),r)).toThrow();
    const bad=receipt();bad.reward!.creativePoints=-1;
    expect(()=>applyVerifiedVictory(progress(),bad)).toThrow();
  });
  it('validates stored ranges and isolates nested state',()=>{
    const p=progress(),state=cloneScriptState({...createScriptState(),battle:p});
    state.battle!.slots[0].base[0]=123;expect(p.slots[0].base[0]).toBe(8);
    expect(()=>cloneBattleProgress({...p,rngCursor:1})).toThrow();
    expect(()=>cloneBattleProgress({...p,completed:['fake']})).toThrow();
    p.slots[0].hp=22;expect(()=>cloneBattleProgress(p)).toThrow();
  });
});

describe('Original saved encounter scope',()=>{
  it('accepts scene 498 with exact original enemy binding and preserves legacy scope separately',()=>{
    const r=receipt();r.sceneId=498;r.enemyReset[0].sceneEntityIndex=48;r.enemyReset[1].sceneEntityIndex=49;
    const n=applyVerifiedVictory(progress(),r);
    expect(n.completed).toEqual(['498/1']);expect(cloneBattleProgress(n)).toEqual(n);
    expect(()=>applyVerifiedVictory(n,receipt())).toThrow();
    expect(()=>applyVerifiedVictory(applyVerifiedVictory(progress(),receipt()),r)).toThrow();
  });
  it('rejects wrong scene slots, duplicate completion records and unknown scene keys',()=>{
    const r=receipt();r.sceneId=498;
    expect(()=>applyVerifiedVictory(progress(),r)).toThrow();
    expect(()=>cloneBattleProgress({...progress(),completed:['78/1','498/1']})).toThrow();
    expect(()=>cloneBattleProgress({...progress(),completed:['200/1']})).toThrow();
  });
});

describe('Continuous victory scope remains preview only',()=>{
 it('requires the explicit continuous source and scope; refuses a legacy commit',()=>{
  const p={...progress(),source:'continuous-recruitment-v29'},r=receipt();
  r.sceneId=202;r.enemyReset[0].sceneEntityIndex=48;r.enemyReset[1].sceneEntityIndex=49;
  expect(()=>applyVerifiedVictory(p,r)).toThrow();
  expect(()=>applyVerifiedVictory(progress(),r,true)).toThrow();
  const n=applyVerifiedVictory(p,r,true);
  expect(n.completed).toEqual(['202/1']);expect(n.creativePoints).toBe(3);
  expect(()=>applyVerifiedVictory(n,r,true)).toThrow();
  expect(()=>applyVerifiedVictory(p,receipt())).toThrow();
  expect(()=>cloneBattleProgress({...progress(),completed:['202/1']})).toThrow();
  expect(()=>cloneBattleProgress({...p,completed:['78/1']})).toThrow();
 });
});

it('records the original repeated encounter only in the bounded V4 source',()=>{
 const p=progress();p.source='continuous-campaign-v49';p.completed=['202/1','202/2','202/2@517'];
 expect(cloneBattleProgress(p).completed).toEqual(p.completed);
 expect(()=>cloneBattleProgress({...p,source:'continuous-campaign-v30'})).toThrow();
 expect(()=>cloneBattleProgress({...p,completed:['202/1','202/2@517']})).toThrow();
 expect(()=>cloneBattleProgress({...p,completed:[...p.completed,'202/2@517']})).toThrow();
});

it('accepts the fourth original victory only after the verified V4 rematch sequence',()=>{
 const p=progress();p.source='continuous-campaign-v49';p.completed=['202/1','202/2','202/2@517','222/4'];
 expect(cloneBattleProgress(p).completed).toEqual(p.completed);
 expect(()=>cloneBattleProgress({...p,completed:['202/1','202/2','222/4']})).toThrow();
 expect(()=>cloneBattleProgress({...p,completed:[...p.completed,'222/4']})).toThrow();
 expect(()=>cloneBattleProgress({...p,source:'continuous-campaign-v30'})).toThrow();
});
