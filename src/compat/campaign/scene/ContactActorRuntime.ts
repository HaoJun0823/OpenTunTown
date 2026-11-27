import {planOriginalMarkedPath} from '../../../core/scene/OriginalMarkedPath.js';
import {nextLeadStep,type LeadPath} from '../../../core/scene/ErrandLeadPath.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {EntityRecord} from '../../../core/scene/EntityRecords.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {ContactBehaviorProgram} from './ContactBehaviorProgram.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {scriptFootprintAllowed} from '../../../core/scene/CinematicPath.js';

export type ContactBinding={slot:number;id:number;behavior:number;animation:number;reference:number};
export interface ContactActor{slot:number;delayWord:number;variant:0|2;cursor?:AnimationCursor;restart?:true;updates:number;moves:number;path?:LeadPath;noPath?:true}
export interface ContactEvent{slot:number;reference:number;kind:'proximity'|'blocked-party'|'lead-bump';candidate:{x:number;y:number};lead:{x:number;y:number};pc:number;sweep:number}
export interface ContactRun{actors:ContactActor[];sweeps:number;contact?:ContactEvent}
export interface ContactResources{animations:AnimationCatalog;validateFrame:(f:AnimationFrame)=>void;program:ContactBehaviorProgram}
type Rect={x:number;y:number;width:number;height:number};
function footprint(r:EntityRecord,p:{x:number;y:number}):Rect{return {...p,width:r.field06>>>8,height:r.field06&255};}
export function rectanglesIntersect(a:Rect,b:Rect){return a.width>0&&a.height>0&&b.width>0&&b.height>0&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;}
/** @1D935 starts at anchor minus one row minus one cell;
 * adds 0303h to the current width/height. Original bit29 marks
 * the controllable lead footprint (@27E8E), not MAPW follower. */
export function originalContactProximity(actor:Rect,lead:Rect){
 return rectanglesIntersect({x:actor.x-1,y:actor.y-1,width:actor.width+3,height:actor.height+3},lead);
}
function seedFrame(r:EntityRecord):AnimationFrame{return {spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};}
function verify(r:EntityRecord,b:ContactBinding){
 if(!r||r.field00!==b.id||r.field08!==22||(r.field12!==b.behavior&&!(b.id===6007&&b.behavior===10&&r.field12===445))||r.field16!==b.animation||
   r.field14!==b.reference||r.field18!==(b.reference|0x8000))throw new Error('Original contact actor binding mismatch');
}
function draw(r:EntityRecord,a:ContactActor,direction:number,position:number,g:TileGrid,res:ContactResources){
 const prior=a.cursor,seed=prior?.frame??seedFrame(r);
 const cursor=prior&&!a.restart&&prior.direction===direction?prior:res.animations.startContactCursor(r.field16,direction,seed,a.variant);
 const step=res.animations.step(cursor),f=step.cursor.frame;
 if(step.sounds.length||step.cursor.flags||f.tileOffsetX||f.tileOffsetY||f.spriteId>=6000||!f.footprintWidth||!f.footprintHeight||
   !scriptFootprintAllowed(g,position,f.footprintWidth,f.footprintHeight))throw new Error('Unreviewed contact actor frame/footprint');
 res.validateFrame(f);a.cursor=step.cursor;delete a.restart;
 Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field06:(f.footprintWidth<<8)|f.footprintHeight,field10:direction});
}
function withFrames(s:SceneScriptSnapshot,run:ContactRun):SceneScriptSnapshot{
 const slots=new Set(run.actors.map(a=>a.slot));
 return {...s,explicitFrames:[...(s.explicitFrames??[]).filter(f=>typeof f.target!=='number'||!slots.has(f.target)),
   ...run.actors.flatMap(a=>a.cursor?[{target:a.slot,cursor:structuredClone(a.cursor)}]:[])]};
}
/** Rebuild the missing ordinary map-entry pose (@1C6B0).
 * Actual FD resource and geometry, not virtual ID600x as WSK ID.
 * Explicit reconstruction at a legacy V4 checkpoint, not DOS timing. */
export function initializeContactActors(s:SceneScriptSnapshot,g:TileGrid,bindings:readonly ContactBinding[],res:ContactResources){
 const out={...s,world:s.world.fork()},e=out.world.entry(out.entryId),sec=out.world.editHeader(e.headerOffset);
 if(!bindings.length||new Set(bindings.map(b=>b.slot)).size!==bindings.length||bindings.some(b=>b.slot<5))throw new Error('Invalid contact actor set');
 const actors:ContactActor[]=[];
 for(const b of bindings){
   const r=sec.records[b.slot];verify(r,b);
   if(r.field20!==0||r.field06!==0||r.field11!==3)throw new Error('Expected uninitialized original contact record');
   res.program.instruction(r.field12,0);
   const a:ContactActor={slot:b.slot,delayWord:r.field11*257,variant:0,updates:0,moves:0};
   draw(r,a,r.field10,sec.prefixValues[b.slot],g,res);actors.push(a);
 }
 const run:ContactRun={actors,sweeps:0};
 return {snapshot:withFrames(out,run),run};
}
/** @28DDC and @34803 reload packed noncombat actor records, reset
 * animation cursor, then redraw; retain original MAPW PC and position.
 * Defeated encounter slots are removed from scheduling separately. */
