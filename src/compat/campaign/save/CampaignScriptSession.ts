import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {AnimationCatalog,AnimationFrame} from '../../../core/scene/Animation.js';
import {resolveScriptId,type ChapterScripts} from '../../../core/script/ChapterScripts.js';
import {ScriptVM,type ScriptState,type VMEvent} from '../../../core/script/ScriptVM.js';

export interface CampaignScriptResources{
 chapters:ReadonlyMap<number,ChapterScripts>;animations:AnimationCatalog;
 validateFrame:(f:AnimationFrame)=>void;
}
export type CampaignScriptOrigin=
 | {kind:'region';reference:number}
 | {kind:'actor';reference:number;slot:number}
 | {kind:'equipment';reference:510}
 | {kind:'pda';reference:514|515;flag:53|54};

/** Common cooperative engine for committed-world region/actor events.
 * No mutation is committed here. Each caller supplies its own original
 * event scope and checks the actual @@ result against its postconditions.
 * The prior stable world is retained, never a fabricated original stack. */
export class CampaignScriptSession{
 private readonly vm:ScriptVM;
 private event?:VMEvent;
 private count=0;
 constructor(private readonly base:SceneScriptSnapshot,state:ScriptState,
   readonly origin:CampaignScriptOrigin,grid:TileGrid,res:CampaignScriptResources,private readonly allowChoice=false){
   const e=base.world.entry(base.entryId),actor=origin.kind==='actor';
   if(actor){
     const r=e.entities.records[origin.slot];
     if(!r||r.field08===3||(r.field14&0x7fff)!==origin.reference)throw new Error('Original actor script reference mismatch');
   }
   this.vm=new ScriptVM(res.chapters,resolveScriptId(origin.reference,e.headerByte14),state,{
     sceneChapter:e.headerByte14,previewOnly:true,...(origin.kind==='equipment'?{equipmentTutorial:true}:{}),...(origin.kind==='pda'?{pdaTutorial:origin.flag}:{}),...(actor?{instructionLimit:2048}:{}),scene:{
       world:base.world,entryId:base.entryId,previewPlayerId:1,
       ...(actor?{currentEntity:origin.slot,playerAnimation:23,playerDirection:base.playerDirection,
         playerFrame:base.explicitFrames?.find(f=>f.target==='player')?.cursor.frame}:{}),
       animations:res.animations,validateFrame:res.validateFrame,
       cinematic:{camera:base.cinematicCamera!,bounds:{x:grid.width-40,y:grid.height-25},initialCursors:[]}
     }});
 }
 get trace(){return this.vm.trace.map(t=>({...t}));}
 get visible(){return this.event?structuredClone(this.event):undefined;}
 get rawSnapshot(){
   const s=this.vm.sceneSnapshot!;
   if(s.entryId!==this.base.entryId||s.transitionCount||s.cinematicPaths?.length)
     throw new Error('Unsupported campaign event scene change');
   return s;
 }
 get presentation():SceneScriptSnapshot{
   const s=this.rawSnapshot;
   if(this.origin.kind==='equipment'||this.origin.kind==='pda')return {...structuredClone({...this.base,world:undefined}),world:this.base.world.fork()};
   const frames=new Map((this.base.explicitFrames??[]).filter(f=>f.target!=='player').map(f=>[f.target,f]));
   for(const f of s.explicitFrames??[]){
     if(f.target!=='player'&&(this.origin.kind!=='actor'||f.target!==this.origin.slot))
       throw new Error('Unsupported campaign event actor animation');
     frames.set(f.target,f);
   }
   return {...this.base,...s,world:s.world.fork(),preludePhase:'campaign',
     previewPlayerTile:{...this.base.previewPlayerTile!},recruitedFollower:structuredClone(this.base.recruitedFollower!),
     explicitFrames:[...frames.values()],captions:structuredClone(this.base.captions??[])};
 }
 advance(){
   if(this.event?.kind==='choice')throw new Error('Original choice requires explicit selection');
   if(this.event?.kind==='end'||this.event?.kind==='stopped')throw new Error('Campaign event already ended');
   if(++this.count>96)throw new Error('Campaign visible event budget exceeded');
   const ev=this.event?this.vm.advance():this.vm.run();this.event=ev;
   if(ev.kind==='stopped')throw new Error(ev.reason);
   if(ev.kind!=='dialogue'&&ev.kind!=='wait'&&ev.kind!=='end'&&!(this.allowChoice&&ev.kind==='choice'))
     throw new Error('Campaign branch requires an unmigrated event');
   this.rawSnapshot;
   return structuredClone(ev);
 }
 choose(index:number){
   if(!this.allowChoice||this.event?.kind!=='choice')throw new Error('No reviewed original choice');
   if(!Number.isSafeInteger(index)||index<0||index>=this.event.options.length)throw new Error('Invalid original choice');
   if(++this.count>96)throw new Error('Campaign visible event budget exceeded');
   const ev=this.vm.choose(index);this.event=ev;
   if(ev.kind==='stopped')throw new Error(ev.reason);
   if(ev.kind!=='dialogue'&&ev.kind!=='wait'&&ev.kind!=='end'&&ev.kind!=='choice')throw new Error('Unreviewed choice result');
   this.rawSnapshot;return structuredClone(ev);
 }
 /** Sign scripts 262/138 emit at most one tracked update before @@.
  * Execute that update in the draft, retaining its resulting frame
  * counter and trace. It is not a real-time DOS display callback. */
 finishSignUpdate(){
   if(this.origin.kind!=='region'||![262,138].includes(this.origin.reference))
     throw new Error('Unsupported synchronous sign update');
   let ev=this.advance();
   if(ev.kind==='wait'&&ev.frame==='update'&&ev.ticks===0)ev=this.advance();
   if(ev.kind!=='end')throw new Error('Unexpected original sign event');
   return {state:ev.state,snapshot:this.rawSnapshot,trace:this.trace};
 }
 /** Original 230 has the same single tracked frame before its caption. */
 finishSignUpdateForHuntRoad(){
   if(this.origin.kind!=='region'||![230,259].includes(this.origin.reference))throw new Error('Unsupported hunt road sign');
   let ev=this.advance();
   if(ev.kind==='wait'&&ev.frame==='update'&&ev.ticks===0)ev=this.advance();
   if(ev.kind!=='end')throw new Error('Unexpected original road sign event');
   return {state:ev.state,snapshot:this.rawSnapshot,trace:this.trace};
 }
 /** Region scripts in the previously verified movement subset must
  * terminate synchronously. Never silently skip dialogue/waits. */
 finishInstant(){
   const ev=this.advance();
   if(ev.kind!=='end')throw new Error('Original campaign region needs a visible event: '+this.origin.reference);
   return {state:ev.state,snapshot:this.rawSnapshot,trace:this.trace};
 }
}
