import {describe,it,expect} from 'vitest';
import {readDialogue,type DialogueInstruction} from '../src/core/script/ChapterScripts.js';
import {projectMoviePortrait,validMovieDialogueAnchor,projectScreenText,paintScreenText,projectActorCaption,blitActorCaption,originalScreenTextStyle,paintIndexedScreenText} from '../src/core/graphics/ScreenText.js';
import {ChainFont} from '../src/core/graphics/ChainFont.js';
import {SpriteArchive} from '../src/core/graphics/SpriteArchive.js';
import {originalTextPanelBorder,paintOriginalTextPanel} from '../src/core/graphics/OriginalTextPanel.js';
import {planOriginalDrawDiagnostic,paintOriginalDrawDiagnosticText,type OriginalDrawDiagnosticData} from '../src/core/graphics/OriginalDrawDiagnostic.js';

const style={ink:170,shadow:161,plain:true};
const text=(...bytes:number[])=>readDialogue(Uint8Array.from([...bytes,36,36]),0);
describe('Original raw screen glyph projection',()=>{
 it('uses native 8px padding, 8px spaces, 16px glyphs/lines and nonadvancing C/M controls',()=>{
  const q=projectScreenText({opcode:0x6c,x:16,y:10,width:96,height:48,
   dialogue:text(67,15,77,79,0xa4,0x40,32,0xa4,0x40,35,35,0xa4,0x40,67,170,77,161)},style);
  expect(q.layer.panel).toEqual({x:16,y:10,width:96,height:48});
  expect(q.layer.glyphs.map(g=>[g.x,g.y,g.code,g.ink,g.shadow])).toEqual([[24,18,0xa440,15,79],[48,18,0xa440,15,79],[24,34,0xa440,15,79]]);
  expect(q.style).toEqual(style);expect(style.ink).toBe(170);
 });
 it('retains the exact direct screen origin and changed color bytes',()=>{
  const q=projectScreenText({opcode:0x5e,x:7,y:9,dialogue:text(67,23,0xa4,0x40)},style);
  expect(q.layer.panel).toBe(undefined);
  expect(q.layer.glyphs[0]).toEqual({x:7,y:9,code:0xa440,ink:23,shadow:161,plain:true});
  expect(q.style.ink).toBe(23);
 });
 it('rejects out-of-bounds panels and dialogue-only controls but clips direct glyphs',()=>{
  expect(()=>projectScreenText({opcode:0x6c,x:300,y:10,width:48,height:48,dialogue:text(0xa4,0x40)},style)).toThrow();
  expect(projectScreenText({opcode:0x5e,x:310,y:9,dialogue:text(0xa4,0x40)},style).layer.glyphs[0].columns).toBe(9);
  expect(()=>projectScreenText({opcode:0x5e,x:10,y:9,dialogue:text(48,49)},style)).toThrow();
 });
 it('paints actual bitmap bits with VGA color and leaves unrelated pixels untouched',()=>{
  const data=new Uint8Array(34);data.set([1,0,0xa4,0x40,0x80,0x01]);
  const font=new ChainFont(data),palette=new Uint8Array(768);palette[170*3]=63;
  const pixels=new Uint8ClampedArray(320*200*4).fill(11);
  const q=projectScreenText({opcode:0x5e,x:7,y:9,dialogue:text(0xa4,0x40)},style);
  paintScreenText(pixels,palette,font,[q.layer]);
  const at=(x:number,y:number)=>Array.from(pixels.slice((y*320+x)*4,(y*320+x)*4+4));
  expect(at(7,9)).toEqual([255,0,0,255]);expect(at(22,9)).toEqual([255,0,0,255]);
  expect(at(8,9)).toEqual([11,11,11,11]);expect(at(6,9)).toEqual([11,11,11,11]);
 });
});

