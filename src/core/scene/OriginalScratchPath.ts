import type {TileGrid} from '../graphics/MapGraphics.js';
import type {OriginalLookupScratch} from './OriginalEntityLookup.js';
import {offsetToTile} from './SceneCatalog.js';
import {planOriginalMarkedPath} from './OriginalMarkedPath.js';
import {originalPoolFree,freeOriginalPathBuffer,writeOriginalPathBuffer,readOriginalPathLegs,commitOriginalPathStep,type OriginalPathPool} from './OriginalPathPool.js';
/** The confirmed pristine slot190 has GF/type/footprint zero. It
 * can carry raw registers without a decoded map actor. Unknown
 * geometry, raw memory writes and diagnostic helper remain bounded. */
function requireScratch(s:OriginalLookupScratch){
 const keys=['position','target','screenX','offsetX','direction','previousDirection','animation','screenY','footprint','type','occupancy','behavior','behaviorPc','pathDescriptor','animationCursor','flags'] as const;
 if(keys.some(k=>!Number.isInteger(s[k])||s[k]!<0||s[k]!>0xffffffff)||
    s.footprint!==0||s.type!==0||(s.animation&0x7fff))
   throw new Error('Original slot190 mutable zero-footprint/GF registers required');
}
export function scratchPathIndex(s:OriginalLookupScratch):number|undefined{
 const high=((s.pathDescriptor??0)>>>8)&255;
 if(high>40)throw new Error('Invalid original scratch path descriptor');
 return high?high-1:undefined;
}
function refresh(s:OriginalLookupScratch){
 // 1CD4C writes the occupancy anchor but zero footprint returns
 // without touching a tile. 1C756 clears bit30 and GF0 returns.
 s.occupancy=s.position;s.flags=(s.flags!&0xbfffffff)>>>0;
}
function place(s:OriginalLookupScratch,grid:TileGrid,target:number,viewportX:number,viewportY:number){
 // 1F774 computes unsigned quotient/remainder before draw. With
 // verified zero footprint/GF, no memory dereference is needed,
 // even if the raw anchor isn't a decoded tile.
 const stride=grid.width*4,delta=(target-grid.dataOffset)>>>0;
 s.position=target;s.screenX=((delta%stride)*2-viewportX)>>>0;
 s.screenY=((Math.floor(delta/stride)<<3)-viewportY)>>>0;
 refresh(s);
}
export interface RawScratchFailureProof{
 kind:'raw-target-unreachable';
 originX:number;originY:number;maxDepth:499;
 minRawOffset:number;maxRawOffset:number;
 /** Search marks in the DOS allocation outside cells are not retained. */
 residualMemory:'unmodeled';
}
/** 11618 allocates 4MiB; 15780 sets the map base at allocation+50000h.
 * 1DD4D uses unsigned coordinates. At 1DE40 an active route
 * has at most 499 bytes. With an origin Y beyond height+499,
 * 1DF9D forbids every downward leg, even after backtracking.
 * With 1<=X<width, 1E095/1E16F bound horizontal motion.
 * Every active route is then in this signed raw-offset interval.
 * Negative offsets wrap to high u32 values, never to an in-grid
 * positive target. The interval also bounds every candidate read.
 * Each direction tried is marked monotonically; backtracking only
 * clears bit20. No path can reach the target, so the search must
 * return via 1E432 in this bounded, synchronous search model.
 *
 * This proves the RETURN BRANCH, not the intermediate scratch
 * marks or neighboring allocation contents. Do not apply to
 * unaligned, potentially reachable or outside-allocation probes. */
