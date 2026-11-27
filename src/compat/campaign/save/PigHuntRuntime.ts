import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {scriptFootprintAllowed,type PathDirection} from '../../../core/scene/CinematicPath.js';
import {planClearLeadPath,nextLeadStep,type LeadPath} from '../../../core/scene/ErrandLeadPath.js';
import {planOriginalMarkedPath} from '../../../core/scene/OriginalMarkedPath.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {EntityRecord} from '../../../core/scene/EntityRecords.js';
import {cloneScriptState,ScriptVM,type ScriptState,type ScriptTrace} from '../../../core/script/ScriptVM.js';
import {resolveScriptId,inspectScript} from '../../../core/script/ChapterScripts.js';
import {exchangeInventory} from '../../../core/item/InventoryExchange.js';
import {tickWorldRecovery,type WorldRecoveryClock} from '../../../core/time/WorldRecoveryClock.js';
import {elapsedTaskAtLeast,type ElapsedTaskClock} from '../../../core/time/ElapsedTaskClock.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const pigSlots=[15,16,17,18,24,25,26] as const;
type PigSlot=typeof pigSlots[number];
const bindings:Record<PigSlot,readonly [number,number,number]>={
 15:[443,415,0x80eb],16:[443,416,0x80eb],17:[443,416,0x80eb],18:[443,415,0x80eb],
 24:[460,424,0x81c6],25:[443,425,0x80eb],26:[443,426,0x80eb]};
export interface PigCursor {slot:PigSlot;delayWord:number;path?:LeadPath;cursor?:AnimationCursor}
export interface PigHuntRun {clock:WorldRecoveryClock;sweeps:number;actors:PigCursor[];captured:PigSlot[];indoorSweeps:number;transfers:number}
const count=(s:ScriptState,id:number)=>s.inventory.find(i=>i.id===id)?.count??0;
export const huntElapsed=(r:PigHuntRun):ElapsedTaskClock=>({hours:r.clock.elapsedHours,minutes:r.clock.elapsedMinutes,subtick:r.clock.elapsedSubtick});
export const huntExpired=(r:PigHuntRun)=>elapsedTaskAtLeast(huntElapsed(r),3,0);
function initialFrame(r:EntityRecord):AnimationFrame{return {spriteId:r.field00,frameIndex:r.field02&1023,frameWord:r.field02,flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};}
function verifyBinding(r:EntityRecord,slot:PigSlot){
 const [id,behavior,ref]=bindings[slot];if(r.field00!==id||r.field12!==behavior||r.field18!==ref||![3,16].includes(r.field08))throw new Error('Original pig binding mismatch');
}
export function beginPigHuntRun(s:SceneScriptSnapshot,state:ScriptState,res:CampaignResources){
 if(s.entryId!==222||!state.recordIds.includes(65)||state.variables[4]!==0||count(state,90)||state.flags.includes(511))throw new Error('Start patrol at actual accepted hunt road');
 const e=s.world.entry(222),program=res.program.pigs();
 for(const slot of pigSlots){const r=e.entities.records[slot];verifyBinding(r,slot);if(r.field08!==16||r.field20!==0)throw new Error('Original fresh hunt actor mismatch');program.instruction(r.field12,0);}
 // Web scenario seed, not a claimed recovered DOS absolute clock.
 return {clock:{hour:8,minute:0,subtick:0,elapsedHours:0,elapsedMinutes:0,elapsedSubtick:0,control:4},
   sweeps:0,actors:pigSlots.map(slot=>({slot,delayWord:e.entities.records[slot].field11})),captured:[],indoorSweeps:0,transfers:0} satisfies PigHuntRun;
}
export function huntPigLocations(s:SceneScriptSnapshot,grid:TileGrid){
 const e=s.world.entry(222);
 return pigSlots.flatMap(slot=>{
   const r=e.entities.records[slot];verifyBinding(r,slot);
   return r.field08===16?[{slot,entityId:r.field00,...offsetToTile(grid,e.entities.prefixValues[slot]),width:r.field06>>>8,height:r.field06&255,pc:r.field20}]:[];
 });
}
/** @27DD5 scans the candidate lead footprint in row order. Require the
 * first blocked cell to belong to exactly one quest pig, not an arbitrary
 * NPC, terrain or an off-map entity. The blocked lead stays in place. */
