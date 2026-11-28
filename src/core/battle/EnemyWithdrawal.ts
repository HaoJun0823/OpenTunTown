import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import {scriptFootprintAllowed} from '../scene/CinematicPath.js';
import {planOriginalMarkedPath} from '../scene/OriginalMarkedPath.js';
import {retreatRowTarget} from '../save/BattleRestoreMap.js';
import type {EnemyDecision} from './EnemyAI.js';

export interface RetreatPlan {
 sourceOffset:number;targetOffset:number;finalOffset:number;
 width:number;height:number;pathOffsets:number[];pathFound:boolean;targetBlocked:boolean;disconnected:boolean;
 attempts:number;backtracks:number;
}
export type WithdrawalTransition=
 {kind:'delay';gaugeBefore:number;gaugeAfter:number;remainingUpdates:50;phase:16;animationVariant:4}|
 {kind:'retreat';gaugeBefore:number;gaugeAfter:0;phase:10;animationVariant:4;plan:RetreatPlan;
  experienceBefore:number;experienceAfter:number;moneyBefore:number;moneyAfter:number;rewardExcluded:boolean};
export function projectRetreatPath(grid:TileGrid,source:number,anchor:number,width:number,height:number):RetreatPlan{
 const row=retreatRowTarget(grid,source,anchor);
 const blocked=!scriptFootprintAllowed(grid,row.targetOffset,width,height);
 // @1E432 releases path slot on failed marked search. For a hard
 // blocked destination no valid path can exist; don't substitute BFS.
 const r=planOriginalMarkedPath(grid,source,row.targetOffset,width,height,true);
 // A reachability check is only a proof of disconnection, never a
 // replacement path. A clear but unreachable endpoint is a real
 // no-slot case; the original phase10 handles it without teleport.
 let disconnected=false;
 if(!r.path&&!blocked){
   const origin=offsetToTile(grid,source),goal=offsetToTile(grid,row.targetOffset);
   const queue=[origin],seen=new Set([source]);
   for(let i=0;i<queue.length;i++){
     const a=queue[i];
     if(a.x===goal.x&&a.y===goal.y)throw new Error('Unverified retreat path failure on reachable destination');
     for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
       const q={x:a.x+dx,y:a.y+dy},off=grid.dataOffset+4*(q.y*grid.width+q.x);
       if(q.x<0||q.y<0||q.x+width>grid.width||q.y+height>grid.height||seen.has(off)||!scriptFootprintAllowed(grid,off,width,height))continue;
       seen.add(off);queue.push(q);
     }
   }
   disconnected=true;
 }
 const offsets=r.path?.steps.map(s=>s.offset)??[];
 if(r.path&&(r.path.target!==row.targetOffset||offsets.at(-1)!==row.targetOffset&&source!==row.targetOffset))
   throw new Error('Incomplete original retreat path');
 return {sourceOffset:source,targetOffset:row.targetOffset,finalOffset:r.path?row.targetOffset:source,width,height,
   pathOffsets:offsets,pathFound:!!r.path,targetBlocked:blocked,disconnected,attempts:r.attempts,backtracks:r.backtracks};
}
 /** @354D0..35509 chooses raw byte row remainder, 1DBD3
 * removes footprint collision during combat. Phase10 exits on
 * no slot or arrival; unlike party retreat, it never writes an
 * unreachable target as a final teleport. */
export function projectSharedRetreatPath(grid:TileGrid,source:number,anchor:number):RetreatPlan{
 offsetToTile(grid,source);offsetToTile(grid,anchor);
 const stride=grid.width*4,targetOffset=source-source%stride+anchor%stride;
 offsetToTile(grid,targetOffset);
 const r=planOriginalMarkedPath(grid,source,targetOffset,0,0,true,{zeroFootprintPass:true});
 const pathOffsets=r.path?.steps.map(s=>s.offset)??[];
 if(r.path&&(r.path.target!==targetOffset||pathOffsets.at(-1)!==targetOffset&&source!==targetOffset))
   throw new Error('Incomplete original shared withdrawal path');
 // Failure means phase10 type3 at source, not evidence of
 // disconnection. Neither targetBlocked nor disconnected is inferred.
 return {sourceOffset:source,targetOffset,finalOffset:r.path?targetOffset:source,width:0,height:0,
  pathOffsets,pathFound:!!r.path,targetBlocked:false,disconnected:false,attempts:r.attempts,backtracks:r.backtracks};
}
/** @35426..35509, @33091 and @3362A. No damage callback or
 * target-selection RNG is associated with either branch. */
export function projectWithdrawal(decision:Extract<EnemyDecision,{kind:'delay'|'retreat'}>,gauge:number,experience:number,money:number,behaviorWord:number,
 plan?:RetreatPlan):WithdrawalTransition{
 if(!Number.isSafeInteger(gauge)||gauge<999||!Number.isSafeInteger(experience)||experience<0||experience>65535||
    !Number.isSafeInteger(money)||money<0||money>4095)throw new Error('Invalid original withdrawal state');
 if(decision.kind==='delay')return {kind:'delay',gaugeBefore:gauge,gaugeAfter:decision.halveGauge?gauge>>>1:gauge,remainingUpdates:50,phase:16,animationVariant:4};
 if(!plan)throw new Error('Original retreat requires verified path geometry');
 const rewardExcluded=((behaviorWord>>>16)&255)<10;
 return {kind:'retreat',gaugeBefore:gauge,gaugeAfter:0,phase:10,animationVariant:4,plan,experienceBefore:experience,
   experienceAfter:rewardExcluded?0:experience,moneyBefore:money,moneyAfter:rewardExcluded?0:money,rewardExcluded};
}
