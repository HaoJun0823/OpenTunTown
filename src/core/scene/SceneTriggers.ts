import {originalFieldRowStarts} from './OriginalEdgeFootprint.js';
import type {SceneCatalog,SceneEntry} from './SceneCatalog.js';
import type {TileGrid} from '../graphics/MapGraphics.js';

export type TriggerAction =
  | {kind:'cameraY';tileY:number}
  | {kind:'actor';entityIndex:number}
  | {kind:'script';scriptId:number}
  | {kind:'portal';entryId:number};
export interface TriggerRegion {
  index:number;left:number;top:number;right:number;bottom:number;word:number;
  action:TriggerAction;
}
/** Branch priority follows @0x152E4–0x15382, not numerical flag order.
 * Portal low word is a WORD-index into the dword scene directory.
 * Unknown upper bits remain available in the raw word. */
export function classifyTrigger(word:number):TriggerAction{
  const low=word&0xffff;
  if(word&0x04000000)return {kind:'cameraY',tileY:low};
  if(word&0x40000000)return {kind:'actor',entityIndex:(word&0xbfffffff)>>>0};
  if(word&0x08000000)return {kind:'script',scriptId:low};
  if(low%2)throw new Error(`Unaligned scene directory target ${low}`);
  return {kind:'portal',entryId:low/2};
}
export function readSceneTriggers(catalog:SceneCatalog,entry:SceneEntry,grid:TileGrid):TriggerRegion[]{
  return catalog.regionWords(entry).map((r,index)=>{
    const endpoint=(offset:number,start:boolean)=>{
      const delta=offset-grid.dataOffset,row=grid.width*4;
      if(!Number.isSafeInteger(delta)||delta<0||delta>=grid.cells.length*4)throw new Error('Invalid region byte offset');
      const x=(delta%row)/4;
      return {x:start?Math.ceil(x):Math.floor(x),y:Math.floor(delta/row)};
    };
    const a=endpoint(r.startOffset,true),b=endpoint(r.endOffset,false);
    // @152A1/152AD/152C9/152D5 compare inclusive bounds without
    // normalization. Reversed or sub-cell-empty rows can never
    // match; keep their original row index and bounds unchanged.
    return {index,left:a.x,top:a.y,right:b.x,bottom:b.y,word:r.word,action:classifyTrigger(r.word)};
  });
}
export function containsTile(region:TriggerRegion,x:number,y:number):boolean{
  return x>=region.left&&x<=region.right&&y>=region.top&&y<=region.bottom;
}
/** Preview movement invokes the original rectangles on entry. The DOS caller
 * additionally checks bit28 and its party footprint. Not the full event scheduler.
 * Entry-edge detection prevents immediate return loops at the destination spawn. */
export function enteredTriggers(regions:readonly TriggerRegion[],from:{x:number;y:number},to:{x:number;y:number}):TriggerRegion[]{
  return regions.filter(r=>containsTile(r,to.x,to.y)&&!containsTile(r,from.x,from.y));
}

/** @21DDB..21E2B: scan the footprint row-major and pass the first
 * bit28 cell, not the anchor, to @1525C. Call only after the complete
 * candidate footprint has passed collision checks. */
export function firstRegionCell(grid:TileGrid,x:number,y:number,width:number,height:number):{x:number;y:number;offset:number}|undefined{
  const rows=originalFieldRowStarts(grid,x,y,width,height);
  if(!rows)throw new Error('Invalid original region footprint');
  for(const start of rows)for(let dx=0;dx<width;dx++){
    const i=start+dx;
    if(grid.cells[i]&0x10000000)return {x:i%grid.width,y:Math.floor(i/grid.width),offset:grid.dataOffset+4*i};
  }
}
