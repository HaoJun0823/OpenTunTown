import type {DialogueText,DialogueInstruction} from '../script/ChapterScripts.js';
import type {ChainFont} from './ChainFont.js';
import {expandVgaPalette} from './MapGraphics.js';
import {paintOriginalTextPanel} from './OriginalTextPanel.js';
import type {SpriteArchive} from './SpriteArchive.js';

export interface ScreenTextStyle{ink:number;shadow:number;plain:boolean;outline?:true}
/** DS:8120..8122; bit0 selects the separate outline renderer,
 * bit1 selects ink-only in the non-outline path. */
export function originalScreenTextStyle(ink:number,shadow:number,flags:number):ScreenTextStyle{
  if(![ink,shadow,flags].every(n=>Number.isInteger(n)&&n>=0&&n<=255))
    throw new Error('Invalid original text style bytes');
  return flags&1?{ink,shadow,plain:false,outline:true}:{ink,shadow,plain:!!(flags&2)};
}
export interface ScreenTextLayer{
  opcode:0x5e|0x6c;text:string;
  panel?:{x:number;y:number;width:number;height:number};
  glyphs:({x:number;y:number;code:number;columns?:number;rows?:number}&ScreenTextStyle)[];
}
export interface ScreenTextRequest{
  opcode:0x5e|0x6c;x:number;y:number;width?:number;height?:number;dialogue:DialogueText;
}
const byte=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=255;
const coordinate=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
/** @2100C, @211A0..2121B, @2DF85 and @2DD70..2DD9C.
 * Raw space is 8 pixels, glyph advance 16, ## line advance 16.
 * C/M change the color bytes without consuming screen width.
 * Direct text uses the default 320x200 native limits, including
 * the one-pixel margin for shadow writes. Panel geometry is guarded.
 * Nondefault runtime clipping registers are not reproduced here. */
export function projectScreenText(request:ScreenTextRequest,initial:Readonly<ScreenTextStyle>){
  const {opcode,x,y,width,height,dialogue}=request;
  if(!coordinate(x,65535)||!coordinate(y,65535)||!byte(initial.ink)||!byte(initial.shadow)||typeof initial.plain!=='boolean')
    throw new Error('Invalid original screen text origin/style');
  if(opcode!==0x5e&&opcode!==0x6c)throw new Error('Unsupported original screen text opcode');
  const style={...initial},glyphs:ScreenTextLayer['glyphs']=[];
  let left=x,top=y,right=320,bottom=200,panel:ScreenTextLayer['panel'];
  if(opcode===0x6c){
    if(!coordinate(width!,320)||!coordinate(height!,200)||width!<1||height!<1||
      x+width!>320||y+height!>200)throw new Error('Original screen panel outside framebuffer');
    panel={x,y,width:width!,height:height!};
    // 211ED..21207 changes text origin, not DS:5BFF/5C07.
    left+=8;top+=8;
  }else if(width!==undefined||height!==undefined)throw new Error('Direct glyph text has no panel rectangle');
  const projected=layoutGlyphs(dialogue,style,left,top,right,bottom,true);
  glyphs.push(...projected);
  return {layer:{opcode,text:dialogue.text,...(panel?{panel}:{}),glyphs} as ScreenTextLayer,style};
}
/** 20BF7..20C10 loads unsigned movie anchors, not rectangle origins.
 * 1F125..1F1EC selects the upper box when anchor Y>100 and
 * subtracts 16*lines+10 (plus the original AAC1 offset). The host
 * already uses a bounded zero-offset dialogue projection; admit
 * below-screen non-portrait anchors only when that upper box fits.
 * Actual glyph/panel layout and AAC1 carry remain separate gaps. */
