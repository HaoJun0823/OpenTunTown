import {readOriginalLeData} from '../resource/OriginalLeData.js';
import type {AnimationSound} from './Animation.js';
import type {MapwWorldEvent} from './MapwWorldRuntime.js';
export type OriginalAudioCue=
 |{kind:'configure';words:number[]}
 |{kind:'music-release'}
 |{kind:'sample-play';id:number;loops:number;channel?:number;buffer?:number}
 |{kind:'sample-release';id?:number;channel?:number};
export function animationAudioCue(s:AnimationSound):OriginalAudioCue{
 return s.kind==='play'?{kind:'sample-play',id:s.id,loops:s.parameter}:{kind:'sample-release',id:s.id};
}
export function originalAudioCue(e:MapwWorldEvent):OriginalAudioCue|undefined{
 if(e.kind==='sound')return animationAudioCue(e.sound);
 if(e.kind!=='presentation-request')return undefined;
 const w=e.words;
 if(e.service==='music-configure')return {kind:'configure',words:w.slice()};
 if(e.service==='music-release')return {kind:'music-release'};
 if(e.service==='sample-play'){
  if(e.opcode===0x49)return {kind:'sample-play',id:w[0],loops:w[1]};
  if(e.opcode===0x2d)return {kind:'sample-play',id:w[1],loops:w[3],channel:w[2],buffer:w[0]};
 }
 if(e.service==='sample-release'){
  if(e.opcode===0x5f)return {kind:'sample-release',id:w[0]};
  if(e.opcode===0x2e)return {kind:'sample-release',channel:w[0]};
 }
 return undefined;
}
export function originalMusicPlaylist(words:readonly number[]){
 if(words.length!==10||words.some(x=>!Number.isInteger(x)||x<0||x>65535))throw new Error('Invalid original music words');
 const list:{id:number;repeats:number}[]=[];
 for(let i=0;i<5&&words[i];i++){
  // Native flagged external/digital music needs external media and
  // remapping. Preserve those IDs rather than playing a wrong XMI.
  list.push({id:words[i],repeats:words[i+5]});
 }
 return list;
}

/** @23C98 supplies DS:4D29 to @20A19 (two little-endian words).
 * Read immutable data from the player's original LE, not a copied
 * WAV or an inferred item-to-sample mapping. */
export function originalFieldRecoveryCue(exe:Uint8Array):Extract<OriginalAudioCue,{kind:'sample-play'}>{
 const v=new DataView(readOriginalLeData(exe,0x54d29,4).buffer);
 const id=v.getUint16(0,true),loops=v.getUint16(2,true);
 if(!id||loops!==1)throw Error('Unsupported original field recovery sample');
 return {kind:'sample-play',id,loops};
}

/** @29760 supplies the original map travel sound request. */
export function originalMapTravelCue(exe:Uint8Array):Extract<OriginalAudioCue,{kind:'sample-play'}>{
 const b=readOriginalLeData(exe,0x54d3d,4),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const id=v.getUint16(0,true),loops=v.getUint16(2,true);
 if(!id||loops!==1)throw Error('Unsupported original map travel sample');
 return {kind:'sample-play',id,loops};
}

/** @34095..340A8: patch the second operand to low16(CP >> 2)
 * and invoke 20A19. @340ED/340FE releases that ID via 2103C.
 * The caller owns preview lifetime; zero award must not start audio. */
export function originalCreativeRewardCue(exe:Uint8Array,award:number):Extract<OriginalAudioCue,{kind:'sample-play'}>{
 if(!Number.isSafeInteger(award)||award<1||award>0xffffffff)throw Error('Invalid original CP award');
 const b=readOriginalLeData(exe,0x59012,4),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const id=v.getUint16(0,true);
 if(!id||v.getUint16(2,true)!==1)throw Error('Unsupported original CP sample operand');
 return {kind:'sample-play',id,loops:(award>>>2)&65535};
}

/** @33E04 supplies the original four-word direct sample request
 * to 201E4 during CHNA 46. This is not an automatic channel choice. */
export function originalVictoryRewardCue(exe:Uint8Array):Extract<OriginalAudioCue,{kind:'sample-play'}>{
 const b=readOriginalLeData(exe,0x5896e,8),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const [buffer,id,channel,loops]=Array.from({length:4},(_,i)=>v.getUint16(2*i,true));
 if(!id||buffer>=6||channel>=6||loops!==1)throw Error('Unsupported original victory sample');
 return {kind:'sample-play',buffer,id,channel,loops};
}
/** @34267 -> 20179: five XMI IDs followed by five repeat words.
 * The actual local LE supplies the sequence; no synthesized
 * replacement tune or guessed PCM number. */
export function originalGrowthMusicCue(exe:Uint8Array):Extract<OriginalAudioCue,{kind:'configure'}>{
 const b=readOriginalLeData(exe,0x58976,20),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const words=Array.from({length:10},(_,i)=>v.getUint16(i*2,true));
 if(!words[0]||!words[5]||words.slice(1,5).some(Boolean)||words.slice(6).some(Boolean))
   throw Error('Unsupported original growth music bank');
 return {kind:'configure',words};
}
