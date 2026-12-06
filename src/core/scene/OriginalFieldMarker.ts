import type {TileGrid} from '../graphics/MapGraphics.js';
import type {EntityRecord} from './EntityRecords.js';
import type {AnimationCatalog,AnimationCursor} from './Animation.js';

/** Native pointer scan 2D43A tests reference, type !=3 and WSK,
 * not entity ID. Packed anonymous item markers have high-bit refs
 * and a static GF. Do not treat other zero-ID rows as live actors. */
export function isOriginalFieldMarker(r:EntityRecord){
 return r.field00===0&&r.field08===7&&!!(r.field14&0x8000)&&!!(r.field16&0x7fff)&&
   !r.field09&&!r.field12&&!r.field18;
}
/** A read-only first-frame projection of a static resource marker.
 * These rows have no MAPW scheduler. Keep old field checkpoints
 * unchanged until the original pointer/CHNA owner actually acts. */
export function originalFieldMarkerCursor(r:EntityRecord,animations:AnimationCatalog):AnimationCursor|undefined{
 if(!isOriginalFieldMarker(r))return undefined;
 const initial={spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,
   flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,
   tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
 const q=animations.step(animations.startCursor(r.field16,r.field10,initial),undefined,undefined,true),f=q.cursor.frame;
 if(!q.cursor.cycleEnd||q.cursor.flags||q.sounds.length||q.skippedBattleWords.length||
   q.fieldPresentation?.renderFlags||q.fieldPresentation?.tint||f.tileOffsetX||f.tileOffsetY)
   throw new Error('Unsupported original static field marker GF');
 return q.cursor;
}

/** 1C6C2..1C6F6 projects a raw unsigned map offset using DIV
 * row stride, quotient*8 and remainder*2, without reading a cell.
 * An out-of-grid static marker may therefore be entirely offscreen.
 * This helper must never be used for collision, placement or pathing. */
export function originalFieldMarkerAnchor(grid:TileGrid,offset:number){
 const delta=offset-grid.dataOffset,stride=grid.width*4;
 if(!Number.isSafeInteger(delta)||delta<0||delta>0xffffffff||
    !Number.isSafeInteger(stride)||stride<=0)
   throw new Error('Invalid original static marker anchor '+offset);
 const byteX=delta%stride,y=Math.floor(delta/stride);
 return {byteX,y,pixelX:byteX*2,pixelY:y*8};
}

/** Host presentation of the proven WSK1025/frame0 placeholder only.
 * It is a solid index255 rectangle; keep its native cursor/extent for
 * pointer ownership. Do not classify normal pink artwork as transparent. */
export function isOriginalMarkerPlaceholder(r:EntityRecord,pose:{spriteId:number;frameIndex:number},image:{width:number;height:number;format:string;indices:Uint8Array;kinds:Uint8Array}){
 return isOriginalFieldMarker(r)&&r.field16===1256&&pose.spriteId===1025&&pose.frameIndex===0&&
   image.format==='MT'&&image.width===17&&image.height===13&&image.indices.length===221&&image.kinds.length===221&&
   image.indices.every(x=>x===255)&&image.kinds.every(x=>x===1);
}
/** Indexed miniature pickup glint. Palette index is chosen from the
 * original reference palette so fades still follow the current palette.
 * Keep the marker centered on the original clickable rectangle. */
export function paintModernFieldMarker(pixels:Uint8Array,width:number,height:number,left:number,top:number,palette:Uint8Array){
 const nearest=(r:number,g:number,b:number)=>{
   let best=0,score=Infinity;
   for(let i=0;i<253;i++){
     const d=(palette[3*i]-r)**2+(palette[3*i+1]-g)**2+(palette[3*i+2]-b)**2;
     if(d<score){best=i;score=d;}
   }return best;
 };
 const dark=nearest(9,9,7),gold=nearest(63,49,13),light=nearest(63,62,44);
 const pattern=['...d...','..dld..','.dlgld.','dlgggld','.dlgld.','..dld..','...d...'];
 for(let y=0;y<7;y++)for(let x=0;x<7;x++){
   const c=pattern[y][x],dx=left+5+x,dy=top+3+y;
   if(c!=='.'&&dx>=0&&dy>=0&&dx<width&&dy<height)pixels[dy*width+dx]=c==='d'?dark:c==='l'?light:gold;
 }
}
