import {alive,type BattleRuntime,type BattleAction} from '../../../core/battle/BattleRuntime.js';
import type {ItemCatalog} from '../../../core/item/ItemCatalog.js';

/** Web guide for the verified level-one scene202/2 battle. Uses only
 * ordinary exposed operations, ready-gauge scheduling and original AI.
 * No HP/RNG/outcome overrides; other seeds need not win. */
export function stepBattleTwoTactics(run:BattleRuntime,items:ItemCatalog):BattleAction{
 const before=run.snapshot;
 if(before.sceneId!==202||before.encounterId!==2||before.pending||before.blocked||before.outcome||
   before.party.filter(a=>a.active).map(a=>a.entityId).join(',')!=='435,1'||before.enemies.map(e=>e.entityId).join(',')!=='562,545')
   throw new Error('Unsupported battle2 tactics boundary');
 run.advance(10000);
 const s=run.snapshot;
 let action:BattleAction;
 if(s.ready.party){
   const injured=s.party.filter(a=>alive(a)&&a.hp<=12&&a.maxHp-a.hp>=4).sort((a,b)=>a.hp-b.hp)[0];
   action=injured&&s.inventory?.some(x=>x.id===331&&x.count>0)?
     run.usePartyItem(items,331,injured.key):run.attackParty(s.enemies.find(alive)!.key);
 }else{
   const turn=run.actEnemy(items);
   if(turn.kind==='blocked')throw new Error(turn.blocked.reason);
   action=turn.action;
 }
 run.complete();return action;
}
