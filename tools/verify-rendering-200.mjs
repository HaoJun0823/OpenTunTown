import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {composeOriginalFieldFrame,renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {projectScreenText,paintIndexedScreenText,originalScreenTextStyle} from '../.lsk-check/src/core/graphics/ScreenText.js';
import {originalTextPanelBorder} from '../.lsk-check/src/core/graphics/OriginalTextPanel.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {inspectScript,CHAPTER_ENTRY_COUNT} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {readOriginalDrawDiagnostic} from '../.lsk-check/src/core/graphics/OriginalDrawDiagnostic.js';
const [dir,out]=process.argv.slice(2);assert(dir&&out);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selection=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selection.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const sha=a=>createHash('sha256').update(a).digest('hex');
assert.equal(sha(files.get('TUNTOWN.EXE')),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const res=new OriginalGameResources(files);
const s7=res.diagnosticRoom(7),scene7=[];
for(let n=0;n<12;n++){
 const state=s7.displayWorld,frame=composeOriginalFieldFrame(res,state);
 scene7.push({frame:n,phase:s7.phase,drawn:frame.drawn,rejected:frame.rejectedFrames,indexedSha256:sha(frame.indexed)});
 if(s7.phase==='field')s7.tick();
 else if(s7.phase==='script'&&['dialogue','wait'].includes(s7.event.kind))s7.advance();
 else break;
}
assert(scene7.some(r=>r.rejected.some(q=>q.slot===7&&q.numericDiagnostic)));
assert.notEqual(s7.phase,'stopped',s7.reason);
const setupPath=walk(dir).find(n=>path.relative(dir,n).toUpperCase()==='SETUP.SAV');
const diagnostic=readOriginalDrawDiagnostic(files.get('TUNTOWN.EXE'),setupPath?new Uint8Array(fs.readFileSync(setupPath)):undefined);
const state=res.diagnosticRoom(893).displayWorld,scene=res.loadMap(state.world.entry(893)),indexed=composeOriginalFieldFrame(res,state).indexed;
const palette=Uint8Array.from(state.chnaPalette?.current??scene.tiles.palette6),font=res.chainFont,menu=res.menuSprites;
assert(font&&menu);assert(menu.count>=304);
const bank=[];
for(let i=296;i<=303;i++){
 const f=menu.frame(i);bank.push({index:i,width:f.width,height:f.height,format:f.format,lookupPixels:f.kinds.filter(k=>k===2).length});
}
// Actual CHNA script panel operands from all available chapter roots.
const panels=new Map(),graphStats={roots:0,complete:0,issues:0};
for(const [chapter,ch] of res.chapters){
 const starts=new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)));
 for(const offset of starts){
   const graph=scanChna(res.chapters,{chapter,sceneChapter:chapter,offset},raw=>res.catalog.entry(raw/2).headerByte14);
   graphStats.roots++;if(graph.complete)graphStats.complete++;else graphStats.issues+=graph.issues.length;
   for(const n of graph.nodes)if(n.opcode===0x6c){
     const i=inspectScript(res.chapters.get(n.chapter),n.offset,1)[0];assert.equal(i.kind,'dialogue');
     panels.set(n.chapter+':'+n.offset,{chapter:n.chapter,offset:n.offset,i:i.value});
   }
 }
}
const rendered=[];
for(const {chapter,offset,i} of panels.values()){
 const rect={...i.screenPosition,...i.panelSize},style=originalScreenTextStyle(170,161,0);
 const q=projectScreenText({opcode:0x6c,...rect,dialogue:i.dialogue},style);
 const a=indexed.slice(),b=indexed.slice();
 const r=paintIndexedScreenText(a,palette,font,[{...q.layer,glyphs:[]}],menu,scene.lookup);
 assert.deepEqual(r.partial,[]);assert.equal(r.borderTiles,r.expectedBorderTiles);
 for(let y=rect.y;y<rect.y+rect.height;y++)for(let x=rect.x;x<rect.x+rect.width;x++){
   const p=y*320+x,k=b[p]*3;b[p]=127-Math.floor((palette[k]+2*palette[k+1]+palette[k+2])/32);
 }
 // Independent border pixel composition using decoded original frames.
 for(const g of originalTextPanelBorder(rect)){
   const f=menu.frame(g.frameIndex);
   for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
     const xx=g.x+x,yy=g.y+y;if(xx>=320||yy>=200||xx<0||yy<0)continue;
     const k=y*f.width+x,p=yy*320+xx;
     if(f.kinds[k]===1)b[p]=f.indices[k];
     if(f.kinds[k]===2)b[p]=scene.lookup[b[p]];
   }
 }
 assert.deepEqual(a,b);
 const frame=renderOriginalGameFrame(res,state,undefined,[q.layer]);
 assert.deepEqual(frame.screenTextPartial,[]);assert.equal(frame.rgba.length,256000);
 rendered.push({chapter,offset,rect,borderTiles:r.borderTiles,glyphs:q.layer.glyphs.length,indexedSha256:sha(a),rgbaSha256:sha(frame.rgba)});
}
// Actual CHAIN raw words + independent bounded native address model
// for clipped outline. No fabricated font padding.
const raw=files.get('CHAIN.DSK'),v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),count=v.getUint16(0,true),codes=new Map();
for(let i=0;i<count;i++){const c=v.getUint16(2+2*i,false);if(!codes.has(c))codes.set(c,i);}
const outline=[];
for(const entry of [0x21541,0x215e6])for(const [x,y] of [[310,100],[68,192],[310,192],[318,198]]){
 const q=projectScreenText({opcode:0x5e,x,y,dialogue:diagnostic.messages[entry]},originalScreenTextStyle(170,161,1));
 const a=indexed.slice(),b=indexed.slice();
 paintIndexedScreenText(a,palette,font,[q.layer]);
 let outside=0;
 const put=(pos,c)=>{if(pos>=0&&pos<64000)b[pos]=c;else outside++;};
 for(const g of q.layer.glyphs){
   const start=2+count*2+(codes.get(g.code)??0)*30;
   const cols=g.columns??16,rows=g.rows??15,stride=304+cols;
   let si=start,di=g.y*320+g.x;
   for(let row=0;row<rows;row++,si+=2,di+=stride){
     const bits=v.getUint16(si,false);
     for(let k=0;k<cols;k++)if(bits&(0x8000>>>k))for(const d of [-1,319,320,321,-320,-319,-321])put(di+k+d,161);
   }
   si-=32;di-=5120;
   for(let row=0;row<16;row++,si+=2,di+=stride){
     const bits=v.getUint16(si,false);
     for(let k=0;k<cols;k++)if(bits&(0x8000>>>k)){put(di+k,170);put(di+k+1,161);}
   }
 }
 assert.deepEqual(a,b);
 outline.push({entry,x,y,glyphs:q.layer.glyphs.length,discardedOutsideWrites:outside,sha256:sha(a)});
}
assert.equal(res.chapters.size,15);
assert.equal(scene7.length,12);
assert.equal(scene7.reduce((n,r)=>n+r.rejected.length,0),11);
assert.deepEqual(graphStats,{roots:1469,complete:1469,issues:0});
assert.equal(rendered.length,29);
assert.equal(rendered.reduce((n,r)=>n+r.borderTiles,0),3016);
assert.equal(outline.length,8);
const report={scope:'Actual original WSK, MENU.WSK, CHAIN, SMMAP and CHNA resources; independent bounded raster comparison, not DOS trace. Panel probes use actual scene893 background, not the natural scene for each panel.',selectedFiles:files.size,chapters:res.chapters.size,setupDebugByte:diagnostic.debugByte,graphStats,scene7,menuBorderFrames:bank,panels:rendered,outline};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({files:files.size,chapters:res.chapters.size,setupDebugByte:diagnostic.debugByte,graphStats,scene7Frames:scene7.length,scene7Rejected:scene7.reduce((n,r)=>n+r.rejected.length,0),menuBorderFrames:bank,panels:rendered.length,borderTiles:rendered.reduce((n,r)=>n+r.borderTiles,0),outline: outline.length},null,2));
