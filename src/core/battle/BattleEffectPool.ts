import type {BattleStatusApplication} from './BattleStatus.js';
import type {HitResult} from './PhysicalHit.js';
import type {AnimationCursor,AnimationFrame} from '../scene/Animation.js';

export type NativeEffectPhase=5|22|23|24|25|26;
export interface NativeEffectRegisters{
 /** Actual 35CBE seed and 31E85/31EB2 writes. GF 404 is a
  * direction-independent stream; no invented entity ID. */
 phaseWord:number;variant:number;flags:number;
 position:number;home:number;targetPosition?:number;
 cursor?:AnimationCursor;frame?:AnimationFrame;
 movementWord:number;
 locked:boolean;scans:number;draws:number;
}
export const nativeEffectPhase=(kind:BattleStatusEffect['kind']):Exclude<NativeEffectPhase,5>=>
 kind==='periodic-hit'?22:kind==='gauge-lock'?23:kind==='evade-boost'?24:kind==='attack-reduce'?25:26;
export function seedNativeEffect(position:number):NativeEffectRegisters{
 if(!Number.isInteger(position)||position<0||position>0xffffffff)throw new Error('Invalid original effect anchor');
 return {phaseWord:5<<16,variant:0,flags:0x80080004,position,home:position,movementWord:1,
   locked:false,scans:0,draws:0};
}
export function nativeEffectLocks<K extends number|string>(effects:readonly BattleStatusEffect<K>[],target:K):number{
 return effects.filter(e=>e.target===target&&e.native?.locked).length;
}

export interface BattleStatusEffect<K extends string|number=string>{
 poolSlot:number;target:K;kind:'periodic-hit'|'slow'|'attack-reduce'|'gauge-lock'|'evade-boost'|'haste';
 remaining:number;interval:number;elapsed:number;power:number;actionParameter:number;
 /** 35CBE copies 14F19.high for later phase22 impacts. */
 impactAnimation?:number;
 native?:NativeEffectRegisters;
}
export type BattleStatusEvent<K extends string|number=string>=
 |{kind:'allocated';tick:number;effect:BattleStatusEffect<K>}
 |{kind:'pulse';tick:number;poolSlot:number;target:K;effectKind:BattleStatusEffect<K>['kind'];remaining:number;result?:HitResult}
 |{kind:'expired';tick:number;poolSlot:number;target:K;effectKind:BattleStatusEffect<K>['kind'];reason:'finished'|'target-dead'|'status-cleared'};
export interface EffectStats{gaugeRate:number;attack:number;evadeWord:number}
export interface EffectAllocationTarget{current:EffectStats;base:EffectStats}
export interface EffectHit<K>{target:K;result:HitResult}
type Allocation=Extract<BattleStatusApplication,{kind:BattleStatusEffect['kind']}>;
function allocates(s:BattleStatusApplication|undefined):s is Allocation{
 return !!s&&(s.kind==='slow'||s.kind==='evade-boost'||s.kind==='haste'||
   (s.kind==='periodic-hit'||s.kind==='attack-reduce'||s.kind==='gauge-lock')&&s.applied);
}
/** 2FB4C reserves 20 effect slots; 35CBE acquires a type7 slot.
 * Do not silently overwrite a full pool: that branch is unreviewed.
 * Allocation and stat writes are computed on a draft before commit. */
export function assertBattleEffectCapacity<K extends string|number>(effects:readonly BattleStatusEffect<K>[],hits:readonly EffectHit<K>[],reserved:readonly number[]=[]){
 if(reserved.some(i=>!Number.isInteger(i)||i<0||i>=20||effects.some(e=>e.poolSlot===i))||new Set(reserved).size!==reserved.length)
   throw new Error('Invalid original temporary effect reservation');
 if(effects.length+reserved.length+hits.filter(h=>allocates(h.result.status)).length>20)
   throw new Error('Original battle effect pool exhausted (overwrite not migrated)');
}
/** Shared 35CBE allocation projection, including 35AAF/35B10/
 * 35C58/35CB9 live attribute writes. No idle phase callbacks here:
 * 2FC56 only draws other actors, and 2FBC1 does not call 31C75.
 * Caller owns the outer scheduler tick. */
export function planBattleEffectAllocation<K extends string|number>(
 existing:readonly BattleStatusEffect<K>[],hits:readonly EffectHit<K>[],lookup:(target:K)=>EffectAllocationTarget,
 tick:number,reserved:readonly number[]=[]
):{effects:BattleStatusEffect<K>[];events:BattleStatusEvent<K>[];updates:{target:K;stats:EffectStats}[]}{
 assertBattleEffectCapacity(existing,hits,reserved);
 if(!Number.isSafeInteger(tick)||tick<0||existing.some(e=>!Number.isInteger(e.poolSlot)||e.poolSlot<0||e.poolSlot>=20)||
    new Set(existing.map(e=>e.poolSlot)).size!==existing.length)
   throw new Error('Invalid original battle effect bank');
 const effects=existing.map(e=>({...e})),events:BattleStatusEvent<K>[]=[],updates=new Map<K,EffectStats>();
 for(const h of hits){
   const s=h.result.status;if(!allocates(s))continue;
   const found=lookup(h.target),current={...(updates.get(h.target)??found.current)},base=found.base;
   if(!Number.isSafeInteger(s.repeats)||s.repeats!<0)throw new Error('Invalid original effect repeat count');
   const poolSlot=Array.from({length:20},(_,i)=>i).find(i=>!reserved.includes(i)&&!effects.some(e=>e.poolSlot===i));
   if(poolSlot===undefined)throw new Error('Original effect capacity precondition violated');
   const e:BattleStatusEffect<K>={poolSlot,target:h.target,kind:s.kind,
     remaining:s.repeats!,interval:s.kind==='periodic-hit'?s.interval!:0,elapsed:0,
     power:s.kind==='periodic-hit'?s.power:0,actionParameter:s.kind==='periodic-hit'?s.actionParameter:0};
   if(s.kind==='slow')current.gaugeRate=base.gaugeRate>>>1;
   if(s.kind==='attack-reduce')current.attack=current.attack>>>1;
   if(s.kind==='evade-boost')current.evadeWord=(current.evadeWord+0x0a000000)>>>0;
   if(s.kind==='haste')current.gaugeRate=(base.gaugeRate<<1)>>>0;
   effects.push(e);events.push({kind:'allocated',tick,effect:{...e}});updates.set(h.target,current);
 }
 return {effects,events,updates:[...updates].map(([target,stats])=>({target,stats}))};
}
