import type {TileSet,TileGrid} from '../graphics/MapGraphics.js';
import {parseTileSet,parseTileGrids,TILE_FLIP_X,TILE_PASS} from '../graphics/MapGraphics.js';
import type {LskArchive} from '../resource/LskArchive.js';
import type {SceneEntry} from './SceneCatalog.js';

export interface TileOverlay{x:number;y:number;word:number}
export interface SceneMap{
  tiles:TileSet;grid:TileGrid;background?:TileGrid;foreground?:TileGrid;foregroundOverlays?:TileOverlay[];overlays:TileOverlay[];lookup:Uint8Array;
  shiftX:number;shiftY:number;scrollStepX?:number;scrollStepY?:number;
}
/** @0x158F7: overlay directory can point to a shared zero-count section. */
export function parseOverlays(bytes:Uint8Array,gridIndex:number):TileOverlay[]{
  if(!Number.isSafeInteger(gridIndex)||gridIndex<0||4*gridIndex+4>bytes.length)throw new Error('Invalid overlay grid index');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const off=v.getUint32(4*gridIndex,true);
  if(off+4>bytes.length)throw new Error('Invalid overlay offset');
  const count=v.getUint32(off,true);
  if(count>(bytes.length-off-4)/8)throw new Error('Truncated overlay records');
  return Array.from({length:count},(_,i)=>{const p=off+4+8*i;
    return {x:v.getUint16(p,true),y:v.getUint16(p+2,true),word:v.getUint32(p+4,true)};
  });
}
export function loadSceneMap(archive:LskArchive,entry:SceneEntry):SceneMap{
  const block=entry.mapBlock,tiles=parseTileSet(archive.decode(block));
  const bytes=archive.decode(block+1),grids=parseTileGrids(bytes),grid=grids[entry.gridIndex];
  if(!grid)throw new Error('Scene grid not found');
  const background=entry.backgroundMode===1||entry.backgroundMode===2?grids[1]:undefined;
  const foreground=entry.backgroundMode===2?grids[2]:undefined;
  if(entry.backgroundMode&&!background)throw new Error('Scene background grid not found');
  if(entry.backgroundMode===2&&(!foreground||foreground.heightFlags!==0x08000000||
    foreground.width<Math.max(40,2*(grid.width-40)+40)||foreground.height<grid.height))
    throw new Error('Unsupported original foreground layout');
  // @0x1572C clears palette entry 253 before copying the palette.
  tiles.palette6.fill(0,253*3,254*3);
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const shiftX=v.getUint8(bytes.length-10),shiftY=v.getUint8(bytes.length-5);
  if(shiftX>8||shiftY>8)throw new Error('Unsupported background scroll shift');
  const overlayBytes=archive.decode(block+2);
  return {tiles,grid,background,foreground,shiftX,shiftY,
    scrollStepX:v.getUint32(bytes.length-9,true),scrollStepY:v.getUint32(bytes.length-4,true),
    overlays:parseOverlays(overlayBytes,entry.gridIndex),
    foregroundOverlays:foreground?parseOverlays(overlayBytes,2):undefined,lookup:archive.decode(block+3)};
}
export interface Viewport{x:number;y:number;width:number;height:number}
function blitTile(dst:Uint8Array,w:number,h:number,tiles:TileSet,word:number,x:number,y:number,mode:'opaque'|'overlay',lookup:Uint8Array):void{
  const index=word&65535,flip=!!(word&TILE_FLIP_X),base=index*64;
  if(index>=tiles.count)return; // preview avoids corrupt out-of-range graphics; validation reports these
  const useLookup=mode==='overlay'&&!!(word&0x80000000);
  for(let py=0;py<8;py++)for(let px=0;px<8;px++){
    const dx=x+px,dy=y+py;if(dx<0||dy<0||dx>=w||dy>=h)continue;
    const i=dy*w+dx,p=tiles.pixels[base+py*8+(flip?7-px:px)];
    if(useLookup){const k=p*256+dst[i];if(k<lookup.length)dst[i]=lookup[k];}
    else if(mode==='opaque'||p!==0xfe)dst[i]=p;
  }
}
function drawGrid(dst:Uint8Array,v:Viewport,tiles:TileSet,grid:TileGrid,ox:number,oy:number,pass:'background'|'first'|'second',lookup:Uint8Array){
  const x0=Math.max(0,Math.floor(ox/8)),y0=Math.max(0,Math.floor(oy/8));
  const x1=Math.min(grid.width,Math.ceil((ox+v.width)/8)),y1=Math.min(grid.height,Math.ceil((oy+v.height)/8));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const word=grid.cells[y*grid.width+x];
    if(pass!=='background'&&(!(word&0x4400ffff)||(pass==='first'?!!(word&TILE_PASS):!(word&TILE_PASS))))continue;
    blitTile(dst,v.width,v.height,tiles,pass==='background'?word&65535:word,x*8-ox,y*8-oy,'opaque',lookup);
  }
}
function drawOverlays(dst:Uint8Array,v:Viewport,map:SceneMap,early:boolean){
  for(const o of map.overlays)if(!!(o.word&0x20000000)===early)
    blitTile(dst,v.width,v.height,map.tiles,o.word,o.x*8-v.x,o.y*8-v.y,'overlay',map.lookup);
}
/** Original pass order @0x11EAA–0x11ED0. Camera uses whole-tile offsets like DOS.
 * Background at cameraTile << shift, per @0x15992. Entity draw is injected between passes.
 */
