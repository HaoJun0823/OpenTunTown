import type {ResultGlyph} from './OriginalResultUi.js';
/** Original @34079/@34119/@3445A waits for 2/3/4 RTC second
 * changes. @340BE increments one CP per 50 original timer ticks.
 * The modern host advances this isolated preview at a nominal
 * 60ms per callback, NOT an asserted DOS hardware clock mapping. */
export type ResultPlaybackPhase='reward-hold'|'creative-count'|'reward-rest'|'growth-hold'|'done';
export interface ResultPlaybackState{
 readonly phase:ResultPlaybackPhase;
 readonly base:number;readonly award:number;readonly pages:number;
 readonly page:number;readonly remaining:number;readonly counted:number;
}
export type ResultPlaybackEvent='creative-start'|'creative-stop';
const hold=(seconds:number)=>Math.ceil(seconds*1000/60);
export function createResultPlayback(base:number,award:number,pages:number):ResultPlaybackState{
 if(!Number.isSafeInteger(base)||base<0||!Number.isSafeInteger(award)||award<0||award>9999||
    base+award>9999999||!Number.isInteger(pages)||pages<1||pages>64)
   throw Error('Original result playback exceeds bounded preview');
 return {phase:'reward-hold',base,award,pages,page:0,remaining:hold(2),counted:0};
}
export function advanceResultPlayback(state:ResultPlaybackState,steps=1){
 if(!Number.isInteger(steps)||steps<1||steps>8)throw Error('Invalid result playback step');
 let s={...state};const events:ResultPlaybackEvent[]=[];
 for(let i=0;i<steps&&s.phase!=='done';i++){
   if(s.phase==='creative-count'){
     s.counted++;
     if(s.counted===s.award){
       events.push('creative-stop');s.phase='reward-rest';s.remaining=hold(3);
     }
     continue;
   }
   if(--s.remaining>0)continue;
   if(s.phase==='reward-hold'){
     if(s.award){s.phase='creative-count';events.push('creative-start');}
     else{s.phase='reward-rest';s.remaining=hold(3);}
   }else if(s.phase==='reward-rest'){
     if(s.pages>1){s.phase='growth-hold';s.page=1;s.remaining=hold(4);}
     else{s.phase='done';s.remaining=0;}
   }else if(s.phase==='growth-hold'){
     if(s.page+1<s.pages){s.page++;s.remaining=hold(4);}
     else{s.phase='done';s.remaining=0;}
   }
 }
 return {state:s,events};
}
/** Skip releases the sound once and completes only the DISPLAY total.
 * The original CHNA battle owner is still the sole reward committer. */
export function skipResultPlayback(s:ResultPlaybackState){
 const events:ResultPlaybackEvent[]=s.phase==='creative-count'?['creative-stop']:[];
 const state:ResultPlaybackState={...s,phase:'done',remaining:0,counted:s.award};
 return {state,events};
}
/** Original @124A8: changed odd CP uses frame328, changed even
 * CP frame327. @12500: 306 digit base, four-pixel right advance.
 * Overlay preview draws the final CP at completion instead of
 * reproducing the original interrupted display's stale last digit. */
export function creativeResultGlyphs(s:ResultPlaybackState,position:{x:number;y:number}):ResultGlyph[]{
 if(!s.award||!s.counted)return [];
 const value=s.base+s.counted,{x,y}=position,digits=String(value);
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+41>320||y+20>200||
   digits.length>7)throw Error('Original CP preview coordinates unsupported');
 return [{frameIndex:value%2?328:327,x,y},...[...digits].map((d,i)=>({
   frameIndex:306+Number(d),x:x+30-(digits.length-1-i)*4,y:y+9}))];
}

/** One original 20179 request per entered growth page. Identical
 * sequence IDs are still deduplicated by the existing audio owner. */
export function enteredGrowthPage(before:ResultPlaybackState,after:ResultPlaybackState){
 return after.phase==='growth-hold'&&(before.phase!=='growth-hold'||before.page!==after.page);
}
