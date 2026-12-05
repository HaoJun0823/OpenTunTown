import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from './SceneCatalog.js';
import type {PathDirection} from './CinematicPath.js';
/** Native 40x500 path storage (67AE9), busy bytes (6C909),
 * shared relative cursor table (6C939). F479 stores slot+1 in AH;
 * the byte cursor belongs to the BUFFER, not the actor.
 * Undefined bytes mean a failed/unknown search; never guess memory. */
export const NATIVE_PATH_SLOTS=40,NATIVE_PATH_BYTES=500;
export interface OriginalPathBuffer{busy:boolean;cursor:number;bytes?:number[]}
export type OriginalPathPool=Partial<Record<number,OriginalPathBuffer>>;
export function originalPoolBusy(pool:OriginalPathPool):number[]{
 return Array.from({length:NATIVE_PATH_SLOTS},(_,i)=>i).filter(i=>pool[i]?.busy);
}
export function originalPoolFree(pool:OriginalPathPool):number|undefined{
 return Array.from({length:NATIVE_PATH_SLOTS},(_,i)=>i).find(i=>!pool[i]?.busy);
}
function checkedSlot(slot:number){
 if(!Number.isInteger(slot)||slot<0||slot>=NATIVE_PATH_SLOTS)throw new Error('Invalid native path buffer index');
}
export function writeOriginalPathBuffer(pool:OriginalPathPool,slot:number,bytes?:readonly number[]){
 checkedSlot(slot);
 if(pool[slot]?.busy)throw new Error('Native path allocation is already busy');
 if(bytes&&(bytes.length<1||bytes.length>NATIVE_PATH_BYTES||bytes.at(-1)!==255||
   bytes.slice(0,-1).some(n=>![0,2,4,6,8].includes(n))))throw new Error('Invalid native path byte sequence');
 const payload=bytes?Array.from({length:NATIVE_PATH_BYTES},(_,i)=>bytes[i]??0):undefined;
 // Failed search releases the allocation. Its exact residual
 // buffer is not available from the bounded planner.
 pool[slot]={busy:!!payload,cursor:0,...(payload?{bytes:payload}:{})};
}
export function freeOriginalPathBuffer(pool:OriginalPathPool,slot:number){
 checkedSlot(slot);
 if(pool[slot])pool[slot]!.busy=false;
}
/** Copy the native plain-data pool without generic structured serialization.
 * Every buffer (including released slots and residual bytes) remains detached
 * from its source so a staged transaction can fail or commit independently. */
export function copyOriginalPathPool(pool:OriginalPathPool):OriginalPathPool{
 const result:OriginalPathPool={...pool};
 for(const [key,buffer] of Object.entries(pool))if(buffer)
   result[Number(key)]={...buffer,...(buffer.bytes?{bytes:buffer.bytes.slice()}: {})};
 return result;
}
export function resetOriginalPathPool(pool:OriginalPathPool):OriginalPathPool{
 // Native map load clears busy bytes, not the buffer/cursor memory.
 const copy=copyOriginalPathPool(pool);
 for(const b of Object.values(copy))if(b)b.busy=false;
 return copy;
}
export type OriginalRawPathStep={kind:'end'}|{kind:'move';offset:number;direction:PathDirection;cells:number[];cursor:number};
/** Decode the buffer and pairing rule independently of actor geometry.
 * 1D10F applies relative byte/pixel arithmetic; ordinary actors still
 * require the checked grid projection below. */
export type OriginalPathLegs={kind:'end'}|{kind:'move';directions:PathDirection[];cursor:number};
export function readOriginalPathLegs(pool:OriginalPathPool,slot:number):OriginalPathLegs{
 checkedSlot(slot);
 const b=pool[slot];
 if(!b?.bytes)throw new Error('Native path buffer bytes unavailable');
 const bytes=b.bytes;
 if(bytes.length!==NATIVE_PATH_BYTES||!Number.isInteger(b.cursor)||b.cursor<0||b.cursor>=NATIVE_PATH_BYTES)
   throw new Error('Invalid native shared path cursor');
 let i=b.cursor;
 while(i<bytes.length&&bytes[i]===0)i++;
 if(i>=bytes.length)throw new Error('Native path missing terminator');
 const first=bytes[i++];
 if(first===255)return {kind:'end'};
 const valid=(v:number)=>[2,4,6,8].includes(v);
 if(!valid(first))throw new Error('Unknown native direction byte');
 const direction=(d:number):PathDirection=>d===8?0:d as PathDirection;
 const directions=[direction(first)];
 const second=bytes[i],vertical=(d:number)=>d===2||d===8;
 if(valid(second)&&vertical(first)!==vertical(second)){directions.push(direction(second));i++;}
 return {kind:'move',directions,cursor:i};
}
export function readOriginalPathStep(pool:OriginalPathPool,slot:number,grid:TileGrid,position:number):OriginalRawPathStep{
 const q=readOriginalPathLegs(pool,slot);
 if(q.kind==='end')return q;
 const p=offsetToTile(grid,position),cells:number[]=[];
 for(const d of q.directions){
   if(d===0)p.y--;else if(d===2)p.y++;else if(d===4)p.x--;else p.x++;
   if(p.x<0||p.x>=grid.width||p.y<0||p.y>=grid.height)
     throw new Error('Native relative path step outside decoded map');
   cells.push(grid.dataOffset+4*(p.y*grid.width+p.x));
 }
 return {kind:'move',offset:cells[cells.length-1],direction:q.directions[q.directions.length-1],cells,cursor:q.cursor};
}
export function commitOriginalPathStep(pool:OriginalPathPool,slot:number,step:{cursor:number}){
 const b=pool[slot];
 if(!b?.bytes||!Number.isInteger(step.cursor)||step.cursor<=b.cursor||step.cursor>=NATIVE_PATH_BYTES)
   throw new Error('Invalid native path cursor update');
 b.cursor=step.cursor;
}
