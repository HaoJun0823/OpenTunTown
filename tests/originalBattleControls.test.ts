import {describe,it,expect} from 'vitest';
import {battleRingControls,battleRingFooterY,battleStockControls,battlePartyStatus,battleResultSummary} from '../src/core/battle/OriginalBattleControls.js';
import {openOriginalCommandMenu,originalCommandMenuHit} from '../src/core/battle/OriginalCommandMenu.js';
import type {StockMenuView,StockMenuEntry} from '../src/core/battle/OriginalStockMenu.js';
describe('Native battle accessible hit projection',()=>{
 it('uses original command owner opening gate and four distinct interior hit areas',()=>{
  for(const [x,y] of [[0,0],[319,199],[148,88]]){
   const q=openOriginalCommandMenu('P0',x,y);
   expect(battleRingControls(q).every(v=>!v.enabled)).toBe(true);
   expect(battleRingFooterY(q)).toBe(q.y>130?5:178);
   const rows=battleRingControls({...q,frame:6});
   expect(rows.map(v=>v.command)).toEqual(['attack','skill','item','stance']);
   for(let i=0;i<rows.length;i++){
    const r=rows[i];expect(r.enabled).toBe(true);expect(originalCommandMenuHit({...q,frame:6},r.x,r.y)).toBe(i);
    expect(r.rect.x>=0&&r.rect.y>=0&&r.rect.x+r.rect.width<=320&&r.rect.y+r.rect.height<=200).toBe(true);
   }
  }
 });
 it('projects all six rows and three category tabs and rejects empty or blocked confirmation',()=>{
  const e:StockMenuEntry={id:331,name:'a',rawName:[],description:'',itemFlags:128,actionId:21,actionFlags:0xe2000000,count:2,mpCost:0,targets:['P0']};
  const stock:StockMenuView={owner:'P0',skill:false,tab:0,cursor:{offsetBytes:0,row:0},rows:[e,null,null,null,null,null],count:1,canUp:false,canDown:true};
  const q=battleStockControls(stock);
  expect(q.tabs.map(v=>v.rect.x)).toEqual([104,128,152]);
  expect(q.rows.map(v=>v.rect.y)).toEqual([68,84,100,116,132,148]);
  expect(q.confirm).toBe(true);
  expect(battleStockControls({...stock,chosenId:331}).confirm).toBe(false);
  expect(battleStockControls({...stock,cursor:{offsetBytes:0,row:1}}).confirm).toBe(false);
  expect(battleStockControls({...stock,rows:[{...e,reason:'mp-insufficient'},null,null,null,null,null]}).confirm).toBe(false);
 });
});

import type {RuntimeActor} from '../src/core/battle/BattleRuntime.js';
import type {ChnaPartyState} from '../src/core/scene/ChnaParty.js';
import type {BattleSettlement} from '../src/core/battle/BattleSettlement.js';
describe('Battle status and result presentation',()=>{
 it('uses original source slots instead of swapped combat indices, excludes dormant rows, and keeps current values',()=>{
  const original={count:2,slots:[{id:566,field6D871:80},{id:394,field6D871:81},{id:0},{id:0},{id:1,field6D871:82}]} as ChnaPartyState;
  const make=(key:string,id:number,sourceSlot:number,active=true)=>({key,entityId:id,sourceSlot,active,hp:12,maxHp:30,mp:4,maxMp:9,gauge:15,gaugeCap:100,flags:0} as RuntimeActor);
  const rows=[make('P0',566,0),make('P1',394,1),make('P2',1,4),make('P3',0,2,false)];
  rows[1].flags=4;rows[1].hp=0;
  const before=structuredClone(rows),q=battlePartyStatus(rows,original,'P0');
  expect(q.map(a=>[a.key,a.portrait,a.hp,a.ready,a.defeated])).toEqual([['P2',82,12,false,false],['P0',80,12,true,false],['P1',81,0,false,true]]);
  expect(rows).toEqual(before);
  expect(battlePartyStatus([make('P0',99,0)],original)[0].portrait).toBe(undefined);
 });
 it('summarizes only a completed owner reward and eligible level increases without mutating the settlement',()=>{
  const p={outcome:2,actions:13,reward:{money:55,totalExperience:32,experiencePerSurvivor:8,creativePoints:10,survivors:4},
   party:[{entityId:1,sourceSlot:4,eligible:true,growth:{levelBefore:20,levelAfter:21}},{entityId:566,sourceSlot:0,eligible:false,growth:{levelBefore:20,levelAfter:21}}]} as BattleSettlement;
  const before=structuredClone(p),q=battleResultSummary(p);
  expect(q.reward).toEqual(p.reward);expect(q.growth).toEqual([{id:1,slot:4,from:20,to:21}]);
  expect(p).toEqual(before);expect(battleResultSummary({...p,outcome:1,reward:undefined,party:[]}).reward).toBe(undefined);
 });
});

