import {calculateEquipment,type ItemCatalog,type StatTriplet} from './ItemCatalog.js';
import {exchangeInventory,validateInventory,type ItemStack} from './InventoryExchange.js';
export const EQUIPMENT_MASKS=[0x1000,0x800,0x400,0x200] as const;
/** @24DB4..24E74: candidate requires both the party compatibility
 * mask (6D8AD) and selected equipment category mask in item field3.
 * ID6 is always the original unequip candidate. */
export function equipmentCandidates(items:ItemCatalog,inventory:readonly ItemStack[],compatibility:number,slot:number):number[]{
 validateInventory(inventory);
 if(!Number.isSafeInteger(compatibility)||compatibility<0||compatibility>0xffffffff||
   !Number.isSafeInteger(slot)||slot<0||slot>=4)throw new Error('Invalid equipment selection');
 const candidates=inventory.filter(s=>{
   const f=items.definition(s.id).fields[3];
   return !!(f&compatibility)&&!!(f&EQUIPMENT_MASKS[slot]);
 }).map(s=>s.id);
 return [...candidates,6];
}
/** @24BBA..24BE4 exchanges the selected inventory ID with the old
 * equipped ID via @2006A. @24CAB computes equipped stats. The Web
 * caller receives a pure preview and can atomically commit it. */
export function projectEquipmentExchange(items:ItemCatalog,inventory:readonly ItemStack[],base:StatTriplet,
 equipment:readonly number[],compatibility:number,slot:number,newId:number){
 if(equipment.length!==4||!equipmentCandidates(items,inventory,compatibility,slot).includes(newId))
   throw new Error('Item does not match the original equipment slot/character mask');
 const oldId=equipment[slot],next=equipment.slice();
 const before=calculateEquipment(items,base,equipment);
 // The UI's unequip placeholder does not consume a physical item.
 if(oldId===newId)return {equipment:next,inventory:inventory.map(x=>({...x})),before,after:before,changed:false};
 const bag=exchangeInventory(inventory,newId,oldId);
 if(!bag)throw new Error('Selected original inventory item is absent');
 next[slot]=newId;
 return {equipment:next,inventory:bag,before,after:calculateEquipment(items,base,next),changed:true};
}
