import {PixelKind,type IndexedFrame} from './SpriteArchive.js';
import type {TileGrid} from './MapGraphics.js';
import type {BattleTintRegisters} from '../scene/Animation.js';

export type OriginalSpriteMode={kind:'normal'|'blend'|'tint'|'remap';flipX:boolean;table?:number}|{kind:'unprojected';reason:string};
export interface OriginalSpriteRegisters{screenX:number;screenY:number;footprintWidth:number;frameWord:number;renderFlags:number}
/** 12D55..12E82 priority, independent of the signed sprite
 * placement. 12DD5 probes the map cell under the center of the
 * footprint, not the sprite's top-left corner. */
export function originalSpriteMode(a:OriginalSpriteRegisters,grid:TileGrid,camera:{x:number;y:number}):OriginalSpriteMode{
 const word=(a.frameWord|a.renderFlags)>>>0,flipX=!!(word&0x8000);
 if(word&0x400)return {kind:'remap',flipX,table:1};
 if(word&0x4000)return {kind:'unprojected',reason:'Native per-row displacement table (2B97E) not seeded'};
 if(word&0x2000)return {kind:'blend',flipX:false};
 if(word&0x20000)return {kind:'tint',flipX};
 if(word&0x10000)return {kind:'remap',flipX,table:5};
 const x=((a.screenX|0)+((a.footprintWidth>>>1)*8))>>>0,y=a.screenY>>>0;
 if(x<=420&&y<=300){
   const gx=camera.x+(x>>>3),gy=camera.y+(y>>>3);
   if(gx>=0&&gy>=0&&gx<grid.width&&gy<grid.height){
     const bits=grid.cells[gy*grid.width+gx]&0x1e00000;
     if(bits)return {kind:'remap',flipX,table:(bits-(bits&0x1000000?0:0x200000))>>>21};
   }
 }
 return {kind:'normal',flipX};
}
/** 2C17F: E0..F7 are three eight-color bands. Use VGA
 * palette luminance R+2G+B and the actual F6 byte registers.
 * SUB/ADD operate on AL (unsigned byte wrap), followed by
 * the original two unsigned comparisons, NOT RGB alpha blend. */
export function originalTintIndex(color:number,background:number,palette:Uint8Array,tint:BattleTintRegisters):number{
 if(color<0xe0||color>0xf7)return color;
 const band=(color-0xe0)>>>3,within=color&7,p=background*3;
 const light=(palette[p]+2*palette[p+1]+palette[p+2]+tint[band+3])>>>5;
 const upper=tint[band],lower=(upper-7)&255;
 let index=(upper-light+within)&255;
 if(index>upper)index=upper;
 if(index<lower)index=lower;
 return index;
}
export interface OriginalRasterResult{mode:OriginalSpriteMode;colored:number;lookupPixels:number;changed:number;partial?:string}
/** Original raw normal dispatch is transparent FE, no mirrored
 * raw routine at 2B26C. MT remaps source colors and retains FD
 * background XLAT; 2BE2D instead treats repeat FD as a source
 * index into the two-input lookup. The caller explicitly reports
 * unsupported stale table/raw combinations, never pretends exact. */
export function blitOriginalSprite(dst:Uint8Array,width:number,height:number,frame:IndexedFrame,left:number,top:number,
 mode:OriginalSpriteMode,lookup:Uint8Array,palette:Uint8Array,tint?:BattleTintRegisters):OriginalRasterResult{
 if(![width,height,left,top].every(Number.isSafeInteger)||width<1||height<1||dst.length!==width*height||
    palette.length!==768||frame.indices.length!==frame.width*frame.height||frame.kinds.length!==frame.indices.length||
    lookup.length<65536)throw new Error('Invalid original raster input');
 const result:OriginalRasterResult={mode,colored:0,lookupPixels:0,changed:0};
 let kind=mode.kind,flipX=mode.kind==='unprojected'?false:mode.flipX,table=0;
 if(mode.kind==='unprojected'){result.partial=mode.reason;kind='normal';}
 if(mode.kind==='remap'){
   table=65536+256*mode.table!;
   if(frame.format==='MT'&&table+256>lookup.length){result.partial='Original source remap table unavailable in map block';kind='normal';}
 }
 if(frame.format==='raw'){
   if(kind==='blend'||kind==='tint'){result.partial='Original special mode requires MT stream';kind='normal';}
   // Raw branches share 2B550, including remap/flip entry.
   kind='normal';flipX=false;
 }
 if(kind==='tint'&&(!tint||tint.length!==6||tint.some(n=>!Number.isInteger(n)||n<0||n>255))){
   result.partial='Original F6 tint register seed unavailable';kind='normal';
 }
 for(let y=0;y<frame.height;y++){
   const dy=top+y;if(dy<0||dy>=height)continue;
   for(let x=0;x<frame.width;x++){
     const dx=left+x;if(dx<0||dx>=width)continue;
     const i=y*frame.width+(flipX?frame.width-1-x:x),j=dy*width+dx,k=frame.kinds[i],before=dst[j];
     if(k===PixelKind.Transparent)continue;
     let c=k===PixelKind.BackgroundLookup?0xfd:frame.indices[i];
     if(kind==='blend'){c=lookup[c*256+before];result.lookupPixels++;}
     else if(k===PixelKind.BackgroundLookup){c=lookup[before];result.lookupPixels++;}
     else{
       result.colored++;
       if(kind==='remap'){c=lookup[table+c];result.lookupPixels++;}
       else if(kind==='tint'&&c>=0xe0&&c<=0xf7){c=originalTintIndex(c,before,palette,tint!);result.lookupPixels++;}
     }
     dst[j]=c;if(c!==before)result.changed++;
   }
 }
 return result;
}