describe('Native map actor caption projection',()=>{
 it('uses signed sprite-relative offsets, original glyph positions and clipping',()=>{
  const caption={dx:-12,dy:3,text:text(0xa4,0x40,32,0xa4,0x40)};
  const glyphs=projectActorCaption(caption,5,9,style);
  expect(glyphs.map(g=>[g.x,g.y,g.code])).toEqual([[-7,12,0xa440],[17,12,0xa440]]);
  const fontData=new Uint8Array(34);fontData.set([1,0,0xa4,0x40,0x80,0x01]);
  const font=new ChainFont(fontData),pixels=new Uint8Array(320*200).fill(1);
  blitActorCaption(pixels,320,200,font,glyphs);
  expect(pixels[12*320+8]).toBe(170);expect(pixels[12*320+17]).toBe(170);
  expect(pixels[12*320+32]).toBe(170);expect(pixels[12*320]).toBe(1);
 });
 it('skips map captions outside the native 60 candidate positions without rejecting the script',()=>{
  const c={dx:0,dy:0,text:text(...Array(28).fill([0xa4,0x40]).flat())};
  expect(projectActorCaption(c,0,0,style)).toEqual([]);
  // At 59 the two-byte comparison can read the final byte at 60.
  const edge={dx:0,dy:0,text:text(...Array(27).fill([0xa4,0x40]).flat(),32)};
  expect(projectActorCaption(edge,0,0,style).length).toBe(27);
  expect(projectActorCaption({...edge,text:text(...Array(27).fill([0xa4,0x40]).flat(),32,32)},0,0,style)).toEqual([]);
 });
 it('uses the independent ABC1 draw without the EB19 guard and keeps long captions clipped',()=>{
  const c={dx:-48,dy:-42,text:text(...Array(35).fill([0xa4,0x40]).flat())};
  const glyphs=projectActorCaption(c,0,0,style,'independent');
  expect(glyphs.length).toBe(35);
  expect(glyphs.at(-1)?.x).toBe(-48+34*16);
 });
 it('still rejects unsupported drawable controls and empty captions',()=>{
  expect(()=>projectActorCaption({dx:0,dy:0,text:text(48,49)},0,0,style)).toThrow();
  expect(()=>projectActorCaption({dx:0,dy:0,text:text()},0,0,style)).toThrow();
 });
});

describe('Native movie portrait box projection',()=>{
 const i:DialogueInstruction={opcode:0x4f,offset:0,speaker:'screen',screenPosition:{x:1,y:124},
   width:6,lines:3,flags:2,portraitWords:[1,50,65525,1],dialogue:text(0xa4,0x40)};
 it('applies the extra FA cell, upper dialogue branch and signed offset with clipping left to the raster',()=>{
   expect(projectMoviePortrait(i)).toEqual({spriteId:1,frameIndex:50,flipX:false,x:-11,y:67,textX:16,textY:66});
 });
 it('uses the original mirror bit and forced-above flag without replacing the resource ID',()=>{
   const q=projectMoviePortrait({...i,screenPosition:{x:100,y:40},width:3,lines:1,flags:0x8000,
     portraitWords:[9,0x8032,2,0xfffe]});
   expect(q).toEqual({spriteId:9,frameIndex:50,flipX:true,x:80,y:12,textX:94,textY:14});
 });
 it('admits the original lower movie anchor only for a bounded upper dialogue box',()=>{
   const q={...i,screenPosition:{x:256,y:210},width:5,lines:2,flags:0,portraitWords:[]};
   expect(validMovieDialogueAnchor(q)).toBe(true);
   expect(validMovieDialogueAnchor({...q,screenPosition:{x:256,y:211}})).toBe(false);
   expect(validMovieDialogueAnchor({...q,screenPosition:{x:320,y:210}})).toBe(false);
   expect(validMovieDialogueAnchor({...q,portraitWords:[1,50,0,0]})).toBe(false);
   expect(validMovieDialogueAnchor({...q,lines:0})).toBe(false);
   expect(validMovieDialogueAnchor({...q,screenPosition:{x:256,y:199}})).toBe(true);
 });
 it('does not admit an unowned or malformed portrait operand list',()=>{
   expect(()=>projectMoviePortrait({...i,portraitWords:[1,50]})).toThrow();
   expect(()=>projectMoviePortrait({...i,portraitWords:[0,50,0,0]})).toThrow();
   expect(()=>projectMoviePortrait({...i,portraitWords:[1,65536,0,0]})).toThrow();
 });
});

