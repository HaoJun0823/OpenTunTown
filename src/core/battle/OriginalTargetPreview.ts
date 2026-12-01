import type {OriginalTargetBox} from './OriginalCommandMenu.js';

export interface OriginalTargetPreviewClock{counter:number;cornerPhase:0|4}
export const initialOriginalTargetPreview=():OriginalTargetPreviewClock=>({counter:0,cornerPhase:0});
/** 32AC3 increments 8B14 on a valid target, wraps 15 to zero.
 * 35268 toggles the four-glyph bank by XOR4 per paint. In the
 * bounded host these run on explicit preview ticks, never on
 * repeated read-only rendering and never on the numeric roster. */
export function advanceOriginalTargetPreview(clock:OriginalTargetPreviewClock,valid:boolean):OriginalTargetPreviewClock{
 if(!Number.isInteger(clock.counter)||clock.counter<0||clock.counter>=15||![0,4].includes(clock.cornerPhase))
   throw new Error('Invalid original target preview clock');
 return {counter:valid?(clock.counter+1)%15:clock.counter,cornerPhase:clock.cornerPhase===0?4:0};
}
/** 32B3A's marker pass differs from the anchor predicate and
 * from FA fanout. Mark all bound group rows except exit/type3
 * and defeated rows without the revival action bit. No numeric
 * flags are modified by this presentation projection. */
export function originalTargetMarkerSlots(target:string,rows:readonly {key:string;slot:number;side:'party'|'enemy';active:boolean;flags:number;entityType:number}[],actionFlags:number){
 const group=target==='ABCD'?'party':target==='FALL'?'enemy':undefined;
 return rows.filter(r=>r.active&&r.entityType!==3&&!(r.flags&0x200000)&&
   (!(r.flags&4)||!!(actionFlags&0x100000))&&(group?r.side===group:r.key===target))
   .map(r=>r.slot).sort((a,b)=>a-b);
}
export interface OriginalTargetMarkerGlyph{frameIndex:number;x:number;y:number;slot:number}
/** 350B4..35255 uses actual WSK height-7 and width-12 as
 * corner displacement. Packed -128 bits have their own unsigned
 * clamp; unlike the earlier hit-test, ordinary signed origins
 * are not clamped here. Preserve native corner order. */
export function originalTargetMarkerGlyphs(box:OriginalTargetBox,phase:0|4):OriginalTargetMarkerGlyph[]{
 const coord=(n:number,flag:number,bound:number)=>{
   if(!(box.frameWord&flag))return n|0;
   const p=(n-128)>>>0;return p>=bound?0:p;
 };
 const x=coord(box.screenX+box.offsetX,0x800,320),y=coord(box.screenY+box.offsetY,0x1000,200);
 const dx=box.width-12,dy=box.height-7;
 return [{frameIndex:142+phase,x,y,slot:box.slot},
   {frameIndex:144+phase,x,y:y+dy,slot:box.slot},
   {frameIndex:143+phase,x:x+dx,y,slot:box.slot},
   {frameIndex:145+phase,x:x+dx,y:y+dy,slot:box.slot}];
}
export function originalTargetRemapFlags(renderFlags:number,counter:number){
 // 32B94 ORs B2D9 bit16 for 10..14; existing 12D1D mode
 // priority selects original table5. Apply only to the view copy.
 return (renderFlags|(counter>=10?0x10000:0))>>>0;
}
