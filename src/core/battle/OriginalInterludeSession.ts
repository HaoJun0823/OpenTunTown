import {advanceOriginalBattleInterlude,createOriginalBattleInterlude,planOriginalInterludeFreeze,finishOriginalInterlude,type OriginalBattleInterlude} from './OriginalBattleInterlude.js';
import {ScriptVM,type ScriptState,type ChnaWorldService,type VMEvent} from '../script/ScriptVM.js';
import {resolveScriptId,type ChapterScripts} from '../script/ChapterScripts.js';

/** @30305..3033F: 5898A is a byte; 52317 and 57684 are
 * dwords. The current physical slot register is a byte offset.
 * 30318 writes 8 (slot 2), NOT slot 8. 30339 clears bit1,
 * not the entire mode byte or its entry value. */
export interface OriginalInterludeRegisters {
 modeByte:number;
 /** null means the host retains an opaque, unprojected native value.
  * No supported nested opcode may read that value as a physical slot. */
 currentOffset:number|null;secondary:number|null;
}
export interface OriginalInterludeRow {slot:number;flags:number}
export interface OriginalInterludeFrame {
 rows:readonly OriginalInterludeRow[];
 registers:Readonly<OriginalInterludeRegisters>;
}
export interface OriginalInterludeContext {
 chapters:ReadonlyMap<number,ChapterScripts>;
 sceneChapter:number;activeChapter:number;
 script:ScriptState;random:{stream:Uint8Array;cursor:number};
 /** A trusted live-battle service, not an ordinary field session.
  * Frame operations must be transactional with respect to this owner. */
 service:ChnaWorldService;
}
function valid(frame:OriginalInterludeFrame){
 const r=frame.registers;
 if(!Number.isInteger(r.modeByte)||r.modeByte<0||r.modeByte>255||
    ![r.currentOffset,r.secondary].every(n=>n===null||Number.isInteger(n)&&n>=0&&n<=0xffffffff)||
    frame.rows.some((row,i)=>row.slot!==i||!Number.isInteger(row.flags)||row.flags<0||row.flags>0xffffffff)||
    frame.rows.length>200)
   throw new Error('Original interlude requires complete physical scan bank and registers');
}
/** Cooperative owner for an explicitly supplied native OUTER
 * boundary. It cannot decide when 30285 executes, reconstruct EBX
 * or turn an inner 5C into another countdown tick. The production
 * battle scheduler must supply these and publish the returned bank.
 * An incomplete or stopped callback must not be treated as @@. */
