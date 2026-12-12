import {readOriginalLeData} from '../resource/OriginalLeData.js';
export interface OriginalTravelTiming{fadeStep:number;fadeWaitTicks:number;blackWaitTicks:number}
export interface OriginalTravelPlayback{
 phase:'fade'|'black'|'done';subtracted:number;remaining:number;frames:number
}
export function readOriginalTravelTiming(exe:Uint8Array):OriginalTravelTiming{
 const step=readOriginalLeData(exe,0x57600,1)[0],b=readOriginalLeData(exe,0x575f5,4);
 const wait=new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(0,true);
 // @2976F immediate operand: 700 counter ticks, not milliseconds.
 const i=0x19e00+0x2976f-0x10000;
 if(exe[i]!==0xb8)throw Error('Unsupported original map travel wait');
 const black=new DataView(exe.buffer,exe.byteOffset+i+1,4).getUint32(0,true);
 if(step<1||step>63||wait<1||wait>512||black<1||black>65535)throw Error('Invalid original travel timing');
 return {fadeStep:step,fadeWaitTicks:wait,blackWaitTicks:black};
}
export function createTravelPlayback():OriginalTravelPlayback{
 return {phase:'fade',subtracted:0,remaining:0,frames:0};
}
/** @2DA0A subtracts the configured amount from each nonzero DAC
 * channel, saturating at zero. The ordinary host draws at least
 * one frame per decrement; nominal 30 timer ticks per 60ms frame
 * are used for the subsequent 700-tick hold. This is NOT a
 * measured DOS timer or palette-buffer ownership equivalence. */
export function advanceTravelPlayback(s:OriginalTravelPlayback,t:OriginalTravelTiming,fast=false):OriginalTravelPlayback{
 if(s.phase==='done')return s;
 if(!Number.isInteger(t.fadeStep)||t.fadeStep<1||t.fadeStep>63||!Number.isInteger(t.fadeWaitTicks)||t.fadeWaitTicks<1||
   !Number.isInteger(t.blackWaitTicks)||t.blackWaitTicks<1)throw Error('Invalid travel playback timing');
 if(s.phase==='fade'){
   const subtracted=Math.min(63,s.subtracted+t.fadeStep);
   return {...s,frames:s.frames+1,subtracted,phase:subtracted===63?'black':'fade',remaining:subtracted===63?t.blackWaitTicks:0};
 }
 const remaining=Math.max(0,s.remaining-(fast?240:30));
 return {...s,frames:s.frames+1,remaining,phase:remaining===0?'done':'black'};
}
/** Six-bit saturating subtract applied to a frozen displayed
 * framebuffer. For an expanded six-bit channel this is exact;
 * composited non-DAC UI colors are quantized. Preserve original
 * RGB exactly at the initial frame. Never mutate source pixels. */
export function fadeTravelRgba(source:Uint8ClampedArray,amount:number){
 if(source.length!==320*200*4||!Number.isInteger(amount)||amount<0||amount>63)throw Error('Invalid travel frame');
 const out=new Uint8ClampedArray(source);
 if(amount===0)return out;
 const lut=Uint8Array.from({length:256},(_,v)=>Math.round(Math.max(0,Math.round(v*63/255)-amount)*255/63));
 for(let i=0;i<out.length;i+=4){out[i]=lut[out[i]];out[i+1]=lut[out[i+1]];out[i+2]=lut[out[i+2]];}
 return out;
}

/** 25 -> 2DAAD calls 2DA0A before restoring the map. Unlike PDA
 * travel, no 700-tick black hold is part of this callsite. */
export function advanceDefeatFade(amount:number,t:OriginalTravelTiming){
 if(!Number.isInteger(amount)||amount<0||amount>63||!Number.isInteger(t.fadeStep)||t.fadeStep<1||t.fadeStep>63)
   throw Error('Invalid defeat fade');
 return Math.min(63,amount+t.fadeStep);
}
