import type {OriginalGameResources} from '../core/scene/OriginalGame.js';
import {originalMusicPlaylist,type OriginalAudioCue} from '../core/scene/OriginalAudio.js';
import {projectXmiNotes,type XmiNote} from '../core/resource/XmiArchive.js';

export interface PlayerAudioMix{musicEnabled:boolean;effectsEnabled:boolean;musicVolume:number;effectsVolume:number}
export const defaultAudioMix=():PlayerAudioMix=>({musicEnabled:true,effectsEnabled:true,musicVolume:100,effectsVolume:100});
interface SampleVoice{id:number;source:AudioBufferSourceNode;until:number;rate:number;remaining:number;updatedAt:number;loops:number}
type SampleTrace={kind:string;at:number;channel?:number;id?:number;loops?:number;rate?:number;reason?:string;until?:number|null};
interface MusicVoice{source:AudioScheduledSourceNode;gain:GainNode;filter?:BiquadFilterNode;pan?:StereoPannerNode}
interface MusicTrack{notes:XmiNote[];duration:number}
interface PlayingTrack{track:MusicTrack;id:number;start:number;next:number;repeats:number}
/** Local WebAudio preview of actual original MIDI notes and WAV PCM.
 * The instrument model is self-authored synthesis, not original AIL,
 * General MIDI sample libraries, CD audio or a DOS timing claim. */
