import {OriginalInterludeSession,type OriginalInterludeFrame,type OriginalInterludeRegisters,type OriginalInterludeContext} from '../battle/OriginalInterludeSession.js';
import {originalMainDispatch,originalDispatchOffset,type OriginalMainDispatch,type OriginalDispatchEvidence} from '../battle/OriginalDispatchLatch.js';
import {originalBattleOuterTail} from '../battle/OriginalBattleOuterTail.js';
import type {OriginalBattleInterlude} from '../battle/OriginalBattleInterlude.js';
import {stageOriginalInterludeFrame,stageOriginalInterludeCommand,originalInterludePathReached,interludeBattleView} from './OriginalInterludeFrame.js';
import type {OriginalBattleActionRuntime,BattleActionState} from '../battle/OriginalBattleAction.js';
import type {BattleMapDraft,BattleMapSweepSummary,MapwWorldRuntime} from './MapwWorldRuntime.js';
import {cloneScriptState,type ScriptState} from '../script/ScriptVM.js';
import type {ChapterScripts} from '../script/ChapterScripts.js';
import type {AnimationSound} from './Animation.js';

/** Explicit development-only inputs. In particular 8B2A is not
 * the current script slot or the EBX left by 1F3CC. No guessed
 * initial 8B2A or DOS control-register snapshot enters production. */
export interface TimedBattleDiagnostic{
 registers:OriginalInterludeRegisters;
 dispatchSlot:number;
 /** A shorter diagnostic timer is useful before the first action
  * dispatch; the original BattleRequest is never rewritten. */
 counter?:number;
}
/** The player uses the actual original counter and completed
 * serial-host phase order. No diagnostic timer, HP or register
 * seed is accepted on this route. Unknown native saved dwords
 * remain opaque, not fabricated DOS values. */
export interface TimedBattleHost{kind:'serial-host'}
export type TimedBattleConfig=TimedBattleDiagnostic|TimedBattleHost;
export const isTimedBattleHost=(config:TimedBattleConfig|undefined):config is TimedBattleHost=>
 !!config&&'kind' in config&&config.kind==='serial-host';
