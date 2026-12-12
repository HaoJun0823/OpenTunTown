/** Static original scroll acknowledgement boundaries vs independent absolute-row model.
 * node tools/verify-speech-scroll-278.mjs <TunTown> <report.json> <compiled Batch277 OriginalSpeechBubble.js>
 * No original text, bitmaps, executable or save data exported. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {projectOriginalSpeechBubble,projectOriginalScrollingSpeech} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
const [root,out,oldModule]=process.argv.slice(2);if(!root||!out||!oldModule)throw Error('Original directory, output, compiled 277 module required');
const baseline=(await import(pathToFileURL(path.resolve(oldModule)).href)).projectOriginalSpeechBubble;
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),hash=b=>createHash('sha256').update(b).digest('hex');
const exe=read('TunTown.EXE'),fingerprint=hash(exe);assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const ranges=[[0x2e258,0x2e27c],[0x2e312,0x2e362],[0x2e457,0x2e46a],[0x2e541,0x2e642],[0x2e642,0x2e748]].map(([a,b])=>({start:a.toString(16),endExclusive:b.toString(16),sha256:hash(exe.subarray(0x19e00+a-0x10000,0x19e00+b-0x10000))}));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));assert.equal(chapters.size,15);
const catalog=new SceneCatalog(read('MAPA.EXE')),font=new ChainFont(read('CHAIN.DSK')),seen=new Map(),opcodes=new Set([0,0x1b,0x1d,0x35,0x4f]);let roots=0,incompleteRoots=0;
for(const [chapter,ch] of chapters)for(const offset of new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)))){
 const g=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);roots++;if(!g.complete)incompleteRoots++;
 for(const n of g.nodes){if(!opcodes.has(n.opcode))continue;const k=n.chapter+'/'+n.offset;if(!seen.has(k))seen.set(k,{chapter:n.chapter,i:inspectScript(chapters.get(n.chapter),n.offset,1)[0].value});}
}
const anchor={x:160,y:100,player:true},style={ink:0,shadow:0,plain:true};
const witnesses=[];let unchanged=0,existing=0,excluded=0,unsafe=0,cleanSingle=0,explicitPageControls=0;
// Raw model independent of the runtime's shifting row buffers. Record glyphs
// in absolute logical rows and select a sliding window at each native wait.
function model(ch,i){
 const header=i.opcode===0x35?10:i.opcode===0x1d?8:6,data=ch.data;
 let p=i.offset+header,row=0,full=0,spaces=0,ink=0,shadow=0;
 const all=[],ends=[];let scrolls=0,absorbed=0;
 function next(){
  if(row>=i.lines-1){
   if(data[p]===36&&data[p+1]===36)return;
   if(scrolls%i.lines===0)ends.push(row);
   scrolls++;
  }else if(data[p]===35&&data[p+1]===35){p+=2;absorbed++;}
  row++;full=spaces=0;
 }
 while(p<i.dialogue.nextOffset){
  const a=data[p++];
  if(a===32){if(full+Math.floor(spaces/2)>=i.width)return;spaces++;if(full*16+spaces*8>i.width*16)return;continue;}
  const b=data[p++];
  if(a===36&&b===36){assert.equal(p,i.dialogue.nextOffset);if(!scrolls)return {scrolls};ends.push(row);const stages=ends.map(bottom=>all.filter(g=>g.row<=bottom&&g.row>bottom-i.lines).map(g=>[g.x,(g.row-bottom+i.lines-1)*16,g.code,g.ink,g.shadow]));return {scrolls,absorbed,stages,all:all.length};}
  if(a===35&&b===35){next();continue;}
  if(a===67){ink=b;continue;}if(a===77){shadow=b;continue;}
  assert(a>=128,'unexpected raw control');if(full+Math.floor(spaces/2)>=i.width||16*(full+1)+8*spaces>i.width*16)return;
  all.push({row,x:full*16+spaces*8,code:a*256+b,ink,shadow});full++;
  if(full+Math.floor(spaces/2)===i.width)next();
 }
 throw Error('missing terminator');
}
const norm=q=>q.text.glyphs.map(g=>[g.x-q.rectangle.x-10,g.y-q.rectangle.y-4,g.code,g.ink,g.shadow]);
for(const [key,{chapter,i}] of seen){
 const before=JSON.stringify(i),old=baseline(i,anchor,style),single=projectOriginalSpeechBubble(i,anchor,style),q=projectOriginalScrollingSpeech(i,anchor,style);
 assert.deepEqual(single,old,'single-page regression '+key);assert.equal(before,JSON.stringify(i));
 if(i.dialogue.tokens.some(t=>t.kind==='page'))explicitPageControls++;
 const header=i.opcode===0x35?10:i.opcode===0x1d?8:6,tokens=i.dialogue.tokens;
 const clean=[0,0x1b,0x1d,0x35].includes(i.opcode)&&!i.portraitWords.length&&!i.dialogue.autoClose&&i.width>=1&&i.width<=18&&i.lines>=1&&i.lines<=11&&tokens.every(t=>t.kind==='newline'||t.kind==='format'&&t.raw?.length===2&&[67,77].includes(t.raw[0])||t.kind==='text'&&(!t.raw&&t.value===' '||t.raw?.length===2&&t.raw[0]>=128))&&i.dialogue.nextOffset-i.offset===header+tokens.reduce((n,t)=>n+(t.kind==='text'&&!t.raw?1:2),0)+2;
 if(!clean){excluded++;assert(!q,'excluded stream '+key);}
 else{
  const expected=model(chapters.get(chapter),i);
  if(!expected){unsafe++;assert(!q,'unsafe '+key);}
  else if(!expected.scrolls){cleanSingle++;assert(!q,'unnecessary extra confirmations '+key);}
  else{
   assert(q&&!old,'missing scroll or prior layout overwritten '+key);assert.deepEqual(q.map(norm),expected.stages,'scroll windows '+key);
   assert(q.every(s=>s.text.glyphs.every(g=>font.glyph(g.code,false))),'missing glyph '+key);
   const codes=tokens.filter(t=>t.kind==='text'&&t.raw).map(t=>t.raw[0]*256+t.raw[1]);assert.equal(codes.length,expected.all);
   // First window plus new bottom rows from later windows: each raw glyph
   // is visible in some acknowledgement window, without dropping text.
   assert(q.reduce((n,p)=>n+p.text.glyphs.length,0)>=codes.length);
   witnesses.push({chapter,offset:i.offset,opcode:i.opcode,speaker:i.speaker,columns:i.width,lines:i.lines,scrolls:expected.scrolls,stages:q.length,stageGlyphCounts:q.map(s=>s.text.glyphs.length),stageHashes:q.map(s=>hash(JSON.stringify(norm(s)))),textHash:hash(Buffer.from(i.dialogue.text))});
  }
 }
 if(!q)unchanged++;if(old)existing++;
}
const report={scope:'Static CHNA raw glyph row/window comparison at wait boundaries, not DOS raster or natural replay.',originalExeSha256:fingerprint,ranges,chapters:chapters.size,roots,incompleteRoots,decodedPanels:seen.size,existingSingleLayouts:existing,unchanged,newScrollingLayouts:witnesses.length,explicitPageControls,cleanSingle,unsafe,excluded,witnesses};
assert.equal(unchanged+witnesses.length,seen.size);assert.equal(cleanSingle+unsafe+excluded+witnesses.length,seen.size);
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,witnesses:witnesses.slice(0,3)},null,2));
