import {describe,it,expect} from 'vitest';
import {OriginalAudioPlayer} from '../src/player/OriginalAudioPlayer.js';
import type {OriginalGameResources} from '../src/core/scene/OriginalGame.js';
class Param{
 value=1;
 setValueAtTime(n:number,_t:number){this.value=n;}
 setTargetAtTime(n:number,_t:number,_d:number){this.value=n;}
}
class Node{
 gain=new Param();threshold=new Param();knee=new Param();ratio=new Param();
 connect(_node:unknown){} disconnect(){}
}
class Source extends Node{
 buffer?:{duration:number};loop=false;playbackRate=new Param();
 onended?:()=>void;starts:number[]=[];stops:(number|undefined)[]=[];
 start(t:number){this.starts.push(t);}stop(t?:number){this.stops.push(t);}
}
class Context{
 currentTime=0;state='running';destination=new Node();sampleRate=1000;onstatechange?:()=>void;
 sources:Source[]=[];gains:Node[]=[];
 createGain(){const g=new Node();this.gains.push(g);return g;}createDynamicsCompressor(){return new Node();}
 createBuffer(_channels:number,n:number,rate:number){return {duration:n/rate,getChannelData:()=>new Float32Array(n)};}
 createBufferSource(){const s=new Source();this.sources.push(s);return s;}
 resume(){this.state='running';return Promise.resolve();}
 suspend(){this.state='suspended';return Promise.resolve();}
}
function fixture(run:(a:OriginalAudioPlayer,c:Context)=>void){
 const c=new Context(),old=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{AudioContext:class{constructor(){return c;}}}});
 try{
   const a=new OriginalAudioPlayer(()=>{});
   a.setResources({waves:{sample:()=>({bytes:new Uint8Array(4000),info:{channels:1,sampleRate:1000,bitsPerSample:8,dataBytes:4000,dataOffset:0}})}} as unknown as OriginalGameResources);
   a.unlock();run(a,c);a.reset();
 }finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');}
}
describe('Host sample timing and original release ownership',()=>{
 it('retimes a finite repeated sample using remaining media time at both speed changes',()=>fixture((a,c)=>{
   a.dispatch([{kind:'sample-play',id:7,loops:2,channel:5}]);
   const s=c.sources[0];expect(s.playbackRate.value).toBe(1);
   c.currentTime=1.012;a.setSampleAcceleration(true);
   expect(s.playbackRate.value).toBe(8);expect(a.snapshot().channels[0].until).toBe(1.887);
   c.currentTime=1.512;a.setSampleAcceleration(false);
   expect(s.playbackRate.value).toBe(1);expect(Math.abs(a.snapshot().channels[0].until!-4.512)<1e-9).toBe(true);
   expect(Math.abs(s.stops.at(-1)!-4.512)<1e-9).toBe(true);
   c.currentTime=4.6;a.pump();expect(a.snapshot().channels.length).toBe(0);
 }));
 it('honors ID release in original ascending order and keeps infinite loops at normal rate',()=>fixture((a,c)=>{
   a.setSampleAcceleration(true);
   a.dispatch([{kind:'sample-play',id:7,loops:0,channel:4},{kind:'sample-play',id:7,loops:0,channel:1}]);
   expect(c.sources.map(s=>s.playbackRate.value)).toEqual([1,1]);
   a.dispatch([{kind:'sample-release',id:7}]);
   expect(a.snapshot().channels.map(x=>x.channel)).toEqual([4]);
   a.dispatch([{kind:'sample-release',channel:4}]);
   expect(a.snapshot().channels.length).toBe(0);
   expect(c.sources.map(s=>s.stops.length)).toEqual([1,1]);
 }));
 it('does not let a stale ended callback remove a replacement voice',()=>fixture((a,c)=>{
   a.dispatch([{kind:'sample-play',id:7,loops:1,channel:3}]);
   const first=c.sources[0];
   a.dispatch([{kind:'sample-play',id:8,loops:1,channel:3}]);first.onended?.();
   expect(a.snapshot().channels.map(x=>x.id)).toEqual([8]);
   a.reset();expect(a.snapshot().channels.length).toBe(0);
 }));
 it('accelerates newly requested finite sounds and immediately releases queued playback',()=>fixture((a,c)=>{
   a.setSampleAcceleration(true);a.dispatch([{kind:'sample-play',id:7,loops:1}]);
   expect(c.sources[0].playbackRate.value).toBe(8);
   expect(a.snapshot().channels[0].until).toBe(.512);
   a.dispatch([{kind:'sample-release',id:7}]);expect(a.snapshot().channels.length).toBe(0);
   expect(c.sources[0].stops.length).toBe(1);
 }));
});

describe('Player independent device audio mixer',()=>{
 it('changes the actual bus gains without altering channel release or master mute',()=>fixture((a,c)=>{
  a.dispatch([{kind:'sample-play',id:7,loops:0,channel:4}]);
  const voice=c.sources[0],before=a.snapshot().channels;
  a.setMix({musicEnabled:false,effectsEnabled:true,musicVolume:100,effectsVolume:40});
  expect(c.gains[1].gain.value).toBe(0);
  expect(c.gains[2].gain.value).toBe(.85*.4);
  expect(a.snapshot().channels).toEqual(before);expect(voice.stops).toEqual([]);
  a.toggleMute();expect(c.gains[0].gain.value).toBe(0);
  a.setMix({musicEnabled:true,effectsEnabled:false,musicVolume:50,effectsVolume:40});
  expect(c.gains[1].gain.value).toBe(.19);expect(c.gains[2].gain.value).toBe(0);
  expect(c.gains[0].gain.value).toBe(0);
  a.dispatch([{kind:'sample-release',channel:4}]);
  expect(a.snapshot().channels).toEqual([]);expect(voice.stops.length).toBe(1);
  a.reset();expect(a.snapshot().mix.musicVolume).toBe(50);
  expect(()=>a.setMix({musicEnabled:true,effectsEnabled:true,musicVolume:NaN,effectsVolume:0})).toThrow();
 }));
});
