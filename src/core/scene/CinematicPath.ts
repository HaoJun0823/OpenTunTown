import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from './SceneCatalog.js';
export type PathDirection=0|2|4|6;
export interface PathPoint{x:number;y:number}
export interface ScriptPath{
  start:number;target:number;cells:number[];direction:PathDirection;index:number;
}
/** @20C95: an absolute dword or signed high-word displacement
 * from lead position when the low word is FFFF. Units are grid bytes. */
export function decodeScriptPathTarget(lo:number,hi:number,leadOffset:number):number{
  for(const n of [lo,hi])if(!Number.isSafeInteger(n)||n<0||n>65535)throw new Error('Invalid script path word');
  if(!Number.isSafeInteger(leadOffset)||leadOffset<0||leadOffset>0xffffffff)throw new Error('Invalid lead offset');
  const target=lo===65535?leadOffset+((hi<<16)>>16):lo+hi*65536;
  if(target<0||target>0xffffffff)throw new Error('Script path target overflow');
  return target;
}
/** @1DBD9 in explicit script mode (52333=1) tests bit31.
 * The renderer's ordinary player probe additionally tests bits25/27;
 * do not use that probe for scripted NPC motion.
 * Caller provides a separate grid with original known hard occupancy. */
export function scriptFootprintAllowed(grid:TileGrid,offset:number,width:number,height:number,allowEmpty=false):boolean{
  if(allowEmpty&&width===0&&height===0){
    try{const p=offsetToTile(grid,offset);return !(grid.cells[p.y*grid.width+p.x]&0x80000000);}catch{return false;}
  }
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)return false;
  let p:PathPoint;
  try{p=offsetToTile(grid,offset);}catch{return false;}
  if(p.x+width>grid.width||p.y+height>grid.height)return false;
  for(let y=p.y;y<p.y+height;y++)for(let x=p.x;x<p.x+width;x++)
    if(grid.cells[y*grid.width+x]&0x80000000)return false;
  return true;
}
/** Faithful straight unobstructed subset of @1DCF6/@1E618.
 * No route search is substituted for the original backtracking/shortcut
 * algorithm. Non-axis routes, blocked cells and over-budget routes stop.
 * @1D10F can combine orthogonal steps; not applicable to this subset. */
export function planStraightScriptPath(grid:TileGrid,start:number,target:number,width:number,height:number,allowEmpty=false):ScriptPath{
  const a=offsetToTile(grid,start),b=offsetToTile(grid,target);
  if(a.x!==b.x&&a.y!==b.y)throw new Error('Original path detours/diagonal routes not migrated');
  if(!scriptFootprintAllowed(grid,start,width,height,allowEmpty))throw new Error('Blocked scripted path start');
  const dx=Math.sign(b.x-a.x),dy=Math.sign(b.y-a.y),n=Math.abs(b.x-a.x)+Math.abs(b.y-a.y);
  if(n>499)throw new Error('Original path byte budget exceeded');
  const cells:number[]=[];
  for(let i=1;i<=n;i++){
    const next=grid.dataOffset+4*((a.y+dy*i)*grid.width+a.x+dx*i);
    if(!scriptFootprintAllowed(grid,next,width,height,allowEmpty))throw new Error('Blocked scripted path: original detour/fallback not migrated');
    cells.push(next);
  }
  return {start,target,cells,direction:dx<0?4:dx>0?6:dy<0?0:2,index:0};
}
export function nextScriptPathCell(path:ScriptPath,position:number):{offset:number;path:ScriptPath;arrived:boolean}{
  if(!Number.isSafeInteger(path.index)||path.index<0||path.index>path.cells.length||
    position!==(path.index===0?path.start:path.cells[path.index-1]))throw new Error('Script path position/cursor mismatch');
  if(path.index===path.cells.length)return {offset:position,path:{...path,cells:path.cells.slice()},arrived:position===path.target};
  const offset=path.cells[path.index];
  return {offset,path:{...path,cells:path.cells.slice(),index:path.index+1},arrived:offset===path.target};
}
