import type {TileGrid} from '../graphics/MapGraphics.js';
import type {OriginalLookupScratch} from './OriginalEntityLookup.js';
import {offsetToTile} from './SceneCatalog.js';
import {planOriginalMarkedPath} from './OriginalMarkedPath.js';
import {originalPoolFree,freeOriginalPathBuffer,writeOriginalPathBuffer,readOriginalPathStep,commitOriginalPathStep,type OriginalPathPool} from './OriginalPathPool.js';
/** The confirmed pristine slot190 has GF/type/footprint zero. It
 * can carry raw registers without a decoded map actor. Unknown
 * geometry, raw memory writes and diagnostic helper remain bounded. */
function requireScratch(s:OriginalLookupScratch){
 const keys=['screenY','footprint','type','occupancy','behavior','behaviorPc','pathDescriptor','animationCursor','flags'] as const;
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
export function searchOriginalScratchPath(s:OriginalLookupScratch,pool:OriginalPathPool,grid:TileGrid,target:number,viewportX:number,viewportY:number){
 requireScratch(s);offsetToTile(grid,target);
 const old=scratchPathIndex(s);
 s.behavior=0;s.behaviorPc=0;s.target=0;
 if(old!==undefined)freeOriginalPathBuffer(pool,old);
 const free=originalPoolFree(pool);
 // 20CBB prescan skips 1DCF6 entirely when the pool is full.
 if(free===undefined){place(s,grid,target,viewportX,viewportY);return {allocated:false,found:false,attempts:0};}
 // Searching from outside decoded grid would need raw DOS map
 // allocation contents, including the header. Do not invent a path.
 try{offsetToTile(grid,s.position);}catch{throw new Error(`Original slot190 raw search origin outside decoded map: origin=${s.position}, target=${target}, dataOffset=${grid.dataOffset}, width=${grid.width}, height=${grid.height}`);}
 const q=planOriginalMarkedPath(grid,s.position,target,0,0,true,{zeroFootprintPass:true});
 s.target=target;s.behaviorPc=4;
 writeOriginalPathBuffer(pool,free,q.rawBytes);
 s.pathDescriptor=q.path?(free+1)<<8:0;
 if(!q.path)place(s,grid,target,viewportX,viewportY);
 return {allocated:true,found:!!q.path,attempts:q.attempts};
}
export function stepOriginalScratchPath(s:OriginalLookupScratch,pool:OriginalPathPool,grid:TileGrid,viewportX:number,viewportY:number){
 requireScratch(s);
 for(let n=0;n<500;n++){
   const index=scratchPathIndex(s);
   if(s.position===s.target||index===undefined){
     place(s,grid,s.target,viewportX,viewportY);s.animationCursor=0;return;
   }
   const step=readOriginalPathStep(pool,index,grid,s.position);
   if(step.kind==='end'){
     freeOriginalPathBuffer(pool,index);s.pathDescriptor=0;continue;
   }
   const a=offsetToTile(grid,s.position),b=offsetToTile(grid,step.offset);
   s.position=step.offset;s.direction=step.direction;
   s.screenX=(s.screenX+(b.x-a.x)*8)>>>0;s.screenY=(s.screenY!+(b.y-a.y)*8)>>>0;
   s.behaviorPc=(s.behaviorPc!-2)>>>0;
   commitOriginalPathStep(pool,index,step);refresh(s);
   if(s.screenX>0xffffffb0||s.screenX<=400)return;
 }
 throw new Error('Original slot190 offscreen step budget exhausted');
}
