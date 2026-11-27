import type {WaveArchive} from '../core/resource/WaveArchive.js';
import type {ExplicitSound,CinematicAudioCue} from '../core/scene/SceneWorld.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
export class WaveLab{
  private archive?:WaveArchive;
  private url?:string;
  private soundId?:number;
  private consumed=0;
  private cueConsumed=0;
  private readonly channels=new Map<number,{audio:HTMLAudioElement;url:string}>();
  constructor(){
    el('wave-play').addEventListener('click',()=>this.play(Number(el<HTMLInputElement>('wave-id').value)));
    el('wave-stop').addEventListener('click',()=>{this.stop();this.stopChannels();});
    el<HTMLInputElement>('wave-volume').addEventListener('input',()=>{
      this.audio.volume=Number(el<HTMLInputElement>('wave-volume').value)/100;for(const c of this.channels.values())c.audio.volume=this.audio.volume;
    });
    el<HTMLInputElement>('wave-script').addEventListener('change',()=>{if(!el<HTMLInputElement>('wave-script').checked){this.stop();this.stopChannels();}});
    this.audio.volume=.5;this.setArchive();
  }
  private get audio(){return el<HTMLAudioElement>('wave-audio');}
  setArchive(archive?:WaveArchive,error?:string){
    this.resetScript();this.archive=archive;
    el('wave-info').textContent=archive?`${archive.count} 个原版音效目录项 · 点击试听解码`:error??'等待可选的 WAV/WAV.LSK';
    el<HTMLInputElement>('wave-id').max=String(archive?.count??1);
    for(const id of ['wave-play','wave-stop','wave-id','wave-script'])el<HTMLInputElement>(id).disabled=!archive;
    el('wave-status').textContent='';
  }
  resetScript(){this.consumed=0;this.cueConsumed=0;this.stop();this.stopChannels();}
  private stopChannel(channel:number){
    const c=this.channels.get(channel);if(!c)return;
    c.audio.pause();c.audio.removeAttribute('src');c.audio.load();
    URL.revokeObjectURL(c.url);this.channels.delete(channel);
  }
  private stopChannels(){for(const n of this.channels.keys())this.stopChannel(n);}
  playMovieSample(id:number,parameter:number){
    if(!el<HTMLInputElement>('wave-script').checked||!this.archive||parameter!==1)return;
    let channel=-1;
    for(let n=5;n>=0;n--)if(!this.channels.has(n)){channel=n;break;}
    if(channel<0)return;
    try{
      const sample=this.archive.sample(id),url=URL.createObjectURL(new Blob([new Uint8Array(sample.bytes).buffer],{type:'audio/wav'}));
      const audio=new Audio(url);audio.volume=this.audio.volume;this.channels.set(channel,{audio,url});
      audio.addEventListener('ended',()=>{if(this.channels.get(channel)?.audio===audio)this.stopChannel(channel);},{once:true});
      el('wave-status').textContent=`原49 WAV #${id} · 可用通道 ${channel}`;
      audio.play().catch(()=>{if(this.channels.get(channel)?.audio===audio)this.stopChannel(channel);});
    }catch(e){el('wave-status').textContent=String(e);}
  }
  dispatchCues(cues:readonly CinematicAudioCue[]){
    for(const cue of cues){
      if(cue.serial<this.cueConsumed)continue;this.cueConsumed=cue.serial+1;
      if(!el<HTMLInputElement>('wave-script').checked||!this.archive)continue;
      if(cue.kind==='music-release')continue; // XMI not implemented.
      if(cue.kind==='channel-stop'){this.stopChannel(cue.channel);continue;}
      try{
        const sample=this.archive.sample(cue.id);
        this.stopChannel(cue.channel);
        const url=URL.createObjectURL(new Blob([new Uint8Array(sample.bytes).buffer],{type:'audio/wav'}));
        const audio=new Audio(url);audio.volume=this.audio.volume;
        this.channels.set(cue.channel,{audio,url});
        audio.addEventListener('ended',()=>{if(this.channels.get(cue.channel)?.audio===audio)this.stopChannel(cue.channel);},{once:true});
        el('wave-status').textContent=`原版 WAV #${cue.id} · 指定通道 ${cue.channel} · ${sample.info.duration.toFixed(3)} s`;
        audio.play().catch(e=>{if(this.channels.get(cue.channel)?.audio===audio){el('wave-status').textContent+=' · 浏览器播放限制：'+String(e);this.stopChannel(cue.channel);}});
      }catch(e){el('wave-status').textContent=String(e);}
    }
  }
  dispatch(events:readonly ExplicitSound[]){
    for(const e of events){
      if(e.serial<this.consumed)continue;
      this.consumed=e.serial+1;
      if(!el<HTMLInputElement>('wave-script').checked||!this.archive)continue;
      if(e.sound.kind==='stop'){
        if(e.sound.id===this.soundId)this.stop();
      }else if(e.sound.parameter===1)this.play(e.sound.id);
      else el('wave-status').textContent=`脚本音效 #${e.sound.id} · 原参数 ${e.sound.parameter} 未迁移`;
    }
  }
  play(id:number){
    try{
      if(!this.archive)throw new Error('No original WAV archive loaded');
      const sample=this.archive.sample(id);
      this.stop();
      this.soundId=id;
      this.url=URL.createObjectURL(new Blob([new Uint8Array(sample.bytes).buffer],{type:'audio/wav'}));
      this.audio.src=this.url;
      const url=this.url,i=sample.info;
      el('wave-status').textContent=`#${id} · ${i.sampleRate} Hz · ${i.bitsPerSample} bit · ${i.channels} channel · ${i.duration.toFixed(3)} s`;
      this.audio.play().catch(e=>{if(this.url===url)el('wave-status').textContent+=' · 浏览器播放限制：'+String(e);});
    }catch(e){el('wave-status').textContent=String(e);}
  }
  stop(){
    this.audio.pause();this.audio.removeAttribute('src');this.audio.load();
    if(this.url)URL.revokeObjectURL(this.url);
    this.url=undefined;this.soundId=undefined;
  }
}