export function validMovieDialogueAnchor(i:DialogueInstruction):boolean{
  const p=i.screenPosition;
  if(i.opcode!==0x4f||!p||!coordinate(p.x,319)||!coordinate(p.y,65535)||
    !Number.isInteger(i.width)||i.width<1||i.width>40||
    !Number.isInteger(i.lines)||i.lines<1||i.lines>12)return false;
  if(p.y<200)return true;
  if(i.portraitWords.length)return false;
  const top=p.y-16*i.lines-10;
  return top>=0&&top+16*i.lines<=200;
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
function layoutGlyphs(dialogue:DialogueText,style:ScreenTextStyle,left:number,top:number,right:number,bottom:number,nativeClip=false){
  const glyphs:ScreenTextLayer['glyphs']=[];
  let px=left,py=top;
  for(const t of dialogue.tokens){
    if(t.kind==='format'&&t.raw?.length===2){
      // 2DD4B tests the unsigned coordinate BEFORE C/M.
      if(nativeClip&&(px>=right||py>=bottom))continue;
      if(t.raw[0]===67)style.ink=t.raw[1];else if(t.raw[0]===77)style.shadow=t.raw[1];
      else throw new Error('Unsupported original screen format byte');
      if(!byte(style.ink)||!byte(style.shadow))throw new Error('Invalid original screen color byte');
      continue;
    }
    if(t.kind==='newline'){px=left;py+=16;continue;}
    if(t.kind==='text'&&t.value===' '&&!t.raw){px+=8;continue;}
    if(t.kind!=='text'||t.raw?.length!==2||!t.raw.every(byte))
      throw new Error('Original screen text uses unsupported glyph/control');
    // 2DDE2..2DE70: min(16,right-x-1), min(15,bottom-y-1).
    // A clipped-to-zero glyph still consumes its sixteen-pixel advance.
    const columns=nativeClip?Math.max(0,Math.min(16,right-px-1)):16,
      rows=nativeClip?Math.max(0,Math.min(15,bottom-py-1)):15;
    if(columns&&rows)glyphs.push({x:px,y:py,code:(t.raw[0]<<8)|t.raw[1],...style,
      ...(columns!==16?{columns}:{}),...(rows!==15?{rows}:{})});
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
/** 2DED6..2DF0E uses per-set-bit ink then three shadow writes.
 * 2DF0F (flag bit1) uses ink only. Share the write order between
 * indexed actor captions, RGBA screen layers and error messages.
 * Host clipping deliberately avoids native offscreen memory writes. */
export function paintOriginalGlyphMask(font:ChainFont,g:ScreenTextLayer['glyphs'][number],put:(x:number,y:number,color:number)=>void){
  const columns=g.columns??16,rows=g.rows??15;
  if(!Number.isInteger(columns)||columns<1||columns>16||!Number.isInteger(rows)||rows<1||rows>15)
    throw new Error('Invalid native glyph extent');
  if(g.outline){
    // 2DE9B..2DED5: both passes use the clipped column count,
    // but advance EDI by a FIXED 0x130 after each row.
    // ESI consumes rows*2 bytes, then rewinds 32; EDI rewinds
    // 16*320 before the fixed sixteen-row second pass.
    // Preserve the resulting linear addresses for direct clipped
    // glyphs, and read only words inside the supplied CHAIN block.
    const words=font.nativeWords(g.code,rows-16,16),stride=304+columns;
    const clipped=columns!==16||rows!==15;
    const at=(offset:number,color:number)=>{
      const pos=g.y*320+g.x+offset;
      if(pos>=0&&pos<64000)put(pos%320,Math.floor(pos/320),color);
    };
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)if(words[16-rows+y]&(0x8000>>>x)){
      const xx=g.x+x,yy=g.y+y,p=y*stride+x;
      if(clipped){
        for(const delta of [-1,319,320,321,-320,-319,-321])at(p+delta,g.shadow);
      }else{
        put(xx-1,yy,g.shadow);
        for(const dy of [1,-1])for(let dx=-1;dx<=1;dx++)put(xx+dx,yy+dy,g.shadow);
      }
    }
    const rewind=rows*stride-5120;
    for(let y=0;y<16;y++)for(let x=0;x<columns;x++)if(words[y]&(0x8000>>>x)){
      if(clipped){const p=rewind+y*stride+x;at(p,g.ink);at(p+1,g.shadow);}
      else{put(g.x+x,g.y+y-1,g.ink);put(g.x+x+1,g.y+y-1,g.shadow);}
    }
    return;
  }
  const mask=font.glyph(g.code)!;
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)if(mask[y*16+x]){
    const xx=g.x+x,yy=g.y+y;put(xx,yy,g.ink);
    if(!g.plain){put(xx+1,yy,g.shadow);put(xx,yy+1,g.shadow);put(xx+1,yy+1,g.shadow);}
  }
}
/** Paint glyph masks directly into the indexed entity pass. Clip at
 * framebuffer edges; no screen-space overlay that follows the camera. */
export function blitActorCaption(pixels:Uint8Array,width:number,height:number,font:ChainFont,glyphs:ScreenTextLayer['glyphs']){
  if(width*height!==pixels.length)throw new Error('Invalid indexed caption buffer');
  const put=(x:number,y:number,c:number)=>{if(x>=0&&x<width&&y>=0&&y<height)pixels[y*width+x]=c;};
  for(const g of glyphs)paintOriginalGlyphMask(font,g,put);
}
/** CHNA6C transforms the actual indexed background before text.
 * Keep palette indices throughout the ordered layer pass. */
export function paintIndexedScreenText(pixels:Uint8Array,palette6:Uint8Array,font:ChainFont,
 layers:readonly ScreenTextLayer[],menu?:SpriteArchive,lookup?:Uint8Array){
  if(pixels.length!==64000)throw new Error('Invalid indexed screen text framebuffer');
  const partial:string[]=[];let borderTiles=0,expectedBorderTiles=0;
  for(const layer of layers){
    if(layer.panel){
      const q=paintOriginalTextPanel(pixels,palette6,layer.panel,menu,lookup);
      borderTiles+=q.borderTiles;expectedBorderTiles+=q.expectedBorderTiles;
      for(const reason of q.partial)if(!partial.includes(reason))partial.push(reason);
    }
    blitActorCaption(pixels,320,200,font,layer.glyphs);
  }
  return {borderTiles,expectedBorderTiles,partial};
}
/** Direct glyph-only RGBA compatibility path. A panel requires the
 * original indexed background, not an invented RGB reverse lookup. */
export function paintScreenText(rgba:Uint8ClampedArray,palette6:Uint8Array,font:ChainFont,layers:readonly ScreenTextLayer[],clip?:{x:number;y:number;width:number;height:number}){
  if(rgba.length!==320*200*4)throw new Error('Invalid screen text framebuffer');
  const palette=expandVgaPalette(palette6);
  const put=(x:number,y:number,r:number,g:number,b:number)=>{
    if(x<0||x>=320||y<0||y>=200||clip&&(x<clip.x||x>=clip.x+clip.width||y<clip.y||y>=clip.y+clip.height))return;
    const p=(y*320+x)*4;rgba[p]=r;rgba[p+1]=g;rgba[p+2]=b;rgba[p+3]=255;
  };
  const pixel=(x:number,y:number,index:number)=>put(x,y,palette[index*3],palette[index*3+1],palette[index*3+2]);
  for(const layer of layers){
    if(layer.panel)throw new Error('Original text panel needs indexed framebuffer');
    for(const g of layer.glyphs)paintOriginalGlyphMask(font,g,pixel);
  }
  return rgba;
}
