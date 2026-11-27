import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import type {AnimationCatalog,AnimationFrame} from '../scene/Animation.js';
import {SM_BASE,SM_LENGTH} from './DosSave.js';

const integer=(n:number,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const validGrid=(g:TileGrid)=>{
 if(!integer(g.width,40,65535)||!integer(g.height,25,65535)||
    g.cells.length!==g.width*g.height||!integer(g.dataOffset,0,0xffffffff)||
    g.dataOffset%4||g.dataOffset+g.cells.length*4>0xffffffff)throw new Error('Unsupported restore grid');
};
const offset=(g:TileGrid,x:number,y:number)=>g.dataOffset+4*(y*g.width+x);

/** @33C61..33C90: the modulo is on the original BYTE offset, not
 * the tile index. Preserve the source row in the ordinary map layout.
 * For grids whose header shifts the row remainder across a boundary,
 * reject a cross-row target rather than guessing an intended tile. */
export function retreatRowTarget(grid:TileGrid,sourceOffset:number,retreatOffset:number){
 validGrid(grid);
 const source=offsetToTile(grid,sourceOffset),anchor=offsetToTile(grid,retreatOffset),stride=4*grid.width;
 const targetOffset=sourceOffset-sourceOffset%stride+retreatOffset%stride;
 const tile=offsetToTile(grid,targetOffset);
 if(tile.x!==anchor.x||tile.y!==source.y)throw new Error('Original raw remainder crosses a grid row');
 return {sourceOffset,source,retreatOffset,anchor,targetOffset,tile};
}

/** @14A92..14BC8: viewport 40x25, lead screen anchor 18/12,
 * edge clamps from the original 21/12 forward searches.
 * The scroll offset is calculated BEFORE the animation helper.
 * @28372 derives pixel coordinates from the restored scroll origin.
 * This returns the numeric values, not a claim about in-flight animation. */
export function restoreCameraAt(grid:TileGrid,leadOffset:number){
 validGrid(grid);
 const lead=offsetToTile(grid,leadOffset);
 const x=Math.min(grid.width-40,Math.max(0,lead.x-18));
 const y=Math.min(grid.height-25,Math.max(0,lead.y-12));
 const scrollOffset=offset(grid,x,y),relative=leadOffset-scrollOffset;
 return {leadOffset,lead,camera:{x,y},scrollOffset,
   screen:{x:(relative%(grid.width*4))*2,y:Math.floor(relative/(grid.width*4))*8}};
}
export interface RestoreFootprint{positionOffset:number;width:number;height:number}
const cellsOf=(g:TileGrid,f:RestoreFootprint)=>{
 if(!integer(f.width,1,255)||!integer(f.height,1,255))throw new Error('Invalid restore footprint');
 const p=offsetToTile(g,f.positionOffset);
 if(p.x+f.width>g.width||p.y+f.height>g.height)throw new Error('Restore footprint crosses map boundary');
 const cells:number[]=[];
 for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++)cells.push((p.y+y)*g.width+p.x+x);
 return cells;
};
/** @27EDD clears ONLY bit29 on prior recorded party footprint rectangles.
 * @27E8E records the current location and marks bit29.
 * Not the NPC collision rebuild, and no static collision bits are removed.
 * These routines have no ownership count: overlapping rectangles use bits.
 * Zero prior address/zero footprint means original helper skips it. */
export function restorePartyOccupancy(grid:TileGrid,previous:readonly RestoreFootprint[],next:readonly RestoreFootprint[]){
 validGrid(grid);
 const before=previous.flatMap(f=>f.positionOffset===0||(!f.width&&!f.height)?[]:cellsOf(grid,f));
 const after=next.flatMap(f=>!f.width&&!f.height?[]:cellsOf(grid,f));
 const cells=grid.cells.slice();
 for(const i of before)cells[i]=(cells[i]&0xdfffffff)>>>0;
 for(const i of after)cells[i]=(cells[i]|0x20000000)>>>0;
 return {grid:{...grid,cells},clearedCells:[...new Set(before)],markedCells:[...new Set(after)]};
}

/** @34752..34789 sets action23 and cursor0 after reload. @27F48
 * uses direction from 5B609 and adjusts by old/new tile displacement.
 * This scope requires an ordinary full idle frame with zero displacement;
 * other frames are rejected, not silently teleported.
 * Camera is supplied by the original post-47 slot4 position, never ORC
 * header[4] alone. Prior grid occupation is supplied explicitly. */
export function projectIdleRestore(grid:TileGrid,leadOffset:number,direction:number,animations:AnimationCatalog,
 initial:AnimationFrame,oldTileOffset:number,previous:readonly RestoreFootprint[]){
 if(oldTileOffset!==0)throw new Error('Unresolved prior lead animation displacement');
 const camera=restoreCameraAt(grid,leadOffset),step=animations.begin(23,direction,initial,true),frame=step.cursor.frame;
 if(frame.tileOffsetX!==0||frame.tileOffsetY!==0||!frame.footprintWidth||!frame.footprintHeight||
    step.sounds.length||step.skippedBattleWords.length)throw new Error('Unsupported restored idle animation frame');
 const footprint={positionOffset:leadOffset,width:frame.footprintWidth,height:frame.footprintHeight};
 const occupancy=restorePartyOccupancy(grid,previous,[footprint]);
 return {camera,cursor:step.cursor,footprint,occupancy,complete:false as const};
}

/** @1FF68..1FF72 obtains the lead from post-47 slot4, NOT the
 * ORC anchor array. This numeric intermediate applies only the
 * lead/scroll stores at @14A92..14BC2. The subsequent animation
 * helper in calc_scroll_offset and all DOS reload calls remain outside.
 * Require the actual post-47 input shape and matching grid metadata. */
export function projectRestoreEntryCoordinates(post47:Uint8Array,grid:TileGrid){
 validGrid(grid);
 if(post47.length!==SM_LENGTH)throw new Error('Invalid post-47 SM span');
 const bytes=post47.slice(),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const get=(a:number)=>v.getUint32(a-SM_BASE,true),set=(a:number,n:number)=>v.setUint32(a-SM_BASE,n>>>0,true);
 if(get(0x6e141)!==0x24242424||get(0x5a73d)!==1||get(0x5ac3a)!==grid.dataOffset||
    get(0x5ac6d)!==grid.width||get(0x5ac71)!==grid.width*4||get(0x5ac75)!==grid.height)
   throw new Error('Post-47 restore grid metadata mismatch');
 for(let i=0;i<5;i++)if(get(0x5cef9+4*i)!==3)throw new Error('Expected post-47 type 3 for all five slots');
 const leadOffset=get(0x5bc49),direction=get(0x5b609);
 if(![0,2,4,6].includes(direction))throw new Error('Unsupported restored lead direction');
 const camera=restoreCameraAt(grid,leadOffset);
 set(0x5a8c1,leadOffset);set(0x5ac36,camera.scrollOffset);
 set(0x5ac79,camera.camera.x);set(0x5ac7d,camera.camera.y);
 return {bytes,report:{...camera,direction,leadSourceAddress:0x5bc49,complete:false as const}};
}
