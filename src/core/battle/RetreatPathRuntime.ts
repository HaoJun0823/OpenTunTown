import {planOriginalMarkedPath} from '../scene/OriginalMarkedPath.js';
import {nextLeadStep,type LeadPath} from '../scene/ErrandLeadPath.js';
import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import {retreatRowTarget} from '../save/BattleRestoreMap.js';

export interface RetreatActor{
 slot:number;entityId:number;type:number;flags:number;positionOffset:number;targetOffset:number;
 screenX:number;screenY:number;direction:number;movementWord:number;
 path?:{bytes:number[];cursor:number;poolSlot:number};
}
const uint=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff;
const allowed=(a:RetreatActor)=>a.type!==3&&!(a.flags&2);
const copy=(a:RetreatActor):RetreatActor=>({...a,path:a.path?{...a.path,bytes:a.path.bytes.slice()}:undefined});
function validate(grid:TileGrid,a:RetreatActor){
 if(!uint(a.slot)||!uint(a.entityId)||!uint(a.type)||!uint(a.flags)||!uint(a.movementWord)||
   ![0,2,4,6].includes(a.direction)||!Number.isSafeInteger(a.screenX)||!Number.isSafeInteger(a.screenY))
   throw new Error('Invalid retreat actor');
 offsetToTile(grid,a.positionOffset);if(a.targetOffset)offsetToTile(grid,a.targetOffset);
 if(a.path){
   const p=a.path;
   if(!Number.isSafeInteger(p.poolSlot)||p.poolSlot<0||p.poolSlot>=40||p.bytes.length<1||p.bytes.length>500||
      p.bytes.at(-1)!==255||p.bytes.slice(0,-1).some(n=>![0,2,4,6,8].includes(n))||
      !Number.isSafeInteger(p.cursor)||p.cursor<0||p.cursor>=p.bytes.length)throw new Error('Invalid original retreat path buffer');
 }
}
/** @1D10F: skip zero bytes, consume a cardinal byte and an adjacent
 * orthogonal byte together, release the pool entry only at FF.
 * @1DBD3 sets footprint EDX=0 when 5898A bit0 is set: this battle-only
 * numeric subset intentionally does NOT apply exploration collision.
 * No animation callback, sound, clock tick or NPC behavior is invented. */
export function stepBattleRetreatPath(grid:TileGrid,input:RetreatActor){
 validate(grid,input);const actor=copy(input),p=actor.path;
 if(!allowed(actor)||!p)return {actor,kind:'skipped' as const,cells:[] as number[]};
 let i=p.cursor;while(p.bytes[i]===0)i++;
 const first=p.bytes[i++];
 if(first===255){actor.path=undefined;return {actor,kind:'released' as const,poolSlot:p.poolSlot,cells:[] as number[]};}
 const directions=[first],second=p.bytes[i];
 const vertical=(d:number)=>d===8||d===2;
 if([2,4,6,8].includes(second)&&vertical(first)!==vertical(second)){directions.push(second);i++;}
 const cells:number[]=[];
 for(const d of directions){
   const at=offsetToTile(grid,actor.positionOffset);
   const x=at.x+(d===6?1:d===4?-1:0),y=at.y+(d===2?1:d===8?-1:0);
   if(x<0||x>=grid.width||y<0||y>=grid.height)throw new Error('Original retreat path crosses map edge');
   actor.positionOffset=grid.dataOffset+4*(y*grid.width+x);
   actor.screenX+=(x-at.x)*8;actor.screenY+=(y-at.y)*8;actor.direction=d===8?0:d;
   cells.push(actor.positionOffset);
 }
 actor.movementWord=(actor.movementWord-2)>>>0;p.cursor=i;
 return {actor,kind:'moved' as const,cells};
}
/** @33D43..33D9C runs one eligible path step in original entity order.
 * @33DA6 tests elapsed >600 (not >=600) AFTER the frame callback;
 * active path pool occupancy, including skipped owners, controls exit.
 * Caller supplies sampled elapsed counter, not a fabricated frame rate. */
export function sweepBattleRetreat(grid:TileGrid,inputs:readonly RetreatActor[],elapsedAfterFrame:number){
 if(!uint(elapsedAfterFrame)||inputs.length>200||inputs.some((a,i)=>i>0&&a.slot<=inputs[i-1].slot))
   throw new Error('Invalid retreat sweep');
 const pool=inputs.flatMap(a=>a.path?[a.path.poolSlot]:[]);
 if(new Set(pool).size!==pool.length)throw new Error('Duplicate retreat path pool owner');
 const steps=inputs.map(a=>stepBattleRetreatPath(grid,a));
 const actors=steps.map(s=>s.actor),activePaths=actors.filter(a=>a.path).length;
 const exit=elapsedAfterFrame>600?'timeout':activePaths===0?'empty':undefined;
 return {actors,steps,activePaths,exit};
}
/** @33DC4..33DF4: write nonzero target of every unmarked slot, even
 * type3 or an unfinished path on timeout. No type filter here.
 * @1C6B0/@2FBC1 still follow; this is the position write only. */
export function finishBattleRetreat(grid:TileGrid,inputs:readonly RetreatActor[],elapsedAfterFrame:number){
 if(!uint(elapsedAfterFrame)||elapsedAfterFrame<=600&&inputs.some(a=>a.path))
   throw new Error('Retreat loop has not reached original exit condition');
 return inputs.map(a=>{
   validate(grid,a);const actor=copy(a);
   if(actor.targetOffset&&!(actor.flags&2))actor.positionOffset=actor.targetOffset;
   return actor;
 });
}
/** Actual Web formation, conditional battle geometry. For a horizontal
 * unobstructed-in-path-marks route, the original 1DCF6 preferred axis
 * yields repeated 4/6 bytes. In combat physical cell bits are ignored.
 * Assume clean path scratch (16..20); never claim sampled DOS movement.
 * Sweep count is NOT elapsed time. */
