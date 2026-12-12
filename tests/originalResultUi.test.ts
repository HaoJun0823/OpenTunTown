import {describe,it,expect} from 'vitest';
import {originalResultDigits,originalRewardPage,originalGrowthPage,originalResultPages,type OriginalResultTexts} from '../src/core/graphics/OriginalResultUi.js';
import {readDialogue} from '../src/core/script/ChapterScripts.js';
import type {BattleSettlement} from '../src/core/battle/BattleSettlement.js';
import type {GrowthRow} from '../src/core/battle/GrowthCatalog.js';
import type {ChnaPartyState} from '../src/core/scene/ChnaParty.js';
import type {ItemDefinition} from '../src/core/item/ItemCatalog.js';
const dialogue=readDialogue(Uint8Array.from([0xa4,0x40,36,36]),0);
const texts:OriginalResultTexts={reward:dialogue,growth:dialogue,names:[{id:1,name:dialogue.text,raw:[0xa4,0x40]}]};
const reward={money:70,totalExperience:44,experiencePerSurvivor:14,creativePoints:0,survivors:3};
const row=(level:number,learnItem=6):GrowthRow=>({level,experience:level*5,hp:20+level,mp:10,attack:level+8,defense:level+6,rate:25,field0c:0,learnItem});
const slot={id:1,level:3,skills:[9,10,0]};
const planned={slots:[{}, {}, {}, {},slot]} as unknown as ChnaPartyState;
const g={levelBefore:1,levelAfter:3,experienceBefore:0,experienceAfter:15,hpIncrease:2,mpIncrease:0,attackIncrease:2,defenseIncrease:2,rateIncrease:0,learning:[{level:2,itemId:9},{level:3,itemId:10}],complete:true};
const settlement={outcome:2,reward,party:[{sourceSlot:4,entityId:1,eligible:true,hp:20,maxHp:21,growth:g}]} as unknown as BattleSettlement;
const growth={rows:(id:number)=>id===1?[row(1),row(2,9),row(3,10)]:undefined};
const items={definition:(id:number)=>({rawName:[0xa4,0x40],id,kind:'definition'} as ItemDefinition)};
describe('Original read-only result panel projection',()=>{
 it('aligns reward digits to native right edge without mutating reward',()=>{
  const snapshot=structuredClone(reward),p=originalRewardPage(texts,reward);
  expect(p.panel).toEqual({x:88,y:52,width:144,height:80});
  expect(p.sprites).toEqual([{frameIndex:59,x:200,y:76},{frameIndex:52,x:208,y:76},{frameIndex:53,x:200,y:92},{frameIndex:56,x:208,y:92},{frameIndex:52,x:208,y:108}]);
  expect(reward).toEqual(snapshot);
 });
 it('rejects overlong or invalid numbers instead of overwriting native labels',()=>{
  for(const value of [-1,1.5,NaN,10000])expect(()=>originalResultDigits(value,208,76,52,true,4)).toThrow();
  expect(originalResultDigits(0,208,76,52,true,4)).toEqual([{frameIndex:52,x:208,y:76}]);
  expect(originalResultDigits(130,192,68,112,false,4)).toEqual([{frameIndex:113,x:192,y:68},{frameIndex:115,x:200,y:68},{frameIndex:112,x:208,y:68}]);
 });
 it('uses adjacent base rows and native increase/unchanged sprite choices',()=>{
  const p=originalGrowthPage(texts,1,4,row(1),row(2),[]);
  expect(p.panel).toEqual({x:88,y:28,width:144,height:144});
  expect(p.stats).toEqual([{before:21,after:22},{before:10,after:10},{before:9,after:10},{before:7,after:8},{before:25,after:25}]);
  expect(p.sprites.filter(s=>s.x===168).map(s=>s.frameIndex)).toEqual([166,166,167,166,166,167]);
  expect(p.learned).toBe(undefined);
  expect(()=>originalGrowthPage(texts,1,4,row(1),row(3),[])).toThrow();
 });
 it('generates one page per actual planned level and does not mutate settlement',()=>{
  const initial=structuredClone(settlement),before=structuredClone(planned);
  const pages=originalResultPages(texts,settlement,growth,items,planned);
  expect(pages.map(p=>[p.kind,p.from,p.to,p.learned])).toEqual([['reward',undefined,undefined,undefined],['growth',1,2,9],['growth',2,3,10]]);
  expect(settlement).toEqual(initial);expect(planned).toEqual(before);
 });
 it('does not invent learning or victory art when the plan/outcome is unavailable',()=>{
  expect(originalResultPages(texts,settlement,growth,items).length).toBe(1);
  expect(originalResultPages(texts,{...settlement,outcome:1},growth,items,planned)).toEqual([]);
  const q=structuredClone(planned);q.slots[4].skills=[9,0];
  expect(originalResultPages(texts,settlement,growth,items,q).at(-1)?.learned).toBe(undefined);
  q.slots[4].level=2;
  expect(originalResultPages(texts,settlement,growth,items,q).length).toBe(1);
 });
});
