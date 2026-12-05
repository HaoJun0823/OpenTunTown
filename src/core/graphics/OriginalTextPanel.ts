import {blitIndexedFrame,PixelKind,type SpriteArchive} from './SpriteArchive.js';
export interface OriginalTextPanel{x:number;y:number;width:number;height:number}
/** 2EC34: use the source pixel's VGA index, R+2G+B, byte SUB
 * and unsigned upper clamp. CHNA6C sets 81E0=7F, 81DF=0. */
export function panelIndex(index:number,palette:Uint8Array,upper:number){
 const p=index*3,light=(palette[p]+2*palette[p+1]+palette[p+2])>>>5;
 return Math.min(upper,(upper-light)&255);
}
function validatePanel(p:OriginalTextPanel){
 if(![p.x,p.y,p.width,p.height].every(Number.isSafeInteger)||p.x<0||p.y<0||
   p.width<1||p.height<1||p.x+p.width>320||p.y+p.height>200)
   throw new Error('Original text panel outside framebuffer');
}
/** 35812..35928 visits the right edge before the left and bottom
 * edge; counts use SHR 3 then SUB 2, not ceil or stretching. */
export function originalTextPanelBorder(p:OriginalTextPanel){
 validatePanel(p);
 const {x,y,width,height}=p,w=width>>>3,h=height>>>3;
 const draws:{frameIndex:number;x:number;y:number}[]=[];
 const add=(frameIndex:number,x:number,y:number)=>draws.push({frameIndex,x,y});
 if(width<24||height<24)return draws;
 add(296,x,y);for(let i=1;i<w-1;i++)add(297,x+i*8,y);
 add(298,x+(w-1)*8,y);
 for(let j=1;j<h-1;j++)add(300,x+(w-1)*8,y+j*8);
 add(303,x+(w-1)*8,y+(h-1)*8);
 for(let j=1;j<h-1;j++)add(299,x,y+j*8);
 add(301,x,y+(h-1)*8);
 for(let i=1;i<w-1;i++)add(302,x+i*8,y+(h-1)*8);
 return draws;
}
/** Indexed-only operation: never infer palette indices by reversing
 * RGB colors. Border is the original MENU.WSK 296..303 frames.
 * If the bank is unavailable, retain the exact fill and report the
 * missing sprite pass; never draw a synthetic beige rectangle. */
export function paintOriginalTextPanel(pixels:Uint8Array,palette:Uint8Array,p:OriginalTextPanel,
 menu?:SpriteArchive,lookup?:Uint8Array){
 validatePanel(p);
 if(pixels.length!==64000||palette.length!==768||palette.some(v=>v>63))
   throw new Error('Invalid original text panel raster');
 for(let y=p.y;y<p.y+p.height;y++)for(let x=p.x;x<p.x+p.width;x++){
   const i=y*320+x;pixels[i]=panelIndex(pixels[i],palette,127);
 }
 const plan=originalTextPanelBorder(p),partial:string[]=[];let borderTiles=0;
 const missing=(s:string)=>{if(!partial.includes(s))partial.push(s);};
 for(const g of plan){
   if(!menu||g.frameIndex>=menu.count){missing('Original MENU.WSK text panel border unavailable');continue;}
   const f=menu.frame(g.frameIndex);
   if(f.kinds.includes(PixelKind.BackgroundLookup)&&(!lookup||lookup.length<256)){
     missing('Original text panel border background lookup unavailable');continue;
   }
   blitIndexedFrame(pixels,320,200,f,g.x,g.y,lookup&&lookup.length>=256?lookup.subarray(0,256):undefined);borderTiles++;
 }
 return {borderTiles,expectedBorderTiles:plan.length,partial};
}
