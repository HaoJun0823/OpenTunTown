import {describe,it,expect} from 'vitest';
import {readDialogue,type DialogueInstruction} from '../src/core/script/ChapterScripts.js';
import {projectOriginalSpeechBubble,projectOriginalScrollingSpeech} from '../src/core/graphics/OriginalSpeechBubble.js';
import type {OriginalSpeechAnchor} from '../src/core/graphics/OriginalSpeechAnchor.js';
const style={ink:0,shadow:0,plain:true};
const make=(opcode=0x1b,width=4,lines=2,flags=0,count=1):DialogueInstruction=>({opcode,offset:0,speaker:opcode===0x35?'screen':opcode===0x1b?'player':'current-entity',width,lines,flags,portraitWords:[],dialogue:readDialogue(Uint8Array.from([...Array(opcode===0x35?10:opcode===0x1d?8:6).fill(0),...Array.from({length:count},()=>[0xa6,0x72]).flat(),36,36]),opcode===0x35?10:opcode===0x1d?8:6,8192,'panel')});
const plan=(a:OriginalSpeechAnchor,i=make())=>projectOriginalSpeechBubble(i,a,style)!;
const tail=(a:OriginalSpeechAnchor,i=make())=>plan(a,i).glyphs.find(g=>[9,21,62,63].includes(g.frameIndex));
describe('Original speech tail and reserved screen margin @1F106/@2E154/@2E92D',()=>{
 it('uses original distinct above/below tail art for lead and NPC',()=>{
  expect(tail({x:100,y:80,player:true,offsetY:-17})).toEqual({frameIndex:9,x:110,y:73});
  expect(tail({x:100,y:80,player:false,offsetY:-17},make(0))).toEqual({frameIndex:63,x:110,y:73});
  expect(tail({x:100,y:120,player:true,offsetY:10})).toEqual({frameIndex:62,x:110,y:115});
  expect(tail({x:100,y:120,player:false,offsetY:-50},make(0x1d))).toEqual({frameIndex:21,x:110,y:115});
 });
 it('compares signed GF drawing offset, not frame height or translated box origin',()=>{
  const a={x:100,y:80,player:true,offsetY:-16};
  expect(tail(a)).toBe(undefined);expect(plan(a).rectangle).toEqual(plan({...a,offsetY:-80}).rectangle);
  expect(tail({...a,offsetY:-17})).toEqual({frameIndex:9,x:110,y:73});
  expect(tail({...a,offsetY:-90})).toEqual({frameIndex:9,x:110,y:73});
 });
 it('uses native lower margin 8 and upper margin 19, including bit15 override',()=>{
  const a={x:160,y:100,player:true,offsetY:-30};
  expect(plan(a,make(0x1b,4,8)).rectangle.y).toBe(64);
  expect(plan({...a,y:220},make(0x1b,4,2)).rectangle.y).toBe(149);
  expect(plan(a,make(0x1b,4,2,0x8000)).rectangle.y).toBe(58);
  expect(tail(a,make(0x1b,4,2,0x8000))).toEqual({frameIndex:62,x:170,y:95});
 });
 it('keeps the raw x+10 tail location rather than shifting it with clamped box',()=>{
  const a={x:300,y:120,player:false,offsetY:-30};
  expect(plan(a,make(0)).rectangle.x).toBe(234);
  expect(tail(a,make(0))).toEqual({frameIndex:21,x:310,y:115});
  expect(tail({...a,x:320},make(0))).toBe(undefined);
 });
 it('preserves unsigned upper selection and near-top clipping without out-of-screen full sprites',()=>{
  const a={x:100,y:5,player:true,offsetY:0};
  expect(tail(a)).toEqual({frameIndex:9,x:110,y:-2});
  expect(plan({...a,y:-1}).rectangle.y).toBe(0);
  expect(tail({...a,y:10},make(0x1b,4,2,0x8000))).toBe(undefined);
  expect(plan({...a,x:60032}).rectangle.x).toBe(0);
 });
 it('omits tails for screen/movie owners and unknown or invalid actor offsets',()=>{
  const a={x:100,y:120,player:false,offsetY:-30};
  expect(tail(a,make(0x35))).toBe(undefined);expect(tail(a,make(0x4f))).toBe(undefined);
  expect(tail({...a,offsetY:undefined})).toBe(undefined);expect(tail({...a,offsetY:NaN})).toBe(undefined);
 });
 it('reuses the corrected frame including tail across every scrolling acknowledgement',()=>{
  const i=make(0x1b,1,2,0,5),a={x:100,y:120,player:true,offsetY:-30},before=structuredClone(i);
  const stages=projectOriginalScrollingSpeech(i,a,style)!;
  expect(stages.length).toBe(3);
  expect(stages.map(s=>s.glyphs.find(g=>g.frameIndex===62))).toEqual(Array.from({length:3},()=>({frameIndex:62,x:110,y:115})));
  expect(stages.map(s=>s.rectangle)).toEqual(Array.from({length:3},()=>({x:92,y:78,width:38,height:39})));
  expect(i).toEqual(before);
 });
});
