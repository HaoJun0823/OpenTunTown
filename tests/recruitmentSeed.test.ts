import {describe,it,expect} from 'vitest';
import {SM_BASE,SM_LENGTH} from '../src/core/save/DosSave.js';
import {readRecruitmentDefaults,projectRecruitmentSeed,readRiceSkillSlots,insertSkillSlot} from '../src/core/battle/RecruitmentSeed.js';
import {insertGrowthSkillSlot} from '../src/core/battle/SkillSlots.js';
import type {GrowthCatalog} from '../src/core/battle/GrowthCatalog.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
function fixture(){
  const bytes=new Uint8Array(SM_LENGTH),v=new DataView(bytes.buffer);
  const put=(address:number,value:number)=>v.setUint32(address-SM_BASE,value,true);
  put(0x6e141,0x24242424);
  [435,1,0,202,2,999,0,0x444f4d4f,562,6,60,206,2,0x24242424].forEach((n,i)=>put(0x6da55+4*i,n));
  return {bytes,put};
}
describe('Resident recruitment numerical seed',()=>{
  it('finds headers after DOMO markers without reading skill data as IDs',()=>{
    const {bytes}=fixture();expect(readRecruitmentDefaults(bytes,435)).toEqual({entityId:435,level:1,experience:0,field6D871:202,field6D8AD:2});
    expect(readRecruitmentDefaults(bytes,562)?.level).toBe(6);expect(readRecruitmentDefaults(bytes,999)).toBe(undefined);
  });
  it('rejects wrong input sizes, invalid levels and broken boundaries',()=>{
    const {bytes,put}=fixture();expect(()=>readRecruitmentDefaults(bytes.subarray(1),435)).toThrow();
    put(0x6da59,0);expect(()=>readRecruitmentDefaults(bytes,435)).toThrow();
    put(0x6e141,0);expect(()=>readRecruitmentDefaults(bytes,562)).toThrow();
  });
  it('uses the selected growth row, full HP/MP and four empty equipment slots',()=>{
    const defaults=readRecruitmentDefaults(fixture().bytes,435)!;
    const growth={rows:()=>[{level:1,experience:0,hp:19,mp:5,attack:6,defense:4,rate:20,field0c:0,learnItem:6}]} as unknown as GrowthCatalog;
    // Model the real ID 6 definition's zero effect fields.
    const items={definition:(id:number)=>{if(id!==6)throw new Error('Unexpected item');return {fields:Array(13).fill(0)};}} as unknown as ItemCatalog;
    const p=projectRecruitmentSeed(defaults,growth,items);
    expect([p.hp,p.maxHp,p.mp,p.maxMp,...p.base,...p.calculated]).toEqual([19,19,5,5,6,4,20,6,4,20]);
    expect(p.equipment).toEqual([6,6,6,6]);expect(p.actionId).toBe(1);
    expect(()=>projectRecruitmentSeed({...defaults,level:2},growth,items)).toThrow();
  });
});

describe('Confirmed Rice skill storage',()=>{
  function rice(){
    const {bytes,put}=fixture();
    for(let i=5;i<15;i++)put(0x6da55+4*i,0);
    put(0x6da55+15*4,0x444f4d4f);
    return {bytes,put};
  }
  it('preserves all ten original empty dwords',()=>{
    const {bytes}=rice();
    const slots=readRiceSkillSlots(bytes);expect(slots).toEqual(Array(10).fill(0));
    slots[0]=8;expect(readRiceSkillSlots(bytes)[0]).toBe(0);
  });
  it('rejects a different boundary or an already-populated original list',()=>{
    const {bytes,put}=rice();
    put(0x6da55+15*4,0);expect(()=>readRiceSkillSlots(bytes)).toThrow();
    put(0x6da55+15*4,0x444f4d4f);put(0x6da55+20,7);
    expect(()=>readRiceSkillSlots(bytes)).toThrow();
  });
  it('inserts into the first 0 or 6 slot without modifying its input',()=>{
    const base=[8,6,0,9],next=insertSkillSlot(base,11);
    expect(next).toEqual([8,11,0,9]);expect(base).toEqual([8,6,0,9]);
    expect(insertSkillSlot(next,12)).toEqual([8,11,12,9]);
  });
  it('rejects a full skill list, invalid IDs and unbounded or corrupt arrays',()=>{
    expect(()=>insertSkillSlot([7,8],9)).toThrow();expect(()=>insertSkillSlot([0],6)).toThrow();
    expect(()=>insertSkillSlot([],9)).toThrow();expect(()=>insertSkillSlot([0,-1],9)).toThrow();
    expect(()=>insertSkillSlot(Array(65).fill(0),9)).toThrow();
  });
});

describe('Original growth-row skill writes',()=>{
  it('writes zero into the first 0/6 slot without weakening explicit acquisition',()=>{
    const base=[8,6,0,9];
    expect(insertGrowthSkillSlot(base,0)).toEqual([8,0,0,9]);
    expect(base).toEqual([8,6,0,9]);
    expect(insertGrowthSkillSlot([8,0,6],0)).toEqual([8,0,6]);
    expect(insertGrowthSkillSlot([8,0,6],11)).toEqual([8,11,6]);
    expect(()=>insertGrowthSkillSlot([8,9],0)).toThrow();
    expect(()=>insertGrowthSkillSlot([6],6)).toThrow();
    expect(()=>insertSkillSlot([6],0)).toThrow();
  });
});