export class OriginalInterludeSession {
 private counter:OriginalBattleInterlude;
 private machine?:ScriptVM;
 private saved?:{currentOffset:number|null;secondary:number|null};
 constructor(seed:Readonly<OriginalBattleInterlude>){
   this.counter=createOriginalBattleInterlude(seed.counter,seed.reference);
 }
 get state(){return {...this.counter};}
 get event(){return this.machine?.event;}
 get suspended(){return !!this.machine;}
 get trace(){return this.machine?.trace??[];}
 get scriptSnapshot(){return this.machine?.snapshot;}
 get randomCursor(){return this.machine?.randomCursor;}
 /** No callback VM until the actual freeze scan succeeds.
  * Partial prefix writes survive defer; reference persists. */
 outerBoundary(frame:OriginalInterludeFrame,inheritedFlags:number,context:OriginalInterludeContext){
   if(this.machine)throw new Error('Original interlude callback already suspended');
   valid(frame);
   const q=advanceOriginalBattleInterlude(this.counter);
   if(q.kind!=='interlude-required'){
     this.counter=q.state;
     return {kind:q.kind,rows:structuredClone([...frame.rows]),registers:{...frame.registers},marked:[] as number[]};
   }
   const p=planOriginalInterludeFreeze(frame.rows,inheritedFlags);
   if(p.kind==='deferred'){
     this.counter=q.state;
     return {...p,registers:{...frame.registers}};
   }
   const address=resolveScriptId(q.reference,context.sceneChapter,context.activeChapter);
   const svc=context.service;
   // Only ordinary nested register operations, owned actor commands,
   // and explicit battle-global frames are admitted. No transition,
   // recursively started battle, reward, or main-loop escape.
   const service:ChnaWorldService={
     sceneId:svc.sceneId,sceneChapter:svc.sceneChapter??context.sceneChapter,
     command:(op,args,s,rng)=>{
       if([0x0b,0x0c,0x0d,0x11,0x18,0x19,0x1a,0x21,0x28,0x33,0x3f,0x40].includes(op))return undefined;
       if(![0x15,0x1c,0x52,0x53,0x56].includes(op))
         throw new Error('Original interlude opcode not owned: 0x'+op.toString(16));
       const result=svc.command(op,args,s,rng);
       if(result===undefined)throw new Error('Original interlude actor command not owned: 0x'+op.toString(16));
       return result;
     },
     pathReached:id=>{
       if(!svc.pathReached)throw new Error('Original interlude path owner required');
       return svc.pathReached(id);
     },
     battleAction:(op,args)=>{
       if(op!==0x5c||!svc.battleAction||!svc.resumeBattleAction)
         throw new Error('Original interlude battle frame owner required');
       const r=svc.battleAction(op,args);
       if(r!=='frame-required')throw new Error('Original interlude frame must suspend before publication');
       return r;
     },
     resumeBattleAction:(req,s,rng)=>{
       if(req!=='frame-required'||!svc.resumeBattleAction)throw new Error('Original interlude frame request mismatch');
       const r=svc.resumeBattleAction(req,s,rng);
       if(typeof r!=='object'||r.kind!=='advanced')
         throw new Error('Original interlude frame requires synchronized globals and RNG');
       return r;
     },
     frame:()=>{throw new Error('Original interlude does not own field frames');},
     cameraValue:axis=>svc.cameraValue(axis),
     dialoguePresentation:()=>svc.dialoguePresentation?.()??{},
     dialogueAcknowledged:i=>svc.dialogueAcknowledged?.(i),
     chapterChanged:chapter=>svc.chapterChanged?.(chapter)
   };
   // Construct before publishing any of the boundary register changes.
   const machine=new ScriptVM(context.chapters,address,context.script,{
     sceneChapter:context.sceneChapter,previewOnly:true,worldService:service,random:context.random,instructionLimit:8192
   });
   this.saved={currentOffset:frame.registers.currentOffset,secondary:frame.registers.secondary};
   this.counter=q.state;this.machine=machine;
   return {...p,registers:{...frame.registers,modeByte:frame.registers.modeByte|2,currentOffset:8}};
 }
 run():VMEvent{
   if(!this.machine)throw new Error('Original interlude callback not entered');
   return this.machine.run();
 }
 advance():VMEvent{
   const m=this.machine,e=m?.event;
   if(!m||!e)throw new Error('Original interlude callback not waiting');
   if(e.kind==='battle-action')return m.advanceBattleAction();
   if(e.kind==='dialogue')return m.advance();
   // Do not acknowledge an unowned timer, movie, nested battle or
   // field frame. The owner has not proved those callback contexts.
   throw new Error('Original interlude cannot advance '+e.kind);
 }
 previewFinish(frame:OriginalInterludeFrame){
   const m=this.machine,s=this.saved,e=m?.event;
   if(!m||!s||e?.kind!=='end'||e.returnMode)
     throw new Error('Original interlude requires normal nested @@');
   valid(frame);
   const q=finishOriginalInterlude(this.counter,frame.rows);
   const script=m.snapshot,randomCursor=m.randomCursor!;
   const registers={...frame.registers,modeByte:frame.registers.modeByte&0xfd,...s};
   return {...q,registers,script,randomCursor};
 }
 finish(frame:OriginalInterludeFrame){
   const q=this.previewFinish(frame);
   this.counter=q.state;this.machine=undefined;this.saved=undefined;
   return q;
 }
}
