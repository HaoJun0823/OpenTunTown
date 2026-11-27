import type {RecruitmentNumericSeed,RecruitmentRow} from '../battle/RecruitmentSeed.js';
import {projectRecruitmentSeed,readRecruitmentRows} from '../battle/RecruitmentSeed.js';
import type {GrowthCatalog} from '../battle/GrowthCatalog.js';
import type {ItemCatalog} from '../item/ItemCatalog.js';
import {SM_BASE,SM_LENGTH} from '../save/DosSave.js';
import {insertSkillSlot} from '../battle/SkillSlots.js';

/** The five original numerical slots (including inactive slots).
 * Roster count is distinct from the per-slot identity words. Slot4
 * is the normal party leader; active followers occupy slots0..count-1. */
export interface ChnaPartySlot{
 id:number;hp:number;maxHp:number;mp:number;maxMp:number;
 equipment:number[];skills:number[];
 level:number;experience:number;base:number[];calculated:number[];
 actionId:number;effectMask:number;field6D871:number;field6D8AD:number;
}
export interface ChnaPartyState{count:number;slots:ChnaPartySlot[];creativePoints:number}
const uint=(n:number,max=0xffffffff)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function validateChnaParty(p:ChnaPartyState){
 if(!uint(p.count,4)||p.slots.length!==5||!uint(p.creativePoints))throw new Error('Invalid original party registers');
 for(const s of p.slots){
  if(!uint(s.id,65534)||![s.hp,s.maxHp,s.mp,s.maxMp,s.level,s.experience,s.actionId,s.effectMask,s.field6D871,s.field6D8AD,...s.base,...s.calculated].every(n=>uint(n))||
     s.hp>s.maxHp||s.mp>s.maxMp||s.base.length!==3||s.calculated.length!==3||s.equipment.length!==5||s.equipment.some(n=>!uint(n,65534))||
     s.skills.length>64||s.skills.some(n=>!uint(n,65534)))throw new Error('Invalid original party slot');
 }
 const ids=[...p.slots.slice(0,p.count),p.slots[4]].map(s=>s.id);
 if(ids.includes(0)||new Set(ids).size!==ids.length)throw new Error('Invalid active party identity');
}
/** Read known original SM numeric arrays. The explicit roster count
 * is checked against scene binding by the world service, not guessed
 * from populated dormant slots. Skill arrays come from separately
 * validated resource rows (or explicit caller state). */
export function readPartyRegisters(sm:Uint8Array,skillsBySlot:readonly (readonly number[])[]):ChnaPartyState{
 if(sm.length!==SM_LENGTH||skillsBySlot.length!==5)throw new Error('Invalid original SM party seed');
 const v=new DataView(sm.buffer,sm.byteOffset,sm.byteLength),word=(a:number)=>v.getUint32(a-SM_BASE,true);
 if(word(0x6e141)!==0x24242424)throw new Error('Invalid SM terminator');
 const slots=Array.from({length:5},(_,slot):ChnaPartySlot=>{
  const get=(a:number)=>word(a+4*slot);
  return {id:get(0x6d80d),hp:get(0x61d19),maxHp:get(0x62999),mp:get(0x62cb9),maxMp:get(0x62fd9),
   equipment:Array.from({length:5},(_,i)=>get(0x6d94d+20*i)),skills:Array.from(skillsBySlot[slot]),
   level:get(0x64f19),experience:get(0x67179),base:[get(0x6d8d5),get(0x6d8e9),get(0x6d8fd)],
   calculated:[get(0x6d911),get(0x6d925),get(0x6d939)],actionId:get(0x6d885),effectMask:get(0x65559),
   field6D871:get(0x6d871),field6D8AD:get(0x6d8ad)};
 });
 const p={count:word(0x6d7cd),slots,creativePoints:word(0x6ca1a)};validateChnaParty(p);return p;
}
export function partyIndex(p:ChnaPartyState,id:number){
 if(p.slots[4].id===id)return 4;
 return p.slots.slice(0,p.count).findIndex(s=>s.id===id);
}
export function restoreParty(p:ChnaPartyState){
 for(const s of p.slots){s.hp=s.maxHp;s.mp=s.maxMp;}
}
export function replacePartyEquipment(p:ChnaPartyState,id:number,from:number,to:number){
 const index=partyIndex(p,id);if(index<0)return false;
 const at=p.slots[index].equipment.indexOf(from);if(at<0)return false;
 p.slots[index].equipment[at]=to;return true; // native 61 does not recalculate
}
export function insertPartySkill(p:ChnaPartyState,id:number,skill:number){
 const i=partyIndex(p,id);if(i<0)throw new Error('Original skill target not in active roster');
 p.slots[i].skills=insertSkillSlot(p.slots[i].skills,skill);
}
export interface RecruitmentResource{profile:RecruitmentNumericSeed;skills:number[]}
/** Resource-backed defaults, no actor-specific whitelist. */
export class RecruitmentCatalog{
 private readonly rows=new Map<number,RecruitmentRow>();
 constructor(sm:Uint8Array,private readonly growth:GrowthCatalog,private readonly items:ItemCatalog){
  for(const row of readRecruitmentRows(sm))this.rows.set(row.entityId,row);
 }
 get ids(){return [...this.rows.keys()];}
 profile(id:number):RecruitmentResource{
  const row=this.rows.get(id);if(!row)throw new Error('Original recruitment row missing: '+id);
  return {profile:projectRecruitmentSeed(row,this.growth,this.items),skills:row.skillSlots.slice()};
 }
}
export function makeRecruitedSlot(r:RecruitmentResource,previousFifth:number):ChnaPartySlot{
 const p=r.profile;
 return {id:p.entityId,hp:p.hp,maxHp:p.maxHp,mp:p.mp,maxMp:p.maxMp,equipment:[...p.equipment,previousFifth],skills:r.skills.slice(),
   level:p.level,experience:p.experience,base:p.base.slice(),calculated:p.calculated.slice(),actionId:p.actionId,
   effectMask:p.effectMask,field6D871:p.field6D871,field6D8AD:p.field6D8AD};
}
