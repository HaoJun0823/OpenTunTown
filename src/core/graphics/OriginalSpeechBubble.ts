import type {DialogueInstruction} from '../script/ChapterScripts.js';
import {projectScreenText,type ScreenTextStyle} from './ScreenText.js';
import type {FieldUiGlyph} from './OriginalFieldUi.js';
import type {OriginalSpeechAnchor} from './OriginalSpeechAnchor.js';
/** Original @1F106/@2E92D bounded bubble layout for a known speaker
 * anchor. Keep native 11-pixel edge tiles and 16-pixel center cells.
 * This is a static complete-text projection, not the native typing clock. */
export function projectOriginalSpeechBubble(i:DialogueInstruction,anchor:OriginalSpeechAnchor,style:ScreenTextStyle){
 const cols=i.width,rows=i.lines;
 if(i.portraitWords.length||!Number.isSafeInteger(cols)||cols<1||cols>18||
   !Number.isSafeInteger(rows)||rows<1||rows>11||
   ![anchor.x,anchor.y].every(n=>Number.isSafeInteger(n)&&n>=-0x80000000&&n<=0x7fffffff)||
   i.dialogue.tokens.some(t=>!['text','newline','format'].includes(t.kind)))return undefined;
 // @2E2C0..2E2EF: ASCII spaces advance 8px; every second
 // space consumes one column, independently of intervening glyphs.
 // @2E457..2E464: only full-width glyphs auto-wrap on zero.
 // @2E312..2E362: explicit ## and automatic wrap share the
 // row reset; after a nonfinal row advance, consume ONE adjacent ##.
 // C/M (@2E36B..2E38C) consume no width and keep their color state.
 let dialogue=i.dialogue;
 const tokens=dialogue.tokens;
 const panel=[0,0x1b,0x1d,0x35,0x4f].includes(i.opcode);
 if(panel&&tokens.every(t=>t.kind==='newline'||
    t.kind==='format'&&t.raw?.length===2&&[67,77].includes(t.raw[0])||
    t.kind==='text'&&(t.value===' '&&!t.raw||t.raw?.length===2&&t.raw[0]>=128&&t.raw[0]<=255))){
  // The decoder may discard unknown low lead bytes (@2E43D).
  // Token adjacency then need not imply raw adjacency. Complex control
  // streams require an exact byte-span match including header and trailer;
  // leave ambiguous streams to the readable fallback.
  const header=i.opcode===0x4f?12+((i.flags&2)?2:0):i.opcode===0x35?10:i.opcode===0x1d?8:6;
  const bytes=tokens.reduce((n,t)=>n+(t.kind==='text'&&!t.raw?1:2),0);
  const adjacent=i.dialogue.nextOffset-i.offset===header+bytes+2+(i.dialogue.autoClose?2:0);
  if(!adjacent&&tokens.some(t=>t.kind==='newline'||t.kind==='format'))return undefined;
  const wrapped:typeof tokens=[];
  let remaining=cols,half=0,px=0,line=0;
  for(let n=0;n<tokens.length;n++){
   const t=tokens[n];
   if(line>=rows)return undefined; // original next-page path not projected
   let advance=false;
   if(t.kind==='newline')advance=true;
   else if(t.kind==='format')wrapped.push(t);
   else{
    const space=!t.raw;
    if(remaining<=0)return undefined; // space exhaustion cannot auto-wrap
    px+=space?8:16;
    if(px>cols*16)return undefined; // no off-panel writes
    wrapped.push(t);
    if(space){if(++half===2){half=0;remaining--;}}
    else if(--remaining===0)advance=true;
   }
   if(advance){
    line++;remaining=cols;half=0;px=0;
    if(line<rows){
     wrapped.push({kind:'newline',value:'\n'});
     if(tokens[n+1]?.kind==='newline'){
      n++;
     }
    }
   }
  }
  dialogue={...dialogue,tokens:wrapped};
 }
 // Never clip away dialogue text to fit an unrecognized original
 // wrapping or control sequence. Fall back to the accessible panel.
 let col=0,row=0;
 for(const t of dialogue.tokens){
  if(t.kind==='newline'){col=0;row++;continue;}
  if(t.kind==='format')continue;
  col+=t.value===' '&&!t.raw?8:16;
  if(col>cols*16+1||row>=rows)return undefined;
 }
 // @1F125..1F1EC unsigned tests: negative or >=60000 origins
 // become zero. EDI is explicitly zeroed on the lower branch; the
 // upper branch clears the saved GF Y offset. Neither adds GF Y to
 // the rectangle origin. @2E937..2E9E0 reserves 8px below a lower
 // box and 19px below an upper box (not just the visible 7px border).
 const above=!!(i.flags&0x8000)||(anchor.y>>>0)>100,
  width=22+cols*16,height=7+rows*16;
 const origin=(n:number)=>(n>>>0)<60000?n>>>0:0;
 const x=Math.min(320-width,origin(anchor.x-cols*8)),
  y=Math.max(0,Math.min(200-rows*16-(above?19:8),origin(above?anchor.y-rows*16-10:anchor.y)));
 const base=anchor.player?0:12,glyphs:FieldUiGlyph[]=[];
 const add=(frameIndex:number,px:number,py:number)=>glyphs.push({frameIndex,x:px,y:py});
 const strip=(n:number,py:number)=>{
   add(base+n,x,py);
   for(let c=0;c<cols;c++)add(base+n+1,x+11+c*16,py);
   add(base+n+2,x+11+cols*16,py);
 };
 strip(0,y);
 for(let r=0;r<rows-1;r++)strip(3,y+11+r*16);
 strip(6,y+11+(rows-1)*16);
 // @203EF/@20C2E set 8144 bit1 for screen/movie dialogue, so
 // @2E154 bypasses the tail. For map actors use only the known signed
 // GF Y offset (@1F0C8/@1F996), not a sprite-height approximation.
 // The unsigned compare deliberately preserves the near-top branch.
 // Canvas clipping handles partial offscreen original 8x9 tail art.
 if([0,0x1b,0x1d].includes(i.opcode)&&anchor.offsetY!==undefined&&
    Number.isSafeInteger(anchor.offsetY)&&anchor.offsetY>=-0x80000000&&anchor.offsetY<=0x7fffffff){
  const bottom=y+11+(rows-1)*16;
  const show=above?((bottom+10)>>>0)<=(anchor.y>>>0):((y-17)>>>0)>=origin(anchor.y+anchor.offsetY);
  const tx=(anchor.x+10)|0,ty=above?bottom+10:y-7;
  if(show&&tx>-8&&tx<320&&ty>-9&&ty<200)
   add(above?(anchor.player?62:21):(anchor.player?9:63),tx,ty);
 }
 let text:ReturnType<typeof projectScreenText>['layer'];
 try{text=projectScreenText({opcode:0x5e,x:x+10,y:y+4,dialogue},style).layer;}catch{return undefined;}
 if(text.glyphs.some(g=>g.x+16>x+width||g.y+15>y+height))return undefined;
 return {glyphs,text,rectangle:{x,y,width,height}};
}

