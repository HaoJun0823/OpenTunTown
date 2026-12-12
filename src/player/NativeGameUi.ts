import {originalSystemLayout,type OriginalSystemState} from '../core/graphics/OriginalSystemUi.js';
import {originalPdaMapCrop} from '../core/graphics/OriginalJournalUi.js';
import {readOriginalPartyNames,originalPartyLayout,type PartyName} from '../core/graphics/OriginalPartyUi.js';
import {originalJournalLayout,originalPdaLayout,readPdaGroupLabels,type PdaPagePlan,type PdaView,type PdaGroupLabel} from '../core/graphics/OriginalPdaUi.js';
import {originalEquipmentLayout,type EquipmentUiTables} from '../core/graphics/OriginalEquipmentUi.js';
import {projectOriginalSpeechBubble,projectOriginalScrollingSpeech,projectOriginalScrollingSpeechPlayback} from '../core/graphics/OriginalSpeechBubble.js';
import {originalSpeechRevealSteps,OriginalSpeechReveal,OriginalScrollingSpeechReveal} from '../core/graphics/OriginalSpeechPlayback.js';
import {projectSelectedSpeechAnchor,type OriginalSpeechAnchor} from '../core/graphics/OriginalSpeechAnchor.js';
import {paintScreenText,type ScreenTextLayer} from '../core/graphics/ScreenText.js';
import type {OriginalGameResources,OriginalGameSession} from '../core/scene/OriginalGame.js';
import type {SpriteArchive} from '../core/graphics/SpriteArchive.js';
import {expandVgaPalette} from '../core/graphics/MapGraphics.js';
import {originalMapByteAnchor} from '../core/scene/SceneCatalog.js';
import {originalFieldCursorFrame,originalUiHit,projectOriginalFieldUi,type OriginalFieldUiTables} from '../core/graphics/OriginalFieldUi.js';

/** Presentation layer, deliberately separate from native engine frame
 * hashes and input ownership. Actual MENU graphics come only from the
 * player's local installation. No game-state writes or source assets. */
