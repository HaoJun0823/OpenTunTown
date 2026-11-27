import {describe,it,expect} from 'vitest';
import {continuousPartySeed,CONTINUOUS_PARTY_SOURCE} from '../src/compat/campaign/battle/ContinuousPartySeed.js';
import type {GrowthCatalog} from '../src/core/battle/GrowthCatalog.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import type {RecruitedFollower} from '../src/core/scene/RecruitmentPreview.js';
import {makeCheckpoint} from '../src/core/save/WebCheckpoint.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import type {SceneWorld} from '../src/core/scene/SceneWorld.js';
const follower=():RecruitedFollower=>({
 slot:0,sourceIndex:26,entityId:435,type:17,behavior:381,animation:242,delayWord:257,positionOffset:25060,
 profile:{entityId:435,level:1,experience:0,field6D871:202,field6D8AD:2,hp:19,maxHp:19,mp:5,maxMp:5,
 base:[6,4,20],calculated:[6,4,20],equipment:[6,6,6,6],actionId:1,effectMask:0},skillSlots:Array(10).fill(0)
});
const growth={rows:(id:number)=>id===435?
 [{level:1,experience:0,hp:19,mp:5,attack:6,defense:4,rate:20,field0c:0,learnItem:6}]:
 id===1?[{level:1,experience:0,hp:21,mp:5,attack:8,defense:6,rate:25,field0c:0,learnItem:6}]:undefined} as unknown as GrowthCatalog;
const items={definition:(id:number)=>{if(id!==6)throw new Error('Expected empty slot');return {fields:Array(13).fill(0)};}} as unknown as ItemCatalog;
describe('Continuous clean party input',()=>{
 it('uses actual recruited Rice and original hero row without a DOS save',()=>{
  const f=follower(),r=continuousPartySeed(f,growth,items);
  expect(r.input.party).toEqual([{id:1}]);
  expect(r.input.followers).toEqual([{entityId:435}]);
  expect(r.progress.source).toBe(CONTINUOUS_PARTY_SOURCE);
  expect(r.progress.slots.filter(s=>s.active).map(s=>[s.slot,s.entityId,s.hp,s.mp,...s.base])).toEqual([[0,435,19,5,6,4,20],[4,1,21,5,8,6,25]]);
  expect(r.input.combatProfiles.map(p=>p.gaugeCap)).toEqual([999,999,999,999,999]);
  expect(r.input.rngCursor).toBe(0);
  r.input.equipmentSlots[0].base[0]=99;expect(f.profile.base[0]).toBe(6);
 });
 it('rejects a modified recruitment profile or wrong source slot',()=>{
  const f=follower();f.profile.hp=12;
  expect(()=>continuousPartySeed(f,growth,items)).toThrow();
  expect(()=>continuousPartySeed({...follower(),sourceIndex:25},growth,items)).toThrow();
  const wrong=follower();wrong.profile.base[0]=8;
  expect(()=>continuousPartySeed(wrong,growth,items)).toThrow();
 });
 it('requires the actual Rice and hero growth rows',()=>{
  expect(()=>continuousPartySeed(follower(),{rows:()=>undefined} as unknown as GrowthCatalog,items)).toThrow();
  const missingHero={rows:(id:number)=>id===435?growth.rows(435):undefined} as unknown as GrowthCatalog;
  expect(()=>continuousPartySeed(follower(),missingHero,items)).toThrow();
 });
 it('refuses to make a persistent checkpoint of this isolated party',()=>{
  const {progress}=continuousPartySeed(follower(),growth,items);
  expect(()=>makeCheckpoint('source',{} as SceneWorld,202,{x:185,y:26,direction:6},{...createScriptState(),battle:progress})).toThrow();
 });
});
