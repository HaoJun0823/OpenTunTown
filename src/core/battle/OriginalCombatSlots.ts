import type {BattleActionActor} from './OriginalBattleAction.js';
import type {RuntimeActor} from './BattleRuntime.js';
import type {OriginalImpactSlot} from './OriginalImpact.js';
import type {BattleStatusEffect} from './BattleEffectPool.js';

export interface OriginalCombatSlot{
 slot:number;id?:number;type:number;owner:'party'|'enemy'|'map'|'effect';
 entryFlags?:number;effectPoolSlot?:number;
}
/** 300E8 swaps party columns (2,4),(3,4); 2FB4C appends
 * 20 effect slots and initializes type3/FDD9=80080004h.
 * Registry is identity/type coverage, NOT a full GF/HP/occupancy
 * seed. The appended IDs are unknown; never fabricate an ID. */
export function originalCombatSlots(records:readonly {field00:number;field08:number}[],
 roster:readonly RuntimeActor[],effects:readonly BattleStatusEffect<string>[],impacts:readonly OriginalImpactSlot[]=[]):OriginalCombatSlot[]{
 if(records.length<5||records.length+20>200)throw new Error('Original combat live slot capacity exceeded');
 const bank:OriginalCombatSlot[]=records.map((r,slot)=>({slot,id:r.field00,type:r.field08,owner:slot<5?'party':'map'}));
 const bound=new Set<number>();
 for(const a of roster){
   const slot=a.side==='party'?a.slot:a.sceneEntityIndex!;
   if(!Number.isInteger(slot)||slot<0||slot>=records.length||bound.has(slot)||
      (a.side==='party')!==(slot<5)||a.side==='enemy'&&records[slot].field00!==a.entityId)
     throw new Error('Original combat slot registry identity mismatch');
   bank[slot]={slot,id:a.entityId,type:a.entityType,owner:a.side,entryFlags:a.flags};
   bound.add(slot);
 }
 if(!Array.from({length:5},(_,i)=>i).every(i=>bound.has(i)))throw new Error('Original five-slot combat bank missing');
 const used=new Set<number>();
 for(const e of effects){
   if(!Number.isInteger(e.poolSlot)||e.poolSlot<0||e.poolSlot>=20||used.has(e.poolSlot)||
      !roster.some(a=>a.key===e.target))throw new Error('Original effect slot registry mismatch');
   used.add(e.poolSlot);
 }
 const impactSlots=new Set<number>();
 for(const a of impacts){
   if(!Number.isInteger(a.poolSlot)||a.poolSlot<0||a.poolSlot>=20||a.slot!==records.length+a.poolSlot||a.type!==20||
      used.has(a.poolSlot)||impactSlots.has(a.poolSlot))throw new Error('Original impact slot registry mismatch');
   impactSlots.add(a.poolSlot);
 }
 for(let i=0;i<20;i++)bank.push({slot:records.length+i,type:used.has(i)?7:impactSlots.has(i)?20:3,entryFlags:0x80080004,owner:'effect',effectPoolSlot:i});
 return bank;
}
/** Resolve the native first/all ID matches in ascending slot order.
 * An unbound earlier match is a blocker, not permission to select
 * another actor with the same ID. Unknown appended IDs mean that
 * an unmatched/complete-all lookup cannot be certified. */
export function combatSlotMatches(actors:readonly BattleActionActor[],bank:readonly OriginalCombatSlot[]|undefined,id:number,all=false):number[]{
 const matches=(bank??actors).filter(a=>a.id===id).map(a=>a.slot).sort((a,b)=>a-b);
 const wanted=all?matches:matches.slice(0,1);
 if(wanted.some(slot=>!actors.some(a=>a.slot===slot)))throw new Error('Original combat ID resolves to unprojected live slot');
 if(all&&bank?.some(a=>a.id===undefined))throw new Error('Original all-match lookup needs complete live ID columns');
 return wanted;
}

/** The numeric effect bank owns allocations. Reserve the matching
 * physical slot without guessing its ID, GF cursor or screen base. */
export function syncOriginalEffectSlots(bank:OriginalCombatSlot[],effects:readonly {poolSlot:number}[]){
 const reserved=bank.filter(s=>s.owner==='effect');
 if(reserved.length!==20||effects.some(e=>!reserved.some(s=>s.effectPoolSlot===e.poolSlot)))
   throw new Error('Original effect reservation mismatch');
 for(const slot of reserved){
   const used=effects.some(e=>e.poolSlot===slot.effectPoolSlot);
   if(slot.type===12||slot.type===20){if(used)throw new Error('Original effect allocation overlaps active temporary/impact slot');continue;}
   slot.type=used?7:3;
 }
}

/** 33296 scans type3 slots in original allocation order. A full
 * pool falls back to the first slot in DOS; the overwrite semantics
 * are not yet closed, so the bounded transaction must stop. */
export function acquireOriginalTransientSlot(bank:OriginalCombatSlot[]):OriginalCombatSlot{
 const slot=bank.find(s=>s.owner==='effect'&&s.type===3);
 if(!slot||slot.effectPoolSlot===undefined)throw new Error('Original phase11 temporary effect pool exhausted');
 slot.type=12;
 return slot;
}
