/** Real CHNA static audit, not a DOS run. Raw bytes determine draw/wait
 * boundaries independently of the production decoded-token helper. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {projectOriginalSpeechBubble,projectOriginalScrollingSpeech} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
import {originalSpeechRevealSteps,OriginalSpeechReveal} from '../.lsk-check/src/core/graphics/OriginalSpeechPlayback.js';
const [root,out]=process.argv.slice(2);if(!root||!out)throw Error('Original directory and report required');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),hash=b=>createHash('sha256').update(b).digest('hex');
const exe=read('TunTown.EXE'),fingerprint=hash(exe);assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const ranges=[[0x2e286,0x2e2c0],[0x2e2c0,0x2e2f1],[0x2e312,0x2e391],[0x2e443,0x2e4ed],[0x2e642,0x2e748]].map(([a,b])=>({start:a.toString(16),endExclusive:b.toString(16),sha256:hash(exe.subarray(0x19e00+a-0x10000,0x19e00+b-0x10000))}));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));assert.equal(chapters.size,15);
const catalog=new SceneCatalog(read('MAPA.EXE')),font=new ChainFont(read('CHAIN.DSK')),seen=new Map(),opcodes=new Set([0,0x1b,0x1d,0x35,0x4f]);let roots=0,incompleteRoots=0;
for(const [chapter,ch] of chapters)for(const offset of new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)))){
 const g=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);roots++;if(!g.complete)incompleteRoots++;
 for(const n of g.nodes){if(!opcodes.has(n.opcode))continue;const k=n.chapter+'/'+n.offset;if(!seen.has(k))seen.set(k,{chapter:n.chapter,i:inspectScript(chapters.get(n.chapter),n.offset,1)[0].value});}
}
const anchor={x:160,y:100,player:true,offsetY:-30},style={ink:0,shadow:0,plain:true};
// Native row model with independent counters and direct byte stream.
function model(ch,i){
 if(i.opcode===0x4f||i.portraitWords.length||i.dialogue.autoClose)return undefined;
 const d=ch.data,header=i.opcode===0x35?10:i.opcode===0x1d?8:6;
 let p=i.offset+header,row=0,g=0,s=0,ink=0,shadow=0;const glyphs=[],steps=[];
 const pair=(a,b)=>d[p]===a&&d[p+1]===b;
 const nextRow=()=>{row++;g=s=0;if(row<i.lines&&pair(35,35))p+=2;};
 while(p<i.dialogue.nextOffset){
  if(pair(36,36)){p+=2;if(p!==i.dialogue.nextOffset)return undefined;if(glyphs.length&&steps.at(-1)!==glyphs.length)steps.push(glyphs.length);return {glyphs,steps};}
  if(row>=i.lines)return undefined;
  if(pair(35,35)){p+=2;nextRow();continue;}
  const a=d[p++];if(a===32){if(g+Math.floor(s/2)>=i.width)return undefined;s++;if(16*g+8*s>16*i.width)return undefined;continue;}
  const b=d[p++];if(a===67){ink=b;continue;}if(a===77){shadow=b;continue;}
  if(a<128||g+Math.floor(s/2)>=i.width||16*(g+1)+8*s>16*i.width)return undefined;
  glyphs.push([16*g+8*s,16*row,a*256+b,ink,shadow]);g++;
  if(g+Math.floor(s/2)===i.width)nextRow();else steps.push(glyphs.length);
 }
 return undefined;
}
const counts={singlePage:0,scrolling:0,unsupported:0,eligible:0,animated:0,immediate:0,excludedSinglePage:0,drawGroups:0,visibleGlyphs:0,wrapWaitsSkipped:0};const perChapter={},witnesses=[];
for(const [key,{chapter,i}] of seen){
 const before=JSON.stringify(i),q=projectOriginalSpeechBubble(i,anchor,style);
 if(!q){if(projectOriginalScrollingSpeech(i,anchor,style))counts.scrolling++;else counts.unsupported++;continue;}
 counts.singlePage++;const steps=originalSpeechRevealSteps(i,q),expected=model(chapters.get(chapter),i);
 // All eligible layouts must match both independent raw stream and font.
 if(!steps){counts.excludedSinglePage++;continue;}
 assert(expected,key);assert.deepEqual(steps,expected.steps,key);assert.deepEqual(q.text.glyphs.map(g=>[g.x-q.rectangle.x-10,g.y-q.rectangle.y-4,g.code,g.ink,g.shadow]),expected.glyphs,key);
 assert(q.text.glyphs.every(g=>font.glyph(g.code,false)),key);assert.equal(JSON.stringify(i),before);
 const r=new OriginalSpeechReveal(steps);const got=steps.length?[r.visible]:[];while(r.advance())got.push(r.visible);assert.deepEqual(got,steps);assert.equal(r.visible,q.text.glyphs.length);assert(!r.advance(true));
 counts.eligible++;counts.drawGroups+=steps.length;counts.visibleGlyphs+=q.text.glyphs.length;counts.wrapWaitsSkipped+=q.text.glyphs.length-steps.length;
 if(steps.length>1){counts.animated++;perChapter[chapter]=(perChapter[chapter]??0)+1;if(witnesses.length<12)witnesses.push({chapter,offset:i.offset,opcode:i.opcode,glyphs:q.text.glyphs.length,steps,textHash:hash(Buffer.from(i.dialogue.text))});}else counts.immediate++;
}
assert.equal(counts.singlePage+counts.scrolling+counts.unsupported,seen.size);assert.equal(counts.eligible+counts.excludedSinglePage,counts.singlePage);
const report={scope:'Static real CHNA reachable panels at one controlled anchor, raw draw group/coordinate/color comparison; not natural events, timers or DOS screenshots.',fingerprint,ranges,chapters:chapters.size,roots,incompleteRoots,decodedPanels:seen.size,...counts,perChapter,witnesses};fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,witnesses:witnesses.slice(0,2)},null,2));
