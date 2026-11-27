import type {BattlePartyInput} from '../../../core/battle/BattleRuntime.js';
import type {WebBattleProgress} from '../../../core/battle/WebBattleProgress.js';
import {cloneBattleProgress} from '../../../core/battle/WebBattleProgress.js';
import {calculateEquipment,type ItemCatalog} from '../../../core/item/ItemCatalog.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';

/** Native V3 roster projection, not a reconstructed DOS SM file.
 * Inactive slots reuse the existing noncombat placeholders. The live
 * script's type2 Rice is active at the original battle2 suspension. */
export function postBaseBattleParty(progress:WebBattleProgress,snapshot:SceneScriptSnapshot,
 heroEquipment:readonly number[],items:ItemCatalog,developed=false,retry=false):BattlePartyInput{
 const p=cloneBattleProgress(progress),f=snapshot.recruitedFollower,e=snapshot.world.entry(snapshot.entryId);
 if(p.source!=='continuous-campaign-v30'||p.completed.join(',')!=='202/1'||snapshot.preludePhase!=='plot-247'||
   snapshot.entryId!==202||!snapshot.previewPlayerTile||
   (retry?snapshot.previewPlayerTile.x!==57||snapshot.previewPlayerTile.y<24||snapshot.previewPlayerTile.y>28:
     snapshot.previewPlayerTile.x!==25||snapshot.previewPlayerTile.y!==24)||snapshot.temporaryLead||
   !f||f.entityId!==435||f.slot!==0||(retry?e.entities.records[0].field08!==17||f.positionOffset!==e.entities.prefixValues[0]:
     f.positionOffset!==22568||e.entities.records[0].field08!==2||e.entities.records[0].field16!==408)||e.entities.records[4].field00!==0||
   e.entities.records[52].field00!==562||e.entities.records[53].field00!==545||
   e.entities.records[52].field08!==2||e.entities.records[53].field08!==2||
   p.slots.some((s,i)=>s.entityId!==(i===0?435:i===4?1:0)||s.active!==(i===0||i===4)))
   throw new Error('Expected actual original plot247 battle2 suspended roster');
 const rice=p.slots[0],profile=f.profile;
 if(profile.hp!==rice.hp||profile.maxHp!==rice.maxHp||profile.mp!==rice.mp||profile.maxMp!==rice.maxMp||
   profile.experience!==rice.experience||profile.level!==rice.level||profile.base.join(',')!==rice.base.join(',')||
   !(heroEquipment.join(',')==='6,6,6,6'||developed&&heroEquipment.length===4&&[6,151].includes(heroEquipment[0])&&[6,218].includes(heroEquipment[1])&&heroEquipment.slice(2).every(id=>id===6)))
   throw new Error('Post-base inherited party profile mismatch');
 const input:BattlePartyInput={party:[{id:1}],followers:[{entityId:435}],
   entities:[{id:435,type:2},...Array.from({length:4},()=>({id:0,type:3}))],combatProfiles:[],equipmentSlots:[],rngCursor:p.rngCursor};
 for(const s of p.slots){
   const equipment=s.slot===0?profile.equipment.slice():s.slot===4?[...heroEquipment]:[6,6,6,6];
   const calc=calculateEquipment(items,s.base,equipment);
   if(s.slot===0&&(calc.stats.join(',')!==profile.calculated.join(',')||calc.actionId!==profile.actionId||calc.effectMask!==profile.effectMask))
     throw new Error('Inherited equipment calculation mismatch');
   input.combatProfiles.push({slot:s.slot,hp:s.hp,maxHp:s.maxHp,shownHp:s.hp,mp:s.mp,maxMp:s.maxMp,gauge:0,gaugeCap:999,
     actionParameter:s.level,evadeWord:0,runtimeFlags:0,persistentFlags:0,effectMarker:s.experience});
   input.equipmentSlots.push({slot:s.slot,equipment,base:[...s.base],calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
 }
 return input;
}
