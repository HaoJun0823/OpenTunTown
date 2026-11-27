import {describe,it,expect} from 'vitest';
import {fieldScope,isReviewedFieldEncounter} from '../src/core/battle/FieldEncounterScope.js';
import type {EncounterDefinition} from '../src/core/battle/BattleCatalog.js';
const enc=(id:number,ids:readonly number[],flags:readonly number[])=>({id,bindings:ids.map((entityId,i)=>({entityId,flags:flags[i]}))}) as EncounterDefinition;
describe('Reviewed ordinary field encounter scope',()=>{
 it('binds ORC18 to its actual scene, header, actor order and formation',()=>{
   const s=fieldScope(18)!;
   const e=enc(18,[6000,6001,6002,6003,6004],[0,0,0x1000000,0x1000000,0x1000000]);
   expect(s.scene).toBe(306);expect(s.contactSlots).toEqual([36]);
   expect(isReviewedFieldEncounter(306,e,117892)).toBe(true);
   expect(isReviewedFieldEncounter(300,e,115382)).toBe(false);
   expect(isReviewedFieldEncounter(306,e,115382)).toBe(false);
   expect(isReviewedFieldEncounter(306,enc(18,[6000,6002,6001,6003,6004],s.flags),117892)).toBe(false);
   expect(isReviewedFieldEncounter(306,enc(18,s.ids,[0,0,0,0,0]),117892)).toBe(false);
 });
 it('keeps the older three ordinary encounter scopes distinct',()=>{
   for(const id of [15,16,17]){
     const s=fieldScope(id)!,e=enc(id,s.ids,s.flags);
     expect(isReviewedFieldEncounter(300,e,115382)).toBe(true);
     expect(isReviewedFieldEncounter(306,e,117892)).toBe(false);
   }
   expect(fieldScope(19)).toBe(undefined);
 });
});
