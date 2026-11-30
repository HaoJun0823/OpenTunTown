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
