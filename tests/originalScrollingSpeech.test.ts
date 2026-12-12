import {describe,it,expect} from 'vitest';
import {readDialogue,type DialogueInstruction} from '../src/core/script/ChapterScripts.js';
import {projectOriginalScrollingSpeech,projectOriginalSpeechBubble,projectOriginalScrollingSpeechPlayback} from '../src/core/graphics/OriginalSpeechBubble.js';
import {OriginalScrollingSpeechReveal} from '../src/core/graphics/OriginalSpeechPlayback.js';
const a=[0xa6,0x72],b=[0xa6,0x6e],c=[0xa7,0x41],d=[0xa7,0x42],e=[0xa7,0x43],f=[0xa7,0x44],nl=[35,35];
const anchor={x:100,y:50,player:false},style={ink:1,shadow:2,plain:true};
const make=(raw:number[],width=1,lines=2,close=false):DialogueInstruction=>({opcode:0,offset:0,speaker:'current-entity',width,lines,flags:0,portraitWords:[],dialogue:readDialogue(Uint8Array.from([...Array(6).fill(0),...raw,36,36,...(close?[42,42]:[])]),6,8192,'panel')});
const plans=(i:DialogueInstruction)=>projectOriginalScrollingSpeech(i,anchor,style);
const glyphs=(i:DialogueInstruction)=>plans(i)?.map(p=>p.text.glyphs.map(g=>[g.code,g.x-p.rectangle.x-10,g.y-p.rectangle.y-4,g.ink,g.shadow]));
const codes=(i:DialogueInstruction)=>glyphs(i)?.map(p=>p.map(g=>g[0]));
const word=(g:number[])=>g[0]*256+g[1];
describe('original scrolling speech stable boundaries @2E541..2E63D',()=>{
 it('waits before first overflow and then after one full window of scrolls',()=>{
  const i=make([...a,...b,...c,...d,...e,...f]);
  expect(codes(i)).toEqual([[word(a),word(b)],[word(c),word(d)],[word(e),word(f)]]);
  expect(glyphs(i)?.map(p=>p.map(g=>g.slice(1,3)))).toEqual([[[0,0],[0,16]],[[0,0],[0,16]],[[0,0],[0,16]]]);
  expect(projectOriginalSpeechBubble(i,anchor,style)).toBe(undefined);
 });
 it('keeps the retained row after a partial group of scrolls',()=>{
  expect(codes(make([...a,...b,...c]))).toEqual([[word(a),word(b)],[word(b),word(c)]]);
 });
 it('does not scroll when the final full row is immediately followed by $$',()=>{
  const i=make([...a,...b]);expect(plans(i)).toBe(undefined);expect(projectOriginalSpeechBubble(i,anchor,style)?.text.glyphs.length).toBe(2);
 });
 it('absorbs adjacent ## only on ordinary row advance, not on scroll',()=>{
  expect(codes(make([...a,...nl,...b,...nl,...c]))).toEqual([[word(a),word(b)],[word(c)]]);
  expect(glyphs(make([...a,...nl,...b,...nl,...c]))?.[1][0].slice(1,3)).toEqual([0,16]);
 });
 it('preserves old glyph ink and shadow while later controls alter new glyphs',()=>{
  const i=make([...a,...b,67,7,77,9,...c]);const before=structuredClone(i);
  expect(glyphs(i)).toEqual([[[word(a),0,0,1,2],[word(b),0,16,1,2]],[[word(b),0,0,1,2],[word(c),0,16,7,9]]]);
  expect(i).toEqual(before);expect(style).toEqual({ink:1,shadow:2,plain:true});
 });
 it('one-row panels wait for every real scroll and reset half spaces',()=>{
  const i=make([32,...a,...nl,32,...b,...nl,32,...c],2,1);
  expect(glyphs(i)).toEqual([[[word(a),8,0,1,2]],[[word(b),8,0,1,2]],[[word(c),8,0,1,2]]]);
 });
 it('rejects unsafe widths, unreviewed controls, ambiguous raw spans and auto-close',()=>{
  for(const i of [make([...a,...b,...c],1,2,true),make([...a,...b,37,37,...c]),make([...a,...b,38,38,...c]),make([...a,...b,1,...c]),make([...a,...b,32,32,...c],1,2),{...make([...a,...b,...c]),portraitWords:[1,2,3,4]}, {...make([...a,...b,...c]),opcode:0x4f}])expect(plans(i)).toBe(undefined);
 });
});

