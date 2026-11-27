import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {CampaignResources} from '../save/ContinuousCampaign.js';
import type {AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {ScriptState} from '../../../core/script/ScriptVM.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {planOriginalMarkedPath} from '../../../core/scene/OriginalMarkedPath.js';
import {nextLeadStep,type LeadPath} from '../../../core/scene/ErrandLeadPath.js';
import {scriptFootprintAllowed} from '../../../core/scene/CinematicPath.js';
import {rectanglesIntersect} from './ContactActorRuntime.js';
import {directChickStep} from './ChickBehaviorProgram.js';
export interface ChickRun{
 sweeps:number;updates:number;moves:number;directMoves:number;searches:number;failed:number;blocked:number;branches:number;delayEdits:number;delay:number;
 cursor?:AnimationCursor;path?:LeadPath;
}
export function initialChickRun():ChickRun{return {sweeps:0,updates:0,moves:0,directMoves:0,searches:0,failed:0,blocked:0,branches:0,delayEdits:0,delay:4};}
export function chickActive(s:SceneScriptSnapshot,state:ScriptState){
 return s.world.entry(s.entryId).headerOffset===117892&&state.flags.includes(713)&&!state.flags.includes(703);
}
/** Only the original active chick on the shared east-road header. */
export function advanceChick(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,seed:ChickRun,res:CampaignResources,calls:number){
 if(!chickActive(s,state)||!s.previewPlayerTile||!Number.isSafeInteger(calls)||calls<1||calls>3600||seed.sweeps+calls>65536)
   throw new Error('Invalid original chick scope or sweep budget');
 const out={...s,world:s.world.fork()},sec=out.world.editHeader(117892),r=sec.records[15],run=structuredClone(seed);
 if(r.field00!==438||r.field08!==0||r.field12!==500||r.field14!==33082||r.field16!==231||r.field06!==257||![0,4].includes(r.field11))
   throw new Error('Original active chick binding mismatch');
 const lead={...s.previewPlayerTile,width:3,height:1},program=res.program.chick();
 const allowed=(x:number,y:number)=>x>=0&&y>=0&&x<g.width&&y<g.height&&scriptFootprintAllowed(g,g.dataOffset+4*(y*g.width+x),1,1)&&!rectanglesIntersect({x,y,width:1,height:1},lead);
 function draw(direction:number){
   const initial:AnimationFrame=run.cursor?.frame??{spriteId:438,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),
    offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1};
   const cursor=run.cursor?.direction===direction?run.cursor:res.animations.startCursor(231,direction,initial);
   const step=res.animations.step(cursor),f=step.cursor.frame;
   if(step.sounds.length||step.skippedBattleWords.length||step.cursor.flags||f.spriteId!==438||f.footprintWidth!==1||f.footprintHeight!==1||f.tileOffsetX||f.tileOffsetY)
     throw new Error('Unreviewed chick animation');
   res.validateFrame(f);Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field10:direction});run.cursor=step.cursor;
 }
 if(!run.cursor)draw(r.field10);
 for(let i=0;i<calls;i++){
   run.sweeps++;
   if(run.delay){run.delay--;continue;}
   run.delay=r.field11;run.updates++;
   const c=program.instruction(r.field20),pos=sec.prefixValues[15];let next=c.next;
   if(c.opcode===15){if(state.flags.includes(c.args[0])){next=c.jump!;run.branches++;}}
   else if(c.opcode===11){r.field11=c.args[3];run.delay=c.args[3];run.delayEdits++;}
   else if(c.opcode===8)next=c.jump!;
   else if(c.opcode===3){
     if(run.path)throw new Error('Chick path already allocated');
     const q=planOriginalMarkedPath(g,pos,c.args[0]+65536*c.args[1],1,1,true);
     run.searches++;if(q.path)run.path=q.path;else run.failed++;
   }else if(c.opcode===7){
     const step=run.path?nextLeadStep(run.path,pos):undefined;
     if(!step)delete run.path;
     else{
       next=c.pc;const p=offsetToTile(g,step.offset);
       if(!allowed(p.x,p.y))run.blocked++;
       else{draw(step.direction);sec.prefixValues[15]=step.offset;run.path!.index++;run.moves++;}
     }
   }else if(c.opcode===12){
     const p=offsetToTile(g,pos),q=directChickStep(p,offsetToTile(g,c.args[0]+65536*c.args[1]),allowed);
     if(q.direction!==undefined){draw(q.direction);sec.prefixValues[15]=g.dataOffset+4*(q.y*g.width+q.x);run.directMoves++;run.moves++;}
     if(q.blocked)run.blocked++;
     if(!q.reached)next=c.pc;
   }else if(c.opcode===0){if(run.path)throw new Error('Chick path not released');}
   else throw new Error('Unreviewed chick opcode');
   r.field20=next;
 }
 return {snapshot:{...out,explicitFrames:[...(out.explicitFrames??[]).filter(f=>f.target!==15),{target:15,cursor:structuredClone(run.cursor!)}]},run};
}
