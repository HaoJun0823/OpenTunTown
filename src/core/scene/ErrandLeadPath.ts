import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from './SceneCatalog.js';
import {scriptFootprintAllowed,type PathDirection} from './CinematicPath.js';
export interface LeadPathStep{offset:number;direction:PathDirection;cells:number[]}
export interface LeadPath{start:number;target:number;steps:LeadPathStep[];index:number}
/** Clear monotone subset: @1DDFD sets axis flag=1, @1DE4C
 * toggles it, and successful legs toggle again (@1E027/@1E118).
 * Thus vertical preference survives successful steps; @1DE6E
 * switches to X when Y matches. @1E618 has no nonconsecutive
 * adjacent cells to shortcut on this monotone route. @1D10F
 * consumes an adjacent orthogonal pair as one update. */
export function planClearLeadPath(grid:TileGrid,start:number,target:number,width:number,height:number):LeadPath{
 const a=offsetToTile(grid,start),b=offsetToTile(grid,target),steps:LeadPathStep[]=[];
 const allowed=(p:number)=>scriptFootprintAllowed(grid,p,width,height);
 if(!allowed(start))throw new Error('Blocked lead path start');
 if(Math.abs(b.x-a.x)+Math.abs(b.y-a.y)>499)throw new Error('Lead path exceeds original budget');
 const raw:{offset:number;direction:PathDirection}[]=[];
 const add=(direction:PathDirection)=>{
   const p=grid.dataOffset+4*(a.y*grid.width+a.x);
   if(!allowed(p))throw new Error('Original lead path requires detour');
   raw.push({offset:p,direction});
 };
 while(a.y!==b.y){const d=Math.sign(b.y-a.y);a.y+=d;add(d<0?0:2);}
 while(a.x!==b.x){const d=Math.sign(b.x-a.x);a.x+=d;add(d<0?4:6);}
 for(let i=0;i<raw.length;i++){
   const first=raw[i],second=raw[i+1];
   if(second&&(first.direction<4)!==(second.direction<4)){
     steps.push({...second,cells:[first.offset,second.offset]});i++;
   }else steps.push({...first,cells:[first.offset]});
 }
 return {start,target,steps,index:0};
}
export function nextLeadStep(path:LeadPath,position:number):LeadPathStep|undefined{
 if(!Number.isSafeInteger(path.index)||path.index<0||path.index>path.steps.length||
   position!==(path.index?path.steps[path.index-1].offset:path.start))
   throw new Error('Lead path cursor mismatch');
 const step=path.steps[path.index];
 return step?{...step,cells:step.cells.slice()}:undefined;
}
