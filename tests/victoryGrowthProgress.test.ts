import {describe,it,expect} from 'vitest';
import {planVictoryGrowth} from '../src/core/scene/VictoryGrowthProgress.js';
import {projectGrowth,type GrowthRow} from '../src/core/battle/GrowthCatalog.js';
import type {BattleSettlement} from '../src/core/battle/BattleSettlement.js';
import type {ChnaPartySlot,ChnaPartyState} from '../src/core/scene/ChnaParty.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
const items={definition:()=>({fields:Array(16).fill(0)})} as unknown as ItemCatalog;
const rows:GrowthRow[]=[
 {level:1,experience:0,hp:10,mp:5,attack:3,defense:2,rate:1,field0c:0,learnItem:6},
 {level:2,experience:10,hp:14,mp:7,attack:5,defense:3,rate:1,field0c:0,learnItem:18},
 {level:3,experience:20,hp:19,mp:10,attack:8,defense:5,rate:2,field0c:0,learnItem:0},
 {level:4,experience:30,hp:25,mp:12,attack:9,defense:7,rate:3,field0c:0,learnItem:21},
 {level:5,experience:59999,hp:30,mp:15,attack:10,defense:9,rate:4,field0c:0,learnItem:6},
];
const catalog={rows:()=>rows.map(x=>({...x}))};
const slot=(id:number):ChnaPartySlot=>({id,level:1,experience:0,hp:10,maxHp:10,mp:5,maxMp:5,base:[3,2,1],calculated:[3,2,1],
 equipment:[0,0,0,0,0],skills:[8,6,0,0],actionId:1,effectMask:0,field6D871:0,field6D8AD:0});
function fixture(){
 const p:ChnaPartyState={count:2,slots:[slot(11),slot(12),slot(0),slot(0),slot(1)],creativePoints:7};
 const actual=p.slots.map((s,i)=>({sourceSlot:i,entityId:s.id,active:i<2||i===4,hp:i===1?0:4,mp:2}));
 const settlement:BattleSettlement={sceneId:1,encounterId:1,outcome:2,actions:1,rngCursor:0,enemyReset:[],
   reward:{money:3,totalExperience:60,experiencePerSurvivor:30,creativePoints:2,survivors:2},
   party:actual.map(a=>({sourceSlot:a.sourceSlot,entityId:a.entityId,eligible:a.sourceSlot===0||a.sourceSlot===4,hp:a.hp,maxHp:10,
      ...((a.sourceSlot===0||a.sourceSlot===4)?{growth:projectGrowth(rows,1,0,30)}:{})}))};
 const expected=structuredClone(p);expected.creativePoints=9;
 for(const i of [0,4])Object.assign(expected.slots[i],{level:4,experience:30,hp:25,maxHp:25,mp:12,maxMp:12,
   base:[9,7,3],calculated:[9,7,3],skills:[8,18,21,0]});
 expected.slots[1].hp=0;expected.slots[1].mp=2;
 return {p,actual,settlement,expected};
}
describe('Original 341D4 staged growth plan',()=>{
 it('awards all survivor XP before any level, then walks physical slots and adjacent rows',()=>{
   const {p,actual,settlement,expected}=fixture(),q=planVictoryGrowth(p,settlement,actual,expected,catalog,items);
   expect(q.experience.slots.map(s=>s.experience)).toEqual([30,0,0,0,30]);
   expect(q.experience.slots.map(s=>s.level)).toEqual([1,1,1,1,1]);
   expect(q.experience.slots[1].hp).toBe(0);
   expect(q.steps.map(x=>[x.slot,x.from,x.to,x.learned])).toEqual([[0,1,2,18],[0,2,3,0],[0,3,4,21],[4,1,2,18],[4,2,3,0],[4,3,4,21]]);
   expect(q.steps[0].row.hp).toBe(14);expect(q.steps[1].row.hp).toBe(19);expect(q.steps[2].row.hp).toBe(25);
   expect(q.steps[1].row.skills).toEqual([8,18,0,0]);expect(q.steps[2].row.skills).toEqual([8,18,21,0]);
   expect(q.steps[2].row.calculated).toEqual([3,2,1]);expect(q.final).toEqual(expected);
   expect(p.slots[0].level).toBe(1);expect(p.creativePoints).toBe(7);
 });
 it('rejects a divergent authoritative final plan instead of publishing a different draft',()=>{
   const {p,actual,settlement,expected}=fixture();expected.slots[4].base[0]++;
   expect(()=>planVictoryGrowth(p,settlement,actual,expected,catalog,items)).toThrow();
   expect(p.slots[4].level).toBe(1);
 });
 it('rejects a missing physical slot, wrong actor, and incomplete growth table',()=>{
   const {p,actual,settlement,expected}=fixture();
   expect(()=>planVictoryGrowth(p,settlement,actual.slice(1),expected,catalog,items)).toThrow();
   expect(()=>planVictoryGrowth(p,settlement,actual.map(a=>a.sourceSlot===4?{...a,entityId:99}:a),expected,catalog,items)).toThrow();
   expect(()=>planVictoryGrowth(p,settlement,actual,expected,{rows:()=>rows.slice(0,2)},items)).toThrow();
 });
});
