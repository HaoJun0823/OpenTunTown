export interface ItemStack{id:number;count:number}
export const INVENTORY_LIMIT=293;
const idValue=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=65534;
export function validateInventory(stacks:readonly ItemStack[]){
 if(!Array.isArray(stacks)||stacks.length>INVENTORY_LIMIT||stacks.some(s=>!s||!idValue(s.id)||s.id===0||s.id===6||
   !Number.isSafeInteger(s.count)||s.count<0||s.count>99))throw new Error('Invalid inventory');
}
/** @2006A / @20125. First matching slot, 0/6 empty aliases, cap99.
 * Undefined = missing source. Pure projection, so the caller can
 * validate a complete transaction before replacing the stable state.
 * Retains the existing Web bounded list rather than raw DOS arrays. */
export function exchangeInventory(stacks:readonly ItemStack[],source:number,destination:number):ItemStack[]|undefined{
 validateInventory(stacks);
 if(!idValue(source)||!idValue(destination))throw new Error('Invalid inventory exchange ID');
 const from=source===6?0:source,to=destination===6?0:destination,next=stacks.map(x=>({...x}));
 const slot=next.findIndex(x=>x.id===from);
 if(from!==0&&slot<0)return undefined;
 if(from===to)return next;
 if(slot>=0){
   if(next[slot].count>1)next[slot].count--;
   else next.splice(slot,1);
 }
 if(to!==0){
   const existing=next.find(x=>x.id===to);
   if(existing)existing.count=Math.min(99,existing.count+1);
   else{
     if(next.length>=INVENTORY_LIMIT)throw new Error('Preview inventory safety limit reached');
     next.push({id:to,count:1});
   }
 }
 return next;
}
