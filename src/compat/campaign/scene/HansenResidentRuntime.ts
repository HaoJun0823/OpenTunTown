import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {CampaignResources} from '../save/ContinuousCampaign.js';
import type {WorldRecoveryClock} from '../../../core/time/WorldRecoveryClock.js';
import type {AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {EntityRecord} from '../../../core/scene/EntityRecords.js';
import {planOriginalMarkedPath} from '../../../core/scene/OriginalMarkedPath.js';
import {nextLeadStep,type LeadPath} from '../../../core/scene/ErrandLeadPath.js';
import {scriptFootprintAllowed} from '../../../core/scene/CinematicPath.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {rectanglesIntersect} from './ContactActorRuntime.js';
import {residentTimeReached} from './ResidentBehaviorProgram.js';

const ids=[1034,1035] as const;
export interface ResidentActorRun{
 id:number;scene:number;slot:number;pc:number;delay:number;cursor?:AnimationCursor;path?:LeadPath;
 updates:number;moves:number;searches:number;failed:number;blocked:number;transfers:number;branches:number;
}
export interface HansenRun{sweeps:number;actors:ResidentActorRun[];transfers:{id:number;from:number;to:number;pc:number;sweep:number}[]}
function record(s:SceneScriptSnapshot,scene:number,id:number){
 const e=s.world.entry(scene),slots=e.entities.records.flatMap((r,i)=>r.field00===id?[i]:[]);
 if(slots.length!==1)throw new Error('Original resident slot not unique');
 return {e,slot:slots[0],r:e.entities.records[slots[0]]};
}
function frame(r:EntityRecord,a:ResidentActorRun,res:CampaignResources,direction:number){
 const seed:AnimationFrame=a.cursor?.frame??{spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
 const cursor=a.cursor?.direction===direction?a.cursor:res.animations.startCursor(r.field16,direction,seed);
 const step=res.animations.step(cursor),f=step.cursor.frame;
 if(step.sounds.length||step.skippedBattleWords.length||step.cursor.flags||f.spriteId!==a.id||
    f.footprintWidth!==3||f.footprintHeight!==1||f.tileOffsetX||f.tileOffsetY)
   throw new Error('Unreviewed original resident animation');
 res.validateFrame(f);
 Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field10:direction,field06:0x301});
 a.cursor=step.cursor;
}
export function initializeHansen(s:SceneScriptSnapshot,res:CampaignResources):HansenRun{
 const actors=ids.map(id=>{
   const {r,slot}=record(s,361,id);
   if(r.field08!==0||r.field12!==542+id-1034||r.field14!==470+id-1034||
      r.field16!==1274+id-1034||r.field11!==3||r.field20!==0||r.field06!==0x101)
     throw new Error('Unexpected initial resident record');
   res.program.residents().instruction(r.field12,0);
   return {id,scene:361,slot,pc:0,delay:r.field11,updates:0,moves:0,searches:0,failed:0,blocked:0,transfers:0,branches:0};
 });
 return {sweeps:0,actors,transfers:[]};
}
function activeHere(s:SceneScriptSnapshot,a:ResidentActorRun){
 return s.world.entry(a.scene).headerOffset===s.world.entry(s.entryId).headerOffset;
}
export function advanceHansen(s:SceneScriptSnapshot,g:TileGrid,seed:HansenRun,res:CampaignResources,clocks:readonly WorldRecoveryClock[]){
 const calls=clocks.length;
 if(!Number.isSafeInteger(calls)||calls<1||calls>3600||seed.sweeps+calls>65536||!s.previewPlayerTile)
   throw new Error('Invalid resident sweep budget');
 const out={...s,world:s.world.fork()},run=structuredClone(seed),program=res.program.residents();
 const lead={...s.previewPlayerTile,width:3,height:1},header=s.world.entry(s.entryId).headerOffset;
 // Rehydrate the original GF first frame on entering an active room.
 for(const a of run.actors)if(activeHere(out,a)&&!a.cursor){
   const {e,slot,r}=record(out,a.scene,a.id);
   if(r.field08!==0||slot!==a.slot)throw new Error('Original resident activation mismatch');
   frame(out.world.editHeader(e.headerOffset).records[slot],a,res,r.field10);
 }
 for(let i=0;i<calls;i++){
   run.sweeps++;
   for(const a of run.actors){
     if(!activeHere(out,a))continue;
     const sec=out.world.editHeader(header),r=sec.records[a.slot],pos=sec.prefixValues[a.slot];
     if(r.field00!==a.id||r.field08!==0||r.field12!==542+a.id-1034||r.field20!==a.pc||r.field06!==0x301)
       throw new Error('Resident live record mismatch');
     if(a.delay){a.delay--;continue;}a.delay=r.field11;a.updates++;
     const c=program.instruction(r.field12,a.pc);
     let next=c.next;
     if(c.opcode===3){
       if(a.path)throw new Error('Resident path still allocated');
       const q=planOriginalMarkedPath(g,pos,c.args[0]+c.args[1]*65536,3,1,true);
       a.searches++;if(q.path)a.path=q.path;else a.failed++;
     }else if(c.opcode===7){
       const step=a.path?nextLeadStep(a.path,pos):undefined;
       if(!step)delete a.path;
       else{
         next=c.pc;
         const q=offsetToTile(g,step.offset);
         if(!scriptFootprintAllowed(g,step.offset,3,1))throw new Error('Resident marked path changed');
         if(rectanglesIntersect({...q,width:3,height:1},lead))a.blocked++;
         else{frame(r,a,res,step.direction);sec.prefixValues[a.slot]=step.offset;a.path!.index++;a.moves++;}
       }
     }else if(c.opcode===6){
       if(residentTimeReached(clocks[i],c.args[0],c.args[1])){next=c.jump!;a.branches++;}
     }else if(c.opcode===8)next=c.jump!;
     else if(c.opcode===13){
       if(a.path)throw new Error('Resident room transfer with live path');
       // Original @1D3DD/@1D4E1 use the third MAPA header table,
       // word-addressed selectors, NOT the entry directory.
       const from=out.world.catalog.entryForHeader(out.world.catalog.headerForSelector(c.args[0])).id;
       const to=out.world.catalog.entryForHeader(out.world.catalog.headerForSelector(c.args[2])).id;
       if(out.world.entry(from).headerOffset!==header||c.args[1]!==a.id||c.args[3]!==a.id)
         throw new Error('Original resident transfer source mismatch');
       const dest=record(out,to,a.id);
       if(dest.r.field08!==3||dest.e.headerOffset===header)throw new Error('Original resident destination not hidden');
       const d=out.world.editHeader(dest.e.headerOffset).records[dest.slot];
       Object.assign(d,{field08:r.field08,field11:r.field11,field14:r.field14,field18:r.field18,field12:r.field12,field20:next,field16:r.field16});
       r.field08=3;r.field20=next;
       run.transfers.push({id:a.id,from,to,pc:next,sweep:run.sweeps});
       a.scene=to;a.slot=dest.slot;a.pc=next;a.transfers++;delete a.cursor;
       // Destination is inactive until its original map is loaded.
       a.delay=d.field11;continue;
     }else if(c.opcode!==0)throw new Error('Unreviewed resident operation');
     a.pc=next;r.field20=next;
   }
 }
 const sec=out.world.entry(out.entryId).entities;
 const owned=new Set(sec.records.flatMap((r,i)=>ids.some(id=>id===r.field00)?[i]:[]));
 return {snapshot:{...out,explicitFrames:[...(out.explicitFrames??[]).filter(f=>typeof f.target!=='number'||!owned.has(f.target)),
   ...run.actors.filter(a=>activeHere(out,a)&&a.cursor).map(a=>({target:a.slot,cursor:structuredClone(a.cursor!)}))]},run};
}