export function proveRawScratchSearchFailure(grid:TileGrid,origin:number,target:number):RawScratchFailureProof|undefined{
 const W=grid.width,H=grid.height,D=grid.dataOffset;
 if(![W,H,D,origin,target].every(Number.isSafeInteger)||W<2||H<1||D<4||D%4||
    origin<0||origin>=D||origin%4||target%4||grid.heightFlags||grid.cells.length!==W*H)return;
 const stride=W*4,allocation=0x400000,mapBase=0x50000,maxDepth=499 as const;
 if(D+(H+1)*stride>allocation-mapBase)return;
 try{offsetToTile(grid,target);}catch{return;}
 const delta=(origin-D)>>>0,x=(delta%stride)>>>2,y=Math.floor(delta/stride);
 if(x<1||x>=W||y-maxDepth<=H-1)return;
 const minRawOffset=origin-maxDepth*stride-4*(x-1),maxRawOffset=origin+4*(W-1-x);
 if(minRawOffset< -mapBase||maxRawOffset+4>allocation-mapBase||target<=maxRawOffset)return;
 return {kind:'raw-target-unreachable',originX:x,originY:y,maxDepth,minRawOffset,maxRawOffset,residualMemory:'unmodeled'};
}
export function searchOriginalScratchPath(s:OriginalLookupScratch,pool:OriginalPathPool,grid:TileGrid,target:number,viewportX:number,viewportY:number,projectProvenFailure=false):{allocated:boolean;found:boolean;attempts:number|null;proof?:RawScratchFailureProof}{
 requireScratch(s);
 if(!Number.isInteger(target)||target<0||target>0xffffffff||!Number.isSafeInteger(grid.width)||grid.width<1)
   throw new Error('Invalid original scratch target or stride');
 const old=scratchPathIndex(s);
 // Determine the post-cancellation free slot without mutating caller
 // state if the subsequent raw-memory search cannot be projected.
 const first=originalPoolFree(pool);
 const free=old===undefined?first:first===undefined?old:Math.min(old,first);
 let bytes:readonly number[]|undefined,attempts:number|null=0,proof:RawScratchFailureProof|undefined;
 if(free!==undefined){
   // 1DE12 compares raw positions before reading a marked DWORD;
   // 1E618/1E67B consume FF without reading that origin.
   if(s.position===target)bytes=[255];
   else{
     let inside=true;
     try{offsetToTile(grid,s.position);}catch{inside=false;}
     if(!inside){
       proof=projectProvenFailure?proveRawScratchSearchFailure(grid,s.position,target):undefined;
       if(!proof)throw new Error(`Original slot190 raw search origin outside decoded map: origin=${s.position}, target=${target}, dataOffset=${grid.dataOffset}, width=${grid.width}, height=${grid.height}`);
       // Native failure clears the descriptor and releases the buffer.
       // The exact number of attempts and residual bytes are unknown.
       attempts=null;
     }else{
       offsetToTile(grid,target);
       const q=planOriginalMarkedPath(grid,s.position,target,0,0,true,{zeroFootprintPass:true});
       bytes=q.rawBytes;attempts=q.attempts;
     }
   }
 }
 s.behavior=0;s.behaviorPc=0;s.target=0;
 if(old!==undefined)freeOriginalPathBuffer(pool,old);
 // 20CBB skips the search when all slots are busy. 1F774 has no
 // footprint dereference for the verified zero-GF scratch carrier.
 if(free===undefined){place(s,grid,target,viewportX,viewportY);return {allocated:false,found:false,attempts:0};}
 s.target=target;s.behaviorPc=4;
 writeOriginalPathBuffer(pool,free,bytes);
 s.pathDescriptor=bytes?(free+1)<<8:0;
 if(!bytes)place(s,grid,target,viewportX,viewportY);
 return {allocated:true,found:!!bytes,attempts,...(proof?{proof}:{})};
}
export function stepOriginalScratchPath(s:OriginalLookupScratch,pool:OriginalPathPool,grid:TileGrid,viewportX:number,viewportY:number){
 requireScratch(s);
 if(!Number.isSafeInteger(grid.width)||grid.width<1)throw new Error('Invalid original scratch stride');
 // 20D0A compares the target only on entry, not at the loop
 // back-edge 20D61. An offscreen arrival can consume FF in this call.
 if(s.position===s.target){place(s,grid,s.target,viewportX,viewportY);s.animationCursor=0;return;}
 for(let n=0;n<500;n++){
   const index=scratchPathIndex(s);
   if(index===undefined){
     s.pathDescriptor=0;
     place(s,grid,s.target,viewportX,viewportY);s.animationCursor=0;return;
   }
   const step=readOriginalPathLegs(pool,index);
   if(step.kind==='end'){
     freeOriginalPathBuffer(pool,index);s.pathDescriptor=0;continue;
   }
   // 1D18D..1D261 updates the raw position and independent pixel
   // bases. 1DC18 bypasses collision for footprint zero, so no map
   // DWORD is read even when the relative offset leaves decoded cells.
   for(const dir of step.directions){
     const dx=dir===4?-1:dir===6?1:0,dy=dir===0?-1:dir===2?1:0;
     s.position=(s.position+dx*4+dy*grid.width*4)>>>0;s.direction=dir;
     s.screenX=(s.screenX+dx*8)>>>0;s.screenY=(s.screenY!+dy*8)>>>0;
   }
   s.behaviorPc=(s.behaviorPc!-2)>>>0;
   commitOriginalPathStep(pool,index,step);refresh(s);
   if(s.screenX>0xffffffb0||s.screenX<=400)return;
 }
 throw new Error('Original slot190 offscreen step budget exhausted');
}
