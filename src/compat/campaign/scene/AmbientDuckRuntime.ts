import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {ContactResources} from './ContactActorRuntime.js';
import {rectanglesIntersect} from './ContactActorRuntime.js';
import type {AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {EntityRecord} from '../../../core/scene/EntityRecords.js';
import {planOriginalMarkedPath} from '../../../core/scene/OriginalMarkedPath.js';
import {nextLeadStep,type LeadPath} from '../../../core/scene/ErrandLeadPath.js';
import {scriptFootprintAllowed} from '../../../core/scene/CinematicPath.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';

const bindings=[[19,509],[20,535],[21,536],[22,537],[25,510],[26,538],[27,539],[28,540]] as const;
export interface DuckActor{
 slot:number;cursor:AnimationCursor;updates:number;moves:number;searches:number;failedSearches:number;blocked:number;
 path?:LeadPath;
}
export interface DuckRun{sweeps:number;actors:DuckActor[]}
function verify(s:SceneScriptSnapshot){
 const e=s.world.entry(s.entryId);
 if(![306,318,317,313,316].includes(s.entryId)||e.headerOffset!==117892||!s.previewPlayerTile)throw new Error('Original eastern-road duck scope mismatch');
 for(const [slot,behavior] of bindings){
   const r=e.entities.records[slot];
   if(!r||r.field00!==413||r.field08!==0||r.field11!==0||r.field12!==behavior||
      r.field14!==459||r.field16!==217||r.field18!==0||r.field06!==0x301)
     throw new Error('Original type0 duck binding mismatch');
 }
 return e;
}
function draw(r:EntityRecord,offset:number,g:TileGrid,res:ContactResources,direction:number,prior?:AnimationCursor){
 const initial:AnimationFrame=prior?.frame??{spriteId:413,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),
 offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
 const cursor=prior&&prior.direction===direction?prior:res.animations.startCursor(217,direction,initial);
 const step=res.animations.step(cursor),f=step.cursor.frame;
 if(step.sounds.length||step.skippedBattleWords.length||step.cursor.flags||f.spriteId!==413||
   f.footprintWidth!==3||f.footprintHeight!==1||f.tileOffsetX||f.tileOffsetY||
   !scriptFootprintAllowed(g,offset,3,1))throw new Error('Unreviewed original duck animation frame');
 res.validateFrame(f);
 Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field10:direction,field06:0x301});
 return step.cursor;
}
function frames(s:SceneScriptSnapshot,run:DuckRun){
 const slots=new Set(run.actors.map(a=>a.slot));
 return {...s,explicitFrames:[...(s.explicitFrames??[]).filter(f=>typeof f.target!=='number'||!slots.has(f.target)),
   ...run.actors.map(a=>({target:a.slot,cursor:structuredClone(a.cursor)}))]};
}
/** @1C6B0 stable type0 entry pose. Only eight original GF217 ducks;
 * GF306 (zero footprint) actors remain outside the reviewed scheduler. */
export function initializeDucks(s:SceneScriptSnapshot,g:TileGrid,res:ContactResources){
 const e=verify(s),out={...s,world:s.world.fork()},sec=out.world.editHeader(e.headerOffset);
 const run:DuckRun={sweeps:0,actors:bindings.map(([slot,behavior])=>{
   const r=sec.records[slot];
   if(r.field20!==0)throw new Error('Expected original uninitialized duck PC');
   res.program.instruction(behavior,0);
   return {slot,cursor:draw(r,sec.prefixValues[slot],g,res,r.field10),updates:0,moves:0,searches:0,failedSearches:0,blocked:0};
 })};
 return {snapshot:frames(out,run),run};
}
/** Original MAPW3 (@1DCC7) marked search, MAPW7 (@1D10F)
 * one path update incl. original orthogonal pairing, and 0 loop.
 * Original movement tests hard terrain and lead occupancy. Other
 * NPC soft occupancy is not interpreted as a wall. A blocked step
 * retains path cursor. Web uses one slot-ordered sweep per call. */
export function advanceDucks(s:SceneScriptSnapshot,g:TileGrid,seed:DuckRun,res:ContactResources,calls:number){
 const e=verify(s);
 if(!Number.isSafeInteger(calls)||calls<1||calls>3600||seed.sweeps+calls>65536||
   seed.actors.map(a=>a.slot).join(',')!==bindings.map(b=>b[0]).join(','))
   throw new Error('Invalid original duck scheduler budget');
 const out={...s,world:s.world.fork()},sec=out.world.editHeader(e.headerOffset),run=structuredClone(seed),lead={...s.previewPlayerTile!,width:3,height:1};
 for(let i=0;i<calls;i++){
   run.sweeps++;
   for(const a of run.actors){
     const r=sec.records[a.slot],c=res.program.instruction(r.field12,r.field20),pos=sec.prefixValues[a.slot];a.updates++;
     if(c.opcode===3){
       if(a.path)throw new Error('Original duck path slot not released');
       const q=planOriginalMarkedPath(g,pos,c.args[0]+c.args[1]*65536,3,1,true);
       a.searches++;if(q.path)a.path=q.path;else a.failedSearches++;
       r.field20=c.next;
     }else if(c.opcode===7){
       const step=a.path?nextLeadStep(a.path,pos):undefined;
       if(!step){delete a.path;r.field20=c.next;continue;}
       if(!scriptFootprintAllowed(g,step.offset,3,1))throw new Error('Original duck marked path changed');
       const target={...offsetToTile(g,step.offset),width:3,height:1};
       if(rectanglesIntersect(target,lead)){a.blocked++;continue;}
       a.cursor=draw(r,step.offset,g,res,step.direction,a.cursor);sec.prefixValues[a.slot]=step.offset;
       a.path!.index++;a.moves++;
     }else if(c.opcode===0){if(a.path)throw new Error('Original duck path not released at loop');r.field20=0;}
     else throw new Error('Unreviewed ordinary duck command');
   }
 }
 return {snapshot:frames(out,run),run};
}
/** Reviewed Web actor interaction: cardinally adjacent occupied
 * footprints, never a remote script invocation. No claim to the
 * complete DOS pointer/facing-selection algorithm. */
export function nearbyDucks(s:SceneScriptSnapshot,g:TileGrid){
 const e=verify(s),p=s.previewPlayerTile!;
 return bindings.flatMap(([slot])=>{
   const q=offsetToTile(g,e.entities.prefixValues[slot]);
   const dx=Math.max(0,q.x-(p.x+2),p.x-(q.x+2)),dy=Math.abs(q.y-p.y);
   return dx+dy===1?[slot]:[];
 });
}
