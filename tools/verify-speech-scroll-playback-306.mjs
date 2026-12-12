/** Independent absolute-row/byte-stream check of scrolling glyph poses.
 * Static original resources, not DOS framebuffer capture. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {projectOriginalSpeechBubble,projectOriginalScrollingSpeech,projectOriginalScrollingSpeechPlayback} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
import {OriginalScrollingSpeechReveal} from '../.lsk-check/src/core/graphics/OriginalSpeechPlayback.js';
const [root,out]=process.argv.slice(2);assert(root&&out);
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),hash=b=>createHash('sha256').update(b).digest('hex');
const exe=read('TunTown.EXE'),fingerprint=hash(exe);assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const at=a=>0x19e00+a-0x10000;const byte=(a,h)=>assert.equal(Buffer.from(exe.subarray(at(a),at(a)+h.length/2)).toString('hex'),h,a.toString(16));
byte(0x2e544,'663d2424');byte(0x2e553,'ff0556810000');byte(0x2e574,'e8c9000000');byte(0x2e57f,'b904000000');byte(0x2e5b2,'b904000000');byte(0x2e5e1,'e85b020000');byte(0x2e5f7,'833de975000050');byte(0x2e600,'e282');byte(0x2e631,'83ab8c81000010');
const baseline=JSON.parse(fs.readFileSync(new URL('../docs/validation/speech-scroll-static-278.json',import.meta.url),'utf8'));
const prior=new Map(baseline.witnesses.map(w=>[w.chapter+'/'+w.offset,w]));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));assert.equal(chapters.size,15);
const catalog=new SceneCatalog(read('MAPA.EXE')),font=new ChainFont(read('CHAIN.DSK')),seen=new Map(),opcodes=new Set([0,0x1b,0x1d,0x35,0x4f]);let roots=0;
for(const [chapter,ch] of chapters)for(const offset of new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)))){
 const graph=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);roots++;assert(graph.complete);
 for(const n of graph.nodes){if(!opcodes.has(n.opcode))continue;const k=n.chapter+'/'+n.offset;if(!seen.has(k))seen.set(k,{chapter:n.chapter,i:inspectScript(chapters.get(n.chapter),n.offset,1)[0].value});}
}
const anchor={x:160,y:100,player:true},style={ink:0,shadow:0,plain:true};
const norm=p=>p.text.glyphs.map(g=>[g.x-p.rectangle.x-10,g.y-p.rectangle.y-4,g.code,g.ink,g.shadow]);
// Independent model: retain all decoded glyphs in absolute logical rows.
// A moving view selects visible rows, without shifting mutable row arrays.
function model(ch,i){
 let pos=i.offset+(i.opcode===0x35?10:i.opcode===0x1d?8:6),row=0,bottom=i.lines-1,full=0,spaces=0,ink=0,shadow=0,scrolls=0;
 const data=ch.data,all=[],stages=[];let frames=[];
 const frame=(shift=0)=>all.filter(g=>g.row<=bottom&&(g.row-bottom+i.lines-1)*16-shift+16>0).map(g=>[g.x,(g.row-bottom+i.lines-1)*16-shift,g.code,g.ink,g.shadow]);
 const emit=()=>frames.push({kind:'draw',glyphs:frame()});
 const gate=()=>{const glyphs=frame(),last=frames.at(-1);if(last?.kind!=='draw'||JSON.stringify(last.glyphs)!==JSON.stringify(glyphs))emit();stages.push(frames);frames=[];};
 const next=()=>{
  if(row===bottom){
   if(data[pos]===36&&data[pos+1]===36)return;
   if(scrolls%i.lines===0)gate();
   for(const shift of [4,8,12,16])frames.push({kind:'scroll',shift,glyphs:frame(shift)});
   scrolls++;bottom++;
  }else if(data[pos]===35&&data[pos+1]===35)pos+=2;
  row++;full=spaces=0;
 };
 while(pos<i.dialogue.nextOffset){
  const a=data[pos++];if(a===32){assert(full+Math.floor(spaces/2)<i.width);spaces++;assert(full*16+spaces*8<=i.width*16);continue;}
  const b=data[pos++];if(a===36&&b===36){assert.equal(pos,i.dialogue.nextOffset);gate();return {stages,scrolls,all:all.length};}
  if(a===35&&b===35){next();continue;}
  if(a===67){ink=b;continue;}if(a===77){shadow=b;continue;}
  assert(a>=128&&full+Math.floor(spaces/2)<i.width&&(full+1)*16+spaces*8<=i.width*16);
  all.push({row,x:full*16+spaces*8,code:a*256+b,ink,shadow});full++;
  if(full+Math.floor(spaces/2)===i.width)next();else emit();
 }
 throw Error('missing $$');
}
let singles=0,unsupported=0,drawFrames=0,scrollFrames=0,gates=0,rawGlyphs=0;const witnesses=[];
for(const [key,{chapter,i}] of seen){
 const before=JSON.stringify(i),single=projectOriginalSpeechBubble(i,anchor,style),old=projectOriginalScrollingSpeech(i,anchor,style),w=prior.get(key);
 if(single){singles++;assert(!old&&!w,key);continue;}
 if(!old){unsupported++;assert(!w,key);continue;}
 assert(w,key);const q=projectOriginalScrollingSpeechPlayback(i,anchor,style),expected=model(chapters.get(chapter),i);assert(q,key);
 const actual=q.map(s=>s.map(f=>({kind:f.kind,...(f.shift?{shift:f.shift}:{}),glyphs:norm(f.plan)})));
 assert.deepEqual(actual,expected.stages,key);assert.deepEqual(q.map(s=>s.at(-1).plan),old,key);
 assert.deepEqual(old.map(s=>hash(JSON.stringify(norm(s)))),w.stageHashes,key);
 assert.equal(expected.scrolls,w.scrolls,key);assert.equal(q.length,w.stages,key);
 assert(q.every(s=>s.every(f=>f.plan.text.glyphs.every(g=>font.glyph(g.code,false)))),key);
 const clock=new OriginalScrollingSpeechReveal(q,{timer:120,skipPause:true});
 for(let stage=0;stage<q.length;stage++){
  assert.equal(clock.stage,stage);assert.equal(clock.frame,q[stage][0]);
  let frames=1,ticks=0;
  while(!clock.stageComplete){assert(clock.confirm());if(clock.tick())frames++;assert(++ticks<=q[stage].length*2);}
  assert.equal(frames,q[stage].length);assert.equal(clock.autoContinue,stage===q.length-1);assert(!clock.tick());assert.equal(clock.confirm(),stage<q.length-1);
 }
 const flat=q.flat(),d=flat.filter(f=>f.kind==='draw').length,s=flat.length-d;assert.equal(s,expected.scrolls*4);
 drawFrames+=d;scrollFrames+=s;gates+=q.length;rawGlyphs+=expected.all;
 assert.equal(JSON.stringify(i),before,key);
 witnesses.push({chapter,offset:i.offset,opcode:i.opcode,columns:i.width,lines:i.lines,scrolls:expected.scrolls,gates:q.length,drawFrames:d,scrollFrames:s,rawGlyphs:expected.all,stageGlyphCounts:old.map(p=>p.text.glyphs.length),stageHashes:w.stageHashes,playbackHash:hash(JSON.stringify(actual))});
}
assert.equal(witnesses.length,prior.size);assert.equal(singles,9334);assert.equal(unsupported,190);assert.equal(seen.size,9646);
const report={scope:'Static CHNA bytes and independent absolute-row draw/scroll model; prior stable gate hashes, font coverage and nominal cursor. No DOS pixel/timer comparison.',fingerprint,chapters:chapters.size,roots,decodedPanels:seen.size,singles,unsupported,scrollingPanels:witnesses.length,gates,drawFrames,scrollFrames,scrolls:scrollFrames/4,rawGlyphs,allStableGateHashesMatch278:true,witnesses};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,witnesses:witnesses.slice(0,2)},null,2));
