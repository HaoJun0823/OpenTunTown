import type {DialogueText,DialogueInstruction} from '../script/ChapterScripts.js';
import type {ChainFont} from './ChainFont.js';
import {expandVgaPalette} from './MapGraphics.js';

export interface ScreenTextStyle{ink:number;shadow:number;plain:boolean}
export interface ScreenTextLayer{
  opcode:0x5e|0x6c;text:string;
  panel?:{x:number;y:number;width:number;height:number};
  glyphs:{x:number;y:number;code:number;ink:number;shadow:number;plain:boolean}[];
}
export interface ScreenTextRequest{
  opcode:0x5e|0x6c;x:number;y:number;width?:number;height?:number;dialogue:DialogueText;
}
const byte=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=255;
const coordinate=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
/** @2100C, @211A0..2121B, @2DF85 and @2DD70..2DD9C.
 * Raw space is 8 pixels, glyph advance 16, ## line advance 16.
 * C/M change the color bytes without consuming screen width.
 * Deliberately reject out-of-bounds layouts and dialogue-only controls.
 * Native clipping, panel texture and all text effects are not migrated. */
export function projectScreenText(request:ScreenTextRequest,initial:Readonly<ScreenTextStyle>){
  const {opcode,x,y,width,height,dialogue}=request;
  if(!coordinate(x,319)||!coordinate(y,199)||!byte(initial.ink)||!byte(initial.shadow)||typeof initial.plain!=='boolean')
    throw new Error('Invalid original screen text origin/style');
  if(opcode!==0x5e&&opcode!==0x6c)throw new Error('Unsupported original screen text opcode');
  const style={...initial},glyphs:ScreenTextLayer['glyphs']=[];
  let left=x,top=y,right=320,bottom=200,panel:ScreenTextLayer['panel'];
  if(opcode===0x6c){
    if(!coordinate(width!,320)||!coordinate(height!,200)||width!<16||height!<16||
      x+width!>320||y+height!>200)throw new Error('Original screen panel outside framebuffer');
    panel={x,y,width:width!,height:height!};
    left+=8;top+=8;right=x+width!-8;bottom=y+height!-8;
  }else if(width!==undefined||height!==undefined)throw new Error('Direct glyph text has no panel rectangle');
  const projected=layoutGlyphs(dialogue,style,left,top,right,bottom);
  glyphs.push(...projected);
  return {layer:{opcode,text:dialogue.text,...(panel?{panel}:{}),glyphs} as ScreenTextLayer,style};
}
export interface MoviePortrait{
  spriteId:number;frameIndex:number;flipX:boolean;x:number;y:number;
  textX:number;textY:number;
}
/** Original 20BCD -> 1F106: FA adds one character to width.
 * 2E061..2E139 looks up WSK ID and frame, offsets the portrait
 * from the calculated box origin using @2818A, then selects
 * normal or mirrored sprite drawing. Do not alter the movie's
 * persistent indexed delta buffer when presenting a dialogue. */
export function projectMoviePortrait(i:DialogueInstruction):MoviePortrait{
  const p=i.screenPosition,w=i.portraitWords;
  if(i.opcode!==0x4f||!p||!coordinate(p.x,319)||!coordinate(p.y,199)||
     !Number.isInteger(i.width)||i.width<1||i.width>40||
     !Number.isInteger(i.lines)||i.lines<1||i.lines>12||w.length!==4||
     w.some(n=>!Number.isSafeInteger(n)||n<0||n>65535)||!w[0])
    throw new Error('Invalid original movie portrait operands');
  const clamp=(n:number)=>n>=0&&n<60000?n:0;
  const sign=(n:number)=>n>=128?(n|0xffffff00):n;
  const left=clamp(p.x+10-8*(i.width+1));
  const top=clamp(p.y-(p.y>100||i.flags&0x8000?16*i.lines+10:0));
  return {spriteId:w[0],frameIndex:w[1]&0x7fff,flipX:!!(w[1]&0x8000),
    x:left+sign(w[2]),y:top+sign(w[3]),textX:left+16,textY:top};
}
export interface ActorCaption{dx:number;dy:number;text:DialogueText}
function layoutGlyphs(dialogue:DialogueText,style:ScreenTextStyle,left:number,top:number,right:number,bottom:number){
  const glyphs:ScreenTextLayer['glyphs']=[];
  let px=left,py=top;
  for(const t of dialogue.tokens){
    if(t.kind==='format'&&t.raw?.length===2){
      if(t.raw[0]===67)style.ink=t.raw[1];else if(t.raw[0]===77)style.shadow=t.raw[1];
      else throw new Error('Unsupported original screen format byte');
      if(!byte(style.ink)||!byte(style.shadow))throw new Error('Invalid original screen color byte');
      continue;
    }
    if(t.kind==='newline'){px=left;py+=16;if(py>bottom)throw new Error('Original screen text exceeds rectangle');continue;}
    if(t.kind==='text'&&t.value===' '&&!t.raw){px+=8;if(px>right)throw new Error('Original screen text exceeds rectangle');continue;}
    if(t.kind!=='text'||t.raw?.length!==2||!t.raw.every(byte))
      throw new Error('Original screen text uses unsupported glyph/control');
    if(px+16>right||py+15>bottom)throw new Error('Original screen glyph outside rectangle');
    glyphs.push({x:px,y:py,code:(t.raw[0]<<8)|t.raw[1],...style});
    px+=16;
  }
  return glyphs;
}
/** Native map EB19 and independent party ABC1 captions are different
 * draw owners. @12BB5..12BD9 checks 60 candidate byte positions from
 * the XY pointer; a miss skips painting, not the script or actor.
 * @12A36..12A72 reads signed XY and calls 2DF85 directly, without
 * that pre-scan. Both use the sprite-relative origin and raw glyph
 * layout. Decoded script text remains bounded by the CHNA parser. */
