import type {DialogueInstruction} from '../script/ChapterScripts.js';
import type {projectOriginalSpeechBubble,OriginalScrollFrame} from './OriginalSpeechBubble.js';

type SpeechPlan=NonNullable<ReturnType<typeof projectOriginalSpeechBubble>>;
/** @2E443..2E484 draws each full-width glyph before waiting; a full
 * column count branches to @2E31C instead of waiting. Spaces, C/M,
 * and row resets do not independently wait. This projects only the
 * draw boundaries of a verified single page, not DOS timer frequency.
 * Reject ambiguous raw spans rather than animate a guessed token order. */
export function originalSpeechRevealSteps(i:DialogueInstruction,plan:SpeechPlan):number[]|undefined{
 const {width:cols,lines:rows,dialogue}=i,tokens=dialogue.tokens;
 if(![0,0x1b,0x1d,0x35].includes(i.opcode)||i.portraitWords.length||dialogue.autoClose||
    !Number.isSafeInteger(cols)||cols<1||cols>18||!Number.isSafeInteger(rows)||rows<1||rows>11||
    !tokens.every(t=>t.kind==='newline'||t.kind==='format'&&t.raw?.length===2&&[67,77].includes(t.raw[0])||
     t.kind==='text'&&(t.value===' '&&!t.raw||t.raw?.length===2&&t.raw[0]>=128&&t.raw[0]<=255)))return undefined;
 const header=i.opcode===0x35?10:i.opcode===0x1d?8:6;
 if(dialogue.nextOffset-i.offset!==header+tokens.reduce((n,t)=>n+(t.kind==='text'&&!t.raw?1:2),0)+2)return undefined;
 const left=plan.rectangle.x+10,top=plan.rectangle.y+4,steps:number[]=[];
 let row=0,x=0,half=0,remaining=cols,drawn=0;
 for(let n=0;n<tokens.length;n++){
  if(row>=rows)return undefined;
  const t=tokens[n];let wrap=t.kind==='newline';
  if(t.kind==='text'){
   const space=!t.raw,advance=space?8:16;
   if(remaining<=0||x+advance>cols*16)return undefined;
   if(space){if(++half===2){half=0;remaining--;}}
   else{
    const g=plan.text.glyphs[drawn++];
    if(!g||g.x!==left+x||g.y!==top+row*16||g.code!==((t.raw![0]<<8)|t.raw![1]))return undefined;
    wrap=--remaining===0;
    if(!wrap)steps.push(drawn);
   }
   x+=advance;
  }
  if(wrap){row++;x=0;half=0;remaining=cols;if(row<rows&&tokens[n+1]?.kind==='newline')n++;}
 }
 if(drawn!==plan.text.glyphs.length)return undefined;
 if(drawn&&steps.at(-1)!==drawn)steps.push(drawn);
 return steps;
}
/** Host-only cursor: first draw group is visible immediately. A tick
 * or a fast-reveal confirmation never consumes the underlying event. */
export class OriginalSpeechReveal{
 private index=0;
 private waited=0;
 /** Explicit 42 delay uses the same nominal 512 units/500ms conversion
  * as the existing host demo wait. It is not a measured DOS clock. */
 readonly ticksPerGroup:number;
 readonly timed:boolean;
 readonly skipPause:boolean;
 constructor(readonly steps:readonly number[],presentation?:{timer?:number;skipPause?:boolean}){
  const timer=presentation?.timer;
  this.timed=timer!==undefined&&Number.isInteger(timer)&&timer>0&&timer<=65535;
  this.ticksPerGroup=this.timed?Math.max(1,Math.ceil(timer!*500/(512*60))):1;
  this.skipPause=presentation?.skipPause===true;
 }
 /** A timer override bypasses the original input-to-fast-draw branch
  * (@2E48E). Consume the input without acknowledging the script. */
 confirm(){if(this.complete)return false;if(!this.timed)this.advance(true);return true;}
 /** Return whether this tick actually changed the displayed prefix. */
 tick(instant=false){
  if(this.complete)return false;
  if(instant)return this.advance(true);
  if(++this.waited<this.ticksPerGroup)return false;
  return this.advance();
 }
 get autoContinue(){return this.complete&&this.skipPause;}
 get visible(){return this.steps[this.index]??0;}
 get complete(){return this.index>=this.steps.length-1;}
 advance(instant=false){
  if(this.complete)return false;
  this.index=instant?this.steps.length-1:this.index+1;this.waited=0;return true;
 }
}

/** Presentation-only scrolling cursor. Intermediate native waits always
 * require confirmation; 3C only bypasses the final wait. Each 4px move
 * uses one nominal host tick, not the original framebuffer wait loop. */
export class OriginalScrollingSpeechReveal{
 private page=0;
 private index=0;
 private waited=0;
 readonly timed:boolean;
 readonly skipPause:boolean;
 readonly ticksPerGroup:number;
 constructor(readonly stages:readonly (readonly OriginalScrollFrame[])[],presentation?:{timer?:number;skipPause?:boolean}){
  if(!stages.length||stages.some(s=>!s.length))throw Error('Empty scrolling speech playback');
  const clock=new OriginalSpeechReveal([],presentation);
  this.timed=clock.timed;this.skipPause=clock.skipPause;this.ticksPerGroup=clock.ticksPerGroup;
 }
 get stage(){return this.page;}
 get frame(){return this.stages[this.page][this.index];}
 get stageComplete(){return this.index===this.stages[this.page].length-1;}
 get autoContinue(){return this.stageComplete&&this.page===this.stages.length-1&&this.skipPause;}
 get totalGlyphs(){return this.stages[this.page].at(-1)!.plan.text.glyphs.length;}
 /** Used only when a changed anchor invalidates an existing view. */
 finishStage(stage=this.page){
  const next=Math.max(0,Math.min(stage,this.stages.length-1));
  const changed=this.page!==next||!this.stageComplete;
  this.page=next;this.index=this.stages[next].length-1;this.waited=0;return changed;
 }
 confirm(){
  if(!this.stageComplete){if(!this.timed)this.finishStage();return true;}
  if(this.page===this.stages.length-1)return false;
  this.page++;this.index=0;this.waited=0;return true;
 }
 tick(instant=false){
  if(this.stageComplete)return false;
  if(instant)return this.finishStage();
  const next=this.stages[this.page][this.index+1];
  const cadence=this.frame.kind==='scroll'||next.kind==='scroll'?1:this.ticksPerGroup;
  if(++this.waited<cadence)return false;
  this.index++;this.waited=0;return true;
 }
}
