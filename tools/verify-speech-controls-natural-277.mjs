/** Read-only observation on the unchanged historical natural-opening route.
 * node tools/verify-speech-controls-natural-277.mjs <TunTown> <battle-report.json> --speech-report=<layout-report.json> --baseline=<compiled Batch276 OriginalSpeechBubble.js> --continuous --visual-134 --resumable --checkpoint-145
 * No input, state or script event injection. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {OriginalGameSession} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {projectOriginalSpeechBubble} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
import {projectSelectedSpeechAnchor} from '../.lsk-check/src/core/graphics/OriginalSpeechAnchor.js';
import {originalMapByteAnchor} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const option=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
const out=option('speech-report'),oldModule=option('baseline');if(!out||!oldModule)throw Error('speech-report and baseline required');
const baseline=(await import(pathToFileURL(path.resolve(oldModule)).href)).projectOriginalSpeechBubble;
const hash=v=>createHash('sha256').update(v).digest('hex');
let dialogues=0,mapEligible=0,anchored=0,unchanged=0,newLayouts=0,corrected=0;const witnesses=[],sameExamples=[];
function observe(b){
 const e=b.event;if(e?.kind!=='dialogue')return;dialogues++;
 const i=e.instruction,w=b.displayWorld,res=b.resources;
 if(b.battle||b.movieFrame||b.scrollFrame||w.chnaPresentation?.mapImageIndex!==undefined||i.dialogue.text!==e.text)return;
 mapEligible++;const m=res.loadMap(w.world.entry(w.entryId)),cam=w.chnaCamera;
 let anchor;
 if(cam&&w.leader&&w.chnaLead&&i.speaker==='player'&&!w.chnaLeadHidden){
  const p=originalMapByteAnchor(m.grid,w.leader.offset),f=w.chnaLead.frame;anchor={x:p.pixelX-cam.x*8+f.offsetX+10,y:p.pixelY-cam.y*8+10,player:true};
 }else if(cam&&i.speaker==='current-entity'){
  const req=w.pendingScript??b.committedWorld.pendingScript,entry=w.world.entry(w.entryId),slot=req?.scene===w.entryId?req.slot:undefined,f=slot===undefined?undefined:w.actors[slot]?.pose;
  if(slot!==undefined&&f&&entry.entities.records[slot]){const p=originalMapByteAnchor(m.grid,entry.entities.prefixValues[slot]);anchor={x:p.pixelX-cam.x*8+f.offsetX,y:p.pixelY-cam.y*8,player:entry.entities.records[slot].field00===1};}
 }else if(i.speaker==='selected-entity')anchor=projectSelectedSpeechAnchor(i,w,m.grid);
 else if(i.opcode===0x35&&i.screenPosition)anchor={...i.screenPosition,player:false};
 if(!anchor)return;anchored++;
 const style={...(w.chnaPresentation?.screenTextStyle??res.initialScreenTextStyle),ink:0,shadow:0,plain:true,outline:undefined};
 const valid=q=>q&&q.text.glyphs.every(g=>res.chainFont?.glyph(g.code,false))?q:undefined;
 const before=JSON.stringify(i),old=valid(baseline(i,anchor,style)),q=valid(projectOriginalSpeechBubble(i,anchor,style));assert.equal(JSON.stringify(i),before);
 const info={scene:w.entryId,activeChapter:w.activeChapter,frame:b.frameCount,offset:i.offset,opcode:i.opcode,selector:i.entitySelector,textHash:hash(Buffer.from(e.text)),anchor};
 if(JSON.stringify(old)===JSON.stringify(q)){unchanged++;if(old&&sameExamples.length<2)sameExamples.push({...info,rectangle:q.rectangle,glyphs:q.text.glyphs.length,borderTiles:q.glyphs.length});return;}
 assert(q,'natural regression '+JSON.stringify(info));if(old)corrected++;else newLayouts++;
 witnesses.push({...info,old:!!old,rectangle:q.rectangle,glyphs:q.text.glyphs.length,borderTiles:q.glyphs.length,layoutHash:hash(JSON.stringify(q.text.glyphs))});
}
const original=OriginalGameSession.prototype.advance;
OriginalGameSession.prototype.advance=function(...args){observe(this);return original.apply(this,args);};
try{await import('./verify-original-native-battle-123.mjs');}
finally{OriginalGameSession.prototype.advance=original;}
const report={scope:'Actual natural opening through first victory; read-only layout projection at dialogue events, not browser/DOS parity.',dialogues,mapEligible,anchored,unchanged,newLayouts,corrected,witnesses,sameExamples};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log('speech-controls-277',JSON.stringify({dialogues,mapEligible,anchored,unchanged,newLayouts,corrected,first:witnesses.slice(0,3)}));
