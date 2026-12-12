import type {OriginalCommandMenuState} from './OriginalCommandMenu.js';
import {ORIGINAL_COMMANDS,originalCommandMenuHit} from './OriginalCommandMenu.js';
import type {StockMenuView} from './OriginalStockMenu.js';
export interface BattleControlRect{x:number;y:number;width:number;height:number}
export function battleRingControls(menu:OriginalCommandMenuState){
 const centers=[[menu.x+12,menu.y-4],[menu.x-12,menu.y+12],
  [menu.x+36,menu.y+12],[menu.x+12,menu.y+28]];
 return centers.map(([x,y],i)=>{
  // The original rectangles are inclusive and share small boundary
  // regions. The center must resolve through the original owner.
  // Use a non-overlapping interior hit region; the remaining original
  // rectangle is still handled by the framebuffer pointer path.
  const rect={x:x-8,y:y-8,width:16,height:16};
  return {command:ORIGINAL_COMMANDS[i],x,y,rect,enabled:originalCommandMenuHit(menu,x,y)===i};
 });
}
export function battleRingFooterY(menu:OriginalCommandMenuState){return menu.y>130?5:178;}
export function battleStockControls(stock:StockMenuView){
 const tabs=Array.from({length:3},(_,tab)=>({tab:tab as 0|1|2,rect:{x:104+tab*24,y:48,width:24,height:16}}));
 const rows=stock.rows.map((row,i)=>({row:i,entry:row,selected:stock.cursor.row===i,
  rect:{x:104,y:68+i*16,width:104,height:16}}));
 const selected=stock.rows[stock.cursor.row];
 return {tabs,rows,confirm:!!selected&&!selected.reason&&selected.targets.length>0&&stock.chosenId===undefined};
}

import type {RuntimeActor} from './BattleRuntime.js';
import type {BattleSettlement} from './BattleSettlement.js';
import type {ChnaPartyState} from '../scene/ChnaParty.js';
/** Host status strip, not a claim of the original DOS HUD geometry.
 * Resolve portraits by the original source slot (battle slot order
 * is swapped). Exclude dormant slots and preserve exact live values. */
export function battlePartyStatus(party:readonly RuntimeActor[],original:ChnaPartyState,ready?:string){
 return party.filter(a=>a.active&&a.sourceSlot!==undefined).map(a=>{
  const source=original.slots[a.sourceSlot!];
  return {key:a.key,id:a.entityId,sourceSlot:a.sourceSlot!,portrait:source?.id===a.entityId?source.field6D871:undefined,
   hp:a.hp,maxHp:a.maxHp,mp:a.mp,maxMp:a.maxMp,gauge:a.gauge,gaugeCap:a.gaugeCap,
   ready:a.key===ready,defeated:!!(a.flags&4),retreating:!!a.nativeExit,delayed:!!a.delayUpdates,
   statusBits:a.statusBits??0};
 }).sort((a,b)=>(a.sourceSlot===4?-1:a.sourceSlot)-(b.sourceSlot===4?-1:b.sourceSlot));
}
export function battleResultSummary(settlement:BattleSettlement,roster:readonly RuntimeActor[]=[],planned?:ChnaPartyState){
 const r=settlement.reward;
 const growth=settlement.party.filter(p=>p.eligible&&p.growth&&p.growth.levelAfter>p.growth.levelBefore)
    .map(p=>({id:p.entityId,slot:p.sourceSlot,from:p.growth!.levelBefore,to:p.growth!.levelAfter}));
 // The owner already calculates and validates the complete postbattle
 // party. Only compare that exact plan to the live combat roster.
 const details=growth.flatMap(q=>{
  const a=roster.find(a=>a.active&&a.entityId===q.id&&a.sourceSlot===q.slot);
  const after=planned?.slots[q.slot],g=settlement.party.find(p=>p.sourceSlot===q.slot)?.growth;
  if(!a||!after||after.id!==q.id||after.level!==q.to||!g?.complete)return [];
  const known=(ids:readonly number[])=>{const stop=ids.indexOf(0);return ids.slice(0,stop<0?ids.length:stop).filter(id=>id!==6);};
  const prior=known(a.skills??[]),learned:number[]=[];
  for(const id of known(after.skills)){const i=prior.indexOf(id);if(i<0)learned.push(id);else prior.splice(i,1);}
  return [{...q,experienceBefore:g.experienceBefore,experienceAfter:after.experience,
   hpBefore:a.hp,maxHpBefore:a.maxHp,hpAfter:after.hp,maxHpAfter:after.maxHp,
   mpBefore:a.mp,maxMpBefore:a.maxMp,mpAfter:after.mp,maxMpAfter:after.maxMp,
   attackIncrease:g.attackIncrease,defenseIncrease:g.defenseIncrease,rateIncrease:g.rateIncrease,learned}];
 });
 const participants=roster.filter(a=>a.active&&a.sourceSlot!==undefined).map(a=>{
  const p=settlement.party.find(p=>p.sourceSlot===a.sourceSlot&&p.entityId===a.entityId);
  return {id:a.entityId,slot:a.sourceSlot!,eligible:p?.eligible??false,hp:p?.hp??a.hp,maxHp:a.maxHp};
 }).sort((a,b)=>(a.slot===4?-1:a.slot)-(b.slot===4?-1:b.slot));
 return {outcome:settlement.outcome,actions:settlement.actions,
  reward:r?{...r}:undefined,growth,growthDetails:details,participants};
}
