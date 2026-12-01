import {nativeEffectPhase,type BattleStatusEffect,type BattleStatusEvent,type EffectStats,type NativeEffectRegisters} from './BattleEffectPool.js';
import {newHitActor,resolveStockHit,settleHit,type HitCounters,type HitResult} from './PhysicalHit.js';
import type {ActionDefinition} from './BattleCatalog.js';
import type {OriginalRandom} from './OriginalRandom.js';
import type {RuntimeActor} from './BattleRuntime.js';
import type {AnimationFrame,AnimationSound} from '../scene/Animation.js';

export interface NativeEffectTargetPose{flags:number;footprintWidth:number;direction:number}
export interface NativeEffectTickCommit{
 roster:RuntimeActor[];effects:BattleStatusEffect<string>[];events:BattleStatusEvent<string>[];
 counters:HitCounters;cursor:number;
}
export interface NativeEffectTickResult extends NativeEffectTickCommit{
 frames:AnimationFrame[];sounds:AnimationSound[];
}
const eligible=(a:RuntimeActor)=>a.active&&a.entityType!==3&&!a.nativeExit&&!(a.flags&0x200004);
// 3040D scans five party slots; 303BF follows the ordered
// ORC enemy pointer list, not ascending map slot indices.
const order=(a:RuntimeActor)=>a.slot;
/** 32C6F/32E5A -> 22..26. Main-scan phase5 draws then increments
 * 13939. It arms a distinct next-phase callback and acquires a
 * target reference, rather than consuming a repeat on this scan.
 * The appended type7 rows follow ordinary combatants in slot order.
 * 2FC56 uses only the shared GF gate, not this timer. The shared
 * global render pass owns pending HP in continuous mode. */
