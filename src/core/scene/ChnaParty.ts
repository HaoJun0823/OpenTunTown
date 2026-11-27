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
export interface FollowerLoadWords{
 id:number;animation:number;behavior:number;conversation:number;contactWord:number;delayWord:number;
}
export interface RecruitmentOverride{level:number;experience:number;skills:number[]}
export interface ChnaPartyState{
 count:number;slots:ChnaPartySlot[];creativePoints:number;
 /** Known original persistent follower words, in active roster order. */
 followers?:FollowerLoadWords[];
 /** Original five resident conversation/contact words, including dormant slots. */
 dormantLoad?:{conversation:number;contactWord:number}[];
 /** Mutable original recruitment-table rows, keyed by original ID. */
 recruitmentOverrides?:Record<string,RecruitmentOverride>;
}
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
 if(p.followers&&(p.followers.length!==p.count||p.followers.some((f,i)=>f.id!==p.slots[i].id||
   ![f.animation,f.behavior,f.conversation,f.delayWord].every(n=>uint(n,65535))||!uint(f.contactWord))))
   throw new Error('Invalid original persistent follower load words');
 if(p.dormantLoad&&(p.dormantLoad.length!==5||p.dormantLoad.some(x=>!uint(x.conversation,65535)||!uint(x.contactWord))))
   throw new Error('Invalid original dormant follower words');
 if(p.followers&&p.dormantLoad&&p.followers.some((f,i)=>f.conversation!==p.dormantLoad![i].conversation||f.contactWord!==p.dormantLoad![i].contactWord))
   throw new Error('Original resident roster load words disagree');
 for(const [id,r] of Object.entries(p.recruitmentOverrides??{})){
  if(!uint(Number(id),65534)||!Number(id)||!uint(r.level,65535)||!r.level||
   !uint(r.experience,65535)||!r.skills.length||r.skills.length>64||r.skills.some(n=>!uint(n,65534)))
   throw new Error('Invalid original mutable recruitment row');
 }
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
 const count=word(0x6d7cd);
 if(!uint(count,4))throw new Error('Invalid original follower count');
 const followers=Array.from({length:count},(_,i)=>{
   const o=word(0x6d7d1+4*i);
   // The numerical projection uses the confirmed identity order.
   if(o!==4*i)throw new Error('Nonidentity original roster index not migrated');
   return {id:word(0x6d80d+o),animation:word(0x6d821+o),behavior:word(0x6d85d+o),
     conversation:word(0x6d7e5+o),contactWord:word(0x6d7f9+o),delayWord:word(0x6d835+o)};
 });
 const dormantLoad=Array.from({length:5},(_,i)=>({conversation:word(0x6d7e5+4*i),contactWord:word(0x6d7f9+4*i)}));
 const p={count,slots,creativePoints:word(0x6ca1a),followers,dormantLoad};validateChnaParty(p);return p;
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
 profile(id:number,override?:RecruitmentOverride):RecruitmentResource{
  const row=this.rows.get(id);if(!row)throw new Error('Original recruitment row missing: '+id);
  if(override&&override.skills.length!==row.skillSlots.length)throw new Error('Original recruitment skill storage size changed');
  return {profile:projectRecruitmentSeed(override?{...row,level:override.level,experience:override.experience}:row,this.growth,this.items),
    skills:(override?.skills??row.skillSlots).slice()};
 }
}
export function makeRecruitedSlot(r:RecruitmentResource,previousFifth:number):ChnaPartySlot{
 const p=r.profile;
 return {id:p.entityId,hp:p.hp,maxHp:p.maxHp,mp:p.mp,maxMp:p.maxMp,equipment:[...p.equipment,previousFifth],skills:r.skills.slice(),
   level:p.level,experience:p.experience,base:p.base.slice(),calculated:p.calculated.slice(),actionId:p.actionId,
   effectMask:p.effectMask,field6D871:p.field6D871,field6D8AD:p.field6D8AD};
}

/** @20DDD..20E78: retain level/experience in the mutable recruitment
 * row, compact active numeric slots. The native 25 parallel arrays
 * copy through slot4 for removals before slot3; slot4 stays unchanged.
 * Return items separately: the caller performs the bag transaction. */
export function dismissPartySlot(p:ChnaPartyState,slot:number):number[]{
 if(!uint(slot,3)||slot>=p.count||!p.followers)throw new Error('Original dismissal requires bound follower roster');
 const old=p.slots[slot];
 const equipment=old.equipment.slice(0,4);
 if(!old.skills.length)throw new Error('Original mutable recruitment skill storage required');
 (p.recruitmentOverrides??={})[old.id]={level:old.level&65535,experience:old.experience&65535,skills:old.skills.slice()};
 if(slot<3)for(let i=slot;i<4;i++){
   p.slots[i]=structuredClone(p.slots[i+1]);
   if(p.dormantLoad)p.dormantLoad[i]={...p.dormantLoad[i+1]};
 }
 p.followers.splice(slot,1);p.count--;
 validateChnaParty(p);return equipment;
}
