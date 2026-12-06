import {describe,expect,it} from 'vitest';
import {GrowthCatalog,projectGrowth,type GrowthRow} from '../src/core/battle/GrowthCatalog.js';
import {projectBattleSettlement,type SettlementInput} from '../src/core/battle/BattleSettlement.js';
import type {RuntimeActor} from '../src/core/battle/BattleRuntime.js';
import type {EncounterDefinition} from '../src/core/battle/BattleCatalog.js';

function growthFile(){
  const b=new Uint8Array(1024+16+48+2),v=new DataView(b.buffer,1024);
  b[0]=77;b[1]=90;b[8]=64;
  v.setUint16(0,4,true);v.setUint16(2,4,true);
  for(const [i,id] of [1,435].entries()){v.setUint16(4+i*4,id,true);v.setUint16(6+i*4,16,true);}
  v.setUint16(12,65535,true);v.setUint16(14,16,true);
  const rows=[[0,21,5,8,6,25,0,6],[4,23,5,9,6,25,0,9],[59999,23,5,9,6,25,0,6]];
  for(let i=0;i<rows.length;i++)rows[i].forEach((n,j)=>v.setUint16(16+i*16+j*2,n,true));
  v.setUint16(64,65535,true);return b;
}
describe('Original ORC growth directory',()=>{
  it('reads aliased tables, all eight words per level and terminal thresholds',()=>{
    const c=new GrowthCatalog(growthFile());
    expect(c.ids).toEqual([1,435]);expect(c.tableCount).toBe(1);expect(c.rowCount).toBe(3);
    expect(c.rows(1)![1]).toEqual({level:2,experience:4,hp:23,mp:5,attack:9,defense:6,rate:25,field0c:0,learnItem:9});
    expect(c.rows(435)).toEqual(c.rows(1));expect(c.rows(99)).toBe(undefined);
    c.rows(1)![0].hp=999;expect(c.rows(435)![0].hp).toBe(21);
  });
  it('rejects bad offsets, truncated data and missing terminal rows',()=>{
    const b=growthFile();new DataView(b.buffer).setUint16(1030,17,true);expect(()=>new GrowthCatalog(b)).toThrow();
    expect(()=>new GrowthCatalog(growthFile().subarray(0,1040))).toThrow();
    const c=growthFile();new DataView(c.buffer).setUint16(1024+48,5000,true);expect(()=>new GrowthCatalog(c)).toThrow();
  });
  it('uses next-level threshold, attribute deltas and actual learned item ID',()=>{
    const c=new GrowthCatalog(growthFile()),r=projectGrowth(c.rows(1),1,2,2);
    expect([r.levelAfter,r.experienceAfter,r.hpIncrease,r.attackIncrease]).toEqual([2,4,2,1]);
    expect(r.learning).toEqual([{level:2,itemId:9}]);expect(r.complete).toBe(true);
  });
  it('does not reorder decreasing thresholds or treat terminal 59999 as a normal reachable level',()=>{
    const rows=new GrowthCatalog(growthFile()).rows(1)!;
    const extra:GrowthRow={...rows[1],level:3,experience:3,learnItem:11};
    const r=projectGrowth([rows[0],rows[1],extra,{...rows[2],level:4}],1,0,4);
    expect(r.levelAfter).toBe(3);expect(r.learning).toEqual([{level:2,itemId:9},{level:3,itemId:11}]);
    expect(projectGrowth(rows,1,0,20001).levelAfter).toBe(1);
  });
  it('preserves experience on a missing table but marks growth incomplete',()=>{
    const r=projectGrowth(undefined,1,0,4);expect(r.complete).toBe(false);expect(r.experienceAfter).toBe(4);
    expect(()=>projectGrowth(undefined,0,0,4)).toThrow();
  });
});
const actor=(fields:Partial<RuntimeActor>)=>({
  sourceSlot:0,entityId:1,entityType:0,flags:0,hp:21,maxHp:21,
  actionParameter:1,effectMarker:0,...fields
} as RuntimeActor);
function sample(){
  const party=[actor({sourceSlot:0,entityId:435,hp:12,maxHp:19}),actor({sourceSlot:1,entityId:0,entityType:3}),
    actor({sourceSlot:4,entityId:1,hp:19}),actor({sourceSlot:2,entityId:0,entityType:3}),actor({sourceSlot:3,entityId:0,entityType:3})];
  const enemies=[actor({entityId:465,flags:4,hp:0,maxHp:20,effectMarker:0x01000002,sceneEntityIndex:34}),
    actor({entityId:466,flags:4,hp:0,maxHp:15,effectMarker:2,sceneEntityIndex:35})];
  const encounter={id:1,rawHeader:[0,0,0,0,0,0,3],bindings:[
    {entityId:465,definition:{field38:0x800a}},{entityId:466,definition:{field38:0xc00a}}]} as EncounterDefinition;
  const s: SettlementInput={sceneId:78,encounterId:1,party,enemies,outcome:2,actions:10,rngCursor:156};
  return {s,encounter};
}
describe('Settlement numeric projection',()=>{
  it('reverses party swaps, sums low reward bits and divides experience among eligible survivors',()=>{
    const {s,encounter}=sample(),r=projectBattleSettlement(s,encounter,new GrowthCatalog(growthFile()));
    expect(r.party.map(a=>a.entityId)).toEqual([435,0,0,0,1]);
    expect(r.reward).toEqual({money:20,totalExperience:4,experiencePerSurvivor:2,creativePoints:3,survivors:2});
    expect(r.enemyReset.map(e=>[e.hpAfter,e.type3OnVictory])).toEqual([[20,true],[15,false]]);
    expect(s.party.map(a=>a.sourceSlot)).toEqual([0,1,4,2,3]);expect(s.enemies[0].hp).toBe(0);
  });
  it('excludes defeated and withdrawn party members from experience sharing',()=>{
    const {s,encounter}=sample();s.party[0].flags=0x200000;
    const r=projectBattleSettlement(s,encounter,new GrowthCatalog(growthFile()));
    expect(r.reward?.survivors).toBe(1);expect(r.reward?.experiencePerSurvivor).toBe(4);
    expect(r.party[0].growth).toBe(undefined);expect(r.party[4].growth?.levelAfter).toBe(2);
  });
  it('does not award victory rewards for defeat',()=>{
    const {s,encounter}=sample();s.outcome=1;for(const a of s.party)a.flags|=4;
    const r=projectBattleSettlement(s,encounter);
    expect(r.reward).toBe(undefined);expect(r.enemyReset.every(e=>!e.type3OnVictory)).toBe(true);
  });
  it('rejects unresolved or inconsistent outcomes, mismatched encounter and wrong slot permutation',()=>{
    const {s,encounter}=sample();
    for(const bad of [{...s,outcome:0 as const},{...s,pending:{}},{...s,blocked:{}},{...s,encounterId:99},{...s,outcome:1 as const}])
      expect(()=>projectBattleSettlement(bad,encounter)).toThrow();
    s.party[2].sourceSlot=2;expect(()=>projectBattleSettlement(s,encounter)).toThrow();
  });
});