export function planOriginalEffectTick(source:readonly RuntimeActor[],existing:readonly BattleStatusEffect<string>[],
 random:OriginalRandom,counters:HitCounters,tick:number,base:(key:string)=>EffectStats,
 pose:(key:string)=>NativeEffectTargetPose|undefined,
 draw:(registers:NativeEffectRegisters)=>{registers:NativeEffectRegisters;frames:AnimationFrame[];sounds:AnimationSound[]},
 partyDirection:number,enemyDirection:number,
 onPulse?:(target:RuntimeActor,result:HitResult,action:ActionDefinition,effect:BattleStatusEffect<string>,rng:OriginalRandom,occupied:readonly number[],presentation:{frames:AnimationFrame[];sounds:AnimationSound[]})=>void,
 beforeSlot?:(poolSlot:number,presentation:{frames:AnimationFrame[];sounds:AnimationSound[]})=>void):NativeEffectTickResult{
 const roster=structuredClone([...source]),effects=structuredClone([...existing]).sort((a,b)=>a.poolSlot-b.poolSlot);
 const events:BattleStatusEvent<string>[]=[],frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
 let rng=random.fork(),counts={...counters};
 const actor=(key:string)=>{const a=roster.find(a=>a.key===key);if(!a)throw new Error('Original type7 target not bound');return a;};
 if(new Set(effects.map(e=>e.poolSlot)).size!==effects.length||effects.some(e=>e.poolSlot<0||e.poolSlot>=20||!Number.isInteger(e.poolSlot)))
   throw new Error('Invalid original type7 pool');
 const expired=new Set<number>();
 for(const e of effects){
   beforeSlot?.(e.poolSlot,{frames,sounds});
   let r=e.native;if(!r)throw new Error('Original type7 main-scan registers missing');
   const phase=r.phaseWord>>>16,next=nativeEffectPhase(e.kind);
   if(![5,next].includes(phase)||r.locked!==(phase!==5)||!!(r.flags&0x10000000)!==r.locked||!(r.flags&0x80000000)||
      ![e.elapsed,e.remaining,e.interval,r.scans,r.draws].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff))
     throw new Error('Invalid original type7 phase registers');
   let target=actor(e.target);r.scans++;
   if(phase===5){
     const q=draw(r);e.native=r=q.registers;frames.push(...q.frames);sounds.push(...q.sounds);
     e.elapsed=(e.elapsed+1)>>>0;
     if(e.elapsed<e.interval||r.flags&0x0c000000)continue;
     // 32D9F: target bit2/type3/bit21 invokes original side
     // survivor scan. Phase22 retains its old target and sets
     // remaining=0; other phases take the first surviving slot.
     if(!eligible(target)){
       const replacement=roster.filter(a=>a.side===target.side&&eligible(a)).sort((a,b)=>order(a)-order(b))[0];
       if(!replacement)continue;
       if(next===22)e.remaining=0;
       else{target=replacement;e.target=target.key;}
     }
     const p=pose(target.key);
     if(p?.flags&&p.flags&0x10000000)continue;
     // 310CB sets the approach pointer for the scheduled phase;
     // type7 uses the direct callback, not a movement-to-target.
     const direction=target.side==='party'?partyDirection:enemyDirection;
     if(!p&&eligible(target))throw new Error('Original type7 live target GF carrier missing');
     if(p)r.targetPosition=(target.positionOffset+(direction===4?-16:4*p.footprintWidth))>>>0;
     else delete r.targetPosition;
     e.elapsed=0;r.home=r.position;r.phaseWord=((next<<16)|(r.phaseWord&255))>>>0;
     r.variant=4;delete r.cursor;r.flags=(r.flags|0x10000000)>>>0;r.locked=true;
     continue;
   }
   // 3397E checks the original status mask only at the phase22
   // callback. 23..26 count down even after a status-bit clear.
   const reason=e.remaining===0?'finished':next===22&&!((target.statusBits??0)&0x381)?'status-cleared':undefined;
   if(reason){
     // 33AF/33B37 restore individual base columns then tail-call
     // 339F8, which restores all three and clears low status bits.
     target.statusBits=((target.statusBits??0)&0xffff0000)>>>0;
     Object.assign(target,base(target.key));expired.add(e.poolSlot);
     events.push({kind:'expired',tick,poolSlot:e.poolSlot,target:e.target,effectKind:e.kind,reason});
     continue;
   }
   e.remaining--;
   if(next===23)target.gauge=0;
   if(next===22){
     const effectSource=newHitActor({name:'original effect slot',hp:1,maxHp:1,attack:0,defense:0,
       actionId:0,actionParameter:e.actionParameter,effectMask:0,evadeWord:0,gauge:0});
     const action:ActionDefinition={id:1,offset:0,animation:0,basePower:e.power,field04:0,field06:0,
       flags:0x80000000,field0e:e.impactAnimation??0,field10:0,field14:0};
     const result=resolveStockHit(effectSource,target,action,rng,counts,{sourceProtected:false,
       targetProtected:!!target.formationBack&&roster.some(a=>a.side===target.side&&eligible(a)&&!a.formationBack)});
     if(target.hpDisplayWord!==undefined)Object.assign(target,result.target);
     else{Object.assign(target,settleHit(result.target));target.flags=(target.flags&~0x10)>>>0;}
     rng=rng.fork(result.nextCursor);counts={...result.counters};
     onPulse?.(target,result,action,e,rng,effects.filter(x=>!expired.has(x.poolSlot)).map(x=>x.poolSlot),{frames,sounds});
     events.push({kind:'pulse',tick,poolSlot:e.poolSlot,target:e.target,effectKind:e.kind,remaining:e.remaining,result});
     e.elapsed=0;
   }
   // 33B3F releases this exact direct lock, then the handler
   // returns to phase5. Nonperiodic handlers preserve the low
   // phase word; periodic phase22 writes the whole dword.
   r.flags=(r.flags&0xc168001f)>>>0;r.locked=false;
   r.phaseWord=next===22?5<<16:((5<<16)|(r.phaseWord&65535))>>>0;
 }
 return {roster,effects:effects.filter(e=>!expired.has(e.poolSlot)),events,counters:counts,cursor:rng.cursor,frames,sounds};
}