export interface TimedLiveBoundary{
 tick:number;combat:BattleActionState;draft:BattleMapDraft;script:ScriptState;randomCursor:number;
}
export class OriginalTimedBattleOwner{
 private readonly owner:OriginalInterludeSession;
 private registers:OriginalInterludeRegisters;
 private lastTick=0;
 private staged?:TimedLiveBoundary;
 private frame?:OriginalInterludeFrame;
 private soundJournal:AnimationSound[]=[];
 private sweeps:BattleMapSweepSummary[]=[];
 private commands=0;
 private blocked?:string;
 private dispatch?:OriginalDispatchEvidence;
 private dispatchValid=false;
 private readonly serialHost:boolean;
 constructor(seed:OriginalBattleInterlude,config:TimedBattleConfig,private readonly runtime:OriginalBattleActionRuntime,
  private readonly map:MapwWorldRuntime,private readonly chapters:ReadonlyMap<number,ChapterScripts>,
  private readonly stream:Uint8Array,private readonly activeChapter:number){
   this.serialHost=isTimedBattleHost(config);
   if(isTimedBattleHost(config)){
     if(Object.keys(config).length!==1||!seed.counter)
       throw new Error('Original timed serial host requires the unmodified positive request');
     this.owner=new OriginalInterludeSession(seed);
     // 2F2C0 establishes battle mode=1. The two saved dwords
     // are not needed by the bounded explicit-selector callback;
     // preserve their unknown values across the nested scope.
     this.registers={modeByte:1,currentOffset:null,secondary:null};
   }else{
     this.owner=new OriginalInterludeSession({counter:config.counter??seed.counter,reference:seed.reference});
     if(!seed.counter||!this.owner.state.counter||this.owner.state.counter>seed.counter||
        !Number.isInteger(config.dispatchSlot)||config.dispatchSlot<0||config.dispatchSlot>=200||
        !Number.isInteger(config.registers.modeByte)||config.registers.modeByte<0||config.registers.modeByte>255||
        (config.registers.modeByte&3)!==1||
        ![config.registers.currentOffset,config.registers.secondary].every(n=>n!==null&&Number.isInteger(n)&&n>=0&&n<=0xffffffff))
       throw new Error('Invalid timed battle diagnostic registers');
     this.registers={...config.registers};this.dispatch={slot:config.dispatchSlot,origin:'explicit-seed'};
     this.dispatchValid=true;
   }
 }
 get status(){return {state:this.owner.state,tick:this.lastTick,registers:{...this.registers},
   suspended:this.owner.suspended,blocked:this.blocked,commands:this.commands,innerFrames:this.sweeps.length,
   clock:this.serialHost?'serial-host':'diagnostic',
   dispatchSeedValid:this.dispatchValid,dispatch:this.dispatch?{...this.dispatch,byteOffset:originalDispatchOffset(this.dispatch.slot)}:undefined,freezeRows:this.frame?structuredClone(this.frame.rows):undefined,
   event:this.owner.event?structuredClone(this.owner.event):undefined};}
 get waiting(){return this.owner.suspended||!!this.blocked;}
 get event(){return this.owner.event;}
 get stagedSounds(){return this.staged?structuredClone(this.soundJournal):[];}
 get counting(){return !!this.owner.state.counter;}
 invalidateDispatch(){this.dispatchValid=false;}
 recordSerialDispatch(slot:number,phase:number){
   if(!this.serialHost){this.invalidateDispatch();return;}
   this.dispatch={...originalMainDispatch(slot,phase),origin:'serial-host'};
   this.dispatchValid=true;
 }
 recordMainDispatch(q:OriginalMainDispatch){
   this.dispatch={...originalMainDispatch(q.slot,q.phase),origin:'main-scan'};
   this.dispatchValid=true;
 }
 rejectPublication(error:unknown){this.blocked=String(error);}
 get view(){const s=this.staged;return s?interludeBattleView(this.runtime,s.combat,s.draft):undefined;}
 private liveRows(s:TimedLiveBoundary){
   const bank=s.combat.liveSlots;
   if(!bank||bank.some((r,i)=>r.slot!==i||!Number.isInteger(r.entryFlags)&&!s.combat.actors.some(a=>a.slot===r.slot)))
     throw new Error('Original timed callback requires explicit physical flags');
   return bank.map(r=>({slot:r.slot,flags:s.combat.actors.find(a=>a.slot===r.slot)?.flags??
     s.combat.interludeEffects?.find(e=>r.owner==='effect'&&e.poolSlot===r.effectPoolSlot)?.native?.flags??r.entryFlags!}));
 }
 /** Only after a committed 31C75/2FBC1 idle scan. No invocation
  * from action-global 5C, paint, timer or dialogue callbacks. */
 afterIdle(s:TimedLiveBoundary,afterTutorial=false){
   if(this.waiting||s.tick!==this.lastTick+1)throw new Error('Original timed battle main boundary out of order');
   this.lastTick=s.tick;
   try{
     const rows=this.liveRows(s),tail=originalBattleOuterTail(rows,s.script.flags,false);
     if(tail.kind!=='interlude-boundary')throw new Error('Original timed battle outer '+tail.kind);
     // The tutorial's nested interpreter may leave a different EBX.
     // A non-due DEC doesn't inspect EBX at all. Never infer it for
     // a due freeze scan on that same special boundary.
     if(afterTutorial&&this.owner.state.counter===2)
       throw new Error('Original timed callback due at unowned tutorial outer tail');
     const context:OriginalInterludeContext={chapters:this.chapters,sceneChapter:s.draft.state.world.entry(s.draft.state.entryId).headerByte14,
       activeChapter:this.activeChapter,script:s.script,random:{stream:this.stream,cursor:s.randomCursor},
       service:{
         sceneId:s.draft.state.entryId,
         command:(op,args)=>{
           const d=this.staged!;
           const q=stageOriginalInterludeCommand(this.runtime,this.map,d.combat,d.draft,op,args);
           this.staged={...d,combat:q.combat,draft:q.draft};
           this.soundJournal.push(...q.sounds);this.commands++;
           return 'Original timed live actor command';
         },
         pathReached:id=>originalInterludePathReached(this.map,this.staged!.combat,this.staged!.draft,id),
         battleAction:()=> 'frame-required',
         resumeBattleAction:(req,script,cursor)=>{
           const d=this.staged!;
           if(req!=='frame-required'||cursor===undefined)throw new Error('Original timed 5C continuation missing');
           const q=stageOriginalInterludeFrame(this.runtime,this.map,d.combat,d.draft,script,{stream:this.stream,cursor});
           this.staged={...d,combat:q.combat,draft:q.draft,script,randomCursor:q.resume.randomCursor};
           this.soundJournal.push(...q.sounds);this.sweeps.push(q.summary);return q.resume;
         },
         frame:()=>{throw new Error('Original timed battle does not own field frames');},
         cameraValue:axis=>this.staged!.combat.screenOrigin![axis]
       }};
     const q=this.owner.outerBoundary({rows,registers:this.registers},tail.inheritedFlags,context);
     if(q.kind==='deferred'){
       // The native prefix has been computed. Resuming serial action
       // dispatch with partially frozen rows is not yet owned.
       this.frame={rows:q.rows,registers:q.registers};
       throw new Error('Original timed battle freeze deferred; serial retry not migrated at slot '+q.blockingSlot);
     }
     if(q.kind!=='script-required')return;
     this.frame={rows:q.rows,registers:q.registers};this.registers={...q.registers};
     if(!this.dispatchValid||!this.dispatch)
       throw new Error('Original timed callback inherited 8B2A invalidated by a serial action/phase');
     if(!rows[this.dispatch.slot])throw new Error('Original timed callback dispatch outside physical bank');
     const combat=structuredClone(s.combat);
     combat.dispatchSlot=this.dispatch.slot;
     if(q.registers.currentOffset!==8)throw new Error('Original timed callback physical slot scope missing');
     combat.currentSlot=2;
     for(const a of combat.actors)a.flags=q.rows[a.slot].flags;
     for(const r of combat.liveSlots!)r.entryFlags=q.rows[r.slot].flags;
     for(const e of combat.interludeEffects??[]){
       const r=combat.liveSlots!.find(r=>r.owner==='effect'&&r.effectPoolSlot===e.poolSlot);
       if(!r||!e.native)throw new Error('Original interlude effect freeze owner missing');
       e.native.flags=q.rows[r.slot].flags;
     }
     this.staged={...s,combat};
     this.owner.run();
     if(this.owner.event?.kind==='stopped')throw new Error(this.owner.event.reason);
   }catch(error){this.blocked=String(error);throw error;}
 }
 advance(){
   if(this.blocked||!this.staged||!this.frame)throw new Error('Original timed callback not resumable');
   try{
     const q=this.owner.advance();
     if(q.kind==='stopped')throw new Error(q.reason);
     return q;
   }catch(error){this.blocked=String(error);throw error;}
 }
 /** Validate normal @@ and prepare a publication, but do not
  * consume the suspended cursor until the numeric owner commits. */
 prepareFinish(){
   const d=this.staged;
   if(this.blocked||!d||!this.frame)throw new Error('Original timed callback not staged');
   const rows=this.liveRows(d);
   const frame={rows,registers:this.registers},q=this.owner.previewFinish(frame);
   const script=cloneScriptState(q.script),combat=structuredClone(d.combat);
   for(const a of combat.actors)a.flags=q.rows[a.slot].flags;
   for(const r of combat.liveSlots!)r.entryFlags=q.rows[r.slot].flags;
   for(const e of combat.interludeEffects??[]){
     const r=combat.liveSlots!.find(r=>r.owner==='effect'&&r.effectPoolSlot===e.poolSlot);
     if(!r||!e.native)throw new Error('Original interlude effect freeze owner missing');
     e.native.flags=q.rows[r.slot].flags;
   }
   const draft={...d.draft,state:{...d.draft.state,randomCursor:q.randomCursor,
     globals:{...d.draft.state.globals,flags:script.flags.slice(),variables:script.variables.slice()}}};
   return {combat,draft,script,randomCursor:q.randomCursor,sounds:structuredClone(this.soundJournal),
     sweeps:structuredClone(this.sweeps),frame};
 }
 publish(frame:OriginalInterludeFrame){
   const q=this.owner.finish(frame);this.registers={...q.registers};this.staged=undefined;this.frame=undefined;
 }
}
