import type {BattleSettlement} from '../battle/BattleSettlement.js';
import type {GrowthCatalog} from '../battle/GrowthCatalog.js';
import {insertGrowthSkillSlot} from '../battle/SkillSlots.js';
import {calculateEquipment,type ItemCatalog,type StatTriplet} from '../item/ItemCatalog.js';
import {validateChnaParty,type ChnaPartyState,type ChnaPartySlot} from './ChnaParty.js';

export interface VictoryGrowthStep{
 slot:number;id:number;from:number;to:number;learned?:number;
 row:ChnaPartySlot;
}
export interface VictoryGrowthPlan{
 experience:ChnaPartyState;steps:VictoryGrowthStep[];final:ChnaPartyState;
}
/** Bounded 341D4 projection. The first pass awards XP to every
 * eligible physical slot, then the second pass visits each slot
 * and each adjacent growth row. Preserve existing reviewed
 * ordinary eligibility and low-word cleanup; this is not a new
 * interpretation of dormant/unsupported native growth branches.
 * Compare the last state with the independent existing result
 * plan before exposing any draft mutation. */
export function planVictoryGrowth(before:ChnaPartyState,settlement:BattleSettlement,
  actual:readonly {sourceSlot?:number;entityId:number;active:boolean;hp:number;mp?:number}[],
  expected:ChnaPartyState,growth:Pick<GrowthCatalog,'rows'>,items:ItemCatalog):VictoryGrowthPlan{
 if(settlement.outcome!==2||!settlement.reward||settlement.party.length!==5||actual.length!==5)
   throw Error('Original 341D4 completed victory required');
 const p=structuredClone(before),r=settlement.reward;
 for(let i=0;i<5;i++){
   const s=p.slots[i],q=settlement.party[i],a=actual.find(x=>x.sourceSlot===i);
   if(!a||q.sourceSlot!==i||q.eligible&&!a.active||a.active&&(a.entityId!==s.id||a.hp!==q.hp||a.mp===undefined))
     throw Error('Original 341D4 slot binding mismatch');
   if(a.active){s.hp=a.hp;s.mp=a.mp!;}
   if(q.eligible){
     const g=q.growth;
     if(!g?.complete||g.levelBefore!==s.level||g.experienceBefore!==s.experience||
        g.experienceAfter!==((s.experience+r.experiencePerSurvivor)>>>0))
       throw Error('Original 341D4 experience mismatch');
     s.experience=g.experienceAfter;
   }
 }
 p.creativePoints=(p.creativePoints+r.creativePoints)>>>0;
 validateChnaParty(p);
 const experience=structuredClone(p),steps:VictoryGrowthStep[]=[];
 for(let i=0;i<5;i++){
   const s=p.slots[i],q=settlement.party[i],g=q.growth;
   if(!q.eligible||!g||g.levelAfter===s.level)continue;
   const rows=growth.rows(s.id);
   if(!rows||g.levelAfter>rows.length||g.levelAfter<s.level)
     throw Error('Original 341D4 growth table mismatch');
   while(s.level<g.levelAfter){
     const from=s.level,a=rows[from-1],n=rows[from];
     if(!a||!n||a.level!==from||n.level!==from+1||(s.experience&65535)>20000||
        (s.experience&65535)<n.experience)
       throw Error('Original 34253 growth threshold mismatch');
     s.level++;
     if(n.learnItem!==6)s.skills=insertGrowthSkillSlot(s.skills,n.learnItem);
     s.maxHp+=(n.hp-a.hp)&65535;s.hp=s.maxHp;
     s.maxMp+=(n.mp-a.mp)&65535;s.mp=s.maxMp;
     s.base=[s.base[0]+((n.attack-a.attack)&65535),s.base[1]+((n.defense-a.defense)&65535),s.base[2]+((n.rate-a.rate)&65535)];
     validateChnaParty(p);
     steps.push({slot:i,id:s.id,from,to:s.level,...(n.learnItem!==6?{learned:n.learnItem}:{}),row:structuredClone(s)});
   }
 }
 // Original post-battle cleanup recalculates equipment after the
 // level loop. Do not claim intermediate equipped stats changed.
 for(const s of p.slots){
   s.level&=65535;s.experience&=65535;
   const calc=calculateEquipment(items,s.base as StatTriplet,s.equipment.slice(0,4));
   s.calculated=calc.stats;s.actionId=calc.actionId;s.effectMask=calc.effectMask;
 }
 validateChnaParty(p);
 if(JSON.stringify(p)!==JSON.stringify(expected))throw Error('Original 341D4 final growth projection mismatch');
 return {experience,steps,final:p};
}
