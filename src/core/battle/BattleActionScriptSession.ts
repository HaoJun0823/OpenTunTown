import {ScriptVM,type ScriptState,type BattleActionRequest,type ChnaWorldService} from '../script/ScriptVM.js';
import type {ChapterScripts} from '../script/ChapterScripts.js';
import type {ActionDefinition} from './BattleCatalog.js';
import {OriginalBattleActionRuntime,originalActionScript,type BattleActionState,type BattleActionStep,type BattleActionOpcode} from './OriginalBattleAction.js';
import type {AnimationFrame,AnimationSound} from '../scene/Animation.js';

/** Native dependencies have separate owners. No default frame or hit
 * acknowledgment: the current numeric battle already resolves HP at
 * action selection, so it must not apply the phase-15 hit a second time.
 * Callbacks must be pure transactions over the supplied state. */
export interface BattleActionOwners{
 frame?:(state:BattleActionState)=>BattleActionState;
 hit?:(state:BattleActionState)=>BattleActionState;
 cleanup?:(state:BattleActionState)=>BattleActionState;
}
type Pending=Extract<BattleActionStep,{kind:BattleActionRequest}>;
export class BattleActionScriptSession{
 private state:BattleActionState;
 private machine:ScriptVM;
 private pending?:{args:number[];step:Pending};
 private callbackCount=0;
 private visual:{frames:AnimationFrame[];sounds:AnimationSound[]}={frames:[],sounds:[]};
 constructor(private readonly runtime:OriginalBattleActionRuntime,action:ActionDefinition,
   chapters:ReadonlyMap<number,ChapterScripts>,source:BattleActionState,script:ScriptState,
   sceneId:number,sceneChapter:number,activeChapter?:number,private readonly owners:BattleActionOwners={}){
   const address=originalActionScript(action,sceneChapter,activeChapter);
   if(!address)throw new Error('Original ORC action is not phase15 CHNA');
   if(source.actors.some((a,i)=>!Number.isInteger(a.slot)||a.slot<0||a.slot>=200||i>0&&source.actors[i-1].slot>=a.slot))
     throw new Error('Original battle actor bank must use unique ascending live slots');
   this.state=structuredClone(source);
   const service:ChnaWorldService={
     sceneId,sceneChapter,
     command:(op,args)=>{
       if(op===0x1c||op===0x56){
         if(args.length!==(op===0x1c?2:1))throw new Error('Invalid original combat GF operands');
         this.accept(runtime.animation(this.state,args[0],op===0x1c?args[1]:undefined),args);
         return 'Original combat GF cursor';
       }
       // Original 15 in combat mode: type-only live column edit.
       // The current bounded owner has no occupancy grid writes.
       if(op===0x15&&args.length===4&&args[0]===0x8000&&args[1]===0x8008){
         const matches=this.state.actors.filter(a=>a.id===(args[2]&0x7fff));
         if(!matches.length)throw new Error('Native battle type edit requires bound live slot');
         for(const a of (args[2]&0x8000?matches:matches.slice(0,1)))a.type=args[3];
         return 'Original battle live type edit';
       }
       throw new Error('Original battle action world opcode not bound: 0x'+op.toString(16));
     },
     frame:()=>{throw new Error('Original battle action field frame not bound');},
     cameraValue:()=>{throw new Error('Original battle action camera not bound');},
     battleAction:(op,args)=>this.accept(runtime.step(this.state,op as BattleActionOpcode,args),args),
     resumeBattleAction:req=>this.resume(req)
   };
   this.machine=new ScriptVM(chapters,address,script,{sceneChapter,worldService:service,previewOnly:true,instructionLimit:8192});
 }
 private accept(q:BattleActionStep,args:readonly number[]):BattleActionRequest|'advanced'{
   if(q.kind==='blocked')throw new Error(q.reason);
   if(this.visual.frames.length+q.frames.length>100000||this.visual.sounds.length+q.sounds.length>100000)
     throw new Error('Original battle presentation journal budget exceeded');
   this.state=q.state;
   this.visual.frames.push(...q.frames.map(f=>({...f})));this.visual.sounds.push(...q.sounds.map(s=>({...s})));
   if(q.kind==='advanced'){this.pending=undefined;return 'advanced';}
   this.pending={args:[...args],step:q};return q.kind;
 }
 private resume(req:BattleActionRequest):BattleActionRequest|'advanced'{
   const p=this.pending;
   if(!p||p.step.kind!==req)throw new Error('Original battle action request mismatch');
   const owner=req==='frame-required'?this.owners.frame:req==='hit-required'?this.owners.hit:this.owners.cleanup;
   if(!owner)throw new Error('Original battle action owner required: '+req);
   // Do not mutate the committed cursor on callback failure.
   if(this.callbackCount>=10000)throw new Error('Original battle action callback budget exceeded');
   const before=this.state,next=owner(structuredClone(before));
   if(next.currentSlot!==before.currentSlot||next.targetSlot!==before.targetSlot||
      next.actors.length!==before.actors.length||next.actors.some((a,i)=>a.slot!==before.actors[i].slot||a.id!==before.actors[i].id))
     throw new Error('Original battle callback changed slot identity');
   const result=this.accept(this.runtime.step(next,p.step.continuation.opcode,p.args,p.step.continuation),p.args);
   this.callbackCount++;return result;
 }
 run(){return this.machine.run();}
 advance(){return this.machine.advanceBattleAction();}
 get event(){return this.machine.event;}
 get snapshot(){return structuredClone(this.state);}
 get trace(){return this.machine.trace;}
 get presentation(){return structuredClone(this.visual);}
}
