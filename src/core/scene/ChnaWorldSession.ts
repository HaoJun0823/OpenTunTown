import {ScriptVM,cloneScriptState,type ScriptState,type VMEvent,type ChnaWorldService} from '../script/ScriptVM.js';
import {resolveScriptId,type ChapterScripts} from '../script/ChapterScripts.js';
import {MapwWorldRuntime,type MapwWorldState,type MapwWorldEvent,type MapwWorldResult,type ChnaLeadPose} from './MapwWorldRuntime.js';
export const CHNA_SHARED_OPS=Object.freeze([1,10,0x15,0x17,0x1c,0x56,0x29,0x55,0x12,0x13,0x0e,0x0f,0x1e,0x38,0x39,0x3a,0x3b,0x52,0x53,0x36,0x37,0x3c,0x3d,0x3e,0x42,0x2f,2,3,4,5,6,0x58,0x59,0x43,0x6b,0x6a,0x66,7,8,0x44,0x45,0x4d,0x4e,0x26,0x2c,0x2e,0x60]);
/** One isolated world draft through all supported CHNA operations.
 * No legacy SceneScriptDraft fallback. The complete original script
 * must terminate before the host obtains a committed world. */
export class ChnaWorldSession{
  private staged:MapwWorldState;
  private readonly machine:ScriptVM;
  private readonly history:MapwWorldEvent[]=[];
  private committed=false;
  constructor(private readonly runtime:MapwWorldRuntime,private readonly source:MapwWorldState,
    chapters:ReadonlyMap<number,ChapterScripts>,script:ScriptState,seed:{player?:ChnaLeadPose;camera?:{x:number;y:number};sweepPhase?:number;packedSweeps?:true;controls?:MapwWorldState['chnaControls'];elapsedSubtick?:number;worldSubtick?:number;paletteEffects?:true;party?:MapwWorldState['chnaParty'];presentation?:MapwWorldState['chnaPresentation'];mediaState?:{mode:number;currentCode:number;acceptedCode:number}}={}){
    const request=source.pendingScript;if(!request||request.scene!==source.entryId||request.slot<5)
      throw new Error('Original CHNA request required');
    const initial=cloneScriptState(script);
    if(initial.flags.length!==source.globals.flags.length||initial.flags.some(f=>!source.globals.flags.includes(f))||
      initial.variables.some((v,i)=>v!==source.globals.variables[i]))throw new Error('CHNA shared state mismatch');
    this.staged=runtime.seedChna(source,seed.player,seed.camera,seed.sweepPhase,{packedSweeps:seed.packedSweeps,controls:seed.controls,elapsedSubtick:seed.elapsedSubtick,worldSubtick:seed.worldSubtick,paletteEffects:seed.paletteEffects,party:seed.party,presentation:seed.presentation});
    if(initial.audio)this.staged={...this.staged,chnaAudio:structuredClone(initial.audio)};
    const sync=(s:ScriptState,rng?:number):MapwWorldState=>({...this.staged,
      globals:{...this.staged.globals,flags:s.flags.slice(),variables:s.variables.slice()},
      ...(rng===undefined?{}:{randomCursor:rng})});
    const accept=(q:MapwWorldResult)=>{
      if(q.kind==='blocked')throw new Error(q.reason);
      this.staged=q.state;this.history.push(...q.events);
    };
    const current=()=>this.staged.world.entry(this.staged.entryId);
    const service:ChnaWorldService={
      get sceneId(){return current().id;},
      get sceneChapter(){return current().headerByte14;},
      transition:(args,s,rng)=>{
        accept(runtime.chnaTransition(sync(s,rng),args));
        const entry=current();
        if(args[1]===0x5354)return {};
        const audio=[...entry.musicIds,...entry.musicParameters];
        this.staged={...this.staged,chnaAudio:{current:audio.slice(),saved:s.audio?.saved?.slice()}};
        this.history.push({kind:'presentation-request',opcode:0x27,words:audio.slice(),service:'music-configure'});
        return {audio};
      },
      command:(op,args,s,rng)=>{
        if(!CHNA_SHARED_OPS.includes(op))return undefined;
        if(op!==0x0f&&op!==0x1e)accept(runtime.chnaCommand(sync(s,rng),request.slot,op,args));
        return 'Original shared CHNA 0x'+op.toString(16);
      },
      frame:(update,s,rng)=>{
        accept(runtime.chnaFrame(sync(s,rng),update));
        return {flags:this.staged.globals.flags.slice(),variables:this.staged.globals.variables.slice(),randomCursor:this.staged.randomCursor};
      },
      worldTime:()=>({...this.staged.globals.worldTime}),
      elapsedTime:()=>({...this.staged.globals.elapsedTime}),
      dialoguePresentation:()=>{
        const c=this.staged.chnaControls;
        return {...(c?.dialogueTimer?{timer:c.dialogueTimer}:{}),...(c?.skipDialoguePause?{skipPause:true}:{})};
      },
      dialogueAcknowledged:i=>{
        const c=this.staged.chnaControls;
        if(c?.skipDialoguePause&&(!i.dialogue.autoClose||i.dialogue.tokens.some(t=>t.kind==='page')))
          this.staged={...this.staged,chnaControls:{...c,skipDialoguePause:false}};
      },
      audioChanged:(op,s)=>{
        if(!s.audio)throw new Error('Original audio configuration missing');
        this.staged={...this.staged,chnaAudio:structuredClone(s.audio)};
        this.history.push({kind:'presentation-request',opcode:op,words:s.audio.current.slice(),service:'music-configure'});
      },
      dismissFollower:(id,s,rng)=>{
        const q=runtime.chnaDismiss(sync(s,rng),id,s.inventory);accept(q.result);return q.inventory;
      },
      replaceEquipment:(args,s,rng)=>{
        const q=runtime.chnaReplaceEquipment(sync(s,rng),args);accept(q.result);return q.matched;
      },
      pathReached:id=>runtime.chnaPathReached(this.staged,id),
      cameraValue:axis=>{if(!this.staged.chnaCamera)throw new Error('CHNA camera seed required');return this.staged.chnaCamera[axis];}
    };
    const entry=source.world.entry(source.entryId),address=resolveScriptId(request.reference,entry.headerByte14,source.activeChapter);
    this.machine=new ScriptVM(chapters,address,initial,{sceneChapter:entry.headerByte14,previewOnly:true,
      worldTime:{...source.globals.worldTime},mediaState:seed.mediaState,random:runtime.scriptRandom(source),worldService:service});
  }
  run(){return this.machine.run();}
  advance(){return this.machine.advance();}
  choose(index:number){return this.machine.choose(index);}
  advanceWorldFrame(){return this.machine.advanceWorldFrame();}
  get event(){return this.machine.event;}
  get trace(){return this.machine.trace;}
  get events(){return structuredClone(this.history);}
  get scriptDraft(){return this.machine.snapshot;}
  get worldDraft(){return this.runtime.seedChna(this.staged,undefined,undefined);}
  finish():{world:MapwWorldResult;script?:ScriptState}{
    if(this.committed||this.machine.event?.kind!=='end')throw new Error('CHNA transaction not at fresh @@');
    // Commit original registers and world state; queued presentation requests
    // do not assert audio driver playback or renderer completion.
    const s=this.machine.snapshot;
    const q=this.runtime.completeChna({...this.staged,globals:{...this.staged.globals,flags:s.flags.slice(),variables:s.variables.slice()},
      ...(this.machine.randomCursor===undefined?{}:{randomCursor:this.machine.randomCursor})},this.machine.activeChapter);
    if(q.kind==='blocked')return {world:{...q,state:this.source}};
    this.committed=true;return {world:q,script:s};
  }
}