describe('Direct raw renderer / diagnostic message contract',()=>{
 it('does not interpret direct glyph pairs as panel page, choice or variable commands',()=>{
   const bytes=Uint8Array.from([67,15,37,37,38,38,48,49,48,65,1,2,35,35,32,0xa4,0x40,36,36,42,42]);
   const t=readDialogue(bytes,0,8192,'direct');
   expect(t.nextOffset).toBe(19);expect(t.autoClose).toBe(false);
   expect(t.tokens.map(t=>t.kind)).toEqual(['format','text','text','text','text','text','newline','text','text']);
   const q=projectScreenText({opcode:0x5e,x:0,y:0,dialogue:t},style);
   expect(q.layer.glyphs.map(g=>[g.x,g.y,g.code])).toEqual([[0,0,0x2525],[16,0,0x2626],[32,0,0x3031],[48,0,0x3041],[64,0,0x0102],[8,16,0xa440]]);
   expect(q.style.ink).toBe(15);
   expect(readDialogue(bytes,0).autoClose).toBe(true);
   expect(()=>readDialogue(Uint8Array.from([1,2,36,36]),0,2,'direct')).toThrow();
 });
 const data:OriginalDrawDiagnosticData={debugByte:1,messages:{0x21541:text(0xa4,0x40),0x215e6:text(0xa4,0x40)},startupStyle:{ink:15,shadow:9,flags:0}};
 it('uses exact suppression equality, debug bit0, and the actual wait register contract',()=>{
   expect(planOriginalDrawDiagnostic(data,0x21541)).toEqual({entry:0x21541,message:'一',enabled:true,requiresInput:true,origin:{x:68,y:100},inputRegister:0x63f7,resetValue:0,acceptedValue:1});
   expect(planOriginalDrawDiagnostic(data,0x21541,1).enabled).toBe(false);
   expect(planOriginalDrawDiagnostic(data,0x21541,2).enabled).toBe(true);
   expect(planOriginalDrawDiagnostic({...data,debugByte:2},0x21541).enabled).toBe(false);
   expect(planOriginalDrawDiagnostic({...data,debugByte:3},0x21541).enabled).toBe(true);
 });
 it('preserves native per-bit shadow order and ink-only flag in the isolated diagnostic raster',()=>{
   const f=new Uint8Array(34);f.set([1,0,0xa4,0x40,0xc0,0,0x80,0]);
   const font=new ChainFont(f),pixels=new Uint8Array(64000).fill(99);
   const at=(x:number,y:number)=>pixels[y*320+x];
   expect(paintOriginalDrawDiagnosticText(pixels,font,data,0x21541,1).enabled).toBe(false);
   expect(pixels.every(x=>x===99)).toBe(true);
   paintOriginalDrawDiagnosticText(pixels,font,data,0x21541);
   expect([at(68,100),at(69,100),at(70,100)]).toEqual([15,15,9]);
   expect([at(68,101),at(69,101),at(70,101)]).toEqual([15,9,9]);
   expect([at(68,102),at(69,102),at(70,102)]).toEqual([9,9,99]);
   pixels.fill(99);paintOriginalDrawDiagnosticText(pixels,font,data,0x21541,0,{ink:15,shadow:9,flags:2});
   expect([at(68,100),at(69,100),at(70,100),at(68,101),at(69,101)]).toEqual([15,15,99,15,99]);
   pixels.fill(99);paintOriginalDrawDiagnosticText(pixels,font,data,0x21541,0,{ink:15,shadow:9,flags:1});
   expect([at(68,99),at(69,99),at(68,100),at(67,100)]).toEqual([15,9,15,9]);
 });
});

describe('Native ordinary glyph shadow write order',()=>{
 it('decodes the actual bit1 ink-only style instead of treating bit0 outline as plain',()=>{
   expect(originalScreenTextStyle(170,161,0)).toEqual({ink:170,shadow:161,plain:false});
   expect(originalScreenTextStyle(170,161,2)).toEqual({ink:170,shadow:161,plain:true});
   expect(originalScreenTextStyle(170,161,1)).toEqual({ink:170,shadow:161,plain:false,outline:true});
   expect(originalScreenTextStyle(170,161,3)).toEqual({ink:170,shadow:161,plain:false,outline:true});
   expect(()=>originalScreenTextStyle(256,0,0)).toThrow('style');
 });
 it('matches ink/right/below/diagonal writes in the ordinary indexed caption and RGBA screen layer',()=>{
   const data=new Uint8Array(34);data.set([1,0,0xa4,0x40,0xc0,0,0x80,0]);
   const font=new ChainFont(data),s=originalScreenTextStyle(15,9,0);
   const indexed=new Uint8Array(64000).fill(99),palette=new Uint8Array(768);
   palette[45]=63;palette[9*3+1]=63;
   const rgba=new Uint8ClampedArray(320*200*4).fill(11),q=projectScreenText({opcode:0x5e,x:68,y:100,dialogue:text(0xa4,0x40)},s);
   const glyphs=projectActorCaption({dx:0,dy:0,text:text(0xa4,0x40)},68,100,s);
   blitActorCaption(indexed,320,200,font,glyphs);
   paintScreenText(rgba,palette,font,[q.layer]);
   const expected=[15,15,9,15,9,9,9,9,99];
   expect(Array.from({length:9},(_,i)=>indexed[(100+Math.floor(i/3))*320+68+i%3])).toEqual(expected);
   expect(Array.from({length:9},(_,i)=>Array.from(rgba.slice(((100+Math.floor(i/3))*320+68+i%3)*4,((100+Math.floor(i/3))*320+68+i%3)*4+4)))).toEqual(expected.map(n=>n===15?[255,0,0,255]:n===9?[0,255,0,255]:[11,11,11,11]));
 });
 it('clips the extra shadow writes on the last row and right edge instead of wrapping',()=>{
   const data=new Uint8Array(34);data.set([1,0,0xa4,0x40,0xc0,0]);
   const p=new Uint8Array(4*4).fill(99);
   const glyphs=projectActorCaption({dx:0,dy:0,text:text(0xa4,0x40)},3,3,originalScreenTextStyle(15,9,0));
   blitActorCaption(p,4,4,new ChainFont(data),glyphs);
   expect([...p]).toEqual([...Array(15).fill(99),15]);
 });
});

