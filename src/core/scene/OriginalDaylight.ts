import type {MapwWorldState} from './MapwWorldRuntime.js';
export interface OriginalDaylightState {current:[number,number,number];counter:number}
const word=(n:number)=>Number.isInteger(n)&&n>=0&&n<=65535;
const byte=(n:number)=>Number.isInteger(n)&&n>=0&&n<=255;
export function validOriginalDaylight(s:unknown):s is OriginalDaylightState{
 if(!s||typeof s!=='object'||Array.isArray(s))return false;
 const q=s as OriginalDaylightState;
 return Object.keys(q).length===2&&Array.isArray(q.current)&&q.current.length===3&&q.current.every(word)&&byte(q.counter);
}
export function createOriginalDaylight():OriginalDaylightState{return {current:[128,128,128],counter:0};}
/** @2191B..219B8 and @219EB: increment the byte counter, reset
 * on the low-byte interval, then move every coefficient one unit
 * toward its target. No clock/time/actor mutations. */
export function advanceOriginalDaylight(source:OriginalDaylightState,target:readonly number[],interval:number,callbacks:number):OriginalDaylightState{
 if(!validOriginalDaylight(source)||target.length!==3||!target.every(word)||!byte(interval)||!Number.isInteger(callbacks)||callbacks<0||callbacks>65536)
   throw Error('Invalid original daylight interpolation registers');
 const s:OriginalDaylightState={current:[...source.current],counter:source.counter};
 for(let i=0;i<callbacks;i++){
   s.counter=(s.counter+1)&255;
   if(s.counter<interval)continue;
   s.counter=0;
   for(let c=0;c<3;c++)s.current[c]+=Math.sign(target[c]-s.current[c]);
 }
 return s;
}
/** @218D3: 32-bit multiplication, logical right shift by 7,
 * low-byte addition and six-bit DAC saturation. Recalculate from
 * the immutable fade base, not repeatedly from the displayed RGB.
 * At coefficient 128 the native routine skips the channel; here
 * the ordinary field projection starts with an untouched base. */
export function originalDaylightPalette(base:readonly number[],current:readonly number[]){
 if(base.length!==768||base.some(n=>!Number.isInteger(n)||n<0||n>63)||current.length!==3||!current.every(word))
   throw Error('Invalid original daylight palette');
 return base.map((v,i)=>current[i%3]===128?v:Math.min(63,((Math.imul(v,current[i%3]-128)>>>7)+v)&255));
}
/** Bounded field owner. Bit4000 suppresses native daylight.
 * Keep cinematic target overrides, image ownership and altered
 * CHNA palette buffers out of this optional projection. */
export function fieldDaylightBlock(w:MapwWorldState){
 if(w.globals.mapFlags&0x4000)return 'map-4000';
 const p=w.chnaPalette,t=w.chnaPresentation,g=w.globals.palette;
 if(!p||!t||p.renderControl!==0||t.mapImageIndex!==undefined||w.chnaTemporaryLead||w.chnaLeadHidden||w.pendingScript||w.fieldRegion)
   return 'presentation-owner';
 if(g.target.some((v,i)=>v!==g.base[i]))return 'script-tone-target';
 if(p.current.some((v,i)=>v!==p.fadeBase[i]||p.reference[i]!==p.fadeBase[i]))return 'script-palette';
 if(g.target.some(v=>v>255))return 'unsupported-tone';
 return undefined;
}
/** Host adapter: 30 nominal palette callbacks per completed
 * ordinary field update. Native callback semantics are exact;
 * browser-to-DOS hardware clock equivalence is not claimed. */
export const FIELD_DAYLIGHT_CALLBACKS=30;
export function advanceFieldDaylight(w:MapwWorldState){
 const p=w.chnaPresentation,s=p?.daylight;
 if(!p||!s||fieldDaylightBlock(w))return;
 p.daylight=advanceOriginalDaylight(s,w.globals.palette.target,w.globals.palette.transition,FIELD_DAYLIGHT_CALLBACKS);
}
export function resetFieldDaylight(w:MapwWorldState){
 const p=w.chnaPresentation;
 if(!p?.daylight)return;
 const target=w.globals.palette.target;
 // @2D94D resets current/target to base on a map palette load.
 // A suppressed or exceptional destination stays neutral.
 p.daylight={current:fieldDaylightBlock(w)?[128,128,128]:[...target],counter:0};
}
export function displayFieldDaylight(w:MapwWorldState):MapwWorldState{
 const s=w.chnaPresentation?.daylight;
 if(!s||fieldDaylightBlock(w)||!w.chnaPalette)return w;
 return {...w,chnaPalette:{...w.chnaPalette,current:originalDaylightPalette(w.chnaPalette.fadeBase,s.current)}};
}
