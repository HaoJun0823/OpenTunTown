import {describe,it,expect} from 'vitest';
import {postBaseBattleParty} from '../src/compat/campaign/battle/PostBaseBattleParty.js';
import type {WebBattleProgress} from '../src/core/battle/WebBattleProgress.js';
import type {SceneWorld,SceneScriptSnapshot} from '../src/core/scene/SceneWorld.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import type {RecruitedFollower} from '../src/core/scene/RecruitmentPreview.js';
const progress=():WebBattleProgress=>({source:'continuous-campaign-v30',rngCursor:168,creativePoints:3,completed:['202/1'],
 slots:Array.from({length:5},(_,slot)=>({slot,entityId:slot===0?435:slot===4?1:0,active:slot===0||slot===4,
 hp:slot===0?12:slot===4?19:1,maxHp:slot===0?19:slot===4?21:1,mp:slot===0||slot===4?5:0,maxMp:slot===0||slot===4?5:0,
 level:1,experience:slot===0||slot===4?2:0,base:slot===0?[6,4,20]:slot===4?[8,6,25]:[0,0,0]}))});
const follower=():RecruitedFollower=>({slot:0,sourceIndex:26,entityId:435,type:17,behavior:381,animation:408,delayWord:2,positionOffset:22568,
 profile:{entityId:435,level:1,experience:2,field6D871:202,field6D8AD:2,hp:12,maxHp:19,mp:5,maxMp:5,
 base:[6,4,20],calculated:[7,4,20],equipment:[152,6,6,6],actionId:1,effectMask:0},skillSlots:Array(10).fill(0)});
const snapshot=():SceneScriptSnapshot=>{
 const records=Array.from({length:54},()=>({field00:0,field08:3,field16:0}));
 records[0]={field00:435,field08:2,field16:408};records[52]={field00:562,field08:2,field16:1014};records[53]={field00:545,field08:2,field16:33129};
 const world={entry:()=>({entities:{records}})} as unknown as SceneWorld;
 return {world,entryId:202,transitionCount:0,preludePhase:'plot-247',previewPlayerTile:{x:25,y:24},recruitedFollower:follower()};
};
const items={definition:(id:number)=>{
 if(![6,152].includes(id))throw new Error('Unexpected equipment');
 const fields=Array(13).fill(0);if(id===152)fields[6]=1;return {fields};
}} as unknown as ItemCatalog;
describe('Post-base battle2 input',()=>{
 it('inherits actual HP, MP, level, experience, equipment and RNG rather than fresh recruitment',()=>{
  const p=progress(),s=snapshot(),input=postBaseBattleParty(p,s,[6,6,6,6],items);
  expect(input.rngCursor).toBe(168);
  expect(input.entities[0]).toEqual({id:435,type:2});
  expect(input.combatProfiles.filter(q=>q.slot===0||q.slot===4).map(q=>[q.hp,q.maxHp,q.mp,q.actionParameter,q.effectMarker])).toEqual([[12,19,5,1,2],[19,21,5,1,2]]);
  expect(input.equipmentSlots[0].equipment).toEqual([152,6,6,6]);
  expect(input.equipmentSlots[0].calculated).toEqual([7,4,20]);
  input.equipmentSlots[0].equipment[0]=6;
  expect(s.recruitedFollower!.profile.equipment[0]).toBe(152);
  expect(p.rngCursor).toBe(168);
 });
 it('requires the actual original scene and completed lead path',()=>{
  const p=progress(),s=snapshot();
  expect(()=>postBaseBattleParty(p,{...s,entryId:498},[6,6,6,6],items)).toThrow();
  expect(()=>postBaseBattleParty(p,{...s,preludePhase:'campaign'},[6,6,6,6],items)).toThrow();
  expect(()=>postBaseBattleParty(p,{...s,previewPlayerTile:{x:57,y:26}},[6,6,6,6],items)).toThrow();
  expect(()=>postBaseBattleParty(p,{...s,temporaryLead:{slot:4,position:22584,target:22584,pathIndex:33,pathLength:33}},[6,6,6,6],items)).toThrow();
 });
 it('rejects inconsistent inherited combat and equipment data',()=>{
  const s=snapshot(),p=progress();
  s.recruitedFollower!.profile.hp=19;
  expect(()=>postBaseBattleParty(p,s,[6,6,6,6],items)).toThrow();
  const t=snapshot();t.recruitedFollower!.profile.calculated[0]=99;
  expect(()=>postBaseBattleParty(p,t,[6,6,6,6],items)).toThrow();
  expect(()=>postBaseBattleParty(p,snapshot(),[152,6,6,6],items)).toThrow();
  const bad=progress();bad.completed=[];
  expect(()=>postBaseBattleParty(bad,snapshot(),[6,6,6,6],items)).toThrow();
 });
});
