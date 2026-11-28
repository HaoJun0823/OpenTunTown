import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from './SceneCatalog.js';
import {scriptFootprintAllowed,type PathDirection} from './CinematicPath.js';
import type {LeadPath,LeadPathStep} from './ErrandLeadPath.js';

const ACTIVE=16;
const moves={0:{dx:0,dy:-1,bit:8,reverse:4},2:{dx:0,dy:1,bit:4,reverse:8},
 4:{dx:-1,dy:0,bit:2,reverse:1},6:{dx:1,dy:0,bit:1,reverse:2}} as const;
const cardinal=[0,2,6,4] as const;
const vertical=(d:PathDirection)=>d<4;
export interface MarkedPathResult{path?:LeadPath;rawBytes?:number[];attempts:number;backtracks:number;shortcuts:number;rawLength:number}
/** @1DCF6..1E45B, hard-footprint subset. Low five scratch bits model
 * original bits16..20 (tried R/L/D/U and active stack). Original
 * priority table is fixed from initial relative X/Y; the preferred
 * axis toggles at @1DE4C and toggles back on a successful leg.
 * @1E2B9 unwinds to an already active position, @1E432 releases
 * the failed path slot. No shortest-path substitution.
 *
 * Explicit Web safety boundaries: no out-of-map reads, one path
 * slot, hard footprints only, finite operation budget. A footprint
 * crossing a row is disallowed, including in the shortened path.
 */