export function pigBump(s:SceneScriptSnapshot,grid:TileGrid,n:{x:number;y:number},width:number,height:number,occupancy?:TileGrid):PigSlot|undefined{
 if(s.entryId!==222||n.x<0||n.y<0||n.x+width>grid.width||n.y+height>grid.height)return;
 const e=s.world.entry(222),occ=occupancy??markInitialOccupancy(grid,e);
 for(let y=n.y;y<n.y+height;y++)for(let x=n.x;x<n.x+width;x++){
   const w=occ.cells[y*grid.width+x];if(!(w&0x8a000000))continue;
   if(!(w&0x08000000)||(w&0x80000000))return;
   const candidates=e.entities.records.flatMap((r,i)=>{
     if(i<5||![16,19,22].includes(r.field08)||!r.field06)return [];
     const p=offsetToTile(grid,e.entities.prefixValues[i]);
     return x>=p.x&&x<p.x+(r.field06>>>8)&&y>=p.y&&y<p.y+(r.field06&255)?[i]:[];
   });
   if(candidates.length===1&&pigSlots.includes(candidates[0] as PigSlot))return candidates[0] as PigSlot;
   return;
 }
}
export function capturePig(s:SceneScriptSnapshot,state:ScriptState,run:PigHuntRun,slot:PigSlot,res:CampaignResources){
 if(s.entryId!==222||huntExpired(run)||run.captured.includes(slot)||!state.recordIds.includes(65)||state.variables[4]!==run.captured.length||count(state,90)!==run.captured.length)throw new Error('Invalid hunt collision transaction');
 const e=s.world.entry(222),r=e.entities.records[slot];verifyBinding(r,slot);if(r.field08!==16)throw new Error('Pig is not present');
 // Original high-bit field18 event, not field14 conversation.
 const ref=r.field18&0x7fff,address=resolveScriptId(ref,e.headerByte14);
 const ch=res.chapters.get(address.chapter),entry=address.kind==='index'?ch?.entryOffset(address.value):address.value;
 if(entry!==(slot===24?0x4504:0x1fd1)||address.chapter!==(slot===24?4:2))throw new Error('Original pig collision script mismatch');
 const g=res.loadGrid!(e),vm=new ScriptVM(res.chapters,address,state,{sceneChapter:e.headerByte14,previewOnly:true,scene:{
   world:s.world,entryId:222,currentEntity:slot,previewPlayerId:1,playerDirection:s.playerDirection,animations:res.animations,validateFrame:res.validateFrame,
   cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[]}}});
 const ev=vm.run(),expected=cloneScriptState(state),world=s.world.fork();
 expected.inventory=exchangeInventory(expected.inventory,0,90)!;expected.variables[4]++;
 if(slot===24){if(expected.flags.includes(788))throw new Error('Pig capture flag already set');expected.flags.push(788);expected.flags.sort((a,b)=>a-b);}
 world.editHeader(e.headerOffset).records[slot].field08=3;
 if(ev.kind!=='end'||!same(ev.state,expected)||!same(vm.sceneSnapshot!.world.exportEdits(),world.exportEdits()))throw new Error('Unexpected original pig capture mutation: '+JSON.stringify(ev));
 const next=structuredClone(run);next.captured.push(slot);delete next.actors.find(a=>a.slot===slot)!.path;
 return {snapshot:{...s,world:vm.sceneSnapshot!.world,explicitFrames:s.explicitFrames?.filter(f=>f.target!==slot)},state:ev.state,run:next,trace:vm.trace};
}
/** @1D9C6: one Y step then one X step, hard-bit31 NPC footprint.
 * Repeat opcode12 until the actual anchor equals the encoded target.
 * @1DCF6/@1D10F: original marked paths for opcode3 + 7.
 * @1CEA2: high byte countdown. Each Web sweep calls this once per pig.
 * No claim of the original full DOS world-loop scheduling. */
