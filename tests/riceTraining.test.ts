import {describe,it,expect} from 'vitest';
import {trainingArchiveIdentity} from '../src/compat/campaign/save/RiceTraining.js';
import {trainingApproach} from '../src/compat/campaign/save/LabRoute.js';
import {insertSkillSlot} from '../src/core/battle/RecruitmentSeed.js';
import type {SceneScriptSnapshot} from '../src/core/scene/SceneWorld.js';
describe('Original 196 training scope',()=>{
 it('binds an operation to the exact local movie length and CRC',()=>{
   expect(trainingArchiveIdentity(new TextEncoder().encode('123456789'))).toBe('9:cbf43926');
   expect(trainingArchiveIdentity(new Uint8Array())).toBe('0:00000000');
 });
 it('requires the actual actor 10 at bridge slot8, field14=196 and near contact',()=>{
   const records=Array.from({length:9},()=>({field00:0,field08:3,field14:0}));
   records[8]={field00:10,field08:16,field14:196};
   const prefixValues=Array(9).fill(0);prefixValues[8]=12456;
   const s={entryId:476,previewPlayerTile:{x:24,y:21},world:{entry:()=>({headerOffset:264792,entities:{records,prefixValues}})}} as unknown as SceneScriptSnapshot;
   expect(trainingApproach(s)).toBe(true);
   expect(trainingApproach({...s,previewPlayerTile:{x:10,y:21}})).toBe(false);
   records[8].field08=3;expect(trainingApproach(s)).toBe(false);
 });
 it('inserts roll into the original first writable skill slot without modifying source',()=>{
   const before=[11,0,6,0,0,0,0,0,0,0];
   expect(insertSkillSlot(before,8)).toEqual([11,8,6,0,0,0,0,0,0,0]);
   expect(before[1]).toBe(0);
 });
});
