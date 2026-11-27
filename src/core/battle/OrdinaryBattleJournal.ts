import type {BattleRuntime,BattleAction} from './BattleRuntime.js';
import type {BattleReplayCommand} from './BattleSettlement.js';
import type {ItemCatalog} from '../item/ItemCatalog.js';
/** The journal supplies inputs, never trusted HP, MP or RNG results.
 * The caller must provide a fresh isolated battle runtime. Old
 * complete-result callers still require an outcome before commit. */
export function replayOrdinaryPrefix(rt:BattleRuntime,commands:readonly BattleReplayCommand[],items:ItemCatalog,allowArea=false){
 if(!Array.isArray(commands)||commands.length>128||commands.some(c=>!c||
   !['party','enemy','skill','bandage'].includes(c.kind)||c.kind==='skill'&&![8,9,10,11].includes(c.skillId)||
   typeof c.source!=='string'||!/^[PE][0-4]$/.test(c.source)||typeof c.target!=='string'||
   !(c.kind==='skill'&&c.skillId===10?c.target==='FALL':/^[PE][0-4]$/.test(c.target)||allowArea&&c.kind==='enemy'&&c.target==='ABCD')))
   throw new Error('Invalid ordinary battle prefix action');
 const actions:BattleAction[]=[];
 for(const c of commands){
   if(rt.snapshot.outcome||rt.snapshot.blocked)throw new Error('Extra command after original battle end');
   rt.advance(10000);let a:BattleAction;
   if(c.kind==='enemy'){
     const q=rt.actEnemy(items);if(q.kind!=='action')throw new Error(q.blocked.reason);a=q.action;
   }else if(c.kind==='skill')a=rt.useDuelSkill(items,c.skillId,c.target);
   else if(c.kind==='bandage')a=rt.usePartyItem(items,331,c.target);
   else a=rt.attackParty(c.target);
   if(a.source!==c.source||a.target!==c.target)throw new Error('Actual ready actor or selected target mismatch');
   actions.push(a);rt.complete();
 }
 return {runtime:rt,actions};
}
