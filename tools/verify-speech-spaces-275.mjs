/** Cross-content static layout verification with original user-supplied data.
 * Usage: node tools/verify-speech-spaces-275.mjs <TunTown> [report.json]
 * Optional --baseline=<compiled Batch274 OriginalSpeechBubble.js> compares
 * every decoded panel with that exact historical implementation.
 * No dialogue text, glyph bitmaps, original executables or saves are exported. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {projectOriginalSpeechBubble} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
const root=process.argv[2];if(!root)throw Error('Original TunTown directory required');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),hash=b=>createHash('sha256').update(b).digest('hex');
const exe=read('TunTown.EXE'),fingerprint=hash(exe);
assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const code=(a,b)=>exe.subarray(0x19e00+a-0x10000,0x19e00+b-0x10000);
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
assert.equal(chapters.size,15);
const catalog=new SceneCatalog(read('MAPA.EXE')),font=new ChainFont(read('CHAIN.DSK')),seen=new Map();
const panelOpcodes=new Set([0,0x1b,0x1d,0x35,0x4f]);
let roots=0,incompleteRoots=0;
for(const [chapter,ch] of chapters)for(const offset of new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)))){
 const g=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);roots++;if(!g.complete)incompleteRoots++;
 for(const n of g.nodes){if(!panelOpcodes.has(n.opcode))continue;const k=n.chapter+'/'+n.offset;if(!seen.has(k))seen.set(k,inspectScript(chapters.get(n.chapter),n.offset,1)[0].value);}
}
const baselinePath=process.argv.find(a=>a.startsWith('--baseline='))?.slice(11);
const baseline=baselinePath?(await import(pathToFileURL(path.resolve(baselinePath)).href)).projectOriginalSpeechBubble:undefined;
const anchor={x:160,y:100,player:true},style={ink:0,shadow:0,plain:true};
let mixed=0,eligible=0,spaceOnly=0,unsupported=0,baselineUnchanged=0,baselineChanged=0;
const witnesses=[];
for(const [k,i] of seen){
 const tokens=i.dialogue.tokens,hasSpace=tokens.some(t=>t.kind==='text'&&t.value===' '&&!t.raw);
 const q=projectOriginalSpeechBubble(i,anchor,style);
 let changed=false;if(baseline){const old=baseline(i,anchor,style);changed=JSON.stringify(old)!==JSON.stringify(q);if(changed)baselineChanged++;else baselineUnchanged++;}
 if(!hasSpace){assert(!changed,'unexpected change outside mixed-space panels '+k);continue;}
 mixed++;
 if(i.portraitWords.length||i.width<1||i.width>18||i.lines<1||i.lines>11||!tokens.every(t=>t.kind==='text'&&(!t.raw&&t.value===' '||t.raw?.length===2&&t.raw[0]>=128&&t.raw[0]<=255))){assert(!changed,'unexpected change outside bounded input '+k);continue;}
 spaceOnly++;
 // Independent row model: column units = glyph count + floor(space count/2).
 // A space reaching capacity is not a native line break. Only a glyph
 // reaching capacity does that. Reject actual pixel overflow and pages.
 let glyphCount=0,spaces=0,row=0,valid=true;const expected=[],rowGlyphs=[];
 for(const t of tokens){
   if(row>=i.lines){valid=false;break;}
   if(t.raw){expected.push([16*glyphCount+8*spaces,row*16,t.raw[0]*256+t.raw[1]]);glyphCount++;}
   else spaces++;
   const units=glyphCount+Math.floor(spaces/2);
   if(16*glyphCount+8*spaces>16*i.width||units>i.width||units===i.width&&!t.raw){valid=false;break;}
   if(units===i.width){rowGlyphs.push(glyphCount);row++;glyphCount=spaces=0;}
 }
 if(!valid){unsupported++;assert.equal(q,undefined,'unsafe mixed text rendered '+k);continue;}
 if(glyphCount||spaces)rowGlyphs.push(glyphCount);
 eligible++;assert(q,'missing bounded layout '+k);
 const normalized=q.text.glyphs.map(g=>[g.x-q.rectangle.x-10,g.y-q.rectangle.y-4,g.code]);
 assert.deepEqual(normalized,expected,'glyph positions/order '+k);assert.equal(q.text.text,i.dialogue.text);
 const oldLinearWidth=tokens.reduce((n,t)=>n+(t.raw?16:8),0);
 if(oldLinearWidth<=i.width*16+1){assert(!changed,'changed formerly fitting layout '+k);continue;}
 assert(row>0,'new witness did not wrap '+k);
 if(baseline)assert(changed,'expected improvement '+k);
 const masks=q.text.glyphs.map(g=>font.glyph(g.code,false));assert(masks.every(Boolean),'missing real CHAIN glyph '+k);
 witnesses.push({chapter:Number(k.split('/')[0]),offset:i.offset,opcode:i.opcode,speaker:i.speaker,columns:i.width,lines:i.lines,
   spaces:tokens.filter(t=>!t.raw).length,glyphs:expected.length,rowGlyphs,originalFontGlyphs:masks.length});
}
assert(witnesses.length>=2);assert(new Set(witnesses.map(w=>w.chapter)).size>=2);
const report={scope:'Static reachable CHNA panel addresses; bounded original glyph layout only, not natural execution or DOS screenshot parity.',
 originalExeSha256:fingerprint,sourceRanges:[{start:'2E2C0',endExclusive:'2E2F1',sha256:hash(code(0x2e2c0,0x2e2f1))},{start:'2E31C',endExclusive:'2E34D',sha256:hash(code(0x2e31c,0x2e34d))},{start:'2E457',endExclusive:'2E46A',sha256:hash(code(0x2e457,0x2e46a))}],
 chapters:chapters.size,roots,incompleteRoots,decodedPanels:seen.size,mixedSpacePanels:mixed,pureGlyphAndSpaceWithinGeometry:spaceOnly,safeSinglePage:eligible,unsafe:unsupported,newLayoutWitnesses:witnesses,
 ...(baseline?{baselineComparison:{unchanged:baselineUnchanged,changed:baselineChanged}}:{})};
if(process.argv[3]&&!process.argv[3].startsWith('--'))fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
