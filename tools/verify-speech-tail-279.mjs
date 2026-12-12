/** Original speech border and tail projection audit. Static mode uses actual CHNA
 * data with controlled actor anchors (not natural locations); natural mode observes
 * actual opening/first-victory events and calls the unmodified historical route.
 * Usage: node tools/verify-speech-tail-279.mjs <TunTown> <report> --baseline=<compiled 278 OriginalSpeechBubble.js>
 * Natural: add --natural=<layout-report> --continuous --visual-134 --resumable --checkpoint-145 --export-local-checkpoint
 * In natural mode argv[3] must be battle report for historical tool: provide
 * <TunTown> <battle-report> --natural=<layout-report> ... */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {ChapterScripts,CHAPTER_ENTRY_COUNT,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog,originalMapByteAnchor} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {decodeOriginalMenuSprites} from '../.lsk-check/src/core/graphics/OriginalMenuSprites.js';
import {projectOriginalSpeechBubble,projectOriginalScrollingSpeech} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
import {projectSelectedSpeechAnchor} from '../.lsk-check/src/core/graphics/OriginalSpeechAnchor.js';
import {OriginalGameSession} from '../.lsk-check/src/core/scene/OriginalGame.js';
const [root,out]=process.argv.slice(2),option=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
if(!root||!out||!option('baseline'))throw Error('Original TunTown dir, report, compiled 278 module required');
const old=await import(pathToFileURL(path.resolve(option('baseline'))).href);
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),hash=b=>createHash('sha256').update(b).digest('hex');
const exe=read('TunTown.EXE'),fingerprint=hash(exe);assert.equal(fingerprint,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const ranges=[[0x1f0ac,0x1f106],[0x1f106,0x1f1f1],[0x1f974,0x1f9b1],[0x203ef,0x20429],[0x20bfc,0x20c35],[0x2e154,0x2e233],[0x2e92d,0x2e9e0]].map(([a,b])=>({start:a.toString(16),endExclusive:b.toString(16),sha256:hash(exe.subarray(0x19e00+a-0x10000,0x19e00+b-0x10000))}));
const menu=decodeOriginalMenuSprites(read('WSK/MENU.WSK')),tailIds=[9,21,62,63],frames=tailIds.map(n=>{const f=menu.frame(n);assert.equal(f.width,8);assert.equal(f.height,9);assert(!f.kinds.includes(2));return {id:n,width:f.width,height:f.height,opaque:f.kinds.filter(k=>k===1).length,hash:hash(f.indices)};});
// Independent literal register trace for native geometry and draw calls.
// Use BigInt modular arithmetic, not the implementation's clamping helper.
const u=n=>Number(BigInt.asUintN(32,BigInt(n))),signed=n=>Number(BigInt.asIntN(32,BigInt(n)));
function model(i,a){
 let X=u(a.x),Y=u(a.y),H=i.lines*16,W=i.width*16,dy=u(a.offsetY??0),direction=0;
 if((i.flags&0x8000)!==0||Y>100){direction=12;dy=0;}
 let left=u(X-i.width*8);X=u(X+10);if(left>=60000)left=0;
 let top=direction===12?u(Y-H-10):Y;if(top>=60000)top=0;
 let right=left+W+22;if(right>320){const over=right-320;left=left>over?left-over:0;}
 let end=top+H+(direction===0?8:19);if(end>200){const over=end-200;top=top>over?top-over:0;}
 const rect={x:left,y:top,width:W+22,height:H+7};
 let tail;
 if([0,0x1b,0x1d].includes(i.opcode)&&Number.isSafeInteger(a.offsetY)){
  let drawY=top-17,eligible;
  if(direction===0){let sum=u(Y+dy);if(sum>=60000)sum=0;eligible=u(drawY)>=sum;}
  else{drawY=top+11+(i.lines-1)*16;eligible=u(drawY+10)<=Y;}
  const px=signed(X),py=drawY+10;
  if(eligible&&px+8>0&&px<320&&py+9>0&&py<200)tail={frameIndex:direction===0?(a.player?9:63):(a.player?62:21),x:px,y:py};
 }
 return {rect,tail};
}
const style={ink:0,shadow:0,plain:true},font=new ChainFont(read('CHAIN.DSK'));
const plans=(mod,i,a,s)=>{const q=mod.projectOriginalSpeechBubble(i,a,s);return q?[q]:mod.projectOriginalScrollingSpeech(i,a,s);};
const norm=q=>q.text.glyphs.map(g=>({...g,x:g.x-q.rectangle.x,y:g.y-q.rectangle.y}));
const border=q=>q.glyphs.filter(g=>!tailIds.includes(g.frameIndex)).map(g=>({...g,x:g.x-q.rectangle.x,y:g.y-q.rectangle.y}));
function counter(){return {comparisons:0,supported:0,unsupported:0,changed:0,unchanged:0,rectangleChanged:0,tailAdded:0,tailSuppressed:0,scrolling:0,stages:0,frames:{}};}
function check(i,a,s,c){
 c.comparisons++;const before=JSON.stringify([i,a,s]);const baseline=plans(old,i,a,s),next=plans({projectOriginalSpeechBubble,projectOriginalScrollingSpeech},i,a,s);assert.equal(before,JSON.stringify([i,a,s]));
 assert.equal(!!next,!!baseline,'projection availability '+i.offset);if(!next){c.unsupported++;return;}
 c.supported++;assert.equal(next.length,baseline.length);if(next.length>1)c.scrolling++;c.stages+=next.length;
 const expected=model(i,a);
 for(const [n,q] of next.entries()){
  assert.deepEqual(q.rectangle,expected.rect);assert.deepEqual(q.glyphs.filter(g=>tailIds.includes(g.frameIndex)),expected.tail?[expected.tail]:[]);
  assert.deepEqual(norm(q),norm(baseline[n]),'text regression '+i.offset);assert.deepEqual(border(q),border(baseline[n]),'border regression '+i.offset);
  assert(q.text.glyphs.every(g=>font.glyph(g.code,false)),'original font missing '+i.offset);
 }
 const rectChanged=JSON.stringify(baseline[0].rectangle)!==JSON.stringify(next[0].rectangle);
 if(rectChanged)c.rectangleChanged++;
 if(expected.tail){c.tailAdded++;c.frames[expected.tail.frameIndex]=(c.frames[expected.tail.frameIndex]??0)+1;}else if([0,0x1b,0x1d].includes(i.opcode)&&Number.isSafeInteger(a.offsetY))c.tailSuppressed++;
 if(rectChanged||expected.tail)c.changed++;else{c.unchanged++;assert.deepEqual(next,baseline);}
 return {rectChanged,tail:expected.tail,oldRectangle:baseline[0].rectangle,rectangle:next[0].rectangle,glyphs:next[0].text.glyphs.length,borderTiles:next[0].glyphs.length,stages:next.length};
}
const natural=option('natural');
if(natural){
 let dialogues=0,mapEligible=0;const c=counter(),witnesses=[];let missingAnchor=0;
 function observe(b){
  const e=b.event;if(e?.kind!=='dialogue')return;dialogues++;
  const i=e.instruction,w=b.displayWorld,res=b.resources;
  if(b.battle||b.movieFrame||b.scrollFrame||w.chnaPresentation?.mapImageIndex!==undefined||i.dialogue.text!==e.text)return;
  mapEligible++;const m=res.loadMap(w.world.entry(w.entryId)),cam=w.chnaCamera;let a;
  if(cam&&w.leader&&w.chnaLead&&i.speaker==='player'&&!w.chnaLeadHidden){const p=originalMapByteAnchor(m.grid,w.leader.offset),f=w.chnaLead.frame;a={x:p.pixelX-cam.x*8+f.offsetX+10,y:p.pixelY-cam.y*8+10,player:true,offsetY:f.offsetY};}
  else if(cam&&i.speaker==='current-entity'){
   const req=w.pendingScript??b.committedWorld.pendingScript,entry=w.world.entry(w.entryId),slot=req?.scene===w.entryId?req.slot:undefined,f=slot===undefined?undefined:w.actors[slot]?.pose;
   if(slot!==undefined&&f&&entry.entities.records[slot]){const p=originalMapByteAnchor(m.grid,entry.entities.prefixValues[slot]);a={x:p.pixelX-cam.x*8+f.offsetX,y:p.pixelY-cam.y*8,player:entry.entities.records[slot].field00===1,offsetY:f.offsetY};}
  }else if(i.speaker==='selected-entity')a=projectSelectedSpeechAnchor(i,w,m.grid);else if(i.opcode===0x35&&i.screenPosition)a={...i.screenPosition,player:false};
  if(!a){missingAnchor++;return;}
  const q=check(i,a,{...(w.chnaPresentation?.screenTextStyle??res.initialScreenTextStyle),...style,outline:undefined},c);
  if(q&&(q.rectChanged||q.tail))witnesses.push({scene:w.entryId,chapter:w.activeChapter,frame:b.frameCount,offset:i.offset,opcode:i.opcode,selector:i.entitySelector,textHash:hash(Buffer.from(e.text)),anchor:a,...q});
 }
 const advance=OriginalGameSession.prototype.advance;OriginalGameSession.prototype.advance=function(...args){observe(this);return advance.apply(this,args);};
 try{await import('./verify-original-native-battle-123.mjs');}finally{OriginalGameSession.prototype.advance=advance;}
 const report={scope:'Natural opening through first victory, read-only per-dialogue projections, not DOS/browser raster.',fingerprint,ranges,tailArt:frames,dialogues,mapEligible,missingAnchor,...c,witnesses};
 fs.writeFileSync(natural,JSON.stringify(report,null,2)+'\n');console.log('speech-tail-natural',JSON.stringify({...report,witnesses:witnesses.slice(0,2)}));
}else{
 const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));assert.equal(chapters.size,15);
 const catalog=new SceneCatalog(read('MAPA.EXE')),seen=new Map(),opcodes=new Set([0,0x1b,0x1d,0x35,0x4f]);let roots=0,incompleteRoots=0;
 for(const [chapter,ch] of chapters)for(const offset of new Set(Array.from({length:CHAPTER_ENTRY_COUNT},(_,i)=>ch.entryOffset(i)))){const g=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14);roots++;if(!g.complete)incompleteRoots++;for(const n of g.nodes){if(!opcodes.has(n.opcode))continue;const k=n.chapter+'/'+n.offset;if(!seen.has(k))seen.set(k,{chapter:n.chapter,i:inspectScript(chapters.get(n.chapter),n.offset,1)[0].value});}}
 const anchors=[{x:160,y:80,player:true,offsetY:-30},{x:300,y:195,player:false,offsetY:-5},{x:3,y:100,player:false,offsetY:-40},{x:160,y:6,player:true,offsetY:0},{x:160,y:-10,player:false,offsetY:-30}];
 const counts=anchors.map(()=>counter()),screen=counter(),witnesses=[];
 for(const [key,{chapter,i}] of seen){
  for(const [n,a] of anchors.entries()){const q=check(i,a,style,counts[n]);if(q&&(q.rectChanged||q.tail)&&witnesses.length<20)witnesses.push({chapter,offset:i.offset,opcode:i.opcode,anchor:a,...q});}
  if(i.screenPosition)check(i,{...i.screenPosition,player:false},style,screen);
 }
 const report={scope:'All decoded CHNA panels x five controlled anchor cases; separate actual embedded screen coordinates; not actor natural locations or DOS raster.',fingerprint,ranges,frames,chapters:chapters.size,roots,incompleteRoots,decodedPanels:seen.size,cases:anchors.map((a,n)=>({anchor:a,...counts[n]})),screen,witnesses};
 fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,witnesses:witnesses.slice(0,2)},null,2));
}
