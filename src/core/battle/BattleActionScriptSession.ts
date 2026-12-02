import {ScriptVM,cloneScriptState,type ScriptState,type BattleActionRequest,type SharedBattleActionResume,type ChnaWorldService} from '../script/ScriptVM.js';
import type {ChapterScripts} from '../script/ChapterScripts.js';
import type {ActionDefinition} from './BattleCatalog.js';
import {OriginalBattleActionRuntime,originalActionScript,type BattleActionState,type BattleActionStep,type BattleActionOpcode} from './OriginalBattleAction.js';
import type {AnimationFrame,AnimationSound} from '../scene/Animation.js';
import {applyChnaPalette} from '../scene/ChnaPalette.js';

/** Native dependencies have separate owners. No default frame or hit
 * acknowledgment: the current numeric battle already resolves HP at
 * action selection, so it must not apply the phase-15 hit a second time.
 * Callbacks must be pure transactions over the supplied state. */
export type BattleActionOwnerResult=BattleActionState|{state:BattleActionState;frames:AnimationFrame[];sounds:AnimationSound[];
 registers?:Pick<ScriptState,'flags'|'variables'>};
export interface BattleActionOwners{
 frame?:(state:BattleActionState,script:ScriptState)=>BattleActionOwnerResult;
 /** Read-only observer of the staged global frame BEFORE the
  * resumed current command. The supplied audio prefix includes
  * the global callback but not subsequent current-command sounds. */
 captureGlobalFrame?:(state:BattleActionState,sounds:readonly AnimationSound[])=>void;
 hit?:(state:BattleActionState)=>BattleActionOwnerResult;
 cleanup?:(state:BattleActionState)=>BattleActionOwnerResult;
 timer?:(state:BattleActionState,ticks:number)=>BattleActionState;
 /** Same actual one-based WAV resource contract as field CHNA49. */
 sampleInfo?:(id:number)=>{dataBytes:number};
 /** The actual formal bank must not silently discard an unbound
  * GF target as a harmless scratch-slot write. */
 requireBoundAnimations?:boolean;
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
       if(op===0x09){
         this.accept(runtime.screenPosition(this.state,args),args);
         return 'Original physical battle slot screen bases';
       }
       if(op===0x1c||op===0x56){
         if(args.length!==(op===0x1c?2:1))throw new Error('Invalid original combat GF operands');
         if(this.owners.requireBoundAnimations&&!this.state.actors.some(a=>op===0x1c&&args[0]===65535?a.slot===this.state.currentSlot:a.id===args[0]))
           throw new Error('Original phase15 GF target not bound to formal live slot');
         this.accept(runtime.animation(this.state,args[0],op===0x1c?args[1]:undefined),args);
         return 'Original combat GF cursor';
       }
       // Original 15 in combat mode: type column + GF refresh.
       // The current bounded owner has no occupancy grid writes.
       if(op===0x15&&args.length===4&&args[0]===0x8000&&args[1]===0x8008){
         this.accept(runtime.typeEdit(this.state,args[2],args[3]),args);
         return 'Original battle live type edit';
       }
       if([2,3,4,5,6].includes(op)){
         if(!this.state.palette)throw new Error('Original action VGA palette seed required');
         this.state={...this.state,palette:applyChnaPalette(this.state.palette,op,args)};
         return 'Original battle palette buffer';
       }
       if(op===0x49||op===0x5f){
         if(args.length!==(op===0x49?2:1)||!args[0]||args.some(n=>!Number.isInteger(n)||n<0||n>65535)||
            !this.owners.sampleInfo?.(args[0]).dataBytes)
           throw new Error('Original battle sample request needs bounded WAV resource');
         if(this.visual.sounds.length>=100000)throw new Error('Original battle presentation journal budget exceeded');
         this.visual.sounds.push(op===0x49?{kind:'play',id:args[0],parameter:args[1]}:{kind:'stop',id:args[0]});
         return 'Original battle automatic sample '+(op===0x49?'request':'release');
       }
       // These are already implemented pure ScriptVM register/branch
       // services, not battle-world commands. Let the shared VM own them.
       if([0x0b,0x0c,0x0d,0x11,0x14,0x18,0x19,0x1a].includes(op))return undefined;
       throw new Error('Original battle action world opcode not bound: 0x'+op.toString(16));
     },
     frame:()=>{throw new Error('Original battle action field frame not bound');},
     cameraValue:()=>{throw new Error('Original battle action camera not bound');},
     battleAction:(op,args)=>this.accept(runtime.step(this.state,op as BattleActionOpcode,args),args),
     resumeBattleAction:(req,script)=>this.resume(req,script)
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
 private resume(req:BattleActionRequest,script:ScriptState):SharedBattleActionResume{
   const p=this.pending;
   if(!p||p.step.kind!==req)throw new Error('Original battle action request mismatch');
   const owner=req==='frame-required'?this.owners.frame:req==='hit-required'?this.owners.hit:this.owners.cleanup;
   if(!owner)throw new Error('Original battle action owner required: '+req);
   // Do not mutate the committed cursor on callback failure.
   if(this.callbackCount>=10000)throw new Error('Original battle action callback budget exceeded');
   const before=this.state,owned=owner(structuredClone(before),script),next='state' in owned?owned.state:owned;
   if(next.currentSlot!==before.currentSlot||next.targetSlot!==before.targetSlot||
      next.actors.length!==before.actors.length||next.actors.some((a,i)=>a.slot!==before.actors[i].slot||a.id!==before.actors[i].id))
     throw new Error('Original battle callback changed slot identity');
   // Validate the shared registers before accepting the native
   // cursor. Only the actual global frame owner can publish them.
   const registers='state' in owned?owned.registers:undefined;
   if(registers){
     if(req!=='frame-required')throw new Error('Original shared registers require a global frame');
     cloneScriptState({...script,flags:registers.flags,variables:registers.variables});
   }
   const q=this.runtime.step(next,p.step.continuation.opcode,p.args,p.step.continuation);
   // Other-actor frame presentation precedes the resumed current
   // command. Commit both journals only when the continuation succeeds.
   if(q.kind!=='blocked'&&'state' in owned){
     q.frames.unshift(...owned.frames);q.sounds.unshift(...owned.sounds);
   }
   const prefix=req==='frame-required'&&this.owners.captureGlobalFrame?
      [...this.visual.sounds,...('state' in owned?owned.sounds:[])]:undefined;
   const result=this.accept(q,p.args);
   if(prefix)this.owners.captureGlobalFrame!(next,prefix);
   this.callbackCount++;return registers?{kind:'registers',next:result,flags:registers.flags,variables:registers.variables}:result;
 }
 run(){return this.machine.run();}
 advance(){
   const e=this.machine.event;
   if(e?.kind==='wait'&&!e.requiresWorldUpdate){
     if(!this.owners.timer)throw new Error('Original battle timer owner required');
     if(this.callbackCount>=10000)throw new Error('Original battle action callback budget exceeded');
     const before=this.state,next=this.owners.timer(structuredClone(before),e.ticks);
     // This native timer is not an actor update. Only its delay
     // journal may change; reject any attempt to acknowledge a hit.
     const strip=(s:BattleActionState)=>{const {timerTicks,...rest}=s;return rest;};
     if(JSON.stringify(strip(before))!==JSON.stringify(strip(next))||
        next.timerTicks!==(before.timerTicks??0)+e.ticks)
       throw new Error('Original battle timer modified non-timer state');
     this.state=next;this.callbackCount++;return this.machine.advance();
   }
   return this.machine.advanceBattleAction();
 }
 get globalUpdates(){return this.state.frameUpdates??0;}
 get event(){return this.machine.event;}
 get snapshot(){return structuredClone(this.state);}
 get trace(){return this.machine.trace;}
 get scriptSnapshot(){return this.machine.snapshot;}
 get presentation(){return structuredClone(this.visual);}
}
