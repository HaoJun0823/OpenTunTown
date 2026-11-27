import {describe,it,expect} from 'vitest';
import {projectBattleTwoVictory,forecastBattleTwoVictory} from '../src/compat/campaign/save/BattleTwoVictory.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import {projectGrowth,type GrowthRow} from '../src/core/battle/GrowthCatalog.js';
import type {BattleCatalog} from '../src/core/battle/BattleCatalog.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import type {BattleSettlement} from '../src/core/battle/BattleSettlement.js';
import type {ProgressSlot} from '../src/core/battle/WebBattleProgress.js';
const rows=(id:number):GrowthRow[]=>[0,4,10,20].map((experience,i)=>({
 level:i+1,experience,hp:(id===1?21:19)+2*i,mp:5+(i>=2?2:0),
 attack:(id===1?8:6)+i,defense:(id===1?6:4)+(i>=2?1:0),rate:20,field0c:0,
 learnItem:id===1&&i===1?9:id===435&&i===2?11:6
}));
const fixture=(both=true)=>{
 const state=createScriptState(130);state.flags=[504,507];state.recordIds=[63];state.inventory=[{id:331,count:1}];
 const slots:ProgressSlot[]=Array.from({length:5},(_,slot)=>{
   const entityId=slot===0?435:slot===4?1:0,active=!!entityId,row=rows(entityId)[0];
   return {slot,entityId,active,hp:active?row.hp:1,maxHp:active?row.hp:1,mp:active?5:0,maxMp:active?5:0,
     level:1,experience:active?2:0,base:active?[row.attack,row.defense,row.rate]:[0,0,0]};
 });
 state.battle={source:'continuous-campaign-v30',slots,completed:['202/1'],rngCursor:168,creativePoints:2};
 const reward={money:20,totalExperience:16,experiencePerSurvivor:both?8:16,creativePoints:6,survivors:both?2:1};
 const battle={encounter:()=>({rawHeader:[0,0,0,0,0,0,6],bindings:[{entityId:562,definition:{maxHp:45,field36:8,field38:32778}},
 {entityId:545,definition:{maxHp:40,field36:8,field38:32778}}]}),growth:()=>({rows})} as unknown as BattleCatalog;
 const items={definition:(id:number)=>{const fields=Array<number>(13).fill(0);if(id===151){fields[6]=1;fields[7]=1;fields[11]=13;}
 if(id===218)fields[7]=1;return {name:'Item '+id,fields};}} as unknown as ItemCatalog;
 const result:BattleSettlement={sceneId:202,encounterId:2,initialCursor:168,rngCursor:320,outcome:2,actions:12,reward,
   party:slots.map(s=>{const eligible=s.active&&(both||s.slot===4);return {sourceSlot:s.slot,entityId:s.entityId,eligible,
     hp:s.active?(eligible?1:0):1,maxHp:s.maxHp,...(eligible?{growth:projectGrowth(rows(s.entityId),1,2,reward.experiencePerSurvivor)}:{})};}),
   enemyReset:[{entityId:562,sceneEntityIndex:52,hpBefore:0,hpAfter:45,type3OnVictory:true},{entityId:545,sceneEntityIndex:53,hpBefore:0,hpAfter:40,type3OnVictory:true}],inventoryAfter:[]};
 const equipment=[[6,6,6,6],[6,6,6,6],[6,6,6,6],[6,6,6,6],[151,218,6,6]],skills=[[0,0],[],[],[],[6,0]];
 return {state,result,battle,items,equipment,skills,run:()=>projectBattleTwoVictory(state,result,battle,items,equipment,skills)};
};
describe('Isolated second-victory projection',()=>{
 it('splits experience, performs multi-level growth, refills only on level-up and inserts learned skills',()=>{
   const f=fixture(),before=structuredClone(f.state),r=f.run();
   expect(r.money).toBe(150);expect(r.creativePoints).toBe(8);expect(r.inventory).toEqual([]);
   expect(r.slots[4].level).toBe(3);expect(r.slots[4].hp).toBe(25);expect(r.slots[4].experience).toBe(10);
   expect(r.slots[4].skillSlots).toEqual([9,0]);expect(r.slots[0].skillSlots).toEqual([11,0]);
   expect(r.slots[4].stats).toEqual([11,9,20]);expect(r.commitAllowed).toBe(false);expect(f.state).toEqual(before);
 });
 it('awards only the survivor and does not revive a defeated companion',()=>{
   const r=fixture(false).run();
   expect(r.slots[0].hp).toBe(0);expect(r.slots[0].experience).toBe(2);expect(r.slots[0].skillSlots).toEqual([0,0]);
   expect(r.slots[4].experience).toBe(18);expect(r.reward.experiencePerSurvivor).toBe(16);
 });
 it('rejects forged reward and growth data without changing baseline',()=>{
   const f=fixture(),before=structuredClone(f.state);
   f.result.reward!.money++;expect(()=>f.run()).toThrow();f.result.reward!.money--;
   f.result.party[4].growth!.hpIncrease++;expect(()=>f.run()).toThrow();expect(f.state).toEqual(before);
 });
 it('rejects no free skill slot, defeated enemy mismatch and unrelated bag mutation',()=>{
   const f=fixture();f.skills[4]=[9,11];expect(()=>f.run()).toThrow();
   f.skills[4]=[6,0];f.result.enemyReset[0].hpBefore=1;expect(()=>f.run()).toThrow();
   f.result.enemyReset[0].hpBefore=0;f.result.inventoryAfter=[{id:151,count:1}];expect(()=>f.run()).toThrow();
 });
 it('read-only forecast reports both survivor scenarios without pretending to win',()=>{
   const f=fixture(),before=structuredClone(f.state),r=forecastBattleTwoVictory(f.state,f.battle,f.items);
   expect(r.kind).toBe('conditional-victory-forecast');expect(r.scenarios.map(x=>x.experiencePerSurvivor)).toEqual([8,16]);
   expect(r.scenarios[0].possibleSurvivors.map(x=>x.levelAfter)).toEqual([3,3]);expect(f.state).toEqual(before);
 });
});
