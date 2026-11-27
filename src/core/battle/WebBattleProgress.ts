import {battleOneKey,battleOneSlots} from './BattleOneScope.js';
import type {DosSave} from '../save/DosSave.js';
import type {BattleSettlement} from './BattleSettlement.js';
import {calculateEquipment,type ItemCatalog,type StatTriplet} from '../item/ItemCatalog.js';
/** Native Web state, not a DOS memory image. Current commit scope is one
 * verified ordinary victory scenario with all active members surviving. */
export interface ProgressSlot{
  slot:number;entityId:number;active:boolean;
  hp:number;maxHp:number;mp:number;maxMp:number;level:number;experience:number;
  base:StatTriplet;
}
export interface WebBattleProgress{
  source:string;rngCursor:number;creativePoints:number;slots:ProgressSlot[];
  completed:string[];
}
const uint=(n:number,max:number,label:string)=>{
  if(!Number.isSafeInteger(n)||n<0||n>max)throw new Error('Invalid battle progress '+label);
  return n;
};
const scopes=['78/1','498/1','202/1','202/2','202/2@517','222/4','300/15','300/16','300/17','306/18'];
export const POST_BATTLE_TWO_SOURCE='continuous-campaign-v49';
export function cloneBattleProgress(p:WebBattleProgress):WebBattleProgress{
  if(!p||typeof p.source!=='string'||!p.source||p.source.length>512||
    !Array.isArray(p.slots)||p.slots.length!==5||!Array.isArray(p.completed)||
    (p.source===POST_BATTLE_TWO_SOURCE?!['202/1,202/2','202/1,202/2,202/2@517','202/1,202/2,202/2@517,222/4','202/1,202/2,202/2@517,222/4,300/15','202/1,202/2,202/2@517,222/4,300/15,300/16','202/1,202/2,202/2@517,222/4,300/15,300/16,300/17','202/1,202/2,202/2@517,222/4,300/15,300/16,300/17,306/18'].includes(p.completed.join(',')):
      p.completed.length>1||p.completed.includes('202/2')||p.completed.includes('202/2@517')||p.completed.includes('222/4')||p.completed.includes('300/15')||p.completed.includes('300/16')||p.completed.includes('300/17')||p.completed.includes('306/18'))||p.completed.some(key=>!scopes.includes(key))||
    (p.completed.includes('202/1')&&!['continuous-recruitment-v29','continuous-campaign-v30',POST_BATTLE_TWO_SOURCE].includes(p.source))||
    (p.source==='continuous-recruitment-v29'&&p.completed.some(key=>key!=='202/1'))||
    (p.source==='continuous-campaign-v30'&&(p.completed.length!==1||p.completed[0]!=='202/1')))
    throw new Error('Invalid Web battle progress');
  uint(p.rngCursor,8191,'RNG cursor');if(p.rngCursor%4)throw new Error('Unaligned progress RNG cursor');
  const slots=p.slots.map((s,i)=>{
    if(!s||s.slot!==i||typeof s.active!=='boolean'||!Array.isArray(s.base)||s.base.length!==3)
      throw new Error('Invalid Web party slot');
    uint(s.entityId,65535,'entity ID');uint(s.maxHp,65535,'max HP');uint(s.hp,s.maxHp,'HP');
    uint(s.maxMp,65535,'max MP');uint(s.mp,s.maxMp,'MP');
    uint(s.level,65535,'level');uint(s.experience,65535,'experience');
    if(s.active&&(!s.entityId||!s.hp||!s.level))throw new Error('Inactive/defeated status not supported in committed party');
    return {slot:i,entityId:s.entityId,active:s.active,hp:s.hp,maxHp:s.maxHp,mp:s.mp,maxMp:s.maxMp,
      level:s.level,experience:s.experience,base:s.base.map(n=>uint(n,65535,'base stat')) as StatTriplet};
  });
  return {source:p.source,rngCursor:p.rngCursor,creativePoints:uint(p.creativePoints,0xffffffff,'creative points'),
    slots,completed:p.completed.slice()};
}
export function initialBattleProgress(save:DosSave,source:string):WebBattleProgress{
  if(save.party.length!==1||save.party[0].id!==1||save.entities.length<5||
    save.combatProfiles.length!==5||save.equipmentSlots.length!==5||save.creativePoints===undefined)
    throw new Error('Unsupported original party seed');
  return cloneBattleProgress({source,rngCursor:save.rngCursor,creativePoints:save.creativePoints,completed:[],
    slots:save.combatProfiles.map((p,i)=>{
      const entityId=i===4?save.party[0].id:save.entities[i].id,active=i===4||save.entities[i].type!==3;
      if(active&&(p.runtimeFlags||p.persistentFlags||p.hp===0))throw new Error('Unsupported original party status');
      if(p.mp===undefined||p.maxMp===undefined)throw new Error('Original MP seed missing');
      return {slot:i,entityId,active,hp:p.hp,maxHp:p.maxHp,mp:p.mp,maxMp:p.maxMp,
        level:p.actionParameter&65535,experience:p.effectMarker&65535,base:[...save.equipmentSlots[i].base]};
    })});
}
/** Reuse exact original equipment IDs, roster and other baseline fields.
 * Only the validated native progress fields override the saved seed. */