export function restoreContactActors(s:SceneScriptSnapshot,g:TileGrid,seed:ContactRun,bindings:readonly ContactBinding[],res:ContactResources){
 const out={...s,world:s.world.fork()},sec=out.world.editHeader(out.world.entry(out.entryId).headerOffset);
 const run:ContactRun={sweeps:seed.sweeps,actors:[]};
 const slots=new Set(seed.actors.map(a=>a.slot));
 out.explicitFrames=(out.explicitFrames??[]).filter(f=>typeof f.target!=='number'||!slots.has(f.target));
 for(const previous of seed.actors){
   const r=sec.records[previous.slot];
   if(r.field08===3)continue;
   const b=bindings.find(b=>b.slot===previous.slot);if(!b)throw new Error('Unknown restored contact actor');
   verify(r,b);res.program.instruction(r.field12,r.field20);
   const a:ContactActor={slot:previous.slot,delayWord:r.field11*257,variant:0,updates:previous.updates,moves:previous.moves};
   draw(r,a,r.field10,sec.prefixValues[a.slot],g,res);run.actors.push(a);
 }
 return {snapshot:withFrames(out,run),run};
}
 /** Original 15/12 resets program PC/path slot; 15/800B writes the
 * live delay word (not low-byte * 257 until the next scheduler reload).
 * Verify the exact 908/909 field edits before inheriting the runtime. */
export function reconcileContactBehavior(before:SceneScriptSnapshot,after:SceneScriptSnapshot,seed:ContactRun){
 const run=structuredClone(seed),old=before.world.entry(before.entryId),next=after.world.entry(after.entryId);
 if(before.entryId!==after.entryId)throw new Error('Cannot inherit contact actors across scene change');
 for(const a of run.actors){
   const b=old.entities.records[a.slot],r=next.entities.records[a.slot];
   if(b.field12===r.field12&&b.field11===r.field11)continue;
   if(b.field00!==6007||r.field00!==6007||r.field20!==0||
     !((b.field12===10&&r.field12===445&&r.field11===2)||(b.field12===445&&r.field12===10&&r.field11===5)))
       throw new Error('Unreviewed contact behavior transition');
   delete a.path;delete a.noPath;a.delayWord=r.field11;
 }
 return run;
}
/** Actual ordinary type22 instructions. 32 first calls the direct
 * movement routine @1D9C6, then @1D935. The hard terrain bit31 and
 * lead bit29 are distinct: do not treat other NPC soft occupancy as
 * hard walls. One explicitly bounded Web sweep per actor in slot order. */
