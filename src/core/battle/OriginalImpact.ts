import type {ActionDefinition} from './BattleCatalog.js';
import type {HitResult} from './PhysicalHit.js';
import type {AnimationCursor,AnimationFrame,BattleTintRegisters,AnimationSound} from '../scene/Animation.js';

export interface OriginalImpactSlot{
 poolSlot:number;slot:number;type:20;animation:number;direction:number;
 position:number;screenX:number;screenY:number;
 phaseWord:number;flags:number;movementWord:number;renderFlags:number;
 cursor:AnimationCursor;frame:AnimationFrame;draws:number;updates:number;
}
export interface OriginalImpactEvent{
 kind:'allocate'|'draw'|'release';poolSlot:number;slot:number;animation:number;
 phaseWord:number;flags:number;position:number;screenX:number;screenY:number;
 draws:number;updates:number;frameWord:number;relativePC:number;
 sourceSlot?:number;targetSlot?:number;
}
export interface OriginalImpactAnchor{slot:number;position:number;direction:number;screenX?:number;screenY?:number}
export interface OriginalImpactPresentation{frames:AnimationFrame[];sounds:AnimationSound[]}
export interface OriginalImpactStep extends OriginalImpactPresentation{
 impact?:OriginalImpactSlot;tint?:BattleTintRegisters;events:OriginalImpactEvent[];
 fills:{slot:number;index:number;bytes:number}[];
}
export const originalImpactEvent=(kind:OriginalImpactEvent['kind'],a:OriginalImpactSlot):OriginalImpactEvent=>({
 kind,poolSlot:a.poolSlot,slot:a.slot,animation:a.animation,phaseWord:a.phaseWord,flags:a.flags,
 position:a.position,screenX:a.screenX,screenY:a.screenY,draws:a.draws,updates:a.updates,
 frameWord:a.frame.frameWord,relativePC:a.cursor.nextOffset-a.cursor.start
});
/** 32037 writes critical GF441h into 14F19.high. 32064 zero
 * power bypasses 3226D; ordinary nonzero damage, HP/MP recovery,
 * misses (recovery latch), and status-only 9A1A branches call it.
 * No numeric callbacks are associated with FA in a type20 stream. */
export function originalImpactAnimation(action:ActionDefinition,hit:HitResult):number{
 if(!Number.isInteger(action.field0e)||action.field0e<0||action.field0e>65535)
   throw new Error('Invalid original hit effect selector');
 if(!hit.power||hit.kind==='damage'&&!hit.amount)return 0;
 return hit.doubled?0x441:action.field0e;
}
/** 33296: first type3 among the twenty appended slots. Unknown
 * full-bank overwrite remains an explicit transaction failure. */
export function firstOriginalImpactPoolSlot(used:readonly number[]):number{
 if(new Set(used).size!==used.length||used.some(x=>!Number.isInteger(x)||x<0||x>=20))
   throw new Error('Invalid original shared effect reservations');
 const slot=Array.from({length:20},(_,i)=>i).find(i=>!used.includes(i));
 if(slot===undefined)throw new Error('Original phase18 effect pool exhausted (overwrite not migrated)');
 return slot;
}
