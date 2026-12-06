import {isReviewedFieldEncounter} from './FieldEncounterScope.js';
import {validateInventory,type ItemStack} from '../item/InventoryExchange.js';
import type {RuntimeActor,OutcomeCode} from './BattleRuntime.js';
import type {EncounterDefinition} from './BattleCatalog.js';
import {projectGrowth,type GrowthCatalog,type GrowthProjection} from './GrowthCatalog.js';

export interface SettlementInput{
  sceneId:number;encounterId:number;initialCursor?:number;party:readonly RuntimeActor[];enemies:readonly RuntimeActor[];
  outcome:OutcomeCode;actions:number;rngCursor:number;pending?:unknown;blocked?:unknown;
  inventory?:readonly ItemStack[];
}
export interface SettlementPartySlot{
  sourceSlot:number;entityId:number;eligible:boolean;hp:number;maxHp:number;
  growth?:GrowthProjection;
}
export type BattleReplayCommand={kind:'party'|'bandage'|'enemy';source:string;target:string}|{kind:'skill';source:string;target:string;skillId:8|9|10|11};
export interface BattleSettlement{
  sceneId:number;encounterId:number;initialCursor?:number;outcome:1|2;actions:number;rngCursor:number;
  enemyReset:{entityId:number;sceneEntityIndex?:number;hpBefore:number;hpAfter:number;type3OnVictory:boolean;withdrawn?:true;rewardMoney?:number;rewardExperience?:number}[];
  party: SettlementPartySlot[];
  /** Geometry of the Web numeric battle, before opcode47; not DOS post-path coordinates. */
  defeatGeometry?:{sourceSlot:number;entityId:number;entityType:number;flags:number;positionOffset:number}[];
  /** Actual carried bag at numeric battle completion; absent in legacy runs. */
  inventoryAfter?:ItemStack[];
  replayCommands?:BattleReplayCommand[];
  reward?:{money:number;totalExperience:number;experiencePerSurvivor:number;creativePoints:number;survivors:number};
}
export type RewardMultiplier=1|2|3|5;
export interface BattleRewardOptions{experience:RewardMultiplier;money:RewardMultiplier;creative:RewardMultiplier}
export interface BattleRewardPolicy extends BattleRewardOptions{moneyBefore:number;creativeBefore:number}
export function validateBattleRewardOptions(p:BattleRewardOptions){
 if(![p.experience,p.money,p.creative].every(n=>[1,2,3,5].includes(n)))throw new Error('Invalid optional reward multiplier');
}
const surviving=(a:RuntimeActor)=>a.entityType!==3&&!(a.flags&0x200004);
/** @30EBB enemy HP reset, @2FA10 inverse slot swaps, @2FA42
 * survivor count, @33E04 sums, @33F74 division and monetary reward.
 * Immutable projection; not a serialized DOS state or complete cleanup. */
