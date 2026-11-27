import type {BattleReplayCommand} from '../../../core/battle/BattleSettlement.js';
import {BattleRuntime,type BattlePartyInput} from '../../../core/battle/BattleRuntime.js';
import type {BattleCatalog} from '../../../core/battle/BattleCatalog.js';
import type {ItemCatalog} from '../../../core/item/ItemCatalog.js';
import type {SceneEntry} from '../../../core/scene/SceneCatalog.js';
import type {PathDirection} from '../../../core/scene/CinematicPath.js';
import type {WorldRecoveryClock} from '../../../core/time/WorldRecoveryClock.js';
import type {CampaignCheckpoint} from './ContinuousCampaign.js';

export type RecoveryOperation={kind:'suffix'|'pulse'|'hour'|'reset'}|
 {kind:'clock';clock:WorldRecoveryClock;label:string;captured:number}|{kind:'move';direction:PathDirection};
export interface BattleTwoVictoryCheckpoint{
 format:'OpenTunTown-battle2-victory';version:1;baseline:CampaignCheckpoint;
 battle:BattleReplayCommand[];
}
export interface RecoveryBranchCheckpoint{
 format:'OpenTunTown-recovery-branch';version:1;baseline:CampaignCheckpoint;
 battle:BattleReplayCommand[];operations:RecoveryOperation[];
}
/** Re-execute ordinary AI/physical/bandage commands on the real original
 * seed and RNG, instead of trusting imported HP, inventory or flags.
 * Ready-gauge scheduling stops at the first ready actor as in the lab.
 * This journal is an independent experimental branch, not V3/V4 or DOS. */
export function replayBattleTwoCommands(commands:readonly BattleReplayCommand[],catalog:BattleCatalog,scene:SceneEntry,
 seed:BattlePartyInput,stream:Uint8Array,items:ItemCatalog,expected:1|2){
 if(!Array.isArray(commands)||commands.length<1||commands.length>128||
    commands.some(c=>!c||!['party','bandage','enemy'].includes(c.kind)||
       !/^[PE][0-4]$/.test(c.source)||!/^[PE][0-4]$/.test(c.target)))
   throw new Error('Invalid recovery battle command journal');
 const rt=new BattleRuntime(catalog,catalog.encounter(2),scene,seed,stream);
 for(const command of commands){
   if(rt.snapshot.outcome||rt.snapshot.blocked)throw new Error('Extra commands after battle end');
   rt.advance(10000);
   let a;
   if(command.kind==='enemy'){
     const turn=rt.actEnemy(items);
     if(turn.kind!=='action')throw new Error('Replay selected unmigrated original enemy action');
     a=turn.action;
   }else if(command.kind==='bandage')a=rt.usePartyItem(items,331,command.target);
   else a=rt.attackParty(command.target);
   if(a.source!==command.source||a.target!==command.target)throw new Error('Recovery battle command actor mismatch');
   rt.complete();
 }
 if(rt.snapshot.outcome!==expected)throw new Error('Battle command replay did not reach the required outcome');
 return rt.settlement();
}

export function replayDefeatBattle(commands:readonly BattleReplayCommand[],catalog:BattleCatalog,scene:SceneEntry,
 seed:BattlePartyInput,stream:Uint8Array,items:ItemCatalog){
 return replayBattleTwoCommands(commands,catalog,scene,seed,stream,items,1);
}
