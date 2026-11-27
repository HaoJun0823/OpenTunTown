import type {BattlePartyInput} from '../../../core/battle/BattleRuntime.js';
import type {WebBattleProgress} from '../../../core/battle/WebBattleProgress.js';
import {cloneBattleProgress} from '../../../core/battle/WebBattleProgress.js';
import type {GrowthCatalog} from '../../../core/battle/GrowthCatalog.js';
import {calculateEquipment,type ItemCatalog,type StatTriplet} from '../../../core/item/ItemCatalog.js';
import type {RecruitedFollower} from '../../../core/scene/RecruitmentPreview.js';
export const CONTINUOUS_PARTY_SOURCE='continuous-recruitment-v29';
/** Native clean numerical input: actual recruited Rice profile, hero's
 * original ORC level-one row with empty equipment, explicit RNG0.
 * No saved active roster, HP, EXP, equipment, scene or flags copied.
 * Hero initial equipment/RNG prior to the reconstructed start remains
 * unverified; inactive slots are noncombat placeholders (HP1, cap999).
 */
export function continuousPartySeed(f:RecruitedFollower,growth:GrowthCatalog,items:ItemCatalog){
 if(f.entityId!==435||f.slot!==0||f.type!==17||f.behavior!==381||f.profile.entityId!==435||
   f.sourceIndex!==26||f.profile.level!==1||f.profile.experience!==0||f.profile.hp!==19||f.profile.maxHp!==19||
   f.profile.mp!==5||f.profile.maxMp!==5||f.profile.base.join(',')!=='6,4,20'||
   f.profile.equipment.join(',')!=='6,6,6,6'||f.skillSlots.length!==10||f.skillSlots.some(n=>n!==0&&n!==6))
   throw new Error('Expected actual fresh recruited Rice profile');
 const rice=growth.rows(435)?.[0];
 if(!rice||rice.level!==1||rice.experience!==0||rice.hp!==f.profile.maxHp||rice.mp!==f.profile.maxMp||
   [rice.attack,rice.defense,rice.rate].join(',')!==f.profile.base.join(','))
   throw new Error('Actual Rice profile does not match the original growth row');
 const hero=growth.rows(1)?.[0];
 if(!hero||hero.level!==1||hero.experience!==0||!hero.hp)throw new Error('Missing original hero growth row');
 const input:BattlePartyInput={party:[{id:1}],followers:[{entityId:435}],
   entities:[{id:435,type:17},...Array.from({length:4},()=>({id:0,type:3}))],combatProfiles:[],equipmentSlots:[],rngCursor:0};
 const slots:WebBattleProgress['slots']=[];
 for(let i=0;i<5;i++){
   const active=i===0||i===4,entityId=i===0?435:i===4?1:0,profile=f.profile;
   const base:StatTriplet=i===0?[...profile.base]:i===4?[hero.attack,hero.defense,hero.rate]:[0,0,0];
   const hp=i===0?profile.hp:i===4?hero.hp:1,mp=i===0?profile.mp:i===4?hero.mp:0;
   const equipment=[6,6,6,6],calc=calculateEquipment(items,base,equipment);
   input.combatProfiles.push({slot:i,hp,maxHp:hp,shownHp:hp,mp,maxMp:mp,gauge:0,gaugeCap:999,
     actionParameter:1,evadeWord:0,runtimeFlags:0,persistentFlags:0,effectMarker:0});
   input.equipmentSlots.push({slot:i,equipment,base,calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
   slots.push({slot:i,entityId,active,hp,maxHp:hp,mp,maxMp:mp,level:1,experience:0,base});
 }
 return {input,progress:cloneBattleProgress({source:CONTINUOUS_PARTY_SOURCE,rngCursor:0,creativePoints:0,slots,completed:[]})};
}
