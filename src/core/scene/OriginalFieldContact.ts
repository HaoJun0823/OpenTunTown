import {originalFieldRowStarts} from './OriginalEdgeFootprint.js';
import type {TileGrid} from '../graphics/MapGraphics.js';
import type {PathDirection} from './CinematicPath.js';
import {offsetToTile} from './SceneCatalog.js';
import type {EntitySection} from './EntityRecords.js';

export interface FieldProbe{allowed:boolean;flags:number;cell?:number}
/** @27DD5..27E8E: row-major live footprint. bit27 always stops,
 * bit25 records the contact even when strictEntity is off, bit31
 * is terrain. The last soft bit25 cell is retained only if the
 * entire footprint passes. Native footprint reads are linear within
 * each row, not a rectangular x-bound. Anchor and allocation bounds
 * remain mandatory in the modern host. */
export function probeOriginalField(grid:TileGrid,x:number,y:number,width:number,height:number,strictEntity:boolean):FieldProbe{
 const rows=originalFieldRowStarts(grid,x,y,width,height);
 if(!rows)return {allowed:false,flags:0};
 let soft:FieldProbe|undefined;
 for(const start of rows)for(let dx=0;dx<width;dx++){
   const i=start+dx,v=grid.cells[i]>>>0,cell=grid.dataOffset+4*i;
   if(v&0x08000000)return {allowed:false,flags:v,cell};
   if(v&0x02000000){
     if((v&0x80000000)||strictEntity)return {allowed:false,flags:v,cell};
     soft={allowed:true,flags:0x02000000,cell};
   }else if(v&0x80000000)return {allowed:false,flags:v,cell};
 }
 return soft??{allowed:true,flags:0};
}
const delta:Record<PathDirection,readonly [number,number]>={0:[0,-1],2:[0,1],4:[-1,0],6:[1,0]};
/** @1EC2A/@1EE1C: scan up to four steps along facing; if no entity
 * marker, reset anchor and try two orthogonal offsets. 522E3 holds
 * 4,6,4,6,0,2,0,2. Do not substitute nearest actor/distance. */
export function scanOriginalFieldContact(grid:TileGrid,lead:{offset:number;width:number;height:number},dir:PathDirection,strictEntity:boolean){
 const p=offsetToTile(grid,lead.offset),forward=delta[dir];
 if(!forward)throw new Error('Invalid original contact direction');
 const sides=dir<4?[4,6] as const:[0,2] as const;
 for(const side of [undefined,...sides]){
   const [sx,sy]=side===undefined?[0,0]:delta[side];
   for(let step=1;step<=4;step++){
     const q=probeOriginalField(grid,p.x+sx+forward[0]*step,p.y+sy+forward[1]*step,lead.width,lead.height,strictEntity);
     if(q.cell!==undefined&&(q.flags&0x0a000000))return {cell:q.cell,flags:q.flags,step,side};
   }
 }
 return undefined;
}
/** @1EC8E..1ED54: first eligible slot whose packed footprint contains
 * the contact coordinate, using inclusive upper comparisons. Low
 * field18 and the live highword counter are not conversation selectors.
 * Only nonparty slots are supported by the shared field owner. */
export function originalContactSlot(grid:TileGrid,entities:EntitySection,cell:number,contactWord:(slot:number)=>number){
 const hit=offsetToTile(grid,cell);
 for(const [slot,r] of entities.records.entries()){
   if(slot<5||!r.field00||[3,8,13,14].includes(r.field08)||(!r.field14&&!(contactWord(slot)&0x8000)))continue;
   const p=offsetToTile(grid,entities.prefixValues[slot]),w=r.field06>>>8,h=r.field06&255;
   if(hit.x>=p.x&&hit.x<=p.x+w&&hit.y>=p.y&&hit.y<=p.y+h)return slot;
 }
 return undefined;
}

/** Optional modern accessibility/comfort rule. Native bit25 remains
 * soft when control bit3 is clear. Block a new/increasing overlap
 * with an ordinary live resident, while allowing escape from an
 * existing overlap. Ignore party followers, markers, scenery and
 * script-owned placement. No map bits are written. */
export function increasingResidentOverlap(grid:TileGrid,entities:EntitySection,lead:{offset:number;width:number;height:number},x:number,y:number){
 const from=offsetToTile(grid,lead.offset);
 const area=(ax:number,ay:number,bx:number,by:number,bw:number,bh:number)=>
  Math.max(0,Math.min(ax+lead.width,bx+bw)-Math.max(ax,bx))*Math.max(0,Math.min(ay+lead.height,by+bh)-Math.max(ay,by));
 for(const [slot,r] of entities.records.entries()){
  if(slot<5||!r.field00||![0,1,2].includes(r.field08)||!r.field06)continue;
  const w=r.field06>>>8,h=r.field06&255;
  if(!w||!h)continue;
  const delta=entities.prefixValues[slot]-grid.dataOffset;
  if(!Number.isSafeInteger(delta)||delta<0||delta>=grid.cells.length*4||delta%4)continue;
  const p=offsetToTile(grid,entities.prefixValues[slot]);
  if(area(x,y,p.x,p.y,w,h)>area(from.x,from.y,p.x,p.y,w,h))return slot;
 }
 return undefined;
}
