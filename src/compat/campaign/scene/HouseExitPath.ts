import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {enteredTriggers,type TriggerRegion} from '../../../core/scene/SceneTriggers.js';
import type {PathPoint,PathDirection} from '../../../core/scene/CinematicPath.js';
export interface WalkCell extends PathPoint{direction:PathDirection}
/** Web exploration route planner, NOT a DOS NPC search implementation.
 * Only cardinal, collision-checked cells; refuses all undeclared events.
 * A requested final rectangle is reached by entering it, never by teleport.
 * Each cell is checked again when executed. */
export function planHouseWalk(grid:TileGrid,regions:readonly TriggerRegion[],start:PathPoint,goal:number,
 allowed:readonly number[],width=3,height=1,goalCell?:(p:PathPoint)=>boolean,allowCell?:(p:PathPoint)=>boolean):WalkCell[]{
 if(!Number.isSafeInteger(start.x)||!Number.isSafeInteger(start.y)||!probeFootprint(grid,start.x,start.y,width,height).allowed)
   throw new Error('Invalid exploration start');
 const directions=[[-1,0,4],[0,1,2],[0,-1,0],[1,0,6]] as const;
 const nodes:{p:PathPoint;parent:number;direction:PathDirection}[]=[{p:{...start},parent:-1,direction:4}];
 const seen=new Set([start.y*grid.width+start.x]);
 for(let i=0;i<nodes.length&&i<65536;i++){
   const p=nodes[i].p;
   for(const [dx,dy,direction] of directions){
     const n={x:p.x+dx,y:p.y+dy},key=n.y*grid.width+n.x;
     if(!probeFootprint(grid,n.x,n.y,width,height).allowed)continue;
     const hits=enteredTriggers(regions,p,n);
     if(hits.some(r=>r.index!==goal&&!allowed.includes(r.index)))continue;
     if(hits.some(r=>r.index===goal)){
       if(goalCell&&!goalCell(n))continue;
       const result:WalkCell[]=[{...n,direction}];
       for(let j=i;j>0;j=nodes[j].parent)result.push({...nodes[j].p,direction:nodes[j].direction});
       return result.reverse();
     }
     if(allowCell&&!allowCell(n)||seen.has(key))continue;
     seen.add(key);nodes.push({p:n,parent:i,direction});
   }
 }
 throw new Error('No verified route to original exit rectangle');
}