export interface MarkedPathOptions{
 /** @1DC18: zero packed footprint returns before collision probes. */
 zeroFootprintPass?:boolean;
 /** @1EBF8: premark all four direction bits on bit28 cells. */
 markRestricted?:boolean;
}
export function planOriginalMarkedPath(grid:TileGrid,start:number,target:number,width:number,height:number,allowBlockedStart=false,options:MarkedPathOptions={}):MarkedPathResult{
 const a=offsetToTile(grid,start),b=offsetToTile(grid,target),W=grid.width,H=grid.height;
 const allowed=(p:number)=>{
   if(options.zeroFootprintPass&&width===0&&height===0){
     try{offsetToTile(grid,p);return true;}catch{return false;}
   }
   return scriptFootprintAllowed(grid,p,width,height);
 };
 if(!allowBlockedStart&&!allowed(start))throw new Error('Blocked marked path start');
 const pos=(p:{x:number;y:number})=>p.y*W+p.x,offset=(i:number)=>grid.dataOffset+4*i;
 const goal=pos(b),origin=pos(a),marks=new Uint8Array(W*H),stack=[origin],raw:PathDirection[]=[];
 if(options.markRestricted)for(let i=0;i<marks.length;i++)if(grid.cells[i]&0x10000000)marks[i]=15;
 const order:PathDirection[]=[a.y<b.y?2:0,a.x<b.x?6:4,a.y<b.y?0:2,a.x<b.x?4:6];
 let axis=1,attempts=0,backtracks=0,shortcuts=0;
 const failed=()=>({attempts,backtracks,shortcuts,rawLength:raw.length});
 while(stack[stack.length-1]!==goal){
   if(raw.length>=499)return failed();
   if(++attempts>Math.max(4096,W*H*32))throw new Error('Original marked search safety budget exceeded');
   const at=stack[stack.length-1],x=at%W,y=Math.floor(at/W);
   axis^=1;
   const preferred:PathDirection|undefined=axis===0&&y!==b.y?(y<b.y?2:0):x!==b.x?(x<b.x?6:4):undefined;
   if(preferred===undefined)continue;
   let dir:PathDirection|undefined=preferred;
   // On a failed directed attempt, @1E207 chooses the first unmarked
   // direction in the initial priority table, not a newly sorted list.
   let moved=false;
   while(dir!==undefined){
     if(++attempts>Math.max(4096,W*H*32))throw new Error('Original marked search safety budget exceeded');
     const d=moves[dir];
     if(!(marks[at]&d.bit)){
       marks[at]|=d.bit|ACTIVE;
       const nx=x+d.dx,ny=y+d.dy;
       // @1DEC0/@1E095 stop at 1 on negative legs, but an actor
       // placed at 0 can take a positive leg. Reject actual underflow.
       if(nx>=0&&nx<W&&ny>=0&&ny<H&&!(dir===4&&x===1)&&!(dir===0&&y===1)){
         const next=ny*W+nx;
         if(marks[next]&ACTIVE){
           while(stack.length>1&&stack[stack.length-1]!==next){marks[stack.pop()!]&=~ACTIVE;raw.pop();backtracks++;}
           if(stack[stack.length-1]!==next)return failed();
           moved=true;break;
         }
         marks[next]|=d.reverse;
         if(allowed(offset(next))){
           stack.push(next);raw.push(dir);axis^=1;moved=true;break;
         }
       }
     }
     dir=order.find(d=>!(marks[at]&moves[d].bit));
   }
   if(!moved){
     if(stack.length===1)return failed();
     // @1E232 ordinary backtrack retains directional marks. Unlike
     // active-stack collision it does not clear bit20.
     stack.pop();raw.pop();backtracks++;
   }
 }
 const rawLength=raw.length;
 // @1E618 marks the discovered route, then substitutes the first
 // eligible adjacent future anchor (U,D,R,L). Preserve zeroed bytes
 // so @1D10F's adjacent orthogonal pair rule cannot pair across a gap.
 const bytes:(PathDirection|null)[]=raw.slice(),remaining=new Set(stack.slice(1)),processed=new Set<number>();
 let at=origin;
 const nextIndex=(p:number,d:PathDirection)=>{const m=moves[d],x=p%W+m.dx,y=Math.floor(p/W)+m.dy;return x>=0&&x<W&&y>=0&&y<H?y*W+x:-1;};
 for(let i=0;i<bytes.length;){
   const d=bytes[i];if(d===null){i++;continue;}
   const next=nextIndex(at,d);processed.add(at);processed.add(next);
   const shortcut=cardinal.find(q=>q!==d&&remaining.has(nextIndex(at,q))&&!processed.has(nextIndex(at,q))&&allowed(offset(nextIndex(at,q))));
   if(shortcut!==undefined){
     const destination=nextIndex(at,shortcut);let p=at,j=i;
     for(;j<bytes.length;j++){
       const q=bytes[j];if(q===null)continue;
       p=nextIndex(p,q);remaining.delete(p);bytes[j]=null;
       if(p===destination)break;
     }
     if(j>=bytes.length)throw new Error('Marked path shortcut lost destination');
     bytes[j]=shortcut;processed.add(destination);at=destination;i=j+1;shortcuts++;
   }else{at=next;i++;}
 }
 const steps:LeadPathStep[]=[];at=origin;
 for(let i=0;i<bytes.length;i++){
   const d=bytes[i];if(d===null)continue;
   at=nextIndex(at,d);
   const cells=[offset(at)];let direction=d;
   const second=bytes[i+1];
   if(second!==undefined&&second!==null&&vertical(d)!==vertical(second)){
     at=nextIndex(at,second);cells.push(offset(at));direction=second;i++;
   }
   if(at<0||!cells.every(p=>allowed(p)))throw new Error('Invalid shortened marked path');
   steps.push({offset:offset(at),direction,cells});
 }
 if(at!==goal)throw new Error('Marked path missed target');
 // Native direction codes: 8 up, 2 down, 4 left, 6 right,
 // zeroed shortcut bytes and FF terminator. The actual pool clears
 // all 500 bytes before search.
 const rawBytes:number[]=bytes.map(d=>d===null?0:d===0?8:d);rawBytes.push(255);
 return {path:{start,target,steps,index:0},rawBytes,attempts,backtracks,shortcuts,rawLength};
}
