import type {TrainingMoviePlan} from '../core/script/TrainingMoviePlan.js';
import type {BaseMoviePlan} from '../core/script/BaseMoviePlan.js';
import {MoviePlayback} from '../core/graphics/MoviePlayback.js';
import {movieRgba} from '../core/graphics/MovieArchive.js';
import type {CinematicAudioCue} from '../core/scene/SceneWorld.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
export class MovieLab{
 private bytes?:Uint8Array;
 private trainingBytes?:Uint8Array;
 private training=false;
 private run?:MoviePlayback;
 private timer:number|undefined;
 private playing=false;
 private serial=0;
 private onClose?:()=>void;
 private onContinue?:(movie:MoviePlayback)=>void;
 private closing=false;
 constructor(private readonly audio:(cue:CinematicAudioCue)=>void,private readonly resetAudio:()=>void,private readonly sample?:(id:number,parameter:number)=>void){
   el('movie-step').addEventListener('click',()=>{this.pause();this.step();});
   el('movie-play').addEventListener('click',()=>{if(this.playing)this.pause();else this.play();});
   el('movie-restart').addEventListener('click',()=>this.restart());
   el('movie-continue').addEventListener('click',()=>{
     const run=this.run,fn=this.onContinue;
     if(!run?.status.complete||!fn)return;
     this.close();fn(run);
   });
   el('movie-close').addEventListener('click',()=>this.close());
   this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.close();});
   this.dialog.addEventListener('close',()=>{if(this.run)this.close();});
 }
 private get dialog(){return el<HTMLDialogElement>('movie-dialog');}
 private get canvas(){return el<HTMLCanvasElement>('movie-screen');}
 get active(){return !!this.run;}
 get available(){return !!this.bytes;}
 get trainingAvailable(){return !!this.trainingBytes;}
 setArchive(bytes?:Uint8Array,training?:Uint8Array){if(this.active)this.close();this.bytes=bytes?.slice();this.trainingBytes=training?.slice();}
 open(plan:BaseMoviePlan|TrainingMoviePlan,onClose:()=>void,onContinue?:(movie:MoviePlayback)=>void){
   const bytes=plan.movie===4?this.trainingBytes:this.bytes;
   if(!bytes||this.run)throw new Error('需要原版 MVE/V000'+plan.movie+'.LSK，且没有正在运行的过场');
   this.training=plan.movie===4;
   el('movie-heading').textContent=this.training?'大米 · 原版招式训练196':'約翰的路 · 原版剧情动画197';
   el('movie-summary').textContent=`V000${plan.movie}.LSK · 320 × 200 · 原${plan.reference}完整事务 · 正常结束才提交`;
   el('movie-continue').textContent=this.training?'学习招式并返回中庭（原6A / 27）':'继续返基地（原27 TS）';
   const run=new MoviePlayback(plan,bytes);
   this.resetAudio();this.run=run;this.onClose=onClose;this.onContinue=onContinue;this.serial=0;
   this.clear();el('movie-caption').textContent=this.training?'原版大米训练196。播放中遇对白或等待会暂停。':'原版约翰的路剧情。播放中遇对白或等待会暂停；继续播放或单步即可。';
   el('movie-detail').textContent=this.training?'原196完整事务：全部280帧及原后续指令完成前，技能不会写入。':'原197完整事务：过场及基地演出结束前，原游戏状态不会改变。';
   this.refresh();this.dialog.showModal();
 }
 private clear(){const ctx=this.canvas.getContext('2d')!;ctx.fillStyle='#000';ctx.fillRect(0,0,320,200);}
 private refresh(){
   const s=this.run?.status;
   el('movie-progress').textContent=s?`已呈现 ${s.shown}/${s.total} 帧 · 原帧 ${s.frame<0?'—':s.frame} · 事件 ${s.actions}/${s.totalActions}`:'';
   el<HTMLProgressElement>('movie-progress-bar').value=s?.shown??0;el<HTMLProgressElement>('movie-progress-bar').max=s?.total??1;
   el('movie-play').textContent=this.playing?'暂停':'播放 / 继续';
   el<HTMLButtonElement>('movie-play').disabled=!s||s.complete;
   el<HTMLButtonElement>('movie-step').disabled=!s||s.complete;
   el<HTMLButtonElement>('movie-continue').disabled=!s?.complete||!this.onContinue;
 }
 private pause(){
   this.playing=false;if(this.timer!==undefined)window.clearTimeout(this.timer);this.timer=undefined;this.refresh();
 }
 private play(){
   if(!this.run||this.run.status.complete)return;
   this.playing=true;this.refresh();this.step();
 }
 private restart(){
   if(!this.run)return;
   this.pause();this.resetAudio();this.serial=0;this.run.reset();this.clear();
   el('movie-caption').textContent='已回到原帧零之前。';el('movie-detail').textContent='按播放或单步继续。';this.refresh();
 }
 private step(){
   const run=this.run;if(!run||run.status.complete)return;
   try{
     for(let i=0;i<160;i++){
       const ev=run.advance(),pc='CHNA1 +0x'+ev.offset.toString(16).toUpperCase();
       if(ev.kind==='display'){
         if(ev.operation==='clear'||ev.operation==='black')this.clear();
         // Palette state is carried by the movie decoder; original
         // VGA register writes and intermediate fade timing are not emulated.
         el('movie-detail').textContent=pc+' · '+ev.operation;continue;
       }
       if(ev.kind==='sample'){this.sample?.(ev.id,ev.parameter);el('movie-detail').textContent=pc+' · 原音效 #'+ev.id;continue;}
       if(ev.kind==='sound'){
         this.audio({serial:this.serial++,kind:'channel-play',bank:ev.bank,id:ev.id,channel:ev.channel,parameter:ev.parameter});continue;
       }
       if(ev.kind==='stop-sound'){this.audio({serial:this.serial++,kind:'channel-stop',channel:ev.channel});continue;}
       if(ev.kind==='mode'||ev.kind==='music'){el('movie-detail').textContent=pc+' · 原演出参数（记录；原XMI/模式寄存器未迁移）';continue;}
       if(ev.kind==='frame'){
         const f=ev.frame,ctx=this.canvas.getContext('2d')!;
         const data=ctx.createImageData(320,200);data.data.set(movieRgba(f.indices,f.palette6));ctx.putImageData(data,0,0);
         el('movie-caption').textContent='';el('movie-detail').textContent=`${pc} · 原帧 ${f.index} · 原节奏参数 ${ev.cadence}`;
         this.refresh();
         if(this.playing)this.timer=window.setTimeout(()=>{this.timer=undefined;this.step();},Math.max(30,Math.round(ev.cadence*1.15)));
         return;
       }
       if(ev.kind==='dialogue'){
         el('movie-caption').textContent=ev.text;
         el('movie-detail').textContent=`${pc} · 原对白 ${ev.instruction.width}×${ev.instruction.lines} · Web字幕呈现`;
         this.pause();return;
       }
       if(ev.kind==='hold'){
         el('movie-detail').textContent=`${pc} · 原等待 ${ev.ticks} tick；手动继续`;
         this.pause();return;
       }
       if(ev.kind==='boundary'){
         el('movie-caption').textContent=this.training?'原版训练动画播放完成。继续执行原6A技能写入与27，返回中庭481。':'原版动画及对白播放完成。继续执行原27 TS，进入基地场景511。';
         el('movie-detail').textContent=pc+(this.training?' · 继续原196尾部；或取消，不学习招式。':' · 继续原人物演出；或取消返回触发线。完整197结束才提交剧情。');
         this.pause();this.resetAudio();return;
       }
     }
     throw new Error('Movie control instruction budget exceeded');
   }catch(e){this.pause();this.resetAudio();el('movie-detail').textContent=String(e)+'；未改变游戏状态。';}
 }
 close(){
   if(this.closing)return;
   this.closing=true;
   try{
     this.pause();this.resetAudio();this.run=undefined;
     if(this.dialog.open)this.dialog.close();
     const fn=this.onClose;this.onClose=undefined;this.onContinue=undefined;fn?.();
   }finally{this.closing=false;}
 }
}
