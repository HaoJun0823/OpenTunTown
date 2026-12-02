import {ScriptVM,cloneScriptState,type ScriptState,type VMEvent,type ChnaWorldService} from '../script/ScriptVM.js';
import {resolveScriptId,type ChapterScripts} from '../script/ChapterScripts.js';
import {projectScreenText,type ScreenTextLayer,type ScreenTextStyle} from '../graphics/ScreenText.js';

/** Presentation-only nested CHNA calls. The 30169/3017E tutorial
 * runs 6C panels, 14 delay, 41 input/timer and 0F redraw. 0F owns
 * 11E84/12783/2C9B4/2DB45, NOT 31C75 or 2FC56.
 * No simulation, RNG or actor write can be requested through this
 * service. The host supplies the committed image (battle, or
 * field item tutorial at 24ABC/26608/271D1).
 * Hardware timer and panel texture remain explicit preview projections. */
export class OriginalBattlePresentation{
 private readonly machine:ScriptVM;
 private readonly initial:ScriptState;
 private layers:ScreenTextLayer[]=[];
 private style:ScreenTextStyle;
 private redraws=0;
 private failure?:string;
 private readonly cursor:number;
 constructor(chapters:ReadonlyMap<number,ChapterScripts>,reference:number,sceneId:number,sceneChapter:number,activeChapter:number,
   script:ScriptState,random:{stream:Uint8Array;cursor:number},style:ScreenTextStyle){
   this.initial=cloneScriptState(script);this.style={...style};this.cursor=random.cursor;
   const service:ChnaWorldService={
     sceneId,sceneChapter,
     command:(op,args)=>{
       if(op===0x14||op===0x41)return undefined;
       if(op===0x0f&&!args.length)return 'Original nested battle redraw';
       throw new Error('Original battle presentation opcode not owned: 0x'+op.toString(16));
     },
     drawScreenText:request=>{
       if(request.opcode!==0x6c||this.layers.length>=128)
         throw new Error('Original battle presentation panel scope exceeded');
       const q=projectScreenText(request,this.style);
       this.style=q.style;this.layers.push(q.layer);
     },
     frame:(update,s,rng)=>{
       if(update||rng!==this.cursor||JSON.stringify(s)!==JSON.stringify(this.initial))
         throw new Error('Original battle presentation requires draw-only unchanged registers');
       this.layers=[];this.redraws++;
       return {flags:s.flags.slice(),variables:s.variables.slice(),randomCursor:rng};
     },
     cameraValue:()=>{throw new Error('Original battle presentation does not own camera queries');}
   };
   this.machine=new ScriptVM(chapters,resolveScriptId(reference,sceneChapter,activeChapter),this.initial,{
     previewOnly:true,sceneChapter,random,worldService:service,instructionLimit:8192});
 }
 get event(){return this.machine.event;}
 get screenText(){return structuredClone(this.layers);}
 get status(){return {redraws:this.redraws,blocked:this.failure,trace:structuredClone(this.machine.trace)};}
 private accept(e:VMEvent){
   if(e.kind==='wait'){
     if(!e.demo&&(!e.requiresWorldUpdate||e.frame==='draw'))return e;
   }else if(e.kind==='end'&&!e.returnMode)return e;
   this.failure=e.kind==='stopped'?e.reason:'Original battle presentation cannot own '+e.kind;
   throw new Error(this.failure);
 }
 run(){return this.accept(this.machine.run());}
 advance(){
   if(this.failure||this.machine.event?.kind!=='wait')throw new Error('Original battle presentation is not waiting');
   return this.accept(this.machine.event.requiresWorldUpdate?this.machine.advanceWorldFrame():this.machine.advance());
 }
 finish(){
   if(this.failure||this.machine.event?.kind!=='end'||this.machine.event.returnMode||
      JSON.stringify(this.machine.snapshot)!==JSON.stringify(this.initial)||this.machine.randomCursor!==this.cursor)
     throw new Error('Original battle presentation requires normal @@ with unchanged script registers');
   return {script:this.machine.snapshot,style:{...this.style},randomCursor:this.cursor,redraws:this.redraws};
 }
}
