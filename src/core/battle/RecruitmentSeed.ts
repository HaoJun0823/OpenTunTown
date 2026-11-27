import {SM_BASE,SM_LENGTH} from '../save/DosSave.js';
import type {GrowthCatalog} from './GrowthCatalog.js';
import {calculateEquipment,type ItemCatalog,type StatTriplet} from '../item/ItemCatalog.js';

const FIRST=0x6da55-SM_BASE,END=0x6e141-SM_BASE,DOMO=0x444f4d4f,MAGIC=0x24242424;
/** @2088C..208E1 searches the resident recruitment table by actor ID.
 * Read the saved table as data; never follow a saved pointer. Only the
 * five independently identified header dwords are decoded. Skill list
 * layout and installation are deliberately left to a later migration. */
export interface RecruitmentDefaults{
  entityId:number;level:number;experience:number;field6D871:number;field6D8AD:number;
}
export function readRecruitmentDefaults(sm:Uint8Array,entityId:number):RecruitmentDefaults|undefined{
  if(sm.length!==SM_LENGTH||!Number.isSafeInteger(entityId)||entityId<1||entityId>65534)
    throw new Error('Invalid recruitment table input');
  const v=new DataView(sm.buffer,sm.byteOffset,sm.byteLength),word=(p:number)=>v.getUint32(p,true);
  if(word(END)!==MAGIC)throw new Error('Missing recruitment table boundary');
  let at=FIRST;
  while(at+20<=END){
    const id=word(at);
    if(id===MAGIC)return undefined;
    if(id===entityId){
      const level=word(at+4),experience=word(at+8);
      if(level<1||level>65535||experience>65535)throw new Error('Invalid recruitment defaults');
      return {entityId:id,level,experience,field6D871:word(at+12),field6D8AD:word(at+16)};
    }
    let p=at+20;
    for(;p<END;p+=4){const x=word(p);if(x===DOMO||x===MAGIC)break;}
    if(p>=END||word(p)===MAGIC)return undefined;
    at=p+4;
  }
  return undefined;
}
export interface RecruitmentNumericSeed extends RecruitmentDefaults{
  hp:number;maxHp:number;mp:number;maxMp:number;base:StatTriplet;equipment:number[];
  calculated:StatTriplet;actionId:number;effectMask:number;
}
/** @20863..20881 clears four equipment slots to ID 6; @2093A..20999
 * indexes the ORC level row and recalculates equipped attributes.
 * Produces numerical seed only; does NOT allocate a party slot, clear
 * a map actor, install skills, set flags or alter the save. */
export function projectRecruitmentSeed(defaults:RecruitmentDefaults,growth:GrowthCatalog,items:ItemCatalog):RecruitmentNumericSeed{
  if(!Number.isSafeInteger(defaults.level)||defaults.level<1||!Number.isSafeInteger(defaults.experience)||defaults.experience<0||defaults.experience>65535)
    throw new Error('Invalid recruitment level or experience');
  const row=growth.rows(defaults.entityId)?.[defaults.level-1];
  if(!row||row.hp===0)throw new Error('Missing recruitment growth row');
  const equipment=[6,6,6,6],base:StatTriplet=[row.attack,row.defense,row.rate];
  const calc=calculateEquipment(items,base,equipment);
  return {...defaults,hp:row.hp,maxHp:row.hp,mp:row.mp,maxMp:row.mp,base,equipment,
    calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask};
}

/** @208DB stores a relative address immediately after the five header
 * dwords. @2114C/@34385 treat 0 and 6 as writable empty skill slots.
 * Decode the confirmed DOMO-delimited list for actor 435 only: other
 * characters' variable-length table tails require independent validation. */
export function readRiceSkillSlots(sm:Uint8Array):number[]{
  const defaults=readRecruitmentDefaults(sm,435);
  if(!defaults)throw new Error('Original Rice recruitment defaults missing');
  const v=new DataView(sm.buffer,sm.byteOffset,sm.byteLength);
  const word=(p:number)=>v.getUint32(p,true);
  if(word(FIRST)!==435||word(FIRST+15*4)!==DOMO)
    throw new Error('Unverified Rice skill list boundary');
  const slots=Array.from({length:10},(_,i)=>word(FIRST+20+4*i));
  if(slots.some(n=>n!==0&&n!==6))
    throw new Error('Modified Rice skill seed is not an empty recruitment list');
  return slots;
}
export {insertSkillSlot} from './SkillSlots.js';

/** Five pointer words at 6D9B1; the supplied SM0 hero pointer is 0x28.
 * Its empty initial skill storage ends at the recruitment table 6DA55.
 * Do not generalize to modified saves with a different pointer/layout. */
export function readEmptyHeroSkillSlots(sm:Uint8Array):number[]{
 if(sm.length!==SM_LENGTH)throw new Error('Invalid hero skill save shape');
 const v=new DataView(sm.buffer,sm.byteOffset,sm.byteLength),ptr=0x6d9b1-SM_BASE;
 if(v.getUint32(ptr+16,true)!==0x28||v.getUint32(FIRST,true)!==435)throw new Error('Unverified hero skill storage');
 const slots=Array.from({length:31},(_,i)=>v.getUint32(ptr+0x28+4*i,true));
 if(slots.some(n=>n!==0&&n!==6))throw new Error('Hero skill seed is not empty');
 return slots;
}


/** Verified DOMO-delimited recruitment rows preceding the resident
 * save's configuration/scratch tail. No saved pointers are followed. */
export interface RecruitmentRow extends RecruitmentDefaults{skillSlots:number[]}
export function readRecruitmentRows(sm:Uint8Array):RecruitmentRow[]{
  if(sm.length!==SM_LENGTH)throw new Error('Invalid recruitment table input');
  const v=new DataView(sm.buffer,sm.byteOffset,sm.byteLength),word=(p:number)=>v.getUint32(p,true);
  if(word(END)!==MAGIC)throw new Error('Missing recruitment table boundary');
  const rows:RecruitmentRow[]=[],ids=new Set<number>();
  for(let at=FIRST;at+20<=END;){
    let end=at+20;
    while(end<END&&word(end)!==DOMO&&word(end)!==MAGIC)end+=4;
    // The final non-DOMO-delimited tail includes non-recruitment
    // configuration words. Do not reinterpret it as a skill list.
    if(end>=END||word(end)!==DOMO)break;
    const entityId=word(at),level=word(at+4),experience=word(at+8);
    const skillSlots=Array.from({length:(end-at-20)/4},(_,i)=>word(at+20+4*i));
    if(entityId<1||entityId>65534||ids.has(entityId)||level<1||level>65535||experience>65535||
       !skillSlots.length||skillSlots.length>64||skillSlots.some(n=>n>65534))
      throw new Error('Unverified original recruitment row');
    ids.add(entityId);rows.push({entityId,level,experience,field6D871:word(at+12),field6D8AD:word(at+16),skillSlots});
    at=end+4;
  }
  return rows;
}
