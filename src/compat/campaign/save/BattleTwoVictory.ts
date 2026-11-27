import type {BattleSettlement} from '../../../core/battle/BattleSettlement.js';
import {cloneBattleProgress,type ProgressSlot} from '../../../core/battle/WebBattleProgress.js';
import type {BattleCatalog} from '../../../core/battle/BattleCatalog.js';
import {projectGrowth} from '../../../core/battle/GrowthCatalog.js';
import {insertSkillSlot} from '../../../core/battle/RecruitmentSeed.js';
import {calculateEquipment,type ItemCatalog} from '../../../core/item/ItemCatalog.js';
import {exchangeInventory,validateInventory} from '../../../core/item/InventoryExchange.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';

const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const int=(n:number,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
/** @33E04 sums enemy EXP and low 12 bits of reward money; @33F74
 * divides by survivors; @341D4..34469 inserts skills and refills
 * HP/MP only on level-up. This is an isolated native roster, not V3. */
export function projectBattleTwoVictory(before:ScriptState,result:BattleSettlement,battle:BattleCatalog,items:ItemCatalog,
 equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],rematch=false){
 const s=cloneScriptState(before),p=cloneBattleProgress(s.battle!),enc=battle.encounter(2),r=result.reward;
 if(!r||result.sceneId!==202||result.encounterId!==2||result.outcome!==2||result.initialCursor!==p.rngCursor||
   !s.flags.includes(504)||[0,525,315].some(n=>s.flags.includes(n))||
   (rematch?p.source!=='continuous-campaign-v49'||p.completed.join(',')!=='202/1,202/2'||
     ![506,510,511,514,516,524].every(f=>s.flags.includes(f))||[507,517].some(f=>s.flags.includes(f))||s.recordIds.join(',')!=='68':
     p.source!=='continuous-campaign-v30'||p.completed.join(',')!=='202/1'||s.flags.includes(506)||s.recordIds.join(',')!=='63')||
   !int(result.actions,1,128)||!int(result.rngCursor,0,8191)||result.rngCursor%4||result.party.length!==5||
   p.slots.some((q,i)=>q.entityId!==[435,0,0,0,1][i]||q.active!==(i===0||i===4))||
   equipment.length!==5||skills.length!==5||skills.some(a=>a.length>64||a.some(n=>!int(n,0,65534)))||
   enc.bindings.map(b=>b.entityId).join(',')!=='562,545'||result.enemyReset.length!==2||
   result.enemyReset.some((e,i)=>e.entityId!==enc.bindings[i].entityId||e.sceneEntityIndex!==52+i||e.hpBefore!==0||
     e.hpAfter!==enc.bindings[i].definition.maxHp||e.type3OnVictory!==!(enc.bindings[i].definition.field38&0x4000)))
   throw new Error('Invalid actual battle2 victory scope');
 const survivors=result.party.filter(q=>q.eligible).length,total=enc.bindings.reduce((n,b)=>n+b.definition.field36,0),
   money=enc.bindings.reduce((n,b)=>n+(b.definition.field38&4095),0);
 if(!survivors||r.survivors!==survivors||r.totalExperience!==total||r.money!==money||
    r.experiencePerSurvivor!==Math.floor(total/survivors)||r.creativePoints!==enc.rawHeader[6]||
    s.money+money>99999||p.creativePoints+r.creativePoints>0xffffffff)throw new Error('Battle2 reward mismatch');
 const slots=p.slots.map((old,i)=>{
   const q=result.party[i];
   if(q.sourceSlot!==i||q.entityId!==old.entityId||q.maxHp!==old.maxHp||!int(q.hp,0,q.maxHp)||
     q.eligible!==(old.active&&q.hp>0)||!old.active&&q.hp!==old.hp||
     (!q.eligible&&q.growth))throw new Error('Battle2 victory roster mismatch');
   const next:ProgressSlot={...old,hp:q.hp,base:[...old.base]};
   let list=[...skills[i]],learning:{level:number;itemId:number;name:string}[]=[];
   if(old.active){
     const g=projectGrowth(battle.growth().rows(old.entityId),old.level,old.experience,q.eligible?r.experiencePerSurvivor:0);
     if(!g.complete||q.eligible&&!eq(q.growth,g))throw new Error('Battle2 growth mismatch');
     if(!q.eligible&&g.levelAfter!==old.level)throw new Error('Unsupported already-overdue defeated member growth');
     for(const learn of g.learning){
       const item=items.definition(learn.itemId);if(!item.name)throw new Error('Missing learned item');
       list=insertSkillSlot(list,learn.itemId);learning.push({...learn,name:item.name});
     }
     next.level=g.levelAfter;next.experience=g.experienceAfter&65535;
     next.maxHp+=g.hpIncrease;next.maxMp+=g.mpIncrease;
     next.base=[old.base[0]+g.attackIncrease,old.base[1]+g.defenseIncrease,old.base[2]+g.rateIncrease];
     if(g.levelAfter>old.level){next.hp=next.maxHp;next.mp=next.maxMp;}
   }
   if(![next.maxHp,next.maxMp,...next.base].every(n=>int(n,0,65535)))throw new Error('Unsupported growth overflow');
   return {...next,eligible:q.eligible,learning,skillSlots:list,equipment:[...equipment[i]],...calculateEquipment(items,next.base,equipment[i])};
 });
 const bag=result.inventoryAfter??s.inventory;validateInventory(bag);
 const count=(b:readonly {id:number;count:number}[])=>b.find(x=>x.id===331)?.count??0;
 const used=count(s.inventory)-count(bag);
 if(!int(used,0,result.actions))throw new Error('Invalid victory bandage delta');
 let inventory=s.inventory.map(x=>({...x}));
 for(let i=0;i<used;i++){const n=exchangeInventory(inventory,331,0);if(!n)throw new Error('Victory consumable missing');inventory=n;}
 if(!eq(inventory,bag))throw new Error('Unexpected victory carried inventory');
 return {kind:'battle2-victory-projection' as const,complete:false as const,commitAllowed:false as const,
   money:s.money+money,creativePoints:p.creativePoints+r.creativePoints,rngCursor:result.rngCursor,
   completed:[...p.completed,rematch?'202/2@517':'202/2'],inventory,consumedBandages:used,reward:{...r},slots,enemyReset:structuredClone(result.enemyReset)};
}
export type BattleTwoVictory=ReturnType<typeof projectBattleTwoVictory>;

