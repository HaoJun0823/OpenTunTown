import type {TileGrid} from '../graphics/MapGraphics.js';
/** @27E07/@21E0A read DH consecutive dwords for each of DL
 * rows and advance the row origin by the original map stride.
 * Keep the anchor inside the decoded map and every accessed dword
 * inside its allocation. A footprint can extend into the next row;
 * this does not authorize an off-map anchor or path wrapping. */
export function originalFieldRowStarts(grid:TileGrid,x:number,y:number,width:number,height:number):number[]|undefined{
 if(![x,y,width,height].every(Number.isSafeInteger)||x<0||x>=grid.width||y<0||y>=grid.height||
    width<1||width>255||height<1||height>255)return undefined;
 const first=y*grid.width+x,last=first+(height-1)*grid.width;
 if(last+width>grid.cells.length||y+height>grid.height)return undefined;
 return Array.from({length:height},(_,i)=>first+i*grid.width);
}
/** @27DDB..27E73 reads DH consecutive dwords for each of DL rows.
 * The DOS routine has no per-row x bound. Use only in a separately
 * authorized east-exit transaction, with strict buffer bounds.
 * Never grant general wraparound movement or bypass collision bits. */
export function probeOriginalLinearFootprint(grid:TileGrid,x:number,y:number,width:number,height:number):boolean{
 if(![x,y,width,height].every(Number.isSafeInteger)||x<0||x>=grid.width||y<0||y>=grid.height||
   width<1||width>255||height<1||height>255)return false;
 for(let dy=0;dy<height;dy++){
   const p=(y+dy)*grid.width+x;
   if(p<0||p+width>grid.cells.length)return false;
   for(let dx=0;dx<width;dx++)if(grid.cells[p+dx]&0x8a000000)return false;
 }
 return true;
}