const playback=(i:DialogueInstruction)=>projectOriginalScrollingSpeechPlayback(i,anchor,style)!;
describe('scrolling playback and independent host acknowledgement',()=>{
 it('keeps exact legacy gates and produces four clipped movement poses per row',()=>{
  const i=make([...a,...b,...c,...d,...e],2,2),before=structuredClone(i),q=playback(i);
  expect(q.length).toBe(2);expect(q.map(s=>s.at(-1)!.plan)).toEqual(plans(i));
  expect(q[0].map(f=>f.plan.text.glyphs.length)).toEqual([1,3,4]);
  expect(q[1].filter(f=>f.kind==='scroll').map(f=>f.shift)).toEqual([4,8,12,16]);
  const top=q[1][0].plan.rectangle.y+4;
  expect(q[1].slice(0,4).map(f=>f.plan.text.glyphs.map(g=>g.y-top))).toEqual([[-4,-4,12,12],[-8,-8,8,8],[-12,-12,4,4],[0,0]]);
  expect(q[1].at(-1)!.plan.text.glyphs.map(g=>g.code)).toEqual([word(c),word(d),word(e)]);
  expect(i).toEqual(before);
 });
 it('ordinary confirmation completes one window before the next scroll and never acknowledges mid-scroll',()=>{
  const r=new OriginalScrollingSpeechReveal(playback(make([...a,...b,...c,...d,...e],2,2)));
  expect(r.stage).toBe(0);expect(r.stageComplete).toBe(false);expect(r.confirm()).toBe(true);expect(r.stageComplete).toBe(true);
  expect(r.confirm()).toBe(true);expect(r.stage).toBe(1);expect(r.frame.shift).toBe(4);expect(r.stageComplete).toBe(false);
  expect(r.tick()).toBe(true);expect(r.frame.shift).toBe(8);expect(r.confirm()).toBe(true);expect(r.stageComplete).toBe(true);expect(r.confirm()).toBe(false);
 });
 it('uses explicit draw cadence, but scrolls one substep per nominal tick; skipPause only at final gate',()=>{
  const r=new OriginalScrollingSpeechReveal(playback(make([...a,...b,...c,...d,...e],2,2)),{timer:120,skipPause:true});
  expect(r.confirm()).toBe(true);expect(r.frame.plan.text.glyphs.length).toBe(1);expect(r.tick()).toBe(false);expect(r.tick()).toBe(true);
  expect(r.tick()).toBe(false);expect(r.tick()).toBe(true);expect(r.stageComplete).toBe(true);expect(r.autoContinue).toBe(false);
  expect(r.confirm()).toBe(true);expect(r.frame.shift).toBe(4);
  for(const shift of [8,12,16]){expect(r.confirm()).toBe(true);expect(r.tick()).toBe(true);expect(r.frame.shift).toBe(shift);}
  expect(r.autoContinue).toBe(false);expect(r.tick()).toBe(true);expect(r.stageComplete).toBe(true);expect(r.autoContinue).toBe(true);expect(r.confirm()).toBe(false);
 });
 it('instant mode preserves each intermediate gate and never rewinds the current window',()=>{
  const r=new OriginalScrollingSpeechReveal(playback(make([...a,...b,...c,...d,...e,...f])),{timer:65535});
  expect(r.stage).toBe(0);expect(r.tick(true)).toBe(false);expect(r.confirm()).toBe(true);expect(r.stage).toBe(1);
  expect(r.tick(true)).toBe(true);expect(r.stageComplete).toBe(true);expect(r.tick()).toBe(false);expect(r.stage).toBe(1);
  expect(r.confirm()).toBe(true);expect(r.stage).toBe(2);expect(r.tick(true)).toBe(true);expect(r.confirm()).toBe(false);
 });
 it('keeps legacy eligibility, rejecting ambiguous streams and nonoverflowing pages',()=>{
  for(const i of [make([...a,...b]),make([...a,...b,...c],1,2,true),make([...a,...b,37,37,...c]),make([...a,...b,1,...c]),make([...a,...b,32,32,...c],1,2),{...make([...a,...b,...c]),portraitWords:[1,2,3,4]}])expect(playback(i)).toBe(undefined);
 });
});