describe('Native bounded glyph limits and outline pass',()=>{
 it('retains the native one-pixel margin, and ignores offscreen format words without losing text advance',()=>{
   const q=projectScreenText({opcode:0x5e,x:318,y:198,dialogue:text(0xa4,0x40,67,15,35,35,77,9)},style);
   expect(q.layer.glyphs).toEqual([{x:318,y:198,code:0xa440,...style,columns:1,rows:1}]);
   expect(q.style).toEqual(style);
   const f=new Uint8Array(34).fill(255);f.set([1,0,0xa4,0x40]);
   const pixels=new Uint8Array(64000).fill(99);
   blitActorCaption(pixels,320,200,new ChainFont(f),q.layer.glyphs);
   expect(pixels.filter(v=>v===170).length).toBe(1);
   expect(pixels[198*320+318]).toBe(170);
   expect(projectScreenText({opcode:0x5e,x:319,y:199,dialogue:text(67,15,0xa4,0x40)},style).style.ink).toBe(15);
   expect(projectScreenText({opcode:0x5e,x:320,y:199,dialogue:text(67,15,0xa4,0x40)},style).style.ink).toBe(170);
 });
 it('uses framebuffer limits rather than inventing a text clip rectangle from 6C panel bounds',()=>{
   const q=projectScreenText({opcode:0x6c,x:16,y:10,width:8,height:8,dialogue:text(0xa4,0x40)},style);
   expect(q.layer.glyphs[0]).toEqual({x:24,y:18,code:0xa440,...style});
 });
 it('reads the prior raw WORD for the outline fill pass, including the code-table boundary at glyph zero',()=>{
   const f=new Uint8Array(66);f.set([2,0,0xa4,0x40,0xa4,0x41]);
   f.set([0x40,0],6+28);f.set([0x80,0],6+30);
   const font=new ChainFont(f);
   expect(Array.from(font.nativeWords(0xa440,-1,1))).toEqual([0xa441]);
   expect(Array.from(font.nativeWords(0xa441,-1,2))).toEqual([0x4000,0x8000]);
   const q=projectScreenText({opcode:0x5e,x:8,y:8,dialogue:text(0xa4,0x41)},originalScreenTextStyle(15,9,1));
   const pixels=new Uint8Array(64000).fill(99);
   blitActorCaption(pixels,320,200,font,q.layer.glyphs);
   const at=(x:number,y:number)=>pixels[y*320+x];
   expect([at(7,7),at(8,7),at(9,7),at(10,7),at(7,8),at(8,8),at(9,8),at(8,9)]).toEqual([9,9,15,9,9,15,9,9]);
   const clipped=projectScreenText({opcode:0x5e,x:310,y:8,dialogue:text(0xa4,0x41)},originalScreenTextStyle(15,9,1));
   pixels.fill(99);
   blitActorCaption(pixels,320,200,font,clipped.layer.glyphs);
   const origin=8*320+310,stride=313,ref=new Uint8Array(64000).fill(99);
   for(const d of [-1,319,320,321,-320,-319,-321])ref[origin+d]=9;
   const rewind=origin+15*stride-5120;
   ref[rewind+1]=15;ref[rewind+2]=9;
   ref[rewind+stride]=15;ref[rewind+stride+1]=9;
   expect(pixels).toEqual(ref);
   // A short synthetic font cannot supply 15 preceding words.
   const tooShort=projectScreenText({opcode:0x5e,x:318,y:198,dialogue:text(0xa4,0x40)},originalScreenTextStyle(15,9,1));
   expect(()=>blitActorCaption(pixels,320,200,font,tooShort.layer.glyphs)).toThrow('outside supplied font');
 });
});
describe('Original indexed 6C panel',()=>{
 it('uses the native floor-divided border order and omits frames on small panels',()=>{
   expect(originalTextPanelBorder({x:10,y:20,width:31,height:33})).toEqual([
    {frameIndex:296,x:10,y:20},{frameIndex:297,x:18,y:20},{frameIndex:298,x:26,y:20},
    {frameIndex:300,x:26,y:28},{frameIndex:300,x:26,y:36},{frameIndex:303,x:26,y:44},
    {frameIndex:299,x:10,y:28},{frameIndex:299,x:10,y:36},{frameIndex:301,x:10,y:44},{frameIndex:302,x:18,y:44}
   ]);
   expect(originalTextPanelBorder({x:0,y:0,width:23,height:30})).toEqual([]);
 });
 it('transforms actual palette indices, including duplicate RGB and byte-level luminance rounding',()=>{
   const pixels=new Uint8Array(64000).fill(1),pal=new Uint8Array(768);
   pal.set([63,63,63],3);pal.set([63,63,63],6);pal.set([0,31,2],9);
   pixels.set([1,2,3,0],0);
   const q=paintOriginalTextPanel(pixels,pal,{x:0,y:0,width:4,height:1});
   expect(Array.from(pixels.slice(0,5))).toEqual([120,120,125,127,1]);
   expect(q).toEqual({borderTiles:0,expectedBorderTiles:0,partial:[]});
   const b=paintOriginalTextPanel(pixels,pal,{x:20,y:20,width:24,height:24});
   expect(b.expectedBorderTiles).toBe(8);expect(b.borderTiles).toBe(0);expect(b.partial.length).toBe(1);
 });
 it('draws the supplied original-bank frame indices after fill and before glyphs',()=>{
   // Synthetic archive: real directory geometry, not claimed original pixels.
   const n=304,start=(n+1)*4,end=start+n*68,b=new Uint8Array(end+4),v=new DataView(b.buffer);
   for(let i=0;i<n;i++){const o=start+i*68;v.setUint32(i*4,o,true);v.setUint16(o,8,true);v.setUint16(o+2,8,true);b.fill(i&255,o+4,o+68);}
   v.setUint32(n*4,end,true);v.setUint32(end,0xffffffff,true);
   const f=new Uint8Array(34);f.set([1,0,0xa4,0x40,128,0]);
   const pixels=new Uint8Array(64000).fill(1),pal=new Uint8Array(768),font=new ChainFont(f);
   const q=projectScreenText({opcode:0x6c,x:10,y:10,width:24,height:24,dialogue:text(0xa4,0x40)},style);
   const r=paintIndexedScreenText(pixels,pal,font,[q.layer],new SpriteArchive(b));
   expect(r).toEqual({borderTiles:8,expectedBorderTiles:8,partial:[]});
   const at=(x:number,y:number)=>pixels[y*320+x];
   expect([at(10,10),at(18,10),at(26,10),at(10,18),at(26,18),at(10,26),at(18,26),at(26,26)]).toEqual([40,41,42,43,44,45,46,47]);
   expect(at(18,18)).toBe(170);expect(at(19,18)).toBe(127);expect(at(9,10)).toBe(1);
   expect(()=>paintScreenText(new Uint8ClampedArray(256000),pal,font,[q.layer])).toThrow('indexed framebuffer');
 });
});

it('clips moving glyph masks to a speech interior without modifying adjacent pixels',()=>{
 const data=new Uint8Array(34).fill(255);data.set([1,0,0xa4,0x40]);
 const font=new ChainFont(data),pal=new Uint8Array(768);pal[170*3]=63;
 const pixels=new Uint8ClampedArray(320*200*4).fill(11),q=projectScreenText({opcode:0x5e,x:7,y:5,dialogue:text(0xa4,0x40)},style);
 paintScreenText(pixels,pal,font,[q.layer],{x:7,y:9,width:16,height:16});
 const at=(x:number,y:number)=>Array.from(pixels.slice((y*320+x)*4,(y*320+x)*4+4));
 expect(at(7,8)).toEqual([11,11,11,11]);expect(at(7,9)).toEqual([255,0,0,255]);expect(at(22,19)).toEqual([255,0,0,255]);expect(at(22,20)).toEqual([11,11,11,11]);expect(at(23,9)).toEqual([11,11,11,11]);
});