function stepRoadPig(s:SceneScriptSnapshot,state:ScriptState,a:PigCursor,run:PigHuntRun,grid:TileGrid,res:CampaignResources){
 const sec=s.world.editHeader(67828),r=sec.records[a.slot];verifyBinding(r,a.slot);
 if(r.field08===3)return;
 if(a.delayWord>>>8){a.delayWord-=256;return;}
 a.delayWord=(a.delayWord&255)*257;
 const program=res.program.pigs(),c=program.instruction(r.field12,r.field20);
 let next=c.next;
 const old=sec.prefixValues[a.slot],w=r.field06>>>8,h=r.field06&255;
 let position=old,direction=r.field10,draw=false;
 const allowed=(offset:number)=>scriptFootprintAllowed(grid,offset,w,h);
 if(c.opcode===0){next=0;}
 else if(c.opcode===3){
   const target=c.args[0]+65536*c.args[1];
   try{a.path=planClearLeadPath(grid,old,target,w,h);}
   catch{a.path=planOriginalMarkedPath(grid,old,target,w,h,a.slot===18&&old===grid.dataOffset+4*(21*grid.width+243)).path;}
 }else if(c.opcode===7){
   if(a.path){
     const step=nextLeadStep(a.path,old);
     if(step){
       if(step.cells.every(allowed)){position=step.offset;direction=step.direction;draw=true;a.path.index++;}
       next=c.offset;
     }else delete a.path;
   }
 }else if(c.opcode===12){
   const target=c.args[0]+65536*c.args[1],p=offsetToTile(grid,old),q=offsetToTile(grid,target);
   if(p.y!==q.y){const d=Math.sign(q.y-p.y),n=position+d*grid.width*4;if(allowed(n)){position=n;direction=d>0?2:0;draw=true;}}
   if(p.x!==q.x){const d=Math.sign(q.x-p.x),n=position+d*4;if(allowed(n)){position=n;direction=d>0?6:4;draw=true;}}
   if(position!==target)next=c.offset;
 }else if(c.opcode===13){
   // The original 424 special pig transfers state (not its position)
   // to the fixed indoor alias. This build also runs the original packed
   // off-map branch at a 25-sweep cadence; no teleport of the player.
   if(a.slot!==24||!same(c.args,[424,460,448,460]))throw new Error('Unsupported pig transfer');
   const other=s.world.editHeader(71462),dest=other.records[8];
   if(dest.field00!==460||dest.field08!==3)throw new Error('Original indoor pig destination mismatch');
   for(const k of ['field08','field11','field12','field14','field16','field18','field20'] as const)dest[k]=r[k];
   dest.field20=next;r.field08=3;run.transfers++;delete a.path;delete a.cursor;run.indoorSweeps=0;
 }else if(c.opcode===8){next=c.args[0]-program.start(r.field12);}
 else if(c.opcode===20){state.variables[c.args[0]/4]++;}
 else if(c.opcode===22){state.variables[c.args[0]/4]=c.args[1];}
 else if(c.opcode===23){if(state.variables[c.args[0]/4]===c.args[1])next=c.args[2]-program.start(r.field12);}
 else throw new Error('Unsupported road pig command');
 if(draw){
   const step=a.cursor&&a.cursor.direction===direction?res.animations.step(a.cursor):res.animations.begin(r.field16,direction,initialFrame(r)),f=step.cursor.frame;
   if(f.spriteId!==r.field00||f.tileOffsetX||f.tileOffsetY||step.sounds.length||step.cursor.flags||!scriptFootprintAllowed(grid,position,f.footprintWidth,f.footprintHeight)){
     // Reject the animation/footprint change as one blocked step. Retry
     // the current original movement command rather than teleporting.
     if(c.opcode===7&&a.path)a.path.index--;position=old;next=c.offset;
   }else{
     res.validateFrame(f);a.cursor=step.cursor;r.field10=direction;
     Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field06:(f.footprintWidth<<8)|f.footprintHeight});
   }
 }
 sec.prefixValues[a.slot]=position;r.field20=next;
}
/** Packed off-map MAPW 424, @1E80A: 12 consumes the operands without
 * moving the fixed remote record; 13 copies the seven original fields.
 * It is the only off-map actor scheduler included in this hunt scope. */
function stepIndoorPig(s:SceneScriptSnapshot,state:ScriptState,run:PigHuntRun,res:CampaignResources){
 const room=s.world.entry(245).entities.records[8];
 if(room.field08!==16)return;
 if(++run.indoorSweeps%25!==0)return;
 const r=s.world.editHeader(71462).records[8],program=res.program.pigs(),c=program.instruction(424,r.field20);let next=c.next;
 if(c.opcode===22)state.variables[c.args[0]/4]=c.args[1];
 else if(c.opcode===20)state.variables[c.args[0]/4]++;
 else if(c.opcode===23){if(state.variables[c.args[0]/4]===c.args[1])next=c.args[2]-program.start(424);}
 else if(c.opcode===8)next=c.args[0]-program.start(424);
 else if(c.opcode===12){/* @1EAC7: packed direct path skips 6 bytes */}
 else if(c.opcode===13){
   if(!same(c.args,[448,460,424,460]))throw new Error('Original indoor return mismatch');
   const dest=s.world.editHeader(67828).records[24];if(dest.field08!==3)throw new Error('Outdoor pig already present');
   for(const k of ['field08','field11','field12','field14','field16','field18','field20'] as const)dest[k]=r[k];
   dest.field20=next;r.field08=3;run.transfers++;
   const a=run.actors.find(a=>a.slot===24)!;a.delayWord=dest.field11;delete a.path;delete a.cursor;
 }else throw new Error('Unsupported original packed pig command');
 r.field20=next;
}
export function advancePigHunt(s:SceneScriptSnapshot,state:ScriptState,run:PigHuntRun,res:CampaignResources,calls:number,patrol=true){
 if(!Number.isSafeInteger(calls)||calls<1||calls>3600||!state.recordIds.includes(65)||!state.battle)throw new Error('Invalid hunt scheduler update');
 const out={...s,world:s.world.fork()},next=structuredClone(run),draft=cloneScriptState(state);
 const grid=s.entryId===222&&patrol?res.loadGrid!(s.world.entry(222)):undefined;
 for(let n=0;n<calls&&!huntExpired(next);n++){
   // The historical Web V4 has no DOS absolute clock; the explicit day
   // scenario uses one numeric world update per user step/sweep.
   const b=draft.battle!,r=tickWorldRecovery(next.clock,b.slots,b.slots[4].level);
   next.clock=r.clock;for(let i=0;i<5;i++){b.slots[i].hp=r.party[i].hp;b.slots[i].mp=r.party[i].mp;}
   if(grid){
     for(const actor of next.actors)stepRoadPig(out,draft,actor,next,grid,res);
     stepIndoorPig(out,draft,next,res);
   }
   next.sweeps++;
 }
 // Stored original entity frame fields are the rendering source.
 // Do not overwrite the carried party pose with stale pig cursors.
 return {snapshot:out,state:draft,run:next};
}
