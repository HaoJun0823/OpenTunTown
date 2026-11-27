import type {ActionDefinition} from './BattleCatalog.js';

export type BattleStatusApplication=
 |{kind:'gauge-reduce';selector:3;roll:number;before:number;after:number}
 |{kind:'periodic-hit';selector:1;roll:number;applied:boolean;repeats?:number;interval?:number;power:number;actionParameter:number}
 |{kind:'slow';selector:12;discardedRoll:number;repeats:200}
 |{kind:'source-inhibited';selector:1|3|12};

const flag=(action:ActionDefinition)=>(action.flags&0xfff70000)>>>0;
/** @35929..3597E dispatch uses ORC field10 (596CA), not item ID.
 * Keep only selectors whose complete numeric handlers are known.
 * Caller normalizes the area bit before the hit callback. */
export function supportsStatusHit(action:ActionDefinition):boolean{
 return action.id!==0&&action.basePower>0&&(
   flag(action)===0xa0020000&&(action.field10===3||action.field10===12)||
   flag(action)===0xa0420000&&action.field10===1);
}
/** @325A3 invokes the selector only after the random bonus, not on
 * 5901A suppression. @35967 tests the SOURCE status bit.
 * 35A40 and 35C67 set 59A1A=1 (no immediate HP subtraction).
 * 3597F leaves the regular initial hit active and, on mod3!=0,
 * allocates a separate repeating effect with a copied power/level. */
export function dispatchStatusHit(action:ActionDefinition,source:{statusBits?:number;actionParameter:number},
 target:{statusBits?:number;gauge:number},draw:(divisor:number)=>number):
 {status:BattleStatusApplication;skipHp:boolean;gauge:number;statusBits?:number}{
 if(!supportsStatusHit(action))throw new Error('Unmigrated original status selector');
 const selector=action.field10 as 1|3|12,mask=1<<(selector-1);
 if((source.statusBits??0)&mask)return {status:{kind:'source-inhibited',selector},skipHp:false,gauge:target.gauge,statusBits:target.statusBits};
 if(selector===3){
   const roll=draw(3),after=roll?target.gauge>>>3:target.gauge;
   return {status:{kind:'gauge-reduce',selector,roll,before:target.gauge,after},skipHp:true,gauge:after,statusBits:target.statusBits};
 }
 if(selector===12){
   const discardedRoll=draw(120);
   return {status:{kind:'slow',selector,discardedRoll,repeats:200},skipHp:true,gauge:target.gauge,statusBits:((target.statusBits??0)|0x800)>>>0};
 }
 const roll=draw(3);
 const status:BattleStatusApplication={kind:'periodic-hit',selector:1,roll,applied:roll!==0,power:action.basePower,actionParameter:source.actionParameter,
   ...(roll?{repeats:roll+1,interval:draw(100)+200}:{})};
 return {status,skipHp:false,gauge:target.gauge,statusBits:roll?((target.statusBits??0)|1)>>>0:target.statusBits};
}
