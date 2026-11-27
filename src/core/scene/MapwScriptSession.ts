import {resolveScriptId,type ChapterScripts,type ScriptAddress} from '../script/ChapterScripts.js';
import {ScriptVM,cloneScriptState,type ScriptState,type VMEvent} from '../script/ScriptVM.js';
import type {AnimationFrame} from './Animation.js';
import {MapwWorldRuntime,type MapwWorldState,type MapwWorldResult} from './MapwWorldRuntime.js';
/** MAPW dispatch @1D697/@1D935 -> original CHNA resolver @1EFD7.
 * A request freezes the world. The host explicitly acknowledges dialogue
 * and choices; battle requests remain suspended until a general battle
 * continuation exists. No unverified scene-specific commit. */
export class MapwScriptSession {
  readonly address:ScriptAddress;
  private readonly machine:ScriptVM;
  private committed=false;
  constructor(private readonly runtime:MapwWorldRuntime,private readonly source:MapwWorldState,
    chapters:ReadonlyMap<number,ChapterScripts>,script:ScriptState,options:{requestWorldUpdates?:true;player?:{id:number;animation:number;direction:number;frame:AnimationFrame}}={}){
    const q=source.pendingScript;
    if(!q||q.scene!==source.entryId)throw new Error('Original MAPW script request required');
    const entry=source.world.entry(q.scene);
    if(q.slot<5||!entry.entities.records[q.slot])throw new Error('Invalid original script actor slot');
    this.address=resolveScriptId(q.reference,entry.headerByte14,source.activeChapter);
    const seed=cloneScriptState(script);
    // MAPW and CHNA use the same original flag and variable banks.
    // Reject stale caller state instead of losing a world-side write.
    if(seed.flags.length!==source.globals.flags.length||seed.flags.some(f=>!source.globals.flags.includes(f))||
      seed.variables.some((v,i)=>v!==source.globals.variables[i]))throw new Error('MAPW/CHNA shared state mismatch');
    this.machine=new ScriptVM(chapters,this.address,seed,{sceneChapter:entry.headerByte14,previewOnly:true,requestWorldUpdates:options.requestWorldUpdates,worldTime:{...source.globals.worldTime},random:runtime.scriptRandom(source),
      scene:{world:source.world,entryId:q.scene,currentEntity:q.slot,...(options.player?runtime.scriptFacing(source,options.player):{})}});
  }
  run():VMEvent{return this.machine.run();}
  advance():VMEvent{return this.machine.advance();}
  choose(index:number):VMEvent{return this.machine.choose(index);}
  get event(){return this.machine.event;}
  get trace(){return this.machine.trace;}
  get scriptDraft(){return this.machine.snapshot;}
  /** Only original @@ authorizes a committed result. A CHNA scene
   * transition or presentation side effect needs a future live bridge. */
  finish():{world:MapwWorldResult;script?:ScriptState}{
    if(this.committed)throw new Error('Original script session already committed');
    const e=this.machine.event,snap=this.machine.sceneSnapshot;
    if(e?.kind!=='end'||!snap)throw new Error('Original CHNA has not reached its terminator');
    if(snap.entryId!==this.source.entryId||snap.transitionCount||snap.explicitFrames?.length||
      snap.sounds?.length||snap.captions?.length||snap.cinematicPaths?.length||
      snap.playerAnimation!==undefined||snap.playerDirection!==undefined)
      throw new Error('CHNA scene/presentation continuation not yet integrated');
    // Even equal final packed records cannot prove that intermediate
    // animation/presentation effects were executed. Guard the commit
    // by original opcode semantics, not by a story or entity ID.
    if(this.machine.trace.some(t=>[0x1c,0x56,0x29,0x55,0x23,0x24,0x27].includes(t.opcode)&&t.detail!=='Dialogue'))
      throw new Error('CHNA animation/caption/transition continuation not yet integrated');
    const script=this.machine.snapshot;
    const world=this.runtime.resumeScript({...this.source,...(this.machine.randomCursor===undefined?{}:{randomCursor:this.machine.randomCursor})},snap.world,
      {...this.source.globals,flags:script.flags.slice(),variables:script.variables.slice()},this.machine.activeChapter);
    if(world.kind==='blocked')return {world:{...world,state:this.source}};
    this.committed=true;return {world,script};
  }
}