export class NativeGameUi{
 private readonly ctx:CanvasRenderingContext2D;
 private readonly cursorCtx:CanvasRenderingContext2D;
 private palette?:Uint8Array;
 private rgb?:Uint8Array;
 private cache=new Map<string,HTMLCanvasElement>();
 private point?:{x:number;y:number};
 private cursorFrame?:number;
 private hud:{frameIndex:number;x:number;y:number;flipX?:boolean}[]=[];
 private pda?:{x:number;y:number;width:number;height:number};
 private skin=false;
 private speech?:ReturnType<typeof projectOriginalSpeechBubble>;
 private speechEvent?:OriginalGameSession['event'];
 private speechStage=0;
 private speechStageCount=0;
 private speechReveal?:OriginalSpeechReveal;
 private speechScroll?:OriginalScrollingSpeechReveal;
 private speechScrollKey?:string;
 private speechClip?:{x:number;y:number;width:number;height:number};
 /** Glyph reveal and intermediate scroll acknowledgements belong only to the host UI. */
 advanceSpeech(event:OriginalGameSession['event']){
  if(!this.speech||event!==this.speechEvent)return false;
  if(this.speechScroll)return this.speechScroll.confirm();
  if(this.speechReveal?.confirm())return true;
  if(this.speechStage+1>=this.speechStageCount)return false;
  this.speechStage++;return true;
 }
 /** The player clock calls this only while visible and unpaused. */
 tickSpeech(event:OriginalGameSession['event'],instant=false){
  return !!this.speech&&event===this.speechEvent&&(this.speechScroll?.tick(instant)??this.speechReveal?.tick(instant)??false);
 }
 canAutoAdvanceSpeech(event:OriginalGameSession['event']){
  return !!this.speech&&event===this.speechEvent&&(this.speechScroll?.autoContinue??this.speechReveal?.autoContinue)===true;
 }
 private resetSpeechStages(){this.speechEvent=undefined;this.speechStage=0;this.speechStageCount=0;this.speechReveal=undefined;this.speechScroll=undefined;this.speechScrollKey=undefined;this.speechClip=undefined;}
 private lastKey='';
 private warning?:string;
 private useNative=true;
 private menu?:SpriteArchive;
 private menu2?:SpriteArchive;
 private tables?:OriginalFieldUiTables;
 private equipmentTables?:EquipmentUiTables;
 private pdaGroups?:PdaGroupLabel[];
 private partyNames:PartyName[]=[];
 get names(){return this.partyNames;}
 partyPlan(party:Parameters<typeof originalPartyLayout>[0],slot:number,view:'status'|'skills',page:number,money:number,next?:Parameters<typeof originalPartyLayout>[6]){return this.equipmentReady?originalPartyLayout(party,slot,view,page,this.equipmentTables!,money,next):undefined;}
 private pagePlan?:PdaPagePlan;
 get pdaReady(){return this.equipmentReady&&!!this.pdaGroups;}
 journalPlan(view:'records'|'map',money:number,ids:readonly number[]=[],offset=0,x=0,y=0){return this.equipmentReady?originalJournalLayout(view,this.equipmentTables!,money,ids,offset,x,y):undefined;}
 systemPlan(money:number,state:OriginalSystemState){return this.equipmentReady?originalSystemLayout(this.equipmentTables!,money,state):undefined;}
 get groupLabels(){return this.pdaGroups??[];}
 pdaPlan(view:PdaView,count:number,page:number,money:number,cp:number){return this.pdaReady?originalPdaLayout(view,count,page,this.equipmentTables!,money,cp):undefined;}
 private equipment?:(ReturnType<typeof originalEquipmentLayout>&{textLayers?:ScreenTextLayer[]});
 get equipmentReady(){return !!this.menu&&!!this.menu2&&!!this.equipmentTables;}
 equipmentPlan(actors:Parameters<typeof originalEquipmentLayout>[0],selection:Parameters<typeof originalEquipmentLayout>[1],candidateCount:number,money:number){return this.equipmentReady?{...originalEquipmentLayout(actors,selection,candidateCount,this.equipmentTables!,money),textLayers:[] as ScreenTextLayer[]}:undefined;}
 constructor(private readonly layer:HTMLCanvasElement,private readonly cursor:HTMLCanvasElement,
  private readonly screen:HTMLCanvasElement){
  this.ctx=layer.getContext('2d')!;this.cursorCtx=cursor.getContext('2d')!;
 }
 install(menu:SpriteArchive|undefined,menu2:SpriteArchive|undefined,tables:OriginalFieldUiTables|undefined,equipmentTables?:EquipmentUiTables,exe?:Uint8Array){
  this.menu=menu;this.menu2=menu2;this.tables=tables;this.equipmentTables=equipmentTables;this.pdaGroups=undefined;if(exe)try{this.pdaGroups=readPdaGroupLabels(exe);}catch{/* optional original page projection */}
  this.partyNames=[];if(exe)try{this.partyNames=readOriginalPartyNames(exe);}catch{/* unknown name table: retain entity IDs */}this.cache.clear();this.palette=undefined;this.lastKey='';this.warning=undefined;this.clear();
 }
 clear(){
  this.ctx.clearRect(0,0,320,200);this.cursorCtx.clearRect(0,0,320,200);
  this.point=undefined;this.cursorFrame=undefined;this.hud=[];this.pda=undefined;this.skin=false;this.equipment=undefined;this.pagePlan=undefined;this.speech=undefined;this.resetSpeechStages();this.lastKey='';this.screen.style.cursor='';
 }
 private image(bank:SpriteArchive,frameIndex:number){
  const key=(bank===this.menu?'menu:':'menu2:')+frameIndex;
  const previous=this.cache.get(key);if(previous)return previous;
  const f=bank.frame(frameIndex),img=new ImageData(f.width,f.height),rgb=this.rgb!;
  for(let i=0;i<f.indices.length;i++)if(f.kinds[i]===1){
    const c=f.indices[i]*3,j=i*4;img.data[j]=rgb[c];img.data[j+1]=rgb[c+1];img.data[j+2]=rgb[c+2];img.data[j+3]=255;
  }
  // The selected original UI art is painted on a transparent host
  // layer. Any background-lookup pixel remains transparent; the
  // native compositing contract is still separate from this layer.
  if(f.kinds.includes(2))this.warning='部分界面图元含原版背景查表，透明层未实现该像素';
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d')!.putImageData(img,0,0);
  if(this.cache.size>=160)this.cache.clear();this.cache.set(key,c);return c;
 }
 private glyph(ctx:CanvasRenderingContext2D,bank:SpriteArchive,frame:number,x:number,y:number,flipX=false,clipWidth?:number){
  // putImageData would erase pixels under transparent cursor/clock
  // glyphs. Use an offscreen canvas and alpha compositing.
  const c=this.image(bank,frame);
  if(flipX){ctx.save();ctx.translate(x+c.width,y);ctx.scale(-1,1);ctx.drawImage(c,0,0);ctx.restore();}
  else if(clipWidth!==undefined){const w=Math.max(0,Math.min(c.width,clipWidth));if(w)ctx.drawImage(c,0,0,w,c.height,x,y,w,c.height);}
  else ctx.drawImage(c,x,y);
 }
 /** Paint a local original portrait for the modern compact battle strip.
  * Missing or unsupported art keeps the caller's readable name. */
 paintBattlePortrait(out:HTMLCanvasElement,frame:number|undefined){
  if(!this.menu||!this.rgb||frame===undefined||frame<0||frame>=this.menu.count)return false;
  const c=this.image(this.menu,frame),ctx=out.getContext('2d')!;
  ctx.clearRect(0,0,out.width,out.height);ctx.imageSmoothingEnabled=false;
  ctx.drawImage(c,0,0,Math.min(c.width,out.width),Math.min(c.height,out.height));
  return true;
 }
 render(resources:OriginalGameResources,session:OriginalGameSession,enabled:boolean,showHud:boolean,showPda:boolean,showSpeech=false,clockMode:'follow'|'show'|'hide'='follow',equipment?:ReturnType<NativeGameUi['equipmentPlan']>,pagePlan?:PdaPagePlan,instantSpeech=false){
  this.useNative=enabled;
  if(!enabled||!this.menu||!this.tables){this.clear();return;}
  const w=session.displayWorld,m=resources.loadMap(w.world.entry(w.entryId)),pal=Uint8Array.from(w.chnaPalette?.current??m.tiles.palette6);
  if(!this.palette||pal.some((n,i)=>n!==this.palette![i])){
   this.palette=pal;this.rgb=expandVgaPalette(pal);this.cache.clear();this.lastKey='';
  }
  this.hud=[];this.pda=undefined;this.skin=showPda&&!!this.menu2;
  this.equipment=this.skin?equipment:undefined;this.pagePlan=this.skin?pagePlan:undefined;
  if(showHud&&w.chnaControls){
   const clock=w.globals.worldTime,t=this.tables,
    q=projectOriginalFieldUi(t,{hour:clock.hour,minute:clock.minute,control:clockMode==='show'?w.chnaControls.control&~16:clockMode==='hide'?w.chnaControls.control|16:w.chnaControls.control,creativePoints:w.chnaParty?.creativePoints??0,flags:session.displayScript.flags});
   // Use the original green PDA frame65 with the existing stable
   // item-menu owner. Do not substitute frame329 (rest) or invent
   // the still-unmigrated original 293BD rest loop.
   this.hud=q.filter(g=>g.frameIndex!==65);
   if(session.fieldItemsAvailable){
    const {x,y}=t.pda;this.hud.push({frameIndex:65,x,y});this.pda={x,y,width:41,height:31};
   }
  }
  this.speech=undefined;this.speechClip=undefined;
  const ev=session.event;
  if(ev!==this.speechEvent){this.resetSpeechStages();this.speechEvent=ev;}
  this.speechStageCount=0;
  let revealSupported=false,scrollSupported=false;
  if(showSpeech&&ev?.kind==='dialogue'&&resources.chainFont&&ev.instruction.dialogue.text===ev.text){
   const i=ev.instruction,cam=w.chnaCamera;
   let anchor:OriginalSpeechAnchor|undefined;
   if(cam&&w.leader&&w.chnaLead&&i.speaker==='player'&&!w.chnaLeadHidden){
    const p=originalMapByteAnchor(m.grid,w.leader.offset),f=w.chnaLead.frame;
    anchor={x:p.pixelX-cam.x*8+f.offsetX+10,y:p.pixelY-cam.y*8+10,player:true,offsetY:f.offsetY};
   }else if(cam&&i.speaker==='current-entity'){
    const req=w.pendingScript??session.committedWorld.pendingScript,entry=w.world.entry(w.entryId),
     slot=req?.scene===w.entryId?req.slot:undefined,f=slot===undefined?undefined:w.actors[slot]?.pose;
    if(slot!==undefined&&f&&entry.entities.records[slot]){
     const p=originalMapByteAnchor(m.grid,entry.entities.prefixValues[slot]);
     anchor={x:p.pixelX-cam.x*8+f.offsetX,y:p.pixelY-cam.y*8,player:entry.entities.records[slot].field00===1,offsetY:f.offsetY};
    }
   }else if(i.speaker==='selected-entity')anchor=projectSelectedSpeechAnchor(i,w,m.grid);
   else if(i.opcode===0x35&&i.screenPosition)anchor={...i.screenPosition,player:false};
   if(anchor){
    const style=w.chnaPresentation?.screenTextStyle??resources.initialScreenTextStyle;
    // Standard original dialogue uses a black glyph on pale tiles;
    // avoid applying the unrelated direct-screen white ink default.
    const inkStyle={...style,ink:0,shadow:0,plain:true,outline:undefined};
    const valid=(plan:NonNullable<ReturnType<typeof projectOriginalSpeechBubble>>)=>plan.text.glyphs.every(q=>resources.chainFont!.glyph(q.code,false)!==undefined);
    const plan=projectOriginalSpeechBubble(i,anchor,inkStyle);
    if(plan&&valid(plan)){
     this.speech=plan;
     // Single-page reveal; complex controls and portraits retain fallback.
     const steps=originalSpeechRevealSteps(i,plan);
     if(steps&&(steps.length>1||ev.presentation?.skipPause&&steps.length>0)){
      revealSupported=true;
      if(!this.speechReveal)this.speechReveal=new OriginalSpeechReveal(steps,ev.presentation);
      else if(steps.length!==this.speechReveal.steps.length||steps.some((v,n)=>v!==this.speechReveal!.steps[n])){
       // A changed layout on the same event must not restart typing.
       this.speechReveal=new OriginalSpeechReveal(steps,ev.presentation);this.speechReveal.advance(true);
      }
      if(instantSpeech)this.speechReveal.advance(true);
      if(!this.speechReveal.complete)this.speech={...plan,text:{...plan.text,glyphs:plan.text.glyphs.slice(0,this.speechReveal.visible)}};
     }
    }
    else if(!plan){
     const scrollKey=JSON.stringify([anchor,inkStyle]);
     if(this.speechScrollKey!==scrollKey){
      const previous=this.speechScroll;
      const stages=projectOriginalScrollingSpeechPlayback(i,anchor,inkStyle);
      this.speechScroll=stages?.every(s=>s.every(f=>valid(f.plan)))?new OriginalScrollingSpeechReveal(stages,ev.presentation):undefined;
      this.speechScrollKey=scrollKey;
      if(previous)this.speechScroll?.finishStage(previous.stage);
     }
     const scroll=this.speechScroll;
     if(scroll){
      scrollSupported=true;if(instantSpeech)scroll.finishStage();
      this.speechStage=scroll.stage;this.speechStageCount=scroll.stages.length;
      this.speech=scroll.frame.plan;
      if(scroll.frame.kind==='scroll'){
       const r=this.speech.rectangle;this.speechClip={x:r.x+10,y:r.y+4,width:i.width*16,height:i.lines*16};
      }
     }else{
      const stages=projectOriginalScrollingSpeech(i,anchor,inkStyle);
      if(stages?.every(valid)){
       this.speechStageCount=stages.length;this.speechStage=Math.min(this.speechStage,stages.length-1);
       this.speech=stages[this.speechStage];
      }
     }
    }
   }
  }
  if(!this.speechStageCount)this.speechStage=0;
  if(!revealSupported)this.speechReveal=undefined;
  if(!scrollSupported){this.speechScroll=undefined;this.speechScrollKey=undefined;}
  const key=JSON.stringify([this.hud,this.skin,this.speech,this.speechClip,this.equipment,this.pagePlan]);
  if(key!==this.lastKey){
   this.ctx.clearRect(0,0,320,200);this.lastKey=key;
   for(const g of this.hud)this.glyph(this.ctx,this.menu,g.frameIndex,g.x,g.y,g.flipX);
   const plan=this.equipment??this.pagePlan;
   if(plan){
    if(this.pagePlan?.map){
     const q=this.pagePlan.map,indices=originalPdaMapCrop(resources.pdaMap.image,q.x,q.y),pixels=this.ctx.createImageData(320,200),rgb=this.rgb!;
     for(let i=0;i<indices.length;i++){const p=indices[i]*3,k=i*4;pixels.data[k]=rgb[p];pixels.data[k+1]=rgb[p+1];pixels.data[k+2]=rgb[p+2];pixels.data[k+3]=255;}
     this.ctx.putImageData(pixels,0,0);
    }
    for(const g of plan.glyphs)this.glyph(this.ctx,g.bank==='menu'?this.menu:this.menu2!,g.frame,g.x,g.y,false,g.clipWidth);
    const marker=this.pagePlan?.map?.marker;
    if(marker){
     // Native frame201 is a location marker, not a teleport target.
     // Keep the entire sprite clipped inside the visible map window.
     this.ctx.save();this.ctx.beginPath();this.ctx.rect(34,36,249,123);this.ctx.clip();
     this.glyph(this.ctx,this.menu,201,marker.x,marker.y);this.ctx.restore();
    }
    if(resources.chainFont&&plan.textLayers?.length){
     const pixels=this.ctx.getImageData(0,0,320,200);
     paintScreenText(pixels.data,pal,resources.chainFont,plan.textLayers);this.ctx.putImageData(pixels,0,0);
    }
   }
   else if(this.skin){
    this.glyph(this.ctx,this.menu2!,2,0,0);
    this.glyph(this.ctx,this.menu2!,50,11,10);
   }
   if(this.speech){
    for(const g of this.speech.glyphs)this.glyph(this.ctx,this.menu,g.frameIndex,g.x,g.y);
    const pixels=this.ctx.getImageData(0,0,320,200);
    paintScreenText(pixels.data,pal,resources.chainFont!,[this.speech.text],this.speechClip);this.ctx.putImageData(pixels,0,0);
   }
  }
  this.drawCursor(resources,session);
 }
 hitPda(x:number,y:number){return this.useNative&&!!this.pda&&originalUiHit(x,y,this.pda);}
 move(resources:OriginalGameResources,session:OriginalGameSession,x:number,y:number){
  this.point={x,y};try{this.drawCursor(resources,session);}catch{this.leave();this.warning='原版鼠标图元不可用，已恢复系统指针';}
 }
 leave(){this.point=undefined;this.cursorFrame=undefined;this.cursorCtx.clearRect(0,0,320,200);this.screen.style.cursor='';}
 private drawCursor(resources:OriginalGameResources,session:OriginalGameSession){
  this.cursorCtx.clearRect(0,0,320,200);this.cursorFrame=undefined;this.screen.style.cursor='';
  if(!this.useNative||!this.menu||!this.rgb||!this.point||session.phase==='stopped')return;
  const {x,y}=this.point,w=session.displayWorld;
  let f=34; // actual original general arrow
  if(session.phase==='field'&&!session.fieldItemMenuOpen&&session.fieldInputReady&&w.leader&&w.chnaCamera&&!w.chnaLeadHidden){
   const a=originalMapByteAnchor(resources.loadMap(w.world.entry(w.entryId)).grid,w.leader.offset);
   f=originalFieldCursorFrame(x,y,a.pixelX-w.chnaCamera.x*8,a.pixelY-w.chnaCamera.y*8);
   if(this.hitPda(x,y))f=30;
   else{
    // Read-only native pointer hit scan. Hover cannot halt gameplay
    // if a legacy resource has an unsupported pointer extent.
    try{const hit=session.pointerTarget(x,y);if(hit){const word=w.world.entry(w.entryId).entities.records[hit.slot].field14;f=word&0x8000?107+((session.frameCount>>>2)&1):31;}}
    catch{this.warning='部分原版指针目标尚未支持';}
   }
  }else if(session.battle?.selectedCommand==='attack')f=291;
  // @2D5F2..2D625: general pointer, PDA and attack target do not bob.
  const bob=[291,30,34].includes(f)?0:((session.frameCount>>>2)&1);
  this.glyph(this.cursorCtx,this.menu,f,x,y+bob);
  this.cursorFrame=f;this.screen.style.cursor='none';
 }
 snapshot(){return {enabled:this.useNative,menuBank:!!this.menu,menu2Bank:!!this.menu2,hud:this.hud.map(x=>({...x})),pda:this.pda,cursorFrame:this.cursorFrame,skin:this.skin,pdaPage:this.pagePlan?{view:this.pagePlan.view,page:this.pagePlan.page,pages:this.pagePlan.pages,rows:this.pagePlan.rows.length,glyphs:this.pagePlan.glyphs.length,bitmapRows:this.pagePlan.textLayers.length,party:this.pagePlan.party,recovery:this.pagePlan.recovery,records:this.pagePlan.records,map:this.pagePlan.map,system:this.pagePlan.system}:undefined,equipment:this.equipment?{slot:this.equipment.slot,equipmentSlot:this.equipment.equipmentSlot,page:this.equipment.page,pages:this.equipment.pages,glyphs:this.equipment.glyphs.length,bitmapRows:this.equipment.textLayers?.length??0}:undefined,speech:this.speech?{rectangle:this.speech.rectangle,glyphs:this.speech.text.glyphs.length,borderTiles:this.speech.glyphs.length,...(this.speechReveal&&!this.speechReveal.complete?{typing:true,totalGlyphs:this.speechReveal.steps.at(-1),...(this.speechReveal.timed?{timed:true}:{})}:{}),...(this.speechScroll&&!this.speechScroll.stageComplete?{typing:true,totalGlyphs:this.speechScroll.totalGlyphs,...(this.speechScroll.timed?{timed:true}:{}),...(this.speechScroll.frame.kind==='scroll'?{scrollPixels:this.speechScroll.frame.shift}:{})}:{}),...(this.speechStageCount>1?{stage:this.speechStage+1,stages:this.speechStageCount}:{})}:undefined,warning:this.warning};}
}
