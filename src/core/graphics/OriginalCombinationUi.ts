import type {ItemStack} from '../item/InventoryExchange.js';
import type {CombinationRecipe} from '../item/PdaCombination.js';
/** Host-local material selection; never an inventory write. @252A8
 * requires the original material bit, @257D4..257E7 requires two
 * copies when both selections refer to the same ID. */
export interface CombinationSelection{first?:number;second?:number}
export function normalizeCombinationSelection(bag:readonly ItemStack[],selection:CombinationSelection,isMaterial:(id:number)=>boolean):CombinationSelection{
 const count=(id:number|undefined)=>bag.find(x=>x.id===id)?.count??0;
 const first=selection.first;
 if(first===undefined||count(first)<1||!isMaterial(first))return {};
 const second=selection.second;
 if(second===undefined||!isMaterial(second)||count(second)<(second===first?2:1))return {first};
 return {first,second};
}
export function chooseCombinationMaterial(bag:readonly ItemStack[],selection:CombinationSelection,id:number,isMaterial:(id:number)=>boolean):CombinationSelection{
 const q=normalizeCombinationSelection(bag,selection,isMaterial);
 if(!isMaterial(id)||!(bag.find(x=>x.id===id)?.count??0))return q;
 if(q.first===undefined||q.second!==undefined)return {first:id};
 if(id===q.first&&(bag.find(x=>x.id===id)?.count??0)<2)return q;
 return {first:q.first,second:id};
}
export function previewCombination(selection:CombinationSelection,level:number,match:(a:number,b:number)=>CombinationRecipe|undefined){
 if(selection.first===undefined||selection.second===undefined)return {kind:'incomplete'} as const;
 const recipe=match(selection.first,selection.second);
 if(!recipe?.selectable)return {kind:'unmatched'} as const;
 if(level<recipe.requiredLevel)return {kind:'level',recipe} as const;
 return {kind:'ready',recipe} as const;
}
