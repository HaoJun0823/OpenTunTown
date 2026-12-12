import type {ItemCatalog} from './ItemCatalog.js';
import {exchangeInventory,validateInventory,type ItemStack} from './InventoryExchange.js';
type Definitions=Pick<ItemCatalog,'definition'|'count'>;
/** @23266..23450: ordered stable passes over the original item
 * field3 masks. First matching pass wins; remaining ordinary items
 * retain input order. DOS category headers/empty slots are a separate
 * display representation, not inserted into checkpoint inventory. */
export const BAG_SORT_MASKS=[0x80,0x40,0x1000,0x800,0x400,0x200,0x8000,0x100] as const;
export function bagSortGroup(flags:number){
 const i=BAG_SORT_MASKS.findIndex(mask=>(flags&mask)!==0);
 return i<0?BAG_SORT_MASKS.length:i;
}
export function organizeFieldBag(items:Definitions,bag:readonly ItemStack[]):ItemStack[]{
 validateInventory(bag);
 const rows=bag.map((stack,index)=>({stack:{...stack},index,group:bagSortGroup(items.definition(stack.id).fields[3])}));
 return rows.sort((a,b)=>a.group-b.group||a.index-b.index).map(x=>x.stack);
}
/** @23071 tests the original no-discard bit20 before confirmation.
 * The original @23224 exchanges exactly one source unit to zero.
 * Modern additional guards exclude empty/structural/unknown rows. */
export function fieldDiscardOffer(items:Definitions,bag:readonly ItemStack[],id:number){
 if(!Number.isSafeInteger(id)||id<1||id>=items.count||id===6)return undefined;
 const stack=bag.find(s=>s.id===id);
 if(!stack||stack.count<1)return undefined;
 const d=items.definition(id);
 if(d.kind!=='definition'||(d.fields[3]&0x2020)!==0)return undefined;
 return {id,name:d.name,count:stack.count};
}
export function discardFieldBag(items:Definitions,bag:readonly ItemStack[],id:number){
 validateInventory(bag);
 const offer=fieldDiscardOffer(items,bag,id);
 if(!offer)throw Error('Original field item cannot be discarded');
 const next=exchangeInventory(bag,id,0);
 if(!next)throw Error('Missing discard source');
 return {inventory:organizeFieldBag(items,next),id,before:offer.count,after:offer.count-1};
}