export function projectProgressSave(save:DosSave,source:string,progress:WebBattleProgress,items:ItemCatalog):DosSave{
  const p=cloneBattleProgress(progress),initial=initialBattleProgress(save,source);
  if(['continuous-recruitment-v29','continuous-campaign-v30',POST_BATTLE_TWO_SOURCE].includes(p.source)||p.source!==source||p.slots.some((s,i)=>s.entityId!==initial.slots[i].entityId||s.active!==initial.slots[i].active))
    throw new Error('Web party resource/roster fingerprint mismatch');
  const next=structuredClone(save);next.rngCursor=p.rngCursor;next.creativePoints=p.creativePoints;
  p.slots.forEach((s,i)=>{
    const profile=next.combatProfiles[i],eq=next.equipmentSlots[i];
    const calc=calculateEquipment(items,s.base,eq.equipment);
    Object.assign(profile,{hp:s.hp,maxHp:s.maxHp,shownHp:s.hp,mp:s.mp,maxMp:s.maxMp,
      actionParameter:s.level,effectMarker:s.experience,gauge:0,runtimeFlags:0,persistentFlags:0});
    Object.assign(eq,{base:[...s.base],calculated:calc.stats,effectMask:calc.effectMask,actionId:calc.actionId});
  });
  return next;
}
/** Apply actual settlement once. @341D4..34448: add experience,
 * level deltas and refill HP/MP on level-up. @34884..34898:
 * retain low-word level/experience, clear temporary flags/gauge.
 * Skill-slot insertion and mixed-survivor restore remain explicit stops.
 * The caller commits the entire script only at @@. */
export function applyVerifiedVictory(progress:WebBattleProgress,result:BattleSettlement,continuous=false):WebBattleProgress{
  const p=cloneBattleProgress(progress),r=result.reward,scope=continuous&&result.sceneId===202&&p.source==='continuous-recruitment-v29'?'202/1':battleOneKey(result.sceneId);
  if([POST_BATTLE_TWO_SOURCE,'continuous-campaign-v30'].includes(p.source)||(continuous&&(scope!=='202/1'||p.source!=='continuous-recruitment-v29'))||(!continuous&&p.source==='continuous-recruitment-v29'))throw new Error('Invalid continuous victory scope');
  if(!scope||result.encounterId!==1||result.outcome!==2||
    !r||p.completed.length!==0||result.initialCursor!==p.rngCursor||result.party.length!==5||
    !Number.isSafeInteger(result.actions)||result.actions<1)
    throw new Error('Victory not eligible for this Web commit scope');
  const slots=battleOneSlots(result.sceneId,continuous);
  if(result.enemyReset.length!==2||result.enemyReset.some((e,i)=>e.entityId!==465+i||e.sceneEntityIndex!==slots[i]||!e.type3OnVictory))
    throw new Error('Battle-1 settlement enemy binding mismatch');
  uint(r.money,99999,'reward money');uint(r.totalExperience,0xffffffff,'reward experience');
  uint(r.experiencePerSurvivor,0xffffffff,'shared experience');uint(r.creativePoints,0xffffffff,'reward creative points');
  const active=p.slots.filter(s=>s.active);
  if(!active.length||r.survivors!==active.length||
    r.experiencePerSurvivor!==Math.floor(r.totalExperience/active.length))
    throw new Error('Mixed defeated/withdrawn party restore not migrated');
  for(const [i,s] of p.slots.entries()){
    const q=result.party[i],g=q.growth;
    if(q.sourceSlot!==i||q.entityId!==s.entityId||q.eligible!==s.active||q.maxHp!==s.maxHp)
      throw new Error('Battle settlement roster mismatch');
    if(!s.active)continue;
    if(!g?.complete||g.levelBefore!==s.level||g.experienceBefore!==s.experience||
      g.experienceAfter!==s.experience+r.experiencePerSurvivor||g.levelAfter<s.level||g.learning.length)
      throw new Error('Growth mismatch or unimplemented original skill-slot insertion');
    if(!q.hp||q.hp>s.maxHp)throw new Error('Unsupported post-battle HP');
    for(const n of [g.hpIncrease,g.mpIncrease,g.attackIncrease,g.defenseIncrease,g.rateIncrease])uint(n,65535,'growth delta');
    const levelUp=g.levelAfter>s.level;
    if(!levelUp&&[g.hpIncrease,g.mpIncrease,g.attackIncrease,g.defenseIncrease,g.rateIncrease].some(Boolean))
      throw new Error('Growth deltas without a level transition');
    s.experience=g.experienceAfter&65535;s.level=g.levelAfter;
    s.maxHp+=g.hpIncrease;s.maxMp+=g.mpIncrease;
    s.hp=levelUp?s.maxHp:q.hp;s.mp=levelUp?s.maxMp:s.mp;
    s.base=[s.base[0]+g.attackIncrease,s.base[1]+g.defenseIncrease,s.base[2]+g.rateIncrease];
  }
  p.creativePoints+=r.creativePoints;p.rngCursor=result.rngCursor;p.completed.push(scope);
  return cloneBattleProgress(p);
}
