import {describe,it,expect} from 'vitest';
import {ContinuousCampaign,CAMPAIGN_SOURCE,type CampaignResources} from '../src/compat/campaign/save/ContinuousCampaign.js';
import {cloneBattleProgress,type WebBattleProgress} from '../src/core/battle/WebBattleProgress.js';
import {makeCheckpoint,restoreCheckpoint} from '../src/core/save/WebCheckpoint.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import type {SceneCatalog} from '../src/core/scene/SceneCatalog.js';
import type {SceneWorld} from '../src/core/scene/SceneWorld.js';
const progress=():WebBattleProgress=>({
 source:CAMPAIGN_SOURCE,rngCursor:168,creativePoints:3,completed:['202/1'],
 slots:Array.from({length:5},(_,slot)=>({slot,entityId:slot===0?435:slot===4?1:0,active:slot===0||slot===4,
  hp:slot===0?12:slot===4?19:1,maxHp:slot===0?19:slot===4?21:1,mp:slot===0||slot===4?5:0,
  maxMp:slot===0||slot===4?5:0,level:1,experience:slot===0||slot===4?2:0,base:slot===0?[6,4,20]:slot===4?[8,6,25]:[0,0,0]}))
});
const resources={source:'test-resource'} as CampaignResources;
describe('Continuous V3 boundaries',()=>{
 it('accepts only the completed campaign battle source and isolates copies',()=>{
  const p=progress(),q=cloneBattleProgress(p);q.slots[0].hp=1;
  expect(p.slots[0].hp).toBe(12);
  expect(()=>cloneBattleProgress({...p,completed:[]})).toThrow();
  expect(()=>cloneBattleProgress({...p,completed:['498/1']})).toThrow();
  expect(()=>cloneBattleProgress({...p,source:'legacy'})).toThrow();
 });
 it('rejects incomplete or other-version native campaign input',()=>{
  for(const text of ['null','{}','{"format":"OpenTunTown-checkpoint","version":2}','[]'])
   expect(()=>ContinuousCampaign.restore(text,resources)).toThrow();
 });
 it('rejects a wrong compatibility fingerprint before touching map data',()=>{
  expect(()=>ContinuousCampaign.restore(JSON.stringify({format:'OpenTunTown-checkpoint',version:3,stage:'after-battle-1',sceneId:202,source:'other'}),resources)).toThrow(/fingerprint/);
 });
 it('keeps V1/V2 checkpoint APIs separate from the committed V3 source',()=>{
  expect(()=>makeCheckpoint('test',{} as SceneWorld,202,{x:185,y:26,direction:6},{...createScriptState(),battle:progress()})).toThrow();
  expect(()=>restoreCheckpoint('{"format":"OpenTunTown-checkpoint","version":3}','test',{} as SceneCatalog)).toThrow();
 });
});