export class OriginalAudioPlayer{
 private context?:AudioContext;
 private master?:GainNode;
 private musicGain?:GainNode;
 private sampleGain?:GainNode;
 private resources?:OriginalGameResources;
 private readonly samples=new Map<number,AudioBuffer>();
 private readonly tracks=new Map<number,MusicTrack>();
 private readonly channels=new Map<number,SampleVoice>();
 private readonly voices=new Set<MusicVoice>();
 private noise?:AudioBuffer;
 private playlist:ReturnType<typeof originalMusicPlaylist>=[];
 private index=0;
 private track?:PlayingTrack;
 private configKey='';
 private configuredWords=Array<number>(10).fill(0);
 private musicTrace:{kind:string;at:number;id?:number;words?:number[]}[]=[];
 private traceMusic(kind:string,id?:number,words?:readonly number[]){
  this.musicTrace.push({kind,at:this.context?.currentTime??0,...(id===undefined?{}:{id}),...(words?{words:words.slice()}: {})});
  if(this.musicTrace.length>100)this.musicTrace.shift();
 }
 get musicConfiguration(){return this.configuredWords.slice();}
 private paused=false;
 private muted=false;
 private volume=.62;
 private mix=defaultAudioMix();
 private lastWarning='';
 private readonly warnings:string[]=[];
 private count={musicTracks:0,notes:0,samples:0,stops:0,dropped:0};
 private sampleRate:1|8=1;
 private readonly sampleTrace:SampleTrace[]=[];
 private traceSample(kind:string,extra:Omit<SampleTrace,'kind'|'at'>={}){
  this.sampleTrace.push({kind,at:this.context?.currentTime??0,...extra});
  if(this.sampleTrace.length>100)this.sampleTrace.shift();
 }
 /** Modern fast-presentation option, not DOS hardware timing.
  * Only finite samples are accelerated; music and infinite loops
  * keep their normal speed and explicit release semantics. */
 setSampleAcceleration(enabled:boolean){
  const rate=enabled?8:1;
  if(rate===this.sampleRate)return;
  this.sampleRate=rate;this.traceSample('rate',{rate});
  const c=this.context;if(!c)return;
  this.pruneSamples();
  for(const [channel,v] of this.channels){
   if(v.loops===0)continue;
   const now=c.currentTime;
   v.remaining=Math.max(0,v.remaining-Math.max(0,now-v.updatedAt)*v.rate);
   v.updatedAt=Math.max(now,v.updatedAt);v.rate=rate;
   v.until=v.updatedAt+v.remaining/rate;
   try{
    v.source.playbackRate.setValueAtTime(rate,now);
    if(v.loops>1)v.source.stop(v.until);
    this.traceSample('retime',{channel,id:v.id,loops:v.loops,rate,until:v.until});
   }catch(e){this.stopChannel(channel,'retime-failed');this.warn(e);}
  }
 }
 private started=false;
 private pendingMusic=false;
 constructor(private readonly change:(text:string,state:string)=>void){}
 private publish(){
  const available=this.resources;
  let text=available?'音效 '+(available.waves?'WAV':'缺失')+' · 音乐 '+(available.music?'XMI':'缺失'):'尚未载入音频资源';
  const state=this.muted?'muted':!this.context||this.context.state!=='running'?'locked':'playing';
  if(this.muted)text='已静音';
  else if(this.paused)text+=' · 已暂停';
  else if(state==='locked')text+=' · 点击开启声音';
  else if(this.track)text+=' · 原曲 #'+this.track.id;
  if(this.lastWarning)text+=' · '+this.lastWarning;
  this.change(text,state);
 }
 private warn(message:unknown){
  this.lastWarning=String(message);this.warnings.push(this.lastWarning);
  if(this.warnings.length>32)this.warnings.shift();this.publish();
 }
 private ensure(){
  if(this.context)return this.context;
  const ctor=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!ctor)throw new Error('浏览器不支持 WebAudio');
  const c=this.context=new ctor(),master=this.master=c.createGain(),limiter=c.createDynamicsCompressor();
  this.musicGain=c.createGain();this.musicGain.gain.value=this.mix.musicEnabled?.38*this.mix.musicVolume/100:0;
  this.sampleGain=c.createGain();this.sampleGain.gain.value=this.mix.effectsEnabled?.85*this.mix.effectsVolume/100:0;
  this.musicGain.connect(master);this.sampleGain.connect(master);
  limiter.threshold.value=-12;limiter.knee.value=20;limiter.ratio.value=6;
  master.gain.value=this.muted?0:this.volume;master.connect(limiter);limiter.connect(c.destination);
  c.onstatechange=()=>{this.publish();};
  return c;
 }
 /** Call from a user gesture (file selection, title, explicit sound).
  * Do not assume a successful autoplay permission. */
 unlock(){
  if(this.paused)return;
  try{
   const c=this.ensure();
   this.started=true;
   void c.resume().then(()=>{this.publish();this.pump();}).catch(e=>this.warn('浏览器等待声音授权：'+String(e)));
  }catch(e){this.warn(e);}
 }
 setResources(resources?:OriginalGameResources){
  this.reset();this.resources=resources;this.samples.clear();this.tracks.clear();this.publish();
 }
 setVolume(volume:number){
  this.volume=Math.max(0,Math.min(1,volume));
  if(this.master&&this.context)this.master.gain.setTargetAtTime(this.muted?0:this.volume,this.context.currentTime,.025);
 }
 /** Independent device-side mixer. Master mute remains independent;
  * scheduled voices and the original release/loop clock are unchanged. */
 setMix(mix:PlayerAudioMix){
  if(typeof mix.musicEnabled!=='boolean'||typeof mix.effectsEnabled!=='boolean'||
    ![mix.musicVolume,mix.effectsVolume].every(n=>Number.isInteger(n)&&n>=0&&n<=100))throw Error('Invalid player audio mix');
  this.mix={...mix};
  if(this.context){
   this.musicGain!.gain.setTargetAtTime(mix.musicEnabled?.38*mix.musicVolume/100:0,this.context.currentTime,.025);
   this.sampleGain!.gain.setTargetAtTime(mix.effectsEnabled?.85*mix.effectsVolume/100:0,this.context.currentTime,.025);
  }
  this.publish();
 }
 toggleMute(){
  this.muted=!this.muted;this.setVolume(this.volume);
  if(!this.muted)this.unlock();
  this.publish();return this.muted;
 }
 setPaused(paused:boolean){
  if(this.paused===paused)return;
  this.paused=paused;
  if(this.context){
   const operation=paused?this.context.suspend():this.started?this.context.resume():Promise.resolve();
   void operation.catch(e=>this.warn(e));
  }
  this.publish();
 }
 reset(){
  this.stopMusic();
  for(const n of Array.from(this.channels.keys()))this.stopChannel(n);
  this.playlist=[];this.configKey='';this.index=0;
  this.sampleTrace.length=0;
  this.configuredWords=Array<number>(10).fill(0);this.musicTrace.length=0;
  this.lastWarning='';this.warnings.length=0;this.count={musicTracks:0,notes:0,samples:0,stops:0,dropped:0};
  this.setPaused(false);
 }
 private stopMusic(){
  this.track=undefined;this.pendingMusic=false;
  for(const v of this.voices){
   try{v.source.stop();}catch{/* scheduled voice ended */}
   v.source.disconnect();v.gain.disconnect();v.filter?.disconnect();v.pan?.disconnect();
  }
  this.voices.clear();
 }
 configure(words:readonly number[]){
  try{
   const playlist=originalMusicPlaylist(words),key=playlist.map(t=>t.id).join(',');
   // 2CB32 compares the loaded IDs first; identical lists need no
   // restart even when the original repeat words have changed.
   if(key===this.configKey)return;
   this.configuredWords=words.slice();this.traceMusic('configure',playlist[0]?.id,words);
   this.stopMusic();this.playlist=playlist;this.index=0;this.configKey=key;
   this.pendingMusic=playlist.length>0;this.pump();this.publish();
  }catch(e){this.warn(e);}
 }
 dispatch(cues:readonly OriginalAudioCue[]){
  for(const cue of cues)try{
   switch(cue.kind){
    case 'configure':this.configure(cue.words);break;
    case 'music-release':this.stopMusic();this.configKey='';this.playlist=[];this.configuredWords=Array<number>(10).fill(0);this.traceMusic('release');this.publish();break;
    case 'sample-play':this.playSample(cue.id,cue.loops,cue.channel);break;
    case 'sample-release':
     this.pruneSamples();
     this.traceSample('release-request',{channel:cue.channel,id:cue.id});
     if(cue.channel!==undefined)this.stopChannel(cue.channel,'explicit-channel');
     else{
      // 2103C scans from channel0 and releases first matching ID.
      for(let i=0;i<6;i++)if(this.channels.get(i)?.id===cue.id){this.stopChannel(i,'explicit-id');break;}
     }
     break;
   }
  }catch(e){this.warn(e);}
 }
 private pcm(id:number){
  const cached=this.samples.get(id);if(cached)return cached;
  if(!this.resources?.waves)throw new Error('原 WAV.LSK 缺失');
  const c=this.ensure(),{bytes,info}=this.resources.waves.sample(id),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const stride=info.channels*(info.bitsPerSample/8),length=info.dataBytes/stride;
  const buffer=c.createBuffer(info.channels,length,info.sampleRate);
  for(let k=0;k<info.channels;k++){
   const channel=buffer.getChannelData(k);
   for(let n=0;n<length;n++){
    const p=info.dataOffset+n*stride+k*(info.bitsPerSample/8);
    channel[n]=info.bitsPerSample===8?(bytes[p]-128)/128:v.getInt16(p,true)/32768;
   }
  }
  if(this.samples.size>=32)this.samples.delete(this.samples.keys().next().value!);
  this.samples.set(id,buffer);return buffer;
 }
 private stopChannel(channel:number,reason='reset-or-replace'){
  const v=this.channels.get(channel);if(!v)return;
  this.channels.delete(channel);try{v.source.stop();}catch{/* already ended */}
  v.source.disconnect();this.count.stops++;
  this.traceSample('stop',{channel,id:v.id,reason});
 }
 private pruneSamples(){
  const now=this.context?.currentTime;if(now===undefined)return;
  for(const [channel,v] of this.channels)if(v.until<=now)this.stopChannel(channel,'elapsed');
 }
 private playSample(id:number,loops:number,direct?:number){
  if(!Number.isInteger(loops)||loops<0||loops>65535)throw new Error('无效 WAV 循环参数');
  if(!this.started){this.count.dropped++;this.traceSample('drop',{id,loops,reason:'not-unlocked'});return;}
  const c=this.ensure();
  if(direct!==undefined&&(!Number.isInteger(direct)||direct<0||direct>=6))throw new Error('原音效通道超出 0–5');
  this.pruneSamples();
  let channel=direct;
  if(channel===undefined){
   for(let i=5;i>=0;i--)if(!this.channels.has(i)){channel=i;break;}
   if(channel===undefined){this.count.dropped++;this.traceSample('drop',{id,loops,reason:'all-channels-busy'});return;}
  }
  const b=this.pcm(id),source=c.createBufferSource();source.buffer=b;
  this.stopChannel(channel);
  const rate=loops===0?1:this.sampleRate;
  source.loop=loops!==1;source.playbackRate.value=rate;source.connect(this.sampleGain!);
  const now=c.currentTime+.012,remaining=loops===0?Infinity:b.duration*loops,until=now+remaining/rate;
  const voice={id,source,until,rate,remaining,updatedAt:now,loops};
  this.channels.set(channel,voice);
  source.onended=()=>{if(this.channels.get(channel!)===voice){
   this.channels.delete(channel!);source.disconnect();
   this.traceSample('ended',{channel,id,loops,rate:voice.rate});
  }};
  source.start(now);
  if(loops>1)source.stop(until);
  this.count.samples++;this.traceSample('play',{channel,id,loops,rate,until:Number.isFinite(until)?until:null});
 }
 private trackData(id:number):MusicTrack{
  const existing=this.tracks.get(id);if(existing)return existing;
  if(id&0x8000)throw new Error('原外部/数字音乐 #'+id+' 尚未接通');
  if(!this.resources?.music)throw new Error('原 XMI.LSK 缺失');
  const s=this.resources.music.sequence(id),notes=projectXmiNotes(s);
  const duration=notes.reduce((d,n)=>Math.max(d,n.end/120),s.duration);
  const track={notes,duration:Math.max(.05,duration)};
  if(this.tracks.size>=16)this.tracks.delete(this.tracks.keys().next().value!);
  this.tracks.set(id,track);return track;
 }
 private startTrack(start:number){
  while(this.index<this.playlist.length){
   const p=this.playlist[this.index];
   try{
    this.track={track:this.trackData(p.id),id:p.id,start,next:0,repeats:Math.max(1,p.repeats)};
    this.pendingMusic=false;this.count.musicTracks++;this.traceMusic('start',p.id);this.publish();return;
   }catch(e){this.warn(e);this.index++;}
  }
  this.track=undefined;this.pendingMusic=false;this.publish();
 }
 private noiseBuffer(c:AudioContext){
  if(!this.noise){
   const b=c.createBuffer(1,Math.floor(c.sampleRate*.6),c.sampleRate),d=b.getChannelData(0);
   let state=0x6b24b1;
   for(let i=0;i<d.length;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;d[i]=state/2147483648-1;}
   this.noise=b;
  }
  return this.noise;
 }
 private schedule(n:XmiNote,start:number){
  const c=this.context!;
  if(this.voices.size>=160){this.count.dropped++;return;}
  const t=Math.max(c.currentTime+.004,start+n.tick/120),duration=Math.max(.016,(n.end-n.tick)/120),
    level=Math.pow(n.velocity/127,1.45)*n.volume/127*n.expression/127*.105;
  if(level<.00005)return;
  const g=c.createGain(),pan=c.createStereoPanner();pan.pan.value=(n.pan-64)/64;
  const filter=c.createBiquadFilter();filter.type='lowpass';
  let source:AudioScheduledSourceNode,release=.09,attack=.009,sustain=.64,end=t+duration;
  const f=440*Math.pow(2,(n.note-69+n.bend)/12);
  if(n.channel===9&&n.note>=38){
   // Noise-based drum preview (snare, cymbal, hats, percussion).
   const s=c.createBufferSource();s.buffer=this.noiseBuffer(c);source=s;
   filter.type=n.note>=42?'highpass':'bandpass';
   filter.frequency.value=n.note>=42?6200:1400;filter.Q.value=.7;
   attack=.002;sustain=.12;release=.035;end=t+Math.min(duration,n.note>=42?.16:.13);
  }else{
   const osc=c.createOscillator();source=osc;
   const family=n.program>>>3;
   let wave:OscillatorType='triangle',cutoff=4000;
   if(n.channel===9){wave='sine';osc.frequency.setValueAtTime(145,t);osc.frequency.exponentialRampToValueAtTime(48,t+.075);end=t+Math.min(.13,duration);sustain=.08;release=.03;}
   else{
    osc.frequency.value=f;
    if(family===0||family===1||family===3){wave='triangle';sustain=.30;release=.19;cutoff=6000;}
    else if(family===2){wave='sine';sustain=.85;release=.12;}
    else if(family===4||family===5){wave='triangle';sustain=.62;release=.07;cutoff=2200;}
    else if(family===6||family===7||family===11){wave='sawtooth';attack=.055;sustain=.74;release=.20;cutoff=1800;}
    else if(family===8||family===9){wave='triangle';attack=.025;sustain=.8;cutoff=3600;}
    else if(family===10){wave='sine';attack=.022;sustain=.9;cutoff=5000;}
    else{wave='triangle';attack=.018;cutoff=2600;}
   }
   osc.type=wave;filter.frequency.value=cutoff;filter.Q.value=.45;
  }
  const a=Math.min(attack,(end-t)*.4),decay=Math.min(.16,(end-t)*.5),hold=Math.min(end,t+a+decay);
  g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(level,t+a);
  g.gain.linearRampToValueAtTime(Math.max(.00001,level*sustain),hold);
  g.gain.setValueAtTime(Math.max(.00001,level*sustain),end);
  g.gain.exponentialRampToValueAtTime(.00001,end+release);
  source.connect(filter);filter.connect(g);g.connect(pan);pan.connect(this.musicGain!);
  const voice={source,gain:g,filter,pan};this.voices.add(voice);
  source.onended=()=>{this.voices.delete(voice);source.disconnect();filter.disconnect();g.disconnect();pan.disconnect();};
  source.start(t);source.stop(end+release+.015);this.count.notes++;
 }
 /** 250ms lookahead. The audio clock is independent of accelerated
  * host render callbacks, and freezes with the pause button. */
 pump(){
  try{
   this.pruneSamples();
   const c=this.context;if(!c||c.state!=='running'||this.paused||!this.resources)return;
   if(this.pendingMusic&&!this.track)this.startTrack(c.currentTime+.045);
   const p=this.track;if(!p)return;
   const until=c.currentTime+.25;
   while(p.next<p.track.notes.length&&p.start+p.track.notes[p.next].tick/120<=until){
    const n=p.track.notes[p.next++];
    if(p.start+n.end/120>=c.currentTime-.04)this.schedule(n,p.start);
   }
   if(c.currentTime>=p.start+p.track.duration){
    if(p.repeats>1){p.repeats--;p.start=c.currentTime+.015;p.next=0;this.count.musicTracks++;}
    else{this.index++;this.startTrack(c.currentTime+.025);}
   }
  }catch(e){this.stopMusic();this.warn(e);}
 }
 snapshot(){
  return {state:this.context?.state??'not-started',muted:this.muted,paused:this.paused,volume:this.volume,mix:{...this.mix},
   archive:{wav:this.resources?.waves?.count??0,xmi:this.resources?.music?.count??0},
   track:this.track?.id,playlist:this.playlist.map(x=>({...x})),channels:[...this.channels].map(([channel,v])=>({channel,id:v.id,loops:v.loops,rate:v.rate,until:Number.isFinite(v.until)?v.until:null})),
   sampleRate:this.sampleRate,sampleTrace:this.sampleTrace.map(x=>({...x})),musicTrace:this.musicTrace.map(x=>({...x,words:x.words?.slice()})),
   activeVoices:this.voices.size,counters:{...this.count},warnings:this.warnings.slice()};
 }
}
