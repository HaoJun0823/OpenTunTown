import {describe,it,expect} from 'vitest';
import {cloneBattleProgress,POST_BATTLE_TWO_SOURCE,type WebBattleProgress} from '../src/core/battle/WebBattleProgress.js';
import {ContinuousCampaign,type CampaignResources} from '../src/compat/campaign/save/ContinuousCampaign.js';
import {makeCheckpoint} from '../src/core/save/WebCheckpoint.js';
import type {SceneWorld} from '../src/core/scene/SceneWorld.js';
const progress=():WebBattleProgress=>({source:POST_BATTLE_TWO_SOURCE,completed:['202/1','202/2'],rngCursor:1552,creativePoints:8,
 slots:Array.from({length:5},(_,slot)=>{
 const entityId=slot===0?435:slot===4?1:0;
 return {slot,entityId,active:!!entityId,hp:entityId?23:1,maxHp:entityId?23:1,mp:entityId?7:0,maxMp:entityId?7:0,
 level:entityId?3:1,experience:entityId?10:0,base:entityId?[8,5,20]:[0,0,0]};})});
describe('V4 committed progress boundaries',()=>{
 it('copies the exact two completed battles and does not alias the input',()=>{
   const p=progress(),r=cloneBattleProgress(p);expect(r).toEqual(p);r.slots[0].hp=1;r.completed.pop();
   expect(p.slots[0].hp).toBe(23);expect(p.completed).toEqual(['202/1','202/2']);
 });
 it('rejects V4 battle completion in earlier sources or missing/out-of-order victory',()=>{
   for(const source of ['continuous-campaign-v30','continuous-recruitment-v29','anything'])
     expect(()=>cloneBattleProgress({...progress(),source})).toThrow();
   for(const completed of [[],['202/1'],['202/2','202/1'],['202/1','202/2','202/2']])
     expect(()=>cloneBattleProgress({...progress(),completed})).toThrow();
 });
 it('rejects defeated active party, nonaligned RNG or overflow',()=>{
   const p=progress();p.slots[0].hp=0;expect(()=>cloneBattleProgress(p)).toThrow();
   expect(()=>cloneBattleProgress({...progress(),rngCursor:1553})).toThrow();
   expect(()=>cloneBattleProgress({...progress(),creativePoints:0x100000000})).toThrow();
 });
 it('refuses the legacy generic checkpoint writer for V4',()=>{
   expect(()=>makeCheckpoint('original',{} as SceneWorld,202,{x:56,y:24,direction:4},
     {money:150,recordIds:[63],inventory:[],flags:[506],variables:Array(15).fill(0),battle:progress()})).toThrow();
 });
 it('rejects the V4 schema, source, unbounded journal and missing battle proof',()=>{
   const res={source:'original'} as CampaignResources;
   const base={format:'OpenTunTown-checkpoint',version:4,stage:'after-battle-2',source:'original',operations:[]};
   for(const value of [{...base,version:3},{...base,stage:'after-battle-1'},{...base,source:'other'},
     {...base,operations:Array(2049).fill({kind:'move',direction:4})},base])
     expect(()=>ContinuousCampaign.restorePostBattleTwo(JSON.stringify(value),res)).toThrow();
 });
});