describe('Generic original withdrawal rewards',()=>{
 it('uses the actual retreat-rate byte, not an encounter whitelist or the unmodified ORC rate',()=>{
   const {s,encounter}=sample(),a=s.enemies[0],d=encounter.bindings[0].definition;
   d.rawDwords=[0x01030000,0,0,0,0,0,0,0];d.field36=2;
   Object.assign(a,{entityType:3,hp:7,flags:0,withdrawn:true,withdrawalRate:11,rewardMoney:10,effectMarker:2});
   const high=projectBattleSettlement(s,encounter,undefined,'shared-ordinary');
   expect(high.reward?.money).toBe(20);expect(high.reward?.totalExperience).toBe(4);
   expect(high.enemyReset[0].withdrawn).toBe(true);expect(high.enemyReset[0].hpBefore).toBe(7);
   expect(()=>projectBattleSettlement(s,encounter)).toThrow();
   Object.assign(a,{withdrawalRate:3,rewardMoney:0,effectMarker:0});
   const low=projectBattleSettlement(s,encounter,undefined,'shared-ordinary');
   expect(low.reward?.money).toBe(10);expect(low.reward?.totalExperience).toBe(2);
   Object.assign(a,{withdrawalRate:10,rewardMoney:10,effectMarker:2});
   expect(()=>projectBattleSettlement(s,encounter,undefined,'shared-ordinary')).toThrow();
   Object.assign(a,{withdrawalRate:3,rewardMoney:10,effectMarker:2});
   expect(()=>projectBattleSettlement(s,encounter,undefined,'shared-ordinary')).toThrow();
 });
});

