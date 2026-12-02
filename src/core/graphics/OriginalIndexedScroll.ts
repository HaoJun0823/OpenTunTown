/** CHNA71 @2123A: forward REP MOVSD from the SAME arena +963,
 * 0x3d90 dwords. This is not a 3-row scroll: the extra 3 bytes
 * cross the visible boundary. Track unknown native memory independently
 * from the host presentation, never promoting preview pixels to known data. */
export const ORIGINAL_VISIBLE_BYTES=64000;
export const ORIGINAL_SCROLL_SOURCE=963;
export const ORIGINAL_SCROLL_BYTES=63040;
const ARENA_BYTES=ORIGINAL_SCROLL_SOURCE+ORIGINAL_SCROLL_BYTES;
export interface OriginalScrollFrame{
 /** Host display projection. Unknown pixels retain their previous
  * displayed value at that coordinate; they are not native memory reads. */
 indices:Uint8Array;
 unknownIndices:number[];
}
export class OriginalIndexedScroll{
 private readonly bytes=new Uint8Array(ARENA_BYTES);
 private readonly known=new Uint8Array(ARENA_BYTES);
 private prior:Uint8Array;
 constructor(visible:Uint8Array,tail?:Uint8Array){
   if(tail!==undefined&&(!(tail instanceof Uint8Array)||tail.length!==ARENA_BYTES-ORIGINAL_VISIBLE_BYTES))
     throw new Error('Original framebuffer requires exactly three explicit tail bytes');
   if(tail){this.bytes.set(tail,ORIGINAL_VISIBLE_BYTES);this.known.fill(1,ORIGINAL_VISIBLE_BYTES);}
   this.prior=this.checkVisible(visible);this.redraw(visible);
 }
 private checkVisible(visible:Uint8Array){
   if(!(visible instanceof Uint8Array)||visible.length!==ORIGINAL_VISIBLE_BYTES)
     throw new Error('Original indexed framebuffer requires 64000 visible bytes');
   return visible.slice();
 }
 /** A full field draw replaces the visible range, not the arena tail. */
 redraw(visible:Uint8Array){
   const copy=this.checkVisible(visible);this.bytes.set(copy);this.known.fill(1,0,ORIGINAL_VISIBLE_BYTES);this.prior=copy;
 }
 shift():OriginalScrollFrame{
   // Destination lies strictly below source, so memmove/copyWithin
   // agrees with native forward MOVSD even for overlapping ranges.
   this.bytes.copyWithin(0,ORIGINAL_SCROLL_SOURCE,ARENA_BYTES);
   this.known.copyWithin(0,ORIGINAL_SCROLL_SOURCE,ARENA_BYTES);
   const indices=this.bytes.slice(0,ORIGINAL_VISIBLE_BYTES),unknownIndices:number[]=[];
   for(let i=0;i<indices.length;i++)if(!this.known[i]){
     unknownIndices.push(i);indices[i]=this.prior[i];
   }
   this.prior=indices.slice();
   return {indices,unknownIndices};
 }
 /** Diagnostic read: undefined is unobserved memory, never a guessed zero. */
 read(index:number):number|undefined{
   if(!Number.isInteger(index)||index<0||index>=ARENA_BYTES)throw new Error('Original framebuffer index outside represented arena');
   return this.known[index]?this.bytes[index]:undefined;
 }
}