export function composeScene(map:SceneMap,v:Viewport,drawEntities?:(pixels:Uint8Array)=>void):Uint8Array{
  if(![v.x,v.y,v.width,v.height].every(Number.isSafeInteger)||v.width<1||v.height<1||v.width*v.height>16*1024*1024)throw new Error('Invalid viewport');
  const dst=new Uint8Array(v.width*v.height);dst.fill(15);
  if(map.background)drawGrid(dst,v,map.tiles,map.background,
    (map.foreground?8:0)+(map.scrollStepX===0?0:Math.floor(v.x/8)*(2**map.shiftX)),
    (map.foreground?8:0)+(map.scrollStepY===0?0:Math.floor(v.y/8)*(2**map.shiftY)),'background',map.lookup);
  drawGrid(dst,v,map.tiles,map.grid,v.x,v.y,'first',map.lookup);
  drawOverlays(dst,v,map,true);
  drawEntities?.(dst);
  drawGrid(dst,v,map.tiles,map.grid,v.x,v.y,'second',map.lookup);
  drawOverlays(dst,v,map,false);
  // @11EE2..11FA2 uses grid directory index2, twice the main
  // horizontal tile origin, same vertical origin; only pass2 and
  // the third overlay list (original foreground is not collision).
  if(map.foreground){
    const fv={...v,x:Math.floor(v.x/8)*16};
    drawGrid(dst,fv,map.tiles,map.foreground,fv.x,fv.y,'second',map.lookup);
    for(const o of map.foregroundOverlays??[])if(!(o.word&0x20000000))
      blitTile(dst,v.width,v.height,map.tiles,o.word,o.x*8-fv.x,o.y*8-fv.y,'overlay',map.lookup);
  }
  return dst;
}

/** @0x27DDB probes a rectangular footprint. DL remains nonzero on early exit.
 * bit27 or bit31 block; bit25 marks an entity interaction and blocks if strict flag is enabled.
 * This models the static probe, not the original movement's automatic sidestepping or scripts.
 */
export function probeFootprint(grid:TileGrid,x:number,y:number,width:number,height:number,strictEntity=true){
  if(![x,y,width,height].every(Number.isSafeInteger)||width<1||height<1||
    x<0||y<0||x+width>grid.width||y+height>grid.height)return {allowed:false,flags:0,interaction:false};
  let interaction=false;
  for(let yy=y;yy<y+height;yy++)for(let xx=x;xx<x+width;xx++){
    const word=grid.cells[yy*grid.width+xx];
    if(word&0x02000000)interaction=true;
    if((word&0x88000000)||(strictEntity&&(word&0x02000000)))return {allowed:false,flags:word>>>0,interaction};
  }
  return {allowed:true,flags:0,interaction};
}
/** Static occupancy preview, derived from the footprint fields of initial entities.
 * @0x1CE19: types 10/11/13 mark event cells (bit28).
 * @0x1CD4C: after 5 party slots, 3/8/9/13/14 skip occupancy;
 * 16/19/22 use bit27, other types bit25. Type23 additionally bit31.
 * Initial snapshot only: original bytecode can change footprints/positions.
 */
export function markInitialOccupancy(grid:TileGrid,entry:SceneEntry):TileGrid{
  const cells=grid.cells.slice(),out={...grid,cells};
  entry.entities.records.forEach((r,i)=>{
    if(i<5||!r.field06)return;
    const p=(entry.entities.prefixValues[i]-grid.dataOffset)/4;
    if(!Number.isSafeInteger(p)||p<0||p>=cells.length)return;
    const x=p%grid.width,y=Math.floor(p/grid.width),type=r.field08;
    const flags=[10,11,13].includes(type)?0x10000000:[3,8,9,14].includes(type)?0:
      [16,19,22].includes(type)?0x08000000:type===23?0x82000000:0x02000000;
    for(let dy=0;dy<(r.field06&255);dy++)for(let dx=0;dx<(r.field06>>>8);dx++){
      if(x+dx<grid.width&&y+dy<grid.height)cells[(y+dy)*grid.width+x+dx]|=flags;
    }
  });
  return out;
}
