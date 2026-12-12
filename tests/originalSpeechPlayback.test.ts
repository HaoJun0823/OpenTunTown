import {describe,it,expect} from 'vitest';
import {readDialogue,type DialogueInstruction} from '../src/core/script/ChapterScripts.js';
import {projectOriginalSpeechBubble} from '../src/core/graphics/OriginalSpeechBubble.js';
import {originalSpeechRevealSteps,OriginalSpeechReveal} from '../src/core/graphics/OriginalSpeechPlayback.js';
const glyph=[0xa6,0x72],style={ink:0,shadow:0,plain:true},anchor={x:160,y:80,player:true,offsetY:-30};
function make(bytes:number[],width=4,lines=3,opcode=0x1b):DialogueInstruction{
 const header=opcode===0x35?10:opcode===0x1d?8:6;
 return {opcode,offset:0,speaker:'player',width,lines,flags:0,portraitWords:[],dialogue:readDialogue(Uint8Array.from([...Array(header).fill(0),...bytes,36,36]),header,8192,'panel')};
}
function steps(i:DialogueInstruction){return originalSpeechRevealSteps(i,projectOriginalSpeechBubble(i,anchor,style)!);}
describe('Original single-page reveal @2E443–2E484',()=>{
 it('draws before waiting and skips the delay at a full-column wrap',()=>{
  expect(steps(make([...glyph,...glyph,...glyph,...glyph,...glyph],2))).toEqual([1,3,5]);
  expect(steps(make([...glyph,...glyph,...glyph],1))).toEqual([3]);
 });
 it('space and C/M do not generate waits; half count persists between glyphs',()=>{
  expect(steps(make([32,...glyph,67,3,32,...glyph,77,8,...glyph],3))).toEqual([1,3]);
 });
 it('absorbs one adjacent ## after wrap and keeps later row glyphs ordered',()=>{
  expect(steps(make([...glyph,...glyph,35,35,...glyph,35,35,35,35,...glyph],2))).toEqual([1,3,4]);
 });
 it('guards unknown skipped bytes, autoClose, portraits, movie and mismatching plans',()=>{
  const i=make([...glyph,...glyph]),p=projectOriginalSpeechBubble(i,anchor,style)!;
  expect(steps({...i,dialogue:{...i.dialogue,nextOffset:i.dialogue.nextOffset+1}})).toBe(undefined);
  expect(originalSpeechRevealSteps({...i,dialogue:{...i.dialogue,autoClose:true}},p)).toBe(undefined);
  expect(originalSpeechRevealSteps({...i,portraitWords:[1,2]},p)).toBe(undefined);
  expect(originalSpeechRevealSteps({...i,opcode:0x4f},p)).toBe(undefined);
  expect(originalSpeechRevealSteps(i,{...p,text:{...p.text,glyphs:p.text.glyphs.slice(1)}})).toBe(undefined);
 });
 it('empty and one-group pages are immediately complete',()=>{
  expect(steps(make([]))).toEqual([]);expect(new OriginalSpeechReveal([]).complete).toBe(true);
  const r=new OriginalSpeechReveal([3]);expect(r.visible).toBe(3);expect(r.advance()).toBe(false);
 });
 it('ticks preserve the source plan and strictly increase visible prefixes',()=>{
  const i=make([...glyph,...glyph,...glyph,...glyph,...glyph],2),p=projectOriginalSpeechBubble(i,anchor,style)!,before=structuredClone({i,p});
  const r=new OriginalSpeechReveal(originalSpeechRevealSteps(i,p)!);
  expect(r.visible).toBe(1);expect(r.advance()).toBe(true);expect(r.visible).toBe(3);expect(r.complete).toBe(false);
  expect(r.advance()).toBe(true);expect(r.visible).toBe(5);expect(r.complete).toBe(true);expect(r.advance()).toBe(false);
  expect({i,p}).toEqual(before);
 });
 it('fast reveal is consumed once and never rewinds on subsequent ticks',()=>{
  const r=new OriginalSpeechReveal([1,3,5]);expect(r.advance(true)).toBe(true);expect(r.visible).toBe(5);expect(r.advance(true)).toBe(false);expect(r.advance()).toBe(false);
 });
 it('uses a separate nominal timer cadence and consumes premature confirms',()=>{
  const r=new OriginalSpeechReveal([1,3,5],{timer:120});
  expect(r.ticksPerGroup).toBe(2);expect(r.visible).toBe(1);
  expect(r.confirm()).toBe(true);expect(r.visible).toBe(1);
  expect(r.tick()).toBe(false);expect(r.confirm()).toBe(true);
  expect(r.tick()).toBe(true);expect(r.visible).toBe(3);
  expect(r.tick()).toBe(false);expect(r.tick()).toBe(true);
  expect(r.complete).toBe(true);expect(r.confirm()).toBe(false);
 });
 it('skip-pause becomes eligible only after drawing completes; fast reveal stays explicit',()=>{
  const r=new OriginalSpeechReveal([1,2,3],{timer:60,skipPause:true});
  expect(r.autoContinue).toBe(false);expect(r.confirm()).toBe(true);
  expect(r.tick()).toBe(true);expect(r.autoContinue).toBe(false);
  expect(r.tick()).toBe(true);expect(r.autoContinue).toBe(true);
  expect(r.tick()).toBe(false);expect(r.confirm()).toBe(false);
  const f=new OriginalSpeechReveal([1,2,3],{timer:65535});
  expect(f.tick(true)).toBe(true);expect(f.complete).toBe(true);expect(f.autoContinue).toBe(false);
 });
 it('ordinary confirmation still reveals immediately without consuming the script',()=>{
  const r=new OriginalSpeechReveal([1,3,5]);expect(r.confirm()).toBe(true);
  expect(r.visible).toBe(5);expect(r.confirm()).toBe(false);expect(r.autoContinue).toBe(false);
 });
});