export function projectActorCaption(caption:ActorCaption,x:number,y:number,initial:Readonly<ScreenTextStyle>,
  owner:'map'|'independent'='map'){
  const {dx,dy,text}=caption;
  if(![dx,dy].every(n=>Number.isSafeInteger(n)&&n>=-32768&&n<=32767)||
     ![x,y].every(Number.isSafeInteger)||!byte(initial.ink)||!byte(initial.shadow)||
     typeof initial.plain!=='boolean'||text.autoClose||!text.tokens.length)
    throw new Error('Unsupported original actor caption');
  const bytes=text.tokens.reduce((n,t)=>n+(t.raw?.length??(t.kind==='text'&&t.value===' '?1:2)),0);
  if(bytes+2>8192)throw new Error('Original actor caption exceeds decoded text budget');
  // Normal decoded captions have their first $$ at the end of the
  // token stream. The native word compare can start at byte 59.
  if(owner==='map'&&4+bytes>=60)return [];
  const style={...initial},left=x+dx,top=y+dy;
  // Actor captions are clipped by the indexed blitter, not confined
  // to an invented 512px dialogue rectangle.
  const extent=16*(text.tokens.length+1);
  return layoutGlyphs(text,style,left,top,left+extent,top+extent);
}
/** Paint glyph masks directly into the indexed entity pass. Clip at
 * framebuffer edges; no screen-space overlay that follows the camera. */
export function blitActorCaption(pixels:Uint8Array,width:number,height:number,font:ChainFont,glyphs:ScreenTextLayer['glyphs']){
  if(width*height!==pixels.length)throw new Error('Invalid indexed caption buffer');
  const put=(x:number,y:number,c:number)=>{if(x>=0&&x<width&&y>=0&&y<height)pixels[y*width+x]=c;};
  for(const g of glyphs){
    const mask=font.glyph(g.code)!;
    if(!g.plain)for(let y=0;y<15;y++)for(let x=0;x<16;x++)if(mask[y*16+x])put(g.x+x+1,g.y+y+1,g.shadow);
    for(let y=0;y<15;y++)for(let x=0;x<16;x++)if(mask[y*16+x])put(g.x+x,g.y+y,g.ink);
  }
}
/** Draw actual CHAIN.DSK mask pixels with the current VGA colors.
 * The panel fill and one-pixel shadow are an explicit Web preview,
 * not an exact native UI texture/effect reconstruction. */
export function paintScreenText(rgba:Uint8ClampedArray,palette6:Uint8Array,font:ChainFont,layers:readonly ScreenTextLayer[]){
  if(rgba.length!==320*200*4)throw new Error('Invalid screen text framebuffer');
  const palette=expandVgaPalette(palette6);
  const put=(x:number,y:number,r:number,g:number,b:number)=>{
    if(x<0||x>=320||y<0||y>=200)return;
    const p=(y*320+x)*4;rgba[p]=r;rgba[p+1]=g;rgba[p+2]=b;rgba[p+3]=255;
  };
  const pixel=(x:number,y:number,index:number)=>put(x,y,palette[index*3],palette[index*3+1],palette[index*3+2]);
  for(const layer of layers){
    if(layer.panel){
      const {x,y,width,height}=layer.panel;
      for(let j=0;j<height;j++)for(let i=0;i<width;i++){
        const edge=i===0||j===0||i===width-1||j===height-1;
        put(x+i,y+j,edge?165:25,edge?155:30,edge?123:32);
      }
    }
    for(const g of layer.glyphs){
      const mask=font.glyph(g.code)!; // original missing-glyph fallback
      if(!g.plain)for(let y=0;y<15;y++)for(let x=0;x<16;x++)
        if(mask[y*16+x])pixel(g.x+x+1,g.y+y+1,g.shadow);
      for(let y=0;y<15;y++)for(let x=0;x<16;x++)
        if(mask[y*16+x])pixel(g.x+x,g.y+y,g.ink);
    }
  }
  return rgba;
}
