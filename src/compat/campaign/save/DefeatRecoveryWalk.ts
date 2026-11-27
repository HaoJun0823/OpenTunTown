import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {RiceBehaviorRehearsal} from '../scene/RiceBehaviorRehearsal.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {readSceneTriggers,enteredTriggers,type TriggerRegion} from '../../../core/scene/SceneTriggers.js';
import type {PathDirection} from '../../../core/scene/CinematicPath.js';
import type {AnimationCatalog,AnimationFrame} from '../../../core/scene/Animation.js';
import type {RiceBehaviorProgram} from '../scene/MapBehavior.js';
import type {ScriptState} from '../../../core/script/ScriptVM.js';
import {restoreCameraAt} from '../../../core/save/BattleRestoreMap.js';
const dirs={0:[0,-1],2:[0,1],4:[-1,0],6:[1,0]} as const;
const inside=(p:{x:number;y:number})=>p.x>=57&&p.x<=85&&p.y>=24&&p.y<=28;
const retry=(h:TriggerRegion)=>h.index===18&&h.action.kind==='script'&&h.action.scriptId===247;
const clone=(s:SceneScriptSnapshot)=>({...structuredClone({...s,world:undefined}),world:s.world.fork()});
export interface RecoveryWalkResources{grid:TileGrid;program:RiceBehaviorProgram;animations:AnimationCatalog;validateFrame:(f:AnimationFrame)=>void}
/** Web-controlled bounded adjacent walk. Only scene202 region18 can
 * dispatch; no skipped story/portal transitions. Each move completes
 * a real migrated MAPW381 cycle before the next step. No claim about
 * original movement-to-clock scheduling. */
export function walkDefeatRecovery(source:SceneScriptSnapshot,state:ScriptState,direction:PathDirection,res:RecoveryWalkResources){
 const {grid,program,animations,validateFrame}=res,p=source.previewPlayerTile;
 if(source.entryId!==202||!p||!inside(p)||p.x===57||!state.flags.includes(507)||
    state.battle?.slots.some(s=>s.active&&!s.hp)||!Object.hasOwn(dirs,direction))
   throw new Error('Unsupported recovery walk state');
 const [dx,dy]=dirs[direction],n={x:p.x+dx,y:p.y+dy,direction};
 if(!inside(n))throw new Error('Recovery walk boundary: scene202, x57–85, y24–28');
 const base=clone(source),entry=base.world.entry(202),hits=enteredTriggers(readSceneTriggers(base.world.catalog,entry,grid),p,n);
 if(hits.some(h=>!retry(h))||hits.length>1)throw new Error('Unmigrated original recovery region');
 if(!probeFootprint(markInitialOccupancy(grid,entry),n.x,n.y,3,1).allowed)throw new Error('Original recovery walk footprint blocked');
 base.preludePhase='campaign';
 const run=new RiceBehaviorRehearsal(base,state,program,grid,animations,validateFrame,true,true);
 run.exploreCell(n);
 run.advanceToCycle(1,12000);
 if(run.status.cycles!==1||run.status.pc!==0||run.status.path||run.status.failedPaths)
   throw new Error('Recovery follower did not complete a supported MAPW381 cycle');
 const out=run.sceneSnapshot,lead=out.explicitFrames!.find(f=>f.target==='player')!;
 lead.cursor=animations.begin(23,direction,lead.cursor.frame,true).cursor;validateFrame(lead.cursor.frame);
 if(lead.cursor.frame.tileOffsetX||lead.cursor.frame.tileOffsetY)throw new Error('Unsupported recovery idle geometry');
 out.playerAnimation=23;out.playerDirection=direction;
 const c=restoreCameraAt(grid,grid.dataOffset+4*(n.y*grid.width+n.x)).camera;
 out.cinematicCamera={x:c.x,y:c.y,targetX:c.x,targetY:c.y,frame:out.cinematicCamera!.frame};
 return {snapshot:out,ticks:run.status.tick,trigger: hits.length===1};
}
/** Optional guide, not original NPC search. Find a lead-safe path to
 * the actual retry region, then execute each step with the above
 * transaction (which can still reject a follower path). */
export function recoveryRetryRoute(source:SceneScriptSnapshot,grid:TileGrid){
 const p=source.previewPlayerTile!;
 if(!inside(p)||p.x===57)return [];
 const e=source.world.entry(202),occ=markInitialOccupancy(grid,e),regions=readSceneTriggers(source.world.catalog,e,grid);
 const nodes=[{x:p.x,y:p.y,parent:-1,direction:4 as PathDirection}],seen=new Set([p.y*grid.width+p.x]);
 for(let i=0;i<nodes.length;i++){
   const q=nodes[i];
   if(q.x===57){const out:PathDirection[]=[];for(let j=i;j>0;j=nodes[j].parent)out.push(nodes[j].direction);return out.reverse();}
   for(const d of [4,2,0,6] as const){
     const [dx,dy]=dirs[d],n={x:q.x+dx,y:q.y+dy,parent:i,direction:d},k=n.y*grid.width+n.x;
     if(!inside(n)||seen.has(k)||!probeFootprint(occ,n.x,n.y,3,1).allowed||
       enteredTriggers(regions,q,n).some(h=>!retry(h)))continue;
     seen.add(k);nodes.push(n);
   }
 }
 throw new Error('No bounded route to actual region18');
}
