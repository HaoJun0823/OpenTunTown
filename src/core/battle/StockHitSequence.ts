import {resolveStockHit,type HitActor,type HitCounters,type HitFormation,type HitResult} from './PhysicalHit.js';
import type {ActionDefinition} from './BattleCatalog.js';
import {OriginalRandom} from './OriginalRandom.js';

/** The numeric kernel shared by the ordinary host and native action
 * callback. The caller supplies original target order and eligibility;
 * per-target formation is recomputed from the updated numeric bank.
 * No inventory debit, animation acknowledgement or second hit here. */
export function resolveStockHitSequence<T extends HitActor>(
 source:T,targets:readonly T[],action:ActionDefinition,random:OriginalRandom,counters:HitCounters,
 eligible:(target:T)=>boolean,formation:(source:T,target:T,targets:readonly T[])=>HitFormation|undefined,
 sharedRules=true,afterHit?:(index:number,result:HitResult,rng:OriginalRandom)=>void
):{source:T;targets:T[];hits:{index:number;result:HitResult}[];random:OriginalRandom;counters:HitCounters}{
 const caster={...source},draft=targets.map(t=>({...t})),rng=random.fork();
 let c={...counters};
 const hits:{index:number;result:HitResult}[]=[];
 for(let index=0;index<draft.length;index++){
   const target=draft[index];if(!eligible(target))continue;
   const result=resolveStockHit(caster,target,action,rng,c,formation(caster,target,draft),sharedRules);
   for(const expected of result.random){
     const actual=rng.draw(expected.divisor);
     if(actual.cursor!==expected.cursor||actual.word!==expected.word||actual.remainder!==expected.remainder)
       throw new Error('Original stock hit random trace mismatch');
   }
   if(rng.cursor!==result.nextCursor)throw new Error('Original stock hit cursor mismatch');
   c={...result.counters};Object.assign(caster,result.source);Object.assign(target,result.target);
   hits.push({index,result});afterHit?.(index,result,rng);
 }
 return {source:caster,targets:draft,hits,random:rng,counters:c};
}
