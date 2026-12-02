import {describe,it,expect} from 'vitest';
import {readDialogue,type DialogueInstruction} from '../src/core/script/ChapterScripts.js';
import {projectMoviePortrait,projectScreenText,paintScreenText,projectActorCaption,blitActorCaption} from '../src/core/graphics/ScreenText.js';
import {ChainFont} from '../src/core/graphics/ChainFont.js';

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
 it('rejects out-of-bounds panels, overflowing glyphs and dialogue-only controls',()=>{
  expect(()=>projectScreenText({opcode:0x6c,x:300,y:10,width:48,height:48,dialogue:text(0xa4,0x40)},style)).toThrow();
  expect(()=>projectScreenText({opcode:0x5e,x:310,y:9,dialogue:text(0xa4,0x40)},style)).toThrow();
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
 it('does not admit an unowned or malformed portrait operand list',()=>{
   expect(()=>projectMoviePortrait({...i,portraitWords:[1,50]})).toThrow();
   expect(()=>projectMoviePortrait({...i,portraitWords:[0,50,0,0]})).toThrow();
   expect(()=>projectMoviePortrait({...i,portraitWords:[1,65536,0,0]})).toThrow();
 });
});
