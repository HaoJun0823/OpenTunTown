import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {parseTileGrids} from '../.lsk-check/src/core/graphics/MapGraphics.js';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
const [d,out]=process.argv.slice(2);
if(!d||!out)throw new Error('Usage: node tools/verify-repair-inputs-199.mjs <extracted-private-input-directory> <report.json>');
const f=n=>new Uint8Array(fs.readFileSync(path.join(d,n))),sha=a=>createHash('sha256').update(a).digest('hex');
const meta=JSON.parse(fs.readFileSync(path.join(d,'repair-inputs.json'),'utf8'));
for(const [n,v] of Object.entries(meta.files)){
 const a=f(n);assert.equal(a.length,v.bytes,n);assert.equal(sha(a),v.sha256,n);
}
const exe=f('TunTown.EXE');assert.equal(sha(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
function block(n){const a=f('fragments/'+n+'.block'),b=new Uint8Array(a.length+8),v=new DataView(b.buffer);v.setUint32(0,8,true);v.setUint32(4,b.length,true);b.set(a,8);return new LskArchive(b).decode(0);}
const catalog=new SceneCatalog(f('MAPA.EXE'));
const chapters=new Map(Object.keys(meta.files).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(f(n))]));

import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {readDialogue} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {projectScreenText,originalScreenTextStyle,paintIndexedScreenText} from '../.lsk-check/src/core/graphics/ScreenText.js';
import {originalTextPanelBorder} from '../.lsk-check/src/core/graphics/OriginalTextPanel.js';
import {readOriginalDrawDiagnostic} from '../.lsk-check/src/core/graphics/OriginalDrawDiagnostic.js';
import {readOriginalLeData} from '../.lsk-check/src/core/resource/OriginalLeData.js';
const nativeLimit=(addr)=>new DataView(readOriginalLeData(exe,addr,4).buffer).getUint32(0,true);
assert.equal(nativeLimit(0x55bff),320);assert.equal(nativeLimit(0x55c07),200);
const fontBytes=f('CHAIN.DSK'),font=new ChainFont(fontBytes),v=new DataView(fontBytes.buffer,fontBytes.byteOffset,fontBytes.byteLength),count=v.getUint16(0,true);
const codes=new Map();for(let i=0;i<count;i++){const c=v.getUint16(2+2*i,false);if(!codes.has(c))codes.set(c,i);}
const rawGlyph=(code)=>2+2*count+(codes.get(code)??0)*30;
const pal=Uint8Array.from({length:768},(_,i)=>(i*13+3)%64);
const data=readOriginalDrawDiagnostic(exe),raster=[];
function checkGlyphs(dialogue,x,y,flags){
 const style=originalScreenTextStyle(170,161,flags),q=projectScreenText({opcode:0x5e,x,y,dialogue},style);
 const a=new Uint8Array(64000).fill(99),b=a.slice();
 paintIndexedScreenText(a,pal,font,[q.layer]);
 // Separate raw-font / native linear memory reference. Test cases
 // use full outline glyphs with safe coordinates, or clipped normal.
 for(const g of q.layer.glyphs){
   const first=rawGlyph(g.code);
   const columns=Math.max(0,Math.min(16,320-g.x-1)),rows=Math.max(0,Math.min(15,200-g.y-1));
   const put=(pos,c)=>{assert.ok(pos>=0&&pos<64000);b[pos]=c;};
   if(flags&1){
     assert.equal(columns,16);assert.equal(rows,15);
     for(let row=0;row<15;row++){
       const bits=v.getUint16(first+row*2,false);
       for(let col=0;col<16;col++)if(bits&(0x8000>>>col)){
         const pos=(g.y+row)*320+g.x+col;
         for(const delta of [-1,319,320,321,-320,-319,-321])put(pos+delta,161);
       }
     }
     for(let row=0;row<16;row++){
       const bits=v.getUint16(first-2+row*2,false);
       for(let col=0;col<16;col++)if(bits&(0x8000>>>col)){
         const pos=(g.y+row-1)*320+g.x+col;put(pos,170);put(pos+1,161);
       }
     }
   }else for(let row=0;row<rows;row++){
     const bits=v.getUint16(first+row*2,false);
     for(let col=0;col<columns;col++)if(bits&(0x8000>>>col)){
       const pos=(g.y+row)*320+g.x+col;put(pos,170);
       if(!(flags&2))for(const delta of [1,320,321])put(pos+delta,161);
     }
   }
 }
 assert.deepEqual(a,b);
 return {flags,x,y,glyphs:q.layer.glyphs.length,changedPixels:a.filter(x=>x!==99).length,sha256:sha(a)};
}
for(const entry of [0x21541,0x215e6]){
 const dialogue=data.messages[entry];
 raster.push({entry,...checkGlyphs(dialogue,68,100,1)});
 raster.push({entry,...checkGlyphs(dialogue,310,192,0)});
 raster.push({entry,...checkGlyphs(dialogue,310,192,2)});
}
// Include the first and last raw glyph to verify no invented padding
// or read past the file. First row reads the code-table final WORD.
for(const i of [0,count-1]){
 const c=v.getUint16(2+i*2,false);
 assert.equal(font.nativeWords(c,-1,16)[0],v.getUint16(rawGlyph(c)-2,false));
}
const panels=new Map();
for(const [chapter,ch] of chapters){
 const starts=new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)));
 for(const offset of starts){
   const graph=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);
   for(const n of graph.nodes)if(n.opcode===0x6c){
     const i=inspectScript(chapters.get(n.chapter),n.offset,1)[0];assert.equal(i.kind,'dialogue');
     panels.set(n.chapter+':'+n.offset,{chapter:n.chapter,offset:n.offset,i:i.value});
   }
 }
}
const panelRows=[];
for(const {chapter,offset,i} of panels.values()){
 const rect={...i.screenPosition,...i.panelSize};
 const pixels=Uint8Array.from({length:64000},(_,i)=>i&255),ref=pixels.slice();
 const q=projectScreenText({opcode:0x6c,...rect,dialogue:i.dialogue},originalScreenTextStyle(170,161,0));
 // Compare only fill here; MENU.WSK is not supplied.
 const layer={...q.layer,glyphs:[]};
 const r=paintIndexedScreenText(pixels,pal,font,[layer]);
 for(let row=rect.y;row<rect.y+rect.height;row++)for(let col=rect.x;col<rect.x+rect.width;col++){
   const at=row*320+col,index=ref[at],j=index*3;
   ref[at]=127-Math.floor((pal[j]+pal[j+1]+pal[j+1]+pal[j+2])/32);
 }
 assert.deepEqual(pixels,ref);
 assert.equal(r.expectedBorderTiles,originalTextPanelBorder(rect).length);
 assert.equal(r.borderTiles,0);
 panelRows.push({chapter,offset,rect,expectedBorderTiles:r.expectedBorderTiles,fillSha256:sha(pixels),glyphCount:q.layer.glyphs.length});
}
const report={scope:'Real EXE defaults, CHAIN font bytes and actual CHNA6C rectangles; synthetic framebuffer/palette; no original MENU.WSK pixels or native DOS trace',
 filesVerified:Object.keys(meta.files).length,fontCount:count,defaultLimits:[320,200],raster,panelRows,menuBorder:'NOT RUN: original MENU.WSK absent'};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({filesVerified:report.filesVerified,fontCount:count,raster,panelCount:panelRows.length,panels:panelRows.slice(0,5)},null,2));
