import type {ActionDefinition} from './BattleCatalog.js';

export type BattleStatusApplication=
 |{kind:'gauge-reduce';selector:3;roll:number;before:number;after:number}
 |{kind:'periodic-hit';selector:1|8|9|10;roll:number;applied:boolean;repeats?:number;interval?:number;power:number;actionParameter:number}
 |{kind:'slow';selector:12;discardedRoll:number;repeats:200}
 |{kind:'attack-reduce';selector:5;roll:number;applied:boolean;repeats?:number}
 |{kind:'clear-status';mask:number;before:number;after:number}
 |{kind:'gauge-lock';selector:2|7;immune:boolean;roll?:number;applied:boolean;repeats?:number}
 |{kind:'evade-boost';selector:4;repeats:250}
 |{kind:'haste';selector:11;repeats:300}
 |{kind:'retreat-induce';selector:6;immune:boolean;sourceLevel:number;targetLevel:number;roll?:number;applied:boolean}
 |{kind:'source-inhibited';selector:1|2|3|4|5|6|7|8|9|10|11|12};

const flag=(action:ActionDefinition)=>(action.flags&0xfff70000)>>>0;
/** 35938 clears only the selected target bits before the normal
 * recovery callback. The effect actor observes that at its next
 * phase22 callback; it is not immediately deallocated. */
export function supportsStatusClearHit(action:ActionDefinition):boolean{
 return action.id!==0&&action.basePower>0&&flag(action)===0xa2020000&&
   [0x8001,0x8002,0x8080,0x8100].includes(action.field10);
}
/** @35929..3597E dispatch uses ORC field10 (596CA), not item ID.
 * Keep only selectors whose complete numeric handlers are known.
 * Caller normalizes the area bit before the hit callback. */
export function supportsPhysicalStatusHit(action:ActionDefinition):boolean{
 return action.id!==0&&action.flags===0x84020000&&action.field10===7&&action.basePower===0;
}
export function supportsStatusHit(action:ActionDefinition):boolean{
 return supportsPhysicalStatusHit(action)||action.id!==0&&action.basePower>0&&(
   flag(action)===0xa0020000&&([2,3,4,5,6,11,12].includes(action.field10))||
   flag(action)===0x80020000&&action.field10===2||
   flag(action)===0xa0420000&&action.field10===1||
   flag(action)===0xa1020000&&action.field10===8||
   flag(action)===0xa0820000&&action.field10===9||
   flag(action)===0xa0220000&&action.field10===10||
   supportsStatusClearHit(action));
}
/** @325A3 invokes the selector only after the random bonus, not on
 * 5901A suppression. @35967 tests the SOURCE status bit.
 * 35A40 and 35C67 set 59A1A=1 (no immediate HP subtraction).
 * 3597F leaves the regular initial hit active and, on mod3!=0,
 * allocates a separate repeating effect with a copied power/level. */
export function dispatchStatusHit(action:ActionDefinition,source:{statusBits?:number;actionParameter:number},
 target:{statusBits?:number;gauge:number;statusGuard?:number;actionParameter:number;evadeWord:number},draw:(divisor:number)=>number):
 {status:BattleStatusApplication;skipHp:boolean;gauge:number;statusBits?:number;evadeWord?:number}{
 if(!supportsStatusHit(action))throw new Error('Unmigrated original status selector');
 if(supportsStatusClearHit(action)){
   const mask=action.field10&0xfff,before=target.statusBits??0,after=(before&~mask)>>>0;
   return {status:{kind:'clear-status',mask,before,after},skipHp:false,gauge:target.gauge,statusBits:after};
 }
 const selector=action.field10 as 1|2|3|4|5|6|7|8|9|10|11|12,mask=1<<(selector-1);
 if((source.statusBits??0)&mask)return {status:{kind:'source-inhibited',selector},skipHp:false,gauge:target.gauge,statusBits:target.statusBits};
 if(selector===2){
   // 359D7 sets the no-HP latch even for a protected target.
   // ORC field38 bit15 (67499) suppresses BOTH selector draws.
   if((target.statusGuard??0)&0x8000)
     return {status:{kind:'gauge-lock',selector,immune:true,applied:false},skipHp:true,gauge:target.gauge,statusBits:target.statusBits};
   const roll=draw(3);
   return {status:{kind:'gauge-lock',selector,immune:false,roll,applied:roll!==0,...(roll?{repeats:draw(120)+100}:{})},
     skipHp:true,gauge:target.gauge,statusBits:roll?((target.statusBits??0)|mask)>>>0:target.statusBits};
 }
 if(selector===6){
   const immune=!!((target.statusGuard??0)&0x8000),sourceLevel=source.actionParameter&65535,targetLevel=target.actionParameter&65535;
   const roll=!immune&&sourceLevel>=targetLevel&&sourceLevel<targetLevel+11?draw(5):undefined;
   const applied=!immune&&sourceLevel>=targetLevel&&(sourceLevel>=targetLevel+11||roll===0);
   return {status:{kind:'retreat-induce',selector,immune,sourceLevel,targetLevel,...(roll===undefined?{}:{roll}),applied},
     skipHp:true,gauge:applied?999:target.gauge,statusBits:target.statusBits,
     ...(applied?{evadeWord:(target.evadeWord|0x000a0000)>>>0}:{})};
 }
 if(selector===7){
   // 35B8A does not set 59A1A. This is the equipment normal
   // physical attack callback, retaining its actual HP hit.
   if((target.statusGuard??0)&0x8000)
     return {status:{kind:'gauge-lock',selector,immune:true,applied:false},skipHp:false,gauge:target.gauge,statusBits:target.statusBits};
   const roll=draw(5);
   return {status:{kind:'gauge-lock',selector,immune:false,roll,applied:roll===0,...(roll===0?{repeats:draw(100)+30}:{})},
     skipHp:false,gauge:target.gauge,statusBits:roll===0?((target.statusBits??0)|mask)>>>0:target.statusBits};
 }
 if(selector===4)
   return {status:{kind:'evade-boost',selector,repeats:250},skipHp:true,gauge:target.gauge,statusBits:((target.statusBits??0)|mask)>>>0};
 if(selector===11)
   return {status:{kind:'haste',selector,repeats:300},skipHp:true,gauge:target.gauge,statusBits:((target.statusBits??0)|mask)>>>0};
 if(selector===3){
   const roll=draw(3),after=roll?target.gauge>>>3:target.gauge;
   return {status:{kind:'gauge-reduce',selector,roll,before:target.gauge,after},skipHp:true,gauge:after,statusBits:target.statusBits};
 }
 if(selector===5){
   const roll=draw(3);
   return {status:{kind:'attack-reduce',selector,roll,applied:roll!==0,...(roll?{repeats:draw(120)+100}:{})},
     skipHp:true,gauge:target.gauge,statusBits:roll?((target.statusBits??0)|mask)>>>0:target.statusBits};
 }
 if(selector===12){
   const discardedRoll=draw(120);
   return {status:{kind:'slow',selector,discardedRoll,repeats:200},skipHp:true,gauge:target.gauge,statusBits:((target.statusBits??0)|0x800)>>>0};
 }
 const roll=draw(3);
 const status:BattleStatusApplication={kind:'periodic-hit',selector,roll,applied:roll!==0,power:action.basePower,actionParameter:source.actionParameter,
   ...(roll?{repeats:roll+1,interval:draw(100)+200}:{})};
 return {status,skipHp:false,gauge:target.gauge,statusBits:roll?((target.statusBits??0)|mask)>>>0:target.statusBits};
}