describe('Original party reaction is not an enemy withdrawal reward route',()=>{
 it('rejects a low-rate enemy exit retaining rewards, even with an obsolete reaction marker',()=>{
   const {s,encounter}=sample(),a=s.enemies[0],d=encounter.bindings[0].definition;
   d.rawDwords=[0x01030000,0,0,0,0,0,0,0];d.field36=2;
   Object.assign(a,{entityType:3,hp:7,flags:0,withdrawn:true,withdrawalKind:'reaction',withdrawalRate:3,rewardMoney:10,effectMarker:2});
   expect(()=>projectBattleSettlement(s,encounter,undefined,'shared-ordinary')).toThrow();
   a.rewardMoney=0;a.effectMarker=0;
   expect(projectBattleSettlement(s,encounter,undefined,'shared-ordinary').reward?.money).toBe(10);
   expect(projectBattleSettlement(s,encounter,undefined,'shared-ordinary').reward?.totalExperience).toBe(2);
 });
});


describe('Optional player victory assists',()=>{
 it('preserves every original result with default 1x settings',()=>{
   const {s,encounter}=sample(),g=new GrowthCatalog(growthFile());
   expect(projectBattleSettlement(s,encounter,g,'shared-ordinary',{experience:1,money:1,creative:1,moneyBefore:100,creativeBefore:3}))
    .toEqual(projectBattleSettlement(s,encounter,g,'shared-ordinary'));
 });
 it('boosts only victory rewards, recomputes native growth and leaves source unchanged',()=>{
   const {s,encounter}=sample(),g=new GrowthCatalog(growthFile()),before=structuredClone(s);
   const r=projectBattleSettlement(s,encounter,g,'shared-ordinary',{experience:3,money:2,creative:5,moneyBefore:100,creativeBefore:3});
   expect(r.reward).toEqual({money:40,totalExperience:12,experiencePerSurvivor:6,creativePoints:15,survivors:2});
   expect(r.party[4].growth?.levelAfter).toBe(2);expect(s).toEqual(before);
   expect(projectBattleSettlement(s,encounter,g,'shared-ordinary',{experience:3,money:2,creative:5,moneyBefore:100,creativeBefore:3})).toEqual(r);
 });
 it('caps extra reward at original supported money, XP growth and creative limits',()=>{
   const {s,encounter}=sample();
   s.party[0].effectMarker=19997;
   const r=projectBattleSettlement(s,encounter,new GrowthCatalog(growthFile()),'shared-ordinary',
    {experience:5,money:5,creative:5,moneyBefore:99996,creativeBefore:0xfffffffd});
   expect(r.reward).toEqual({money:3,totalExperience:6,experiencePerSurvivor:3,creativePoints:2,survivors:2});
   expect(r.party[0].growth?.experienceAfter).toBe(20000);
 });
 it('never awards a defeat and rejects invalid multipliers',()=>{
   const {s,encounter}=sample();s.outcome=1;for(const a of s.party)a.flags|=4;
   const policy={experience:5,money:5,creative:5,moneyBefore:0,creativeBefore:0} as const;
   expect(projectBattleSettlement(s,encounter,undefined,'shared-ordinary',policy).reward).toBe(undefined);
   expect(()=>projectBattleSettlement(s,encounter,undefined,'shared-ordinary',{...policy,money:4 as 5})).toThrow();
 });
});
