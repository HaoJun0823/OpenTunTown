import type {BattleSettlement} from '../../../core/battle/BattleSettlement.js';
import type {EncounterDefinition} from '../../../core/battle/BattleCatalog.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {RESTORE_SCALAR_WORDS,RESTORE_CONTROL_BYTE} from '../../../core/save/BattleRestoreTransfer.js';
import {describeDefeatCleanup} from './DefeatRestoreCleanup.js';
import {restoreCameraAt,retreatRowTarget} from '../../../core/save/BattleRestoreMap.js';
import {replayStraightBattleRetreat} from './RetreatPathRuntime.js';

/** The original 47 prepares the retreat anchor using ORC header[4]
 * (@2F41F, @33C61). 25 reloads the entry image and overlays the selected
 * post-battle arrays (@34587..34752). Do not pretend the resulting
 * in-flight paths or unprojected SM/MA arrays are already known. */
export function planOrdinaryDefeat(result:BattleSettlement,encounter:EncounterDefinition,grid:TileGrid){
 if(result.outcome!==1||result.reward||result.encounterId!==encounter.id||result.party.length!==5||
    !Number.isSafeInteger(result.actions)||result.actions<1||!Number.isSafeInteger(result.rngCursor)||result.rngCursor<0||result.rngCursor>=8192||result.rngCursor%4||
    result.party.some((p,i)=>p.sourceSlot!==i||p.eligible||!Number.isSafeInteger(p.hp)||p.hp<0||p.hp>p.maxHp)||
    result.enemyReset.length!==encounter.bindings.length||result.enemyReset.some((e,i)=>e.entityId!==encounter.bindings[i].entityId||e.hpAfter!==encounter.bindings[i].definition.maxHp||e.type3OnVictory))
   throw new Error('Not an ordinary completed original defeat');
 const retreatOffset=encounter.rawHeader[4],tile=offsetToTile(grid,retreatOffset);
 if(tile.x<0||tile.y<0||tile.x>=grid.width||tile.y>=grid.height)throw new Error('Original retreat anchor outside map');
 // 47 first routes non-type3 slots horizontally to the anchor remainder.
 // 33DEE sets position from the nonzero path target unless flags&2.
 // The Web runtime lacks DOS battle motion: these are conditional targets
 // based on the actual numeric battle formation, NOT captured DOS endpoints.
 let retreatReplay:ReturnType<typeof replayStraightBattleRetreat>|undefined;
 let geometry:undefined|{targets:{sourceSlot:number;entityId:number;target:ReturnType<typeof retreatRowTarget>}[];leadCandidate:ReturnType<typeof restoreCameraAt>;complete:false};
 if(result.defeatGeometry){
   const slots=result.defeatGeometry;
   if(slots.length!==5||slots.some((p,i)=>p.sourceSlot!==i||p.entityId!==result.party[i].entityId||
      !Number.isSafeInteger(p.entityType)||!Number.isSafeInteger(p.flags)||p.flags<0||p.flags>0xffffffff))
     throw new Error('Invalid pre-47 battle geometry');
   const targets=slots.filter(p=>p.entityType!==3&&!(p.flags&2)).map(p=>({sourceSlot:p.sourceSlot,entityId:p.entityId,
     target:retreatRowTarget(grid,p.positionOffset,retreatOffset)}));
   const lead=targets.find(p=>p.sourceSlot===4);
   if(!lead)throw new Error('No eligible lead retreat geometry');
   geometry={targets,leadCandidate:restoreCameraAt(grid,lead.target.targetOffset),complete:false};
   // Replay is supported only for this evidenced Web formation and clean path scratch.
   if(result.sceneId===202&&encounter.id===2||result.sceneId===222&&encounter.id===4)retreatReplay=replayStraightBattleRetreat(grid,slots,retreatOffset);
 }
 return {sceneId:result.sceneId,encounterId:encounter.id,retreatOffset,retreatTile:tile,
   retainedParty:result.party.map(p=>({sourceSlot:p.sourceSlot,entityId:p.entityId,hp:p.hp,maxHp:p.maxHp})),
   enemyReset:structuredClone(result.enemyReset),rngCursor:result.rngCursor,
   transfer:{arrayCount:66,partySlots:[0,1,2,3,4],tailStart:0x6ca1a,scalarWords:RESTORE_SCALAR_WORDS.map(([from,to])=>({from,to})),controlByte:RESTORE_CONTROL_BYTE},
   cleanup:describeDefeatCleanup(retreatOffset),
   ...(geometry?{geometry}:{}),
   ...(retreatReplay?{retreatReplay}:{}),
   complete:false as const,reason:'Direct cleanup fields are projected; exact DOS reload, lead path, map and helper effects remain unprojected'};
}
