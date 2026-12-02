/** Original VGA palette buffers 569AE / 56CAE / 56FDE and 572DE.
 * The host may render the resulting palette, but no DAC/timing claim. */
export interface ChnaPaletteState{
 current:number[];reference:number[];fadeBase:number[];saved?:number[];renderControl:number;
}
const valid=(p:readonly number[])=>p.length===768&&p.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=63);
export function createChnaPalette(p:readonly number[]):ChnaPaletteState{
 if(!valid(p))throw new Error('Invalid original 768-byte VGA palette');
 return {current:Array.from(p),reference:Array.from(p),fadeBase:Array.from(p),renderControl:0};
}
/** 156E0: only after image release (bit1), map load clears bits0/1.
 * Preserve bit7 and all unrelated display state. */
export function originalMapLoadRenderControl(control:number):number{
 return control&2?control&0xfc:control;
}
export function applyChnaPalette(source:ChnaPaletteState,op:number,args:readonly number[]):ChnaPaletteState{
 if(!valid(source.current)||!valid(source.reference)||!valid(source.fadeBase)||source.saved&&!valid(source.saved))
   throw new Error('Invalid native CHNA palette buffer');
 const s=structuredClone(source);
 if(op===6){s.current=s.reference.slice();return s;}
 if(op===0x58){s.renderControl|=0x80;s.saved=s.fadeBase.slice();return s;}
 if(op===0x59){
   if(!s.saved)throw new Error('Native saved palette buffer required');
   s.renderControl&=0x7f;s.current=s.saved.slice();s.reference=s.current.slice();s.fadeBase=s.current.slice();return s;
 }
 const [start,count,raw]=args;
 if(![2,3,4,5].includes(op)||args.length!==3||![start,count,raw].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=65535)||
    count<1||start+count>768)throw new Error('CHNA palette byte range outside original buffer');
 const amount=raw&255;
 for(let i=start;i<start+count;i++){
   const v=s.current[i],base=s.reference[i];
   // @1F244..1F30D use byte arithmetic, not signed JS additions.
   s.current[i]=op===2?Math.max(0,v-amount):op===3?Math.min(63,(v+amount)&255):
     op===4?Math.min(base,(v+amount)&255):v<amount?base:Math.max(base,v-amount);
 }
 return s;
}