/** Read-only source-data reward forecast. No battle outcome is inferred. */
export function forecastBattleTwoVictory(before:ScriptState,battle:BattleCatalog,items:ItemCatalog){
 const p=cloneBattleProgress(before.battle!),enc=battle.encounter(2);
 const totalExperience=enc.bindings.reduce((n,b)=>n+b.definition.field36,0),
  money=enc.bindings.reduce((n,b)=>n+(b.definition.field38&4095),0),creativePoints=enc.rawHeader[6],
  active=p.slots.filter(s=>s.active);
 if(active.length!==2||active[0].entityId!==435||active[1].entityId!==1)throw new Error('Unsupported forecast roster');
 const scenarios=[2,1].map(survivors=>{
   const experiencePerSurvivor=Math.floor(totalExperience/survivors);
   return {survivors,experiencePerSurvivor,possibleSurvivors:active.map(s=>{
     const g=projectGrowth(battle.growth().rows(s.entityId),s.level,s.experience,experiencePerSurvivor);
     return {entityId:s.entityId,levelAfter:g.levelAfter,experienceAfter:g.experienceAfter,
       maxHpAfter:s.maxHp+g.hpIncrease,maxMpAfter:s.maxMp+g.mpIncrease,
       learning:g.learning.map(l=>({...l,name:items.definition(l.itemId).name})),complete:g.complete};
   })};
 });
 return {kind:'conditional-victory-forecast' as const,money,totalExperience,creativePoints,scenarios};
}
