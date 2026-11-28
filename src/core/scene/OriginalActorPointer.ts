/** Original @2D43A..2D569 scans entity slots in order and
 * compares the cursor with the WSK frame extent. @28363
 * clamps the small negative origin (-21..-1) to zero.
 * This is a rectangle test, not an opaque-pixel hit test. */
import type {PathDirection} from './CinematicPath.js';
export interface ActorPointerBox{slot:number;x:number;y:number;width:number;height:number}
export function originalPointerOrigin(n:number){return (n>>>0)>=0xffffffeb?0:n>>>0;}
export function pickOriginalActor(boxes:readonly ActorPointerBox[],x:number,y:number){
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||x>=320||y<0||y>=200)
   throw new Error('Pointer outside original 320x200 scene');
 for(const b of boxes){
   const l=originalPointerOrigin(b.x-10),t=originalPointerOrigin(b.y-10);
   if(x>=l&&x<=l+b.width+5&&y>=t&&y<=t+b.height+5)return b.slot;
 }
 return undefined;
}

/** @21C21..21CD8: compare native screen anchors and signed draw offsets.
 * The actor anchor +32 selects the vertical band around the lead
 * (lead X -6 through lead X +70). Outside, compare actual draw X.
 * Geometry is in native pixels, not browser CSS coordinates. */
export function originalTalkFacing(lead:{x:number;y:number;offsetX:number;offsetY:number},
  actor:{x:number;y:number;offsetX:number;offsetY:number}):PathDirection{
  if(![lead.x,lead.y,lead.offsetX,lead.offsetY,actor.x,actor.y,actor.offsetX,actor.offsetY].every(Number.isSafeInteger))
    throw new Error('Invalid original talk geometry');
  const band=actor.x+32;
  if((band>>>0)>=((lead.x-6)>>>0)&&(band>>>0)<=((lead.x+70)>>>0))
    return originalPointerOrigin(actor.y+actor.offsetY)<=((lead.y+lead.offsetY)>>>0)?0:2;
  return originalPointerOrigin(actor.x+actor.offsetX)>((lead.x+lead.offsetX)>>>0)?6:4;
}
/** @21CF2..21D69: right-click sets independent direction key flags
 * around the lead anchor. The bounded cardinal host accepts exactly
 * one axis. Diagonal native movement/sidestep requires a later service. */
export function originalMouseDirections(x:number,y:number,leadX:number,leadY:number):PathDirection[]{
  if(![x,y,leadX,leadY].every(Number.isSafeInteger)||x<0||x>=320||y<0||y>=200||leadX<25||leadX>299||leadY<45||leadY>191)
    throw new Error('Invalid original mouse geometry');
  const out:PathDirection[]=[];
  // Native unsigned comparisons: y > anchor+8 down; y <= anchor-45 up
  // x > anchor+20 right; x <= anchor-25 left.
  if((y>>>0)>((leadY+8)>>>0))out.push(2);
  else if((y>>>0)<=((leadY-45)>>>0))out.push(0);
  if((x>>>0)>((leadX+20)>>>0))out.push(6);
  else if((x>>>0)<=((leadX-25)>>>0))out.push(4);
  return out;
}
