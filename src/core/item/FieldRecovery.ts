import type {ItemCatalog} from './ItemCatalog.js';
import {exchangeInventory,validateInventory,type ItemStack} from './InventoryExchange.js';
import type {BattleCatalog} from '../battle/BattleCatalog.js';
import {resistanceStage} from '../battle/BattleMath.js';
import {OriginalRandom,type RandomDraw} from '../battle/OriginalRandom.js';
import {validateChnaParty,type ChnaPartyState} from '../scene/ChnaParty.js';

export interface FieldRecoveryDefinition{
 id:number;name:string;actionId:number;flags:number;basePower:number;resource:'hp'|'mp';area?:true;
}
/** @22F65..22F84 loads the selected item's action and checks bit30.
 * Scope this first field owner to the actually observed phase11,
 * single-target consumable HP/MP action shapes. Area recovery is
 * separately classified; skills/status/reusable items are not guessed. */
export function fieldRecoveryDefinition(items:ItemCatalog,catalog:BattleCatalog,id:number):FieldRecoveryDefinition|undefined{
 if(!Number.isSafeInteger(id)||id<1||id>=items.count||id===6)return undefined;
 const item=items.definition(id);
 if(item.kind!=='definition'||item.fields[3]!==128||!item.fields[4])return undefined;
 const a=catalog.action(item.fields[4]);
 if(a.id===0||a.animation!==11||a.basePower<=0||
    ![0xe2000000,0xe2100000,0xe0010000].includes(a.flags>>>0))return undefined;
 return {id,name:item.name,actionId:a.id,flags:a.flags>>>0,basePower:a.basePower,resource:a.flags&0x10000?'mp':'hp'};
}
/** Native @23C58..23C7C shares one calculated amount across the
 * five physical party slots. Only the exact observed HP shape is
 * supported, never a battle-only learned skill. */
export function fieldAreaRecoveryDefinition(items:ItemCatalog,catalog:BattleCatalog,id:number):FieldRecoveryDefinition|undefined{
 if(!Number.isSafeInteger(id)||id<1||id>=items.count||id===6)return undefined;
 const item=items.definition(id);
 if(item.kind!=='definition'||item.fields[3]!==128||!item.fields[4])return undefined;
 const a=catalog.action(item.fields[4]);
 if(a.id===0||a.animation!==11||a.basePower<=0||a.flags>>>0!==0xf2000000)return undefined;
 return {id,name:item.name,actionId:a.id,flags:a.flags>>>0,basePower:a.basePower,resource:'hp',area:true};
}
export interface FieldAreaRecoveryRow{slot:number;actorId:number;active:boolean;before:number;max:number;after:number}
export interface FieldAreaRecoveryQuote{rows:FieldAreaRecoveryRow[];stockConsumed:0|1;activeChanged:number;dormantChanged:number}
export interface FieldRecoveryQuote{
 slot:number;actorId:number;resource:'hp'|'mp';before:number;max:number;after:number;
 amount:number;kind:'ready'|'full'|'resisted'|'missing';draw?:RandomDraw;area?:FieldAreaRecoveryQuote;
}
/** @23C48..23D8D: source register is slot0 even if the active
 * roster has no followers. 31133 changes the high word, preserving
 * the level low word consumed by @3258B. HP recovery has the
 * original resistance group; MP uses latch2 and skips that group.
 * Pure quote: no publication of RNG or stock. Modern safety guard
 * suppresses full/resisted attempts rather than consuming RNG/stock
 * on a knowingly useless operation. */
export function quoteFieldRecovery(def:FieldRecoveryDefinition,bag:readonly ItemStack[],party:ChnaPartyState,slot:number,random:OriginalRandom):FieldRecoveryQuote{
 validateInventory(bag);validateChnaParty(party);
 if(!Number.isInteger(slot)||!(slot===4||slot>=0&&slot<party.count))throw Error('Original field recovery requires an active party slot');
 if(!(def.area?def.flags>>>0===0xf2000000:[0xe2000000,0xe2100000,0xe0010000].includes(def.flags>>>0))||!Number.isSafeInteger(def.basePower)||def.basePower<=0||def.basePower>65535||
   def.resource!==((def.flags&0x10000)?'mp':'hp'))throw Error('Unsupported field recovery action');
 const a=party.slots[slot],resource=def.resource,before=a[resource],max=resource==='hp'?a.maxHp:a.maxMp;
 const result:FieldRecoveryQuote={slot,actorId:a.id,resource,before,max,after:before,amount:0,kind:'missing'};
 if(!(bag.find(x=>x.id===def.id)?.count??0))return result;
 if(!def.area&&before>=max)return {...result,kind:'full'};
 let power=def.basePower;
 if(resource==='hp'){
  const r=resistanceStage(power,a.effectMask,0x02000000);
  if(r.heal||r.suppressRandom)return {...result,kind:'resisted'};
  power=r.amount;
 }
 const draw=random.fork().draw(((party.slots[0].level&65535)>>>1)+2);
 const amount=(power+draw.remainder+1)>>>0,after=Math.min(max,before+amount);
 if(def.area){
  const rows=party.slots.map((a,slot)=>({slot,actorId:a.id,active:slot===4||slot<party.count,
   before:a.hp,max:a.maxHp,after:Math.min(a.maxHp,a.hp+amount)}));
  const activeChanged=rows.filter(r=>r.active&&r.after>r.before).length;
  const dormantChanged=rows.filter(r=>!r.active&&r.after>r.before).length;
  // Modern no-benefit guard: don't publish a hidden-only transaction.
  if(!activeChanged)return {...result,kind:'full'};
  // @23D05 resets EBP on each callback; @23C8E tests the final
  // callback (physical slot4), NOT a reduction across the roster.
  const stockConsumed=rows[4].after>rows[4].before?1:0;
  return {...result,kind:'ready',amount,after,draw,area:{rows,stockConsumed,activeChanged,dormantChanged}};
 }
 if(after<=before)return {...result,kind:'resisted'};
 return {...result,kind:'ready',amount,after,draw};
}
/** Atomic projection. Invalid, full or resisted attempts publish no
 * party, stock or RNG change. No battle animation/flags or new save
 * schema. The session owns the actual commit after target selection. */
export function projectFieldRecovery(def:FieldRecoveryDefinition,bag:readonly ItemStack[],party:ChnaPartyState,slot:number,random:OriginalRandom){
 const quote=quoteFieldRecovery(def,bag,party,slot,random);
 if(quote.kind!=='ready'||!quote.draw)throw Error('Field recovery rejected: '+quote.kind);
 const inventory=quote.area?.stockConsumed===0?bag.map(s=>({...s})):exchangeInventory(bag,def.id,0);
 if(!inventory)throw Error('Missing field recovery item');
 const next=structuredClone(party);
 if(quote.area){for(const row of quote.area.rows)next.slots[row.slot].hp=row.after;}
 else next.slots[slot][def.resource]=quote.after;
 validateChnaParty(next);
 return {party:next,inventory,randomCursor:quote.draw.nextCursor,quote};
}
