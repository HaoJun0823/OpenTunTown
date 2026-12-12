/** Natural first-victory route: read-only speech schedule coverage. */
import fs from 'node:fs';import {createHash} from 'node:crypto';
import {originalMapByteAnchor} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {projectOriginalSpeechBubble} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
import {originalSpeechRevealSteps} from '../.lsk-check/src/core/graphics/OriginalSpeechPlayback.js';
import {projectSelectedSpeechAnchor} from '../.lsk-check/src/core/graphics/OriginalSpeechAnchor.js';
import {OriginalGameSession} from '../.lsk-check/src/core/scene/OriginalGame.js';
const natural=process.argv.find(a=>a.startsWith('--natural='))?.slice(10);if(!natural)throw Error('Specify --natural=report.json in addition to original battle tool arguments');
const style={ink:0,shadow:0,plain:true};const hash=b=>createHash('sha256').update(b).digest('hex');
let dialogues=0,mapEligible=0,missingAnchor=0,unsupported=0,noSchedule=0;const gates={},witnesses=[];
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
  const plan=projectOriginalSpeechBubble(i,a,{...(w.chnaPresentation?.screenTextStyle??res.initialScreenTextStyle),...style,outline:undefined});
  if(!plan){unsupported++;return;}
  const steps=originalSpeechRevealSteps(i,plan);if(!steps||steps.length<=1){noSchedule++;return;}
  const gate=e.presentation?.timer?'timer':e.presentation?.skipPause?'skipPause':'animate';gates[gate]=(gates[gate]??0)+1;
  witnesses.push({scene:w.entryId,chapter:w.activeChapter,frame:b.frameCount,offset:i.offset,opcode:i.opcode,selector:i.entitySelector,textHash:hash(Buffer.from(e.text)),gate,presentation:e.presentation,steps,glyphs:plan.text.glyphs.length,rectangle:plan.rectangle,borderTiles:plan.glyphs.length,tail:plan.glyphs.find(g=>[9,21,62,63].includes(g.frameIndex))});
 }
const advance=OriginalGameSession.prototype.advance;OriginalGameSession.prototype.advance=function(...args){observe(this);return advance.apply(this,args);};
try{await import('./verify-original-native-battle-123.mjs');}finally{OriginalGameSession.prototype.advance=advance;}
const report={scope:'Natural opening to first victory; read-only host reveal eligibility, not browser typing or DOS timing.',dialogues,mapEligible,missingAnchor,unsupported,noSchedule,gates,witnesses};
fs.writeFileSync(natural,JSON.stringify(report,null,2)+'\n');console.log('speech-reveal-natural',JSON.stringify({...report,witnesses:witnesses.slice(0,5)}));
