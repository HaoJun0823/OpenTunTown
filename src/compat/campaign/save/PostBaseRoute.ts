import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {enteredTriggers,type TriggerRegion} from '../../../core/scene/SceneTriggers.js';
import type {WalkCell} from '../scene/HouseExitPath.js';
import {postBasePosition,postBaseRegion} from './CampaignExploration.js';

/** Optional Web walking guide. It is not original NPC pathfinding.
 * Every proposed cell is checked again by the campaign transaction. */
export function planPostBaseStreet(grid:TileGrid,regions:readonly TriggerRegion[],start:{x:number;y:number}):WalkCell[]{
 const target={x:58,y:26};
 if(!postBasePosition(202,start)||!probeFootprint(grid,start.x,start.y,3,1).allowed)
   throw new Error('Unsupported westward route start');
 const dirs=[[-1,0,4],[0,-1,0],[0,1,2],[1,0,6]] as const;
 const nodes:{p:WalkCell;parent:number}[]=[{p:{...start,direction:4},parent:-1}];
 const seen=new Set([start.y*grid.width+start.x]);
 for(let i=0;i<nodes.length&&i<65536;i++){
   const p=nodes[i].p;
   if(p.x===target.x&&p.y===target.y){
     const out:WalkCell[]=[];
     for(let j=i;j>0;j=nodes[j].parent)out.push({...nodes[j].p});
     return out.reverse();
   }
   for(const [dx,dy,direction] of dirs){
     const n={x:p.x+dx,y:p.y+dy,direction},key=n.y*grid.width+n.x;
     if(seen.has(key)||!postBasePosition(202,n)||!probeFootprint(grid,n.x,n.y,3,1).allowed)continue;
     if(enteredTriggers(regions,p,n).some(h=>h.action.kind!=='script'||!postBaseRegion(202,h.action.scriptId)))continue;
     seen.add(key);nodes.push({p:n,parent:i});
   }
 }
 throw new Error('No supported route to the original 247 approach');
}
