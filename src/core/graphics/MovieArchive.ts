import {LskArchive} from '../resource/LskArchive.js';
import {expandVgaPalette} from './MapGraphics.js';

export const MOVIE_WIDTH=320,MOVIE_HEIGHT=200,MOVIE_PIXELS=MOVIE_WIDTH*MOVIE_HEIGHT;
export interface MovieFrame{
 indices:Uint8Array;palette6?:Uint8Array;
 kind:'delta'|'full';written:number;skipped:number;padding:number;
}
/** @21456..2152D: OMOD full image or literal/repeat/skip stream.
 * @2149E reads 768 VGA DAC bytes after frame zero. Actual V0003
 * includes one trailing unused byte; retain its size, not its value.
 * The returned image never aliases the previous frame. */
export function decodeMovieFrame(bytes:Uint8Array,previous:Uint8Array,first:boolean):MovieFrame{
 if(previous.length!==MOVIE_PIXELS)throw new Error('Invalid prior movie framebuffer');
 const indices=previous.slice();
 let p=0,dst=0,written=0,skipped=0,kind:MovieFrame['kind']='delta';
 const need=(n:number)=>{if(p+n>bytes.length)throw new Error('Truncated movie frame command');};
 const space=(n:number)=>{if(dst+n>MOVIE_PIXELS)throw new Error('Movie framebuffer overflow');};
 if(bytes.length>=4&&bytes[0]===79&&bytes[1]===77&&bytes[2]===79&&bytes[3]===68){
   kind='full';p=4;need(MOVIE_PIXELS);
   indices.set(bytes.subarray(p,p+MOVIE_PIXELS));p+=MOVIE_PIXELS;dst=written=MOVIE_PIXELS;
 }else{
   let ended=false;
   while(p<bytes.length){
     const cmd=bytes[p++];
     if(cmd===255){ended=true;break;}
     if(cmd&128){
       const n=cmd&127;need(n);space(n);indices.set(bytes.subarray(p,p+n),dst);p+=n;dst+=n;written+=n;
     }else{
       need(1);space(cmd);const value=bytes[p++];
       if(value===254)skipped+=cmd;
       else{indices.fill(value,dst,dst+cmd);written+=cmd;}
       dst+=cmd;
     }
   }
   if(!ended)throw new Error('Missing movie end command');
 }
 // All V0003 frames traverse exactly 64000 positions. Deliberately
 // reject shorter streams until verified in other original archives.
 if(dst!==MOVIE_PIXELS)throw new Error('Incomplete movie framebuffer coverage');
 let palette6:Uint8Array|undefined;
 if(first){
   need(768);palette6=bytes.slice(p,p+768);p+=768;
   if(palette6.some(v=>v>63))throw new Error('Invalid original movie DAC palette');
 }
 const padding=bytes.length-p;
 if(padding<0||padding>1)throw new Error('Unexpected movie frame trailing data');
 return {indices,palette6,kind,written,skipped,padding};
}

export interface IndexedMovieFrame{index:number;indices:Uint8Array;palette6:Uint8Array;written:number;skipped:number;kind:MovieFrame['kind']}
/** A sequential decoder. Nonconsecutive frame requests intentionally
 * preserve the last requested framebuffer, as @214DB advances only
 * the script-requested range. No hidden decoding of skipped frames. */
export class MovieArchive{
 private readonly archive:LskArchive;
 private image:Uint8Array=new Uint8Array(MOVIE_PIXELS);
 private palette?:Uint8Array;
 private last=-1;
 constructor(bytes:Uint8Array){
   this.archive=new LskArchive(bytes);
   if(this.archive.count<1||this.archive.count>20000)throw new Error('Unsupported movie archive size');
 }
 get count(){return this.archive.count;}
 get index(){return this.last;}
 reset(){this.image=new Uint8Array(MOVIE_PIXELS);this.palette=undefined;this.last=-1;}
 next(index:number):IndexedMovieFrame{
   if(!Number.isSafeInteger(index)||index<0||index>=this.count||
     (this.last<0?index!==0:index<=this.last))throw new Error('Movie frame order requires reset or forward range');
   return this.applyRequested(index);
 }
 /** Native 213D4/213E0 loads the script-requested block directly.
  * Replaying nonzero blocks overlays the current indexed framebuffer,
  * not a reconstructed chronological frame. First frame needs reset. */
 applyRequested(index:number):IndexedMovieFrame{
   if(!Number.isSafeInteger(index)||index<0||index>=this.count||
      (index===0?this.last!==-1:this.last===-1||!this.palette))
      throw new Error('Original requested movie frame requires initialized palette or reset');
   const h=this.archive.header(index);
   if(h?.magic!=='YJ_2')throw new Error('Unverified original movie block encoding');
   const decoded=decodeMovieFrame(this.archive.decode(index,{maxRawSize:128*1024}),this.image,index===0);
   const palette=decoded.palette6??this.palette;
   if(!palette)throw new Error('Movie palette must be loaded before delta frames');
   this.image=decoded.indices;this.palette=palette;this.last=index;
   return {index,indices:this.image.slice(),palette6:palette.slice(),written:decoded.written,skipped:decoded.skipped,kind:decoded.kind};
 }
}
export function movieRgba(indices:Uint8Array,palette6:Uint8Array):Uint8ClampedArray{
 if(indices.length!==MOVIE_PIXELS)throw new Error('Invalid indexed movie dimensions');
 const rgb=expandVgaPalette(palette6),out=new Uint8ClampedArray(MOVIE_PIXELS*4);
 for(let i=0;i<indices.length;i++){
   const c=indices[i]*3,j=i*4;out[j]=rgb[c];out[j+1]=rgb[c+1];out[j+2]=rgb[c+2];out[j+3]=255;
 }
 return out;
}