export function projectBattleSettlement(s:SettlementInput,encounter:EncounterDefinition,growth?:GrowthCatalog,mode:'legacy'|'shared-ordinary'='legacy',policy?:BattleRewardPolicy):BattleSettlement{
  if(s.pending||s.blocked||!s.outcome||s.encounterId!==encounter.id||s.party.length!==5||s.enemies.length!==encounter.bindings.length||!s.actions)
    throw new Error('Battle has no completed settlement');
  if(s.outcome===1&&s.party.some(surviving)||s.outcome===2&&s.enemies.some(surviving))
    throw new Error('Outcome does not match remaining actors');
  const ordered=[...s.party];
  [ordered[3],ordered[4]]=[ordered[4],ordered[3]];
  [ordered[2],ordered[4]]=[ordered[4],ordered[2]];
  if(ordered.some((a,i)=>a.sourceSlot!==i))throw new Error('Unexpected inverse party slot mapping');
  const survivors=ordered.filter(surviving).length;
  let reward:BattleSettlement['reward'];
  if(s.outcome===2){
    if(!survivors)throw new Error('Original reward division has no surviving party member');
    const totalExperience=s.enemies.reduce((n,e)=>(n+(e.effectMarker&65535))>>>0,0);
    const money=encounter.bindings.reduce((n,b,i)=>{
      const a=s.enemies[i],raw=b.definition.field38&4095;
      if(a.withdrawn){
        const baseRate=(b.definition.rawDwords[0]>>>16)&255,rate=mode==='shared-ordinary'?a.withdrawalRate:baseRate;
        const exclude=rate!<10;
        if(mode==='legacy'&&!isReviewedFieldEncounter(s.sceneId,encounter)||
          mode==='shared-ordinary'&&(rate===undefined||![baseRate,baseRate|10].includes(rate))||
          a.entityType!==3||a.hp<1||a.rewardMoney!==(exclude?0:raw)||
          (a.effectMarker&65535)!==(exclude?0:b.definition.field36))
          throw new Error('Invalid original withdrawal reward');
        return (n+a.rewardMoney)>>>0;
      }
      if(a.rewardMoney!==undefined)throw new Error('Unexpected enemy reward override');
      return (n+raw)>>>0;
    },0);
    reward={money,totalExperience,experiencePerSurvivor:Math.floor(totalExperience/survivors),
      creativePoints:encounter.rawHeader[6]>>>0,survivors};
  }
  // Optional modern assist, applied once to the pure victory projection.
  // Do not change original enemy definitions, random draws or stock.
  // Only boost up to the original 20000 growth boundary; keep the
  // unmodified original reward if it already exceeds that boundary.
  if(policy){
    validateBattleRewardOptions(policy);
    if(mode!=='shared-ordinary'||!Number.isSafeInteger(policy.moneyBefore)||policy.moneyBefore<0||policy.moneyBefore>99999||
      !Number.isSafeInteger(policy.creativeBefore)||policy.creativeBefore<0||policy.creativeBefore>0xffffffff)throw new Error('Invalid optional reward ledger');
    if(reward){
      const base=reward.experiencePerSurvivor;
      const room=Math.max(0,Math.min(...ordered.filter(surviving).map(a=>20000-(a.effectMarker&65535))));
      const per=policy.experience===1?base:Math.max(base,Math.min(base*policy.experience,room));
      if(policy.experience!==1&&per!==base){
        reward.totalExperience=per*survivors+(reward.totalExperience%survivors);
        reward.experiencePerSurvivor=per;
      }
      if(policy.money!==1)reward.money=Math.min(reward.money*policy.money,99999-policy.moneyBefore);
      if(policy.creative!==1)reward.creativePoints=Math.min(reward.creativePoints*policy.creative,0xffffffff-policy.creativeBefore);
    }
  }
  const party=ordered.map((a,i):SettlementPartySlot=>({
    sourceSlot:i,entityId:a.entityId,eligible:surviving(a),hp:a.hp,maxHp:a.maxHp,
    growth:reward&&surviving(a)?projectGrowth(growth?.rows(a.entityId),a.actionParameter&65535,a.effectMarker&65535,reward.experiencePerSurvivor):undefined,
  }));
  const enemyReset=s.enemies.map((a,i)=>{
    const b=encounter.bindings[i];if(b.entityId!==a.entityId)throw new Error('Enemy settlement binding mismatch');
    // @2FAE9 type3 on victory except flag4000/type18h. The lab has no type18.
    return {entityId:a.entityId,sceneEntityIndex:a.sceneEntityIndex,hpBefore:a.hp,hpAfter:a.maxHp,
      type3OnVictory:s.outcome===2&&!(b.definition.field38&0x4000)&&a.entityType!==0x18,...(a.withdrawn?{withdrawn:true as const,rewardMoney:a.rewardMoney,rewardExperience:a.effectMarker&65535}:{})};
  });
  const defeatGeometry=s.outcome===1&&(mode==='shared-ordinary'||s.sceneId===202&&s.encounterId===2||s.sceneId===222&&s.encounterId===4)?
    ordered.map((a,i)=>({sourceSlot:i,entityId:a.entityId,entityType:a.entityType,flags:a.flags,positionOffset:a.positionOffset})):undefined;
  if(s.inventory!==undefined){
    if(mode!=='shared-ordinary'&&!(s.sceneId===202&&s.encounterId===2||s.sceneId===222&&s.encounterId===4||isReviewedFieldEncounter(s.sceneId,encounter)))throw new Error('Unexpected battle settlement carried inventory scope');
    validateInventory(s.inventory);
  }
  return {sceneId:s.sceneId,encounterId:s.encounterId,initialCursor:s.initialCursor,outcome:s.outcome,actions:s.actions,rngCursor:s.rngCursor,party,enemyReset,reward,
    ...(defeatGeometry?{defeatGeometry}:{}),...(s.inventory!==undefined?{inventoryAfter:s.inventory.map(x=>({...x}))}:{})};
}