/** Map panels with a known raw-token span, overflowing the final row.
 * @2E276 initializes the scroll counter to lines-1; @2E541 first
 * checks for $$, otherwise @2E553..2E574 waits when the counter
 * reaches lines. @2E579..2E63D scrolls up one 16px row, resets X,
 * columns and half-space count, and keeps Y on the bottom row.
 * Project only the stable acknowledgement boundaries (not the four
 * animated substeps or native timing/input registers). No script state
 * is written. Explicit %%/&&, portraits and ** remain unsupported. */
type SpeechPlan=NonNullable<ReturnType<typeof projectOriginalSpeechBubble>>;
export interface OriginalScrollFrame{plan:SpeechPlan;kind:'draw'|'scroll';shift?:number}
/** The same native acknowledgement windows, with draw groups and four
 * 4px glyph-only scroll projections. The host clips the moving text to
 * its interior; this is not a copy of the original indexed framebuffer. */
export function projectOriginalScrollingSpeechPlayback(i:DialogueInstruction,anchor:OriginalSpeechAnchor,style:ScreenTextStyle){
 return projectScroll(i,anchor,style,true)?.playback;
}
export function projectOriginalScrollingSpeech(i:DialogueInstruction,anchor:OriginalSpeechAnchor,style:ScreenTextStyle){
 return projectScroll(i,anchor,style,false)?.stages;
}
function projectScroll(i:DialogueInstruction,anchor:OriginalSpeechAnchor,style:ScreenTextStyle,detailed:boolean){
 const {width:cols,lines:rows,dialogue}=i,tokens=dialogue.tokens;
 if(![0,0x1b,0x1d,0x35].includes(i.opcode)||i.portraitWords.length||dialogue.autoClose||
    !Number.isSafeInteger(cols)||cols<1||cols>18||!Number.isSafeInteger(rows)||rows<1||rows>11||
    !tokens.every(t=>t.kind==='newline'||t.kind==='format'&&t.raw?.length===2&&[67,77].includes(t.raw[0])||
      t.kind==='text'&&(t.value===' '&&!t.raw||t.raw?.length===2&&t.raw[0]>=128&&t.raw[0]<=255)))return undefined;
 const header=i.opcode===0x35?10:i.opcode===0x1d?8:6;
 if(dialogue.nextOffset-i.offset!==header+tokens.reduce((n,t)=>n+(t.kind==='text'&&!t.raw?1:2),0)+2)return undefined;
 // Reuse the existing frame geometry, not a fabricated native page.
 const frame=projectOriginalSpeechBubble({...i,dialogue:{...dialogue,tokens:[],text:''}},anchor,style);
 if(!frame)return undefined;
 const {rectangle,glyphs}=frame,left=rectangle.x+10,top=rectangle.y+4;
 const windows:ScreenGlyph[][]=Array.from({length:rows},()=>[]),stages:NonNullable<ReturnType<typeof projectOriginalSpeechBubble>>[]=[];
 type StageGlyph=ScreenGlyph;
 const playback:OriginalScrollFrame[][]=[];let frames:OriginalScrollFrame[]=[];
 let line=0,remaining=cols,half=0,px=0,scrollCount=rows-1,scrolls=0,ink=style.ink,shadow=style.shadow;
 const plan=(shift=0):SpeechPlan=>{
  const visible:StageGlyph[]=windows.flatMap((row,y)=>row.map(g=>({...g,y:top+y*16-shift}))).filter(g=>g.y+16>top);
  return {rectangle,glyphs,text:{opcode:0x5e,text:dialogue.text,glyphs:visible}};
 };
 const draw=()=>{if(detailed)frames.push({kind:'draw',plan:plan()});};
 const snapshot=()=>{
  const final=plan();stages.push(final);
  if(detailed){
   // A wait may immediately follow the previous draw group. Preserve
   // an exact stable gate even if the last step was a scroll substep.
   const last=frames.at(-1);
   if(last?.kind!=='draw'||JSON.stringify(last.plan.text.glyphs)!==JSON.stringify(final.text.glyphs))frames.push({kind:'draw',plan:final});
   playback.push(frames);frames=[];
  }
 };
 for(let n=0;n<tokens.length;n++){
  const t=tokens[n];let advance=false;
  if(t.kind==='newline')advance=true;
  else if(t.kind==='format'){
   if(t.raw![0]===67)ink=t.raw![1];else shadow=t.raw![1];
  }else{
   const space=!t.raw,step=space?8:16;
   if(remaining<=0||px+step>cols*16)return undefined;
   if(!space)windows[line].push({...style,x:left+px,y:0,code:t.raw![0]*256+t.raw![1],ink,shadow});
   px+=step;
   if(space){if(++half===2){half=0;remaining--;}}
   else if(--remaining===0)advance=true;
   else draw();
  }
  if(!advance)continue;
  remaining=cols;half=0;px=0;
  if(line+1<rows){line++;if(tokens[n+1]?.kind==='newline')n++;continue;}
  // The raw $$ lookahead bypasses scroll and intermediate wait.
  if(n+1===tokens.length)break;
  if(++scrollCount===rows){snapshot();scrollCount=0;}
  if(detailed)for(const shift of [4,8,12,16])frames.push({kind:'scroll',shift,plan:plan(shift)});
  windows.shift();windows.push([]);scrolls++;
  // No adjacent ## absorption on the bottom-row scroll path.
 }
 if(!scrolls)return undefined;
 snapshot();
 if(stages.some(s=>s.text.glyphs.some(g=>g.x+16>rectangle.x+rectangle.width||g.y+15>rectangle.y+rectangle.height)))return undefined;
 return {stages,playback};
}
type ScreenGlyph=ReturnType<typeof projectScreenText>['layer']['glyphs'][number];
