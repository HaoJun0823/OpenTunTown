/** Original @2D43A..2D569 scans entity slots in order and
 * compares the cursor with the WSK frame extent. @28363
 * clamps the small negative origin (-21..-1) to zero.
 * This is a rectangle test, not an opaque-pixel hit test. */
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
