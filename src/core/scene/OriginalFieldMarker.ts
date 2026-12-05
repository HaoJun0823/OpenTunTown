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