describe('Outcome detail projection',()=>{
 it('uses completed owner growth and actual inserted skills rather than guessing from requested learning',()=>{
  const a={key:'P2',entityId:1,sourceSlot:4,active:true,hp:19,maxHp:40,mp:2,maxMp:16,skills:[9,0,0,0]} as RuntimeActor;
  const g={levelBefore:5,levelAfter:6,experienceBefore:18,experienceAfter:22,complete:true,hpIncrease:4,mpIncrease:2,attackIncrease:1,defenseIncrease:2,rateIncrease:0,learning:[{level:6,itemId:15},{level:6,itemId:99}]};
  const p={outcome:2,actions:3,reward:{money:10,totalExperience:4,experiencePerSurvivor:4,creativePoints:1,survivors:1},party:[{sourceSlot:4,entityId:1,eligible:true,hp:19,maxHp:40,growth:g}]} as BattleSettlement;
  const after={count:0,slots:[{id:0},{id:0},{id:0},{id:0},{id:1,level:6,experience:22,hp:44,maxHp:44,mp:18,maxMp:18,skills:[9,15,0,0]}]} as ChnaPartyState;
  const before=structuredClone([p,a,after]),q=battleResultSummary(p,[a],after);
  expect(q.growthDetails).toEqual([{id:1,slot:4,from:5,to:6,experienceBefore:18,experienceAfter:22,hpBefore:19,maxHpBefore:40,hpAfter:44,maxHpAfter:44,mpBefore:2,maxMpBefore:16,mpAfter:18,maxMpAfter:18,attackIncrease:1,defenseIncrease:2,rateIncrease:0,learned:[15]}]);
  expect([p,a,after]).toEqual(before);
  expect(battleResultSummary(p,[a]).growthDetails).toEqual([]);
  expect(battleResultSummary(p,[{...a,entityId:2}],after).growthDetails).toEqual([]);
 });
 it('retains defeated active participants and excludes dormant physical slots',()=>{
  const p={outcome:1,actions:4,party:[{sourceSlot:0,entityId:435,eligible:false,hp:0,maxHp:80},{sourceSlot:4,entityId:1,eligible:false,hp:0,maxHp:100}]} as BattleSettlement;
  const make=(key:string,entityId:number,sourceSlot:number,active:boolean,maxHp:number)=>({key,entityId,sourceSlot,active,hp:0,maxHp} as RuntimeActor);
  const q=battleResultSummary(p,[make('P0',435,0,true,80),make('P1',1,1,false,100),make('P2',1,4,true,100)]);
  expect(q.outcome).toBe(1);expect(q.reward).toBe(undefined);expect(q.growthDetails).toEqual([]);
  expect(q.participants).toEqual([{id:1,slot:4,eligible:false,hp:0,maxHp:100},{id:435,slot:0,eligible:false,hp:0,maxHp:80}]);
 });
});