export function replayStraightBattleRetreat(grid:TileGrid,actors:readonly {sourceSlot:number;entityId:number;entityType:number;flags:number;positionOffset:number;direction?:number}[],anchor:number){
 const inputs:RetreatActor[]=actors.filter(a=>a.entityType!==3&&!(a.flags&2)).map((a,i)=>{
   const r=retreatRowTarget(grid,a.positionOffset,anchor),n=Math.abs(r.tile.x-r.source.x);
   if(n>499)throw new Error('Original retreat path byte budget exceeded');
   for(let x=Math.min(r.tile.x,r.source.x);x<=Math.max(r.tile.x,r.source.x);x++){
     if(grid.cells[r.source.y*grid.width+x]&0x001f0000)throw new Error('Pre-existing path scratch not supported');
   }
   return {slot:a.sourceSlot,entityId:a.entityId,type:a.entityType,flags:a.flags,positionOffset:a.positionOffset,targetOffset:r.targetOffset,
     direction:n?r.tile.x<r.source.x?4:6:a.direction??6,screenX:r.source.x*8,screenY:r.source.y*8,movementWord:6,
     path:{bytes:[...Array<number>(n).fill(r.tile.x<r.source.x?4:6),255],cursor:0,poolSlot:i}};
 });
 if(!inputs.length)throw new Error('No retreat actors');
 let current=inputs;
 const frames=[current.map(a=>({slot:a.slot,entityId:a.entityId,...offsetToTile(grid,a.positionOffset),pathActive:!!a.path}))];
 for(let i=0;i<501;i++){
   const sweep=sweepBattleRetreat(grid,current,0);current=sweep.actors;
   frames.push(current.map(a=>({slot:a.slot,entityId:a.entityId,...offsetToTile(grid,a.positionOffset),pathActive:!!a.path})));
   if(sweep.exit==='empty'){
     const final=finishBattleRetreat(grid,current,0);
     return {frames,paths:inputs.map(a=>({slot:a.slot,bytes:a.path!.bytes.slice(),targetOffset:a.targetOffset})),
       final:final.map(a=>({slot:a.slot,entityId:a.entityId,...offsetToTile(grid,a.positionOffset)})),
       sweeps:frames.length-1,complete:false as const};
   }
 }
 throw new Error('Retreat path replay did not terminate');
}

/** @33C61 raw BYTE modulo: do not replace the target by the
 * logical x coordinate of the retreat anchor. For battle collision
 * @1DBD9 forces footprint=0. This replays the known marked-path
 * steps from the numeric combat formation, then models 33DEE's
 * unconditional nonzero target write (including a failed search).
 * No claims about animation displacement or actual DOS time. */
export interface OriginalRetreatSample{
 phase:'prepared'|'sweep'|'final';sweep:number;
 actors:{sourceSlot:number;entityId:number;position:number;target:number;direction:number;moves:number;pathActive:boolean;found:boolean}[];
}
export function replayOriginalBattleRetreat(grid:TileGrid,geometry:readonly {
 sourceSlot:number;entityId:number;entityType:number;flags:number;positionOffset:number;direction:number
}[],anchor:number,observe?:(sample:OriginalRetreatSample)=>void){
 offsetToTile(grid,anchor);
 const stride=4*grid.width;
 const inputs=geometry.filter(a=>a.entityType!==3&&!(a.flags&2)).map(a=>{
   offsetToTile(grid,a.positionOffset);
   if(![0,2,4,6].includes(a.direction))throw new Error('Invalid original retreat direction');
   const target=a.positionOffset-a.positionOffset%stride+anchor%stride;
   offsetToTile(grid,target);
   const search=planOriginalMarkedPath(grid,a.positionOffset,target,0,0,true,{zeroFootprintPass:true});
   return {sourceSlot:a.sourceSlot,entityId:a.entityId,from:a.positionOffset,target,
     position:a.positionOffset,direction:a.direction,moves:0,
     path:search.path as LeadPath|undefined,found:!!search.path};
 });
 if(!inputs.length||inputs.length>5)throw new Error('Invalid original retreat roster');
 // 33D2E executes the per-slot path callback, including the final FF
 // release. A failed path retains its target for the final write.
 let sweeps=0;
 const capture=(phase:OriginalRetreatSample['phase'])=>observe?.({phase,sweep:sweeps,actors:inputs.map(a=>({
   sourceSlot:a.sourceSlot,entityId:a.entityId,position:phase==='final'?a.target:a.position,target:a.target,
   direction:a.direction,moves:a.moves,pathActive:!!a.path,found:a.found}))});
 capture('prepared');
 do{
   if(++sweeps>501)throw new Error('Original retreat sweep budget exceeded');
   for(const a of inputs){
     if(!a.path)continue;
     const step=nextLeadStep(a.path,a.position);
     if(!step){a.path=undefined;continue;}
     a.position=step.offset;a.direction=step.direction;a.moves+=step.cells.length;a.path.index++;
   }
  capture('sweep');
 }while(inputs.some(a=>a.path));
 capture('final');
 return {anchor,sweeps,actors:inputs.map(a=>({sourceSlot:a.sourceSlot,entityId:a.entityId,
   from:a.from,target:a.target,direction:a.direction,moves:a.moves,found:a.found,
   finalWrite:a.position!==a.target}))};
}
