/** Static actual CHNA byte-stream vs projected layout; not a DOS replay.
 * node tools/verify-speech-controls-277.mjs <TunTown> <report.json> <compiled Batch276 OriginalSpeechBubble.js>
 * No original text, bitmaps, executable or save data exported. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {projectOriginalSpeechBubble} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
const [root,out,oldModule]=process.argv.slice(2);if(!root||!out||!oldModule)throw Error('Original directory, output, compiled 276 module required');
const baseline=(await import(pathToFileURL(path.resolve(oldModule)).href)).projectOriginalSpeechBubble;
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),hash=b=>createHash('sha256').update(b).digest('hex');
const exe=read('TunTown.EXE'),fingerprint=hash(exe);assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const ranges=[[0x2e2c0,0x2e2f1],[0x2e312,0x2e391],[0x2e457,0x2e46a],[0x2e541,0x2e553]].map(([a,b])=>({start:a.toString(16),endExclusive:b.toString(16),sha256:hash(exe.subarray(0x19e00+a-0x10000,0x19e00+b-0x10000))}));
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));assert.equal(chapters.size,15);
const catalog=new SceneCatalog(read('MAPA.EXE')),font=new ChainFont(read('CHAIN.DSK')),seen=new Map(),opcodes=new Set([0,0x1b,0x1d,0x35,0x4f]);let roots=0,incompleteRoots=0;
for(const [chapter,ch] of chapters)for(const offset of new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)))){
 const g=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);roots++;if(!g.complete)incompleteRoots++;
 for(const n of g.nodes){if(!opcodes.has(n.opcode))continue;const k=n.chapter+'/'+n.offset;if(!seen.has(k))seen.set(k,{chapter:n.chapter,i:inspectScript(chapters.get(n.chapter),n.offset,1)[0].value});}
}
const anchor={x:160,y:100,player:true},style={ink:0,shadow:0,plain:true};
let unchanged=0,changed=0,verified=0,unsafe=0,excluded=0,newLayouts=0,correctedLayouts=0,newFallbacks=0;const witnesses=[];
// Independent raw-row model: count glyphs and spaces separately, calculate
// the X position from those totals; advance a row and read raw ## once.
// Exclude dropped low bytes, page/choice/variable controls and invalid Big5.
function model(ch,i){
 const header=i.opcode===0x4f?12+((i.flags&2)?2:0):i.opcode===0x35?10:i.opcode===0x1d?8:6;
 const data=ch.data;let p=i.offset+header,row=0,g=0,s=0,ink=style.ink,shadow=style.shadow;
 const glyphs=[],stats={explicit:0,automatic:0,absorbed:0,spaces:0,colors:0};
 const pair=(a,b)=>data[p]===a&&data[p+1]===b;
 const nextRow=()=>{row++;g=s=0;if(row<i.lines&&pair(35,35)){p+=2;stats.absorbed++;}};
 while(p<i.dialogue.nextOffset){
  if(pair(36,36)){p+=2;if(i.dialogue.autoClose){assert(pair(42,42));p+=2;}assert.equal(p,i.dialogue.nextOffset);return {glyphs,stats};}
  if(row>=i.lines)return undefined;
  if(pair(35,35)){p+=2;stats.explicit++;nextRow();continue;}
  const a=data[p++];if(a===32){if(g+Math.floor(s/2)>=i.width)return undefined;s++;stats.spaces++;if(16*g+8*s>16*i.width)return undefined;continue;}
  const b=data[p++];if(a===67){ink=b;stats.colors++;continue;}if(a===77){shadow=b;stats.colors++;continue;}
  assert(a>=128,'non-glyph in clean stream');if(g+Math.floor(s/2)>=i.width||16*(g+1)+8*s>16*i.width)return undefined;
  glyphs.push([16*g+8*s,16*row,a*256+b,ink,shadow]);g++;
  if(g+Math.floor(s/2)===i.width){stats.automatic++;nextRow();}
 }
 throw Error('missing terminator');
}
const normalize=q=>q?.text.glyphs.map(g=>[g.x-q.rectangle.x-10,g.y-q.rectangle.y-4,g.code,g.ink,g.shadow]);
for(const [key,{chapter,i}] of seen){
 const before=JSON.stringify(i),old=baseline(i,anchor,style),q=projectOriginalSpeechBubble(i,anchor,style);assert.equal(JSON.stringify(i),before);
 const diff=JSON.stringify(old)!==JSON.stringify(q);if(diff)changed++;else unchanged++;
 const tokens=i.dialogue.tokens,header=i.opcode===0x4f?12+((i.flags&2)?2:0):i.opcode===0x35?10:i.opcode===0x1d?8:6;
 const bytes=tokens.reduce((n,t)=>n+(t.kind==='text'&&!t.raw?1:2),0);
 const clean=!i.portraitWords.length&&i.width>=1&&i.width<=18&&i.lines>=1&&i.lines<=11&&tokens.every(t=>t.kind==='newline'||t.kind==='format'&&t.raw?.length===2&&[67,77].includes(t.raw[0])||t.kind==='text'&&(!t.raw&&t.value===' '||t.raw?.length===2&&t.raw[0]>=128))&&i.dialogue.nextOffset-i.offset===header+bytes+2+(i.dialogue.autoClose?2:0);
 if(!clean){excluded++;if(diff)witnesses.push({chapter,offset:i.offset,opcode:i.opcode,speaker:i.speaker,kind:'excluded-stream',old:!!old,new:!!q});continue;}
 const expected=model(chapters.get(chapter),i);
 if(!expected){unsafe++;assert(!q,'unsafe page/width rendered '+key);}else{
  verified++;assert(q,'missing safe projection '+key);assert.deepEqual(normalize(q),expected.glyphs,'raw glyph/position/color '+key);assert.equal(q.text.text,i.dialogue.text);
 }
 if(diff){
  const kind=!q?'new-fallback':old?'corrected':'new-layout';if(!q)newFallbacks++;else if(old)correctedLayouts++;else newLayouts++;
  if(q){assert(q.text.glyphs.every(g=>font.glyph(g.code,false)),'missing actual font glyph '+key);}
  witnesses.push({chapter,offset:i.offset,opcode:i.opcode,speaker:i.speaker,kind,columns:i.width,lines:i.lines,stats:expected?.stats,glyphs:q?.text.glyphs.length,layoutBeforeHash:old?hash(JSON.stringify(normalize(old))):null,layoutAfterHash:q?hash(JSON.stringify(normalize(q))):null,textHash:hash(Buffer.from(i.dialogue.text))});
 }
}
const report={scope:'Static reachable CHNA panels; independent raw-byte glyph coordinates and colors, not DOS screenshot or natural replay.',originalExeSha256:fingerprint,ranges,chapters:chapters.size,roots,incompleteRoots,decodedPanels:seen.size,baselineComparison:{unchanged,changed},verifiedCleanSinglePage:verified,unsafeClean:unsafe,excluded,newLayouts,correctedLayouts,newFallbacks,witnesses};
assert.equal(unchanged+changed,seen.size);assert.equal(verified+unsafe+excluded,seen.size);
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,witnesses:witnesses.slice(0,12)},null,2));