export function advanceContactActors(s:SceneScriptSnapshot,g:TileGrid,seed:ContactRun,bindings:readonly ContactBinding[],res:ContactResources,calls:number){
 if(seed.contact||!Number.isSafeInteger(calls)||calls<1||calls>4096||seed.sweeps+calls>65536)throw new Error('Invalid contact scheduler budget');
 const out={...s,world:s.world.fork()},run=structuredClone(seed),e=out.world.entry(out.entryId),sec=out.world.editHeader(e.headerOffset);
 const p=out.previewPlayerTile!,lead={...p,width:3,height:1};
 const binding=new Map(bindings.map(b=>[b.slot,b]));
 const emit=(a:ContactActor,r:EntityRecord,kind:ContactEvent['kind'],candidate:{x:number;y:number})=>{
   run.contact={slot:a.slot,reference:(kind==='proximity'?r.field14:r.field18)&0x7fff,kind,candidate,lead:{...p},pc:r.field20,sweep:run.sweeps};
 };
 for(let i=0;i<calls&&!run.contact;i++){
   run.sweeps++;
   for(const a of run.actors){
     const b=binding.get(a.slot),r=sec.records[a.slot];if(!b)throw new Error('Unknown original contact slot');verify(r,b);
     if(a.delayWord>>>8){a.delayWord-=256;continue;}
     a.delayWord=(a.delayWord&255)*257;a.updates++;
     const c=res.program.instruction(r.field12,r.field20),old=sec.prefixValues[a.slot],xy=offsetToTile(g,old);
     let next=c.next;
     if(c.opcode===29){if(c.args[0]!==a.variant){a.variant=2;a.restart=true;a.delayWord&=255;}}
     else if(c.opcode===30){draw(r,a,xy.x<=p.x?6:4,old,g,res);}
     else if(c.opcode===31){
       if(originalContactProximity(footprint(r,xy),lead)){emit(a,r,'proximity',xy);r.field20=next;break;}
     }else if(c.opcode===19){
       if(r.field12!==445||a.path||a.noPath)throw new Error('Invalid original contact path request');
       const dx=((c.args[1]<<16)>>16)/4;
       let tx=p.x+dx;
       if(tx<0||tx>g.width)tx=p.x; // @1D71D unsigned row check
       const target=g.dataOffset+4*(p.y*g.width+tx);
       const path=planOriginalMarkedPath(g,old,target,r.field06>>>8,r.field06&255,true).path;
       if(path)a.path=path;else a.noPath=true;
     }else if(c.opcode===28){
       if(r.field12!==445||!a.path&&!a.noPath)throw new Error('No original contact path slot');
       if(a.noPath)delete a.noPath;
       else{
         let pos=old;
         // @1D847 checks horizontal screen position, executes up to 20
         // path updates when outside -80..400. A blocked attempt does
         // not consume its step; @1D2B4 invokes the collision script.
         let calls=0;
         for(let j=0;j<20;j++){
           calls++;
           const path=a.path!,step=nextLeadStep(path,pos);
           if(!step){delete a.path;break;}
           const q=offsetToTile(g,step.offset),width=r.field06>>>8,height=r.field06&255;
           if(!scriptFootprintAllowed(g,step.offset,width,height))throw new Error('Original contact marked path became blocked');
           if(rectanglesIntersect(footprint(r,q),lead)){emit(a,r,'blocked-party',q);break;}
           draw(r,a,step.direction,step.offset,g,res);pos=step.offset;sec.prefixValues[a.slot]=pos;path.index++;a.moves++;
           const screenX=(q.x-s.cinematicCamera!.x)*8;
           if((screenX>>>0)>0xffffffb0||(screenX>>>0)<=400)break;
         }
         if(run.contact)break;
         if(a.path&&pos===old&&calls===20)delete a.path;
         if(a.path)next=c.offset;
       }
     }else if(c.opcode===32){
       const target=c.args[0]+65536*c.args[1],goal=offsetToTile(g,target);
       let pos=old,at={...xy},dir=r.field10,blocked:{x:number;y:number}|undefined,hard=false;
       const step=(dx:number,dy:number,d:number)=>{
         const q={x:at.x+dx,y:at.y+dy},off=g.dataOffset+4*(q.y*g.width+q.x);
         const width=r.field06>>>8,height=r.field06&255;
         if(q.x<0||q.y<0||q.x+width>g.width||q.y+height>g.height){hard=true;return false;}
         for(let y=q.y;y<q.y+height;y++)for(let x=q.x;x<q.x+width;x++){
           if(g.cells[y*g.width+x]&0x80000000){hard=true;return false;}
           if(rectanglesIntersect({x,y,width:1,height:1},lead)){blocked=q;return false;}
         }
         at=q;pos=off;dir=d;return true;
       };
       // @1DA17 Y then X; X's result replaces the Y result.
       let ok=true;
       if(at.y!==goal.y){const dy=Math.sign(goal.y-at.y);ok=step(0,dy,dy>0?2:0);}
       if(at.x!==goal.x){blocked=undefined;hard=false;const dx=Math.sign(goal.x-at.x);ok=step(dx,0,dx>0?6:4);}
       if(ok){draw(r,a,dir,pos,g,res);if(pos!==old)a.moves++;sec.prefixValues[a.slot]=pos;next=pos===target?c.next:c.offset;}
       else{
         // Y can have succeeded before X failed; original retains
         // the Y anchor. If player contact, stop at the request.
         if(pos!==old){sec.prefixValues[a.slot]=pos;r.field10=dir;a.moves++;}
         next=c.offset;
         if(blocked&&!hard){emit(a,r,'blocked-party',blocked);break;}
       }
       if(originalContactProximity(footprint(r,at),lead)){emit(a,r,'proximity',at);r.field20=next;break;}
     }
     r.field20=next;
   }
 }
 return {snapshot:withFrames(out,run),run};
}
/** Lead-side physical bump: scan first occupied candidate cell in
 * row order and require exactly one reviewed type22 owner. */
export function contactBump(s:SceneScriptSnapshot,g:TileGrid,run:ContactRun,bindings:readonly ContactBinding[],candidate:{x:number;y:number}){
 const e=s.world.entry(s.entryId),lead={...candidate,width:3,height:1};
 if(candidate.x<0||candidate.x+3>g.width||candidate.y<0||candidate.y>=g.height)return;
 for(let x=candidate.x;x<candidate.x+3;x++){
   if(g.cells[candidate.y*g.width+x]&0x8a000000)return;
   const owners=e.entities.records.flatMap((r,i)=>{
     if(i<5||[3,8,9,10,11,13,14].includes(r.field08)||!r.field06)return [];
     return rectanglesIntersect(footprint(r,offsetToTile(g,e.entities.prefixValues[i])),{x,y:candidate.y,width:1,height:1})?[i]:[];
   });
   if(owners.length){
     const b=owners.length===1?bindings.find(b=>b.slot===owners[0]):undefined;if(!b)return;
     return {slot:b.slot,reference:e.entities.records[b.slot].field18&0x7fff,kind:'lead-bump' as const,candidate:{...candidate},lead:{...s.previewPlayerTile!},pc:e.entities.records[b.slot].field20,sweep:run.sweeps};
   }
 }
}
