import type {ActionDefinition} from './BattleCatalog.js';
import {originalStockConfirmReason,originalStockTab} from './OriginalStockMenu.js';

export interface OriginalStockPreparation{
 action:ActionDefinition;
 requiredMp:number;
 debitMp:number;
 debitItem:0|1;
}
/** 333D4 and 334D6 supply the source list to the same 31370
 * classifier. Its category is independent of the list's owner.
 * 319F3 compares the RAW action low word with MP for either list.
 * 3356A clears that word for a carried item AFTER confirmation;
 * 33574 skips the 93AA/17179 consumable marker when MAPZ bit14
 * is set. Native phase5 later debits MP for unmarked actions.
 * Return a prepared value, never mutate the catalog or inventory. */
export function prepareOriginalStockAction(itemFlags:number,action:ActionDefinition,skill:boolean,mp:number|undefined):OriginalStockPreparation{
 if(originalStockTab(itemFlags)===undefined)throw new Error('Original stock category excluded');
 const reason=originalStockConfirmReason(action.flags,mp);
 if(reason)throw new Error('Original stock confirmation gate rejected action: '+reason);
 const requiredMp=action.flags&65535;
 return {action:{...action,flags:skill?action.flags:(action.flags&0xffff0000)>>>0},
   requiredMp,debitMp:skill?requiredMp:0,debitItem:!skill&&!(itemFlags&0x4000)?1:0};
}
/** Original ID stream is terminated by 0; sentinel6 is not an
 * actual skill or inventory ID. Preserve order for the browser. */
export function originalStockSourceIds(ids:readonly number[]){
 const result:number[]=[];
 for(const id of ids){if(id===0)break;if(id!==6)result.push(id);}
 return result;
}
/** 32ABD..32B39 uses the selected physical actor to choose ABCD
 * or FALL, independently of damage/recovery type. For the bounded
 * runtime the group must contain a valid anchor AND a callback row.
 * 332EE/33374 separately filter actual area FA targets. */
export function originalStockGroupAnchor(sourceKey:string,rows:readonly {key:string;side:'party'|'enemy';active:boolean;entityType:number;flags:number;nativeExit?:string}[],
 group:'ABCD'|'FALL',eligible:(sourceKey:string,target:typeof rows[number])=>boolean){
 const side=group==='ABCD'?'party':'enemy';
 const bank=rows.filter(r=>r.side===side&&r.active&&!r.nativeExit&&r.entityType!==3);
 return bank.some(r=>eligible(sourceKey,r))&&bank.some(r=>!(r.flags&0x280004));
}
