import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {ScriptState} from '../../../core/script/ScriptVM.js';
import {BattleRuntime,alive} from '../../../core/battle/BattleRuntime.js';
import type {BattleReplayCommand} from '../../../core/battle/BattleSettlement.js';
import {replayOrdinaryPrefix} from '../../../core/battle/OrdinaryBattleJournal.js';
import {ordinaryCampaignParty} from './OrdinaryCampaignParty.js';

/** Explicit noncommitting numeric rehearsal. Uses the actual committed
 * Lv6 party and original ORC18 formation, not a new story encounter.
 * A previously defeated enemy group is never reactivated in SceneWorld. */
export function previewBalloonSkill(s:SceneScriptSnapshot,state:ScriptState,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],res:CampaignResources){
 if(s.entryId!==306||state.battle?.completed.at(-1)!=='306/18'||!skills[4].includes(10)||
   state.battle.slots[4].level!==6||state.battle.slots[4].mp<12||!res.battleCatalog||!res.randomStream)
   throw new Error('Actual committed learned balloon skill required');
 const enc=res.battleCatalog.encounter(18),scene=s.world.entry(306),seed=ordinaryCampaignParty(state,equipment,skills,res);
 const make=()=>new BattleRuntime(res.battleCatalog!,enc,scene,seed,res.randomStream!);
 const rt=make(),commands:BattleReplayCommand[]=[];
 for(let i=0;i<16&&!rt.snapshot.outcome;i++){
   rt.advance(10000);const before=rt.snapshot;
   if(before.ready.party==='P2'){
     const action=rt.useDuelSkill(res.items,10,'FALL');rt.complete();commands.push({kind:'skill',source:action.source,target:action.target,skillId:10});
     const replay=replayOrdinaryPrefix(make(),commands,res.items);
     if(JSON.stringify(replay.runtime.snapshot)!==JSON.stringify(rt.snapshot))throw new Error('All-enemy skill replay mismatch');
     return {before,action,after:rt.snapshot,commands};
   }
   if(before.ready.party){
     const target=before.enemies.find(alive);if(!target)throw new Error('No original rehearsal target');
     const action=rt.attackParty(target.key);rt.complete();commands.push({kind:'party',source:action.source,target:action.target});
   }else if(before.ready.enemy){
     const q=rt.actEnemy(res.items);if(q.kind!=='action')throw new Error(q.blocked.reason);
     rt.complete();commands.push({kind:'enemy',source:q.action.source,target:q.action.target});
   }else throw new Error('No original ready rehearsal actor');
 }
 throw new Error('Actual Lv6 balloon rehearsal did not reach hero action');
}
