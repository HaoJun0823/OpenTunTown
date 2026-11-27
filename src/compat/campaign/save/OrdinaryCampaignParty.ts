import type {CampaignResources} from './ContinuousCampaign.js';
import type {ScriptState} from '../../../core/script/ScriptVM.js';
import type {BattlePartyInput} from '../../../core/battle/BattleRuntime.js';
import {calculateEquipment} from '../../../core/item/ItemCatalog.js';
/** Real committed five-slot campaign seed. Reuses original equipment
 * calculation and existing slot-swapping runtime, no practice roster. */
export function ordinaryCampaignParty(state:ScriptState,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],res:CampaignResources):BattlePartyInput{
 const p=state.battle!;
 if(!p||p.slots.some((s,i)=>s.active!==(i===0||i===4)||s.entityId!==[435,0,0,0,1][i]))throw new Error('Unsupported ordinary campaign roster');
 const input:BattlePartyInput={party:[{id:1}],followers:[{entityId:435}],
   entities:[{id:435,type:2},...Array.from({length:4},()=>({id:0,type:3}))],combatProfiles:[],equipmentSlots:[],rngCursor:p.rngCursor,
   inventory:state.inventory.map(i=>({...i})),skillSlots:skills.map(row=>[...row])};
 for(const s of p.slots){
   const eq=equipment[s.slot],calc=calculateEquipment(res.items,s.base,eq);
   input.combatProfiles.push({slot:s.slot,hp:s.hp,maxHp:s.maxHp,shownHp:s.hp,mp:s.mp,maxMp:s.maxMp,gauge:0,gaugeCap:999,
     actionParameter:s.level,evadeWord:0,runtimeFlags:0,persistentFlags:0,effectMarker:s.experience});
   input.equipmentSlots.push({slot:s.slot,equipment:[...eq],base:[...s.base],calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
 }
 return input;
}
