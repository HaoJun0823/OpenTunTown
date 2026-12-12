import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import {planOriginalMarkedPath} from '../scene/OriginalMarkedPath.js';
import {nextLeadStep,type LeadPath} from '../scene/ErrandLeadPath.js';

export interface EntryGeometryActor{
  slot:number;id:number;type:number;flags:number;behavior:number;
  position:number;direction:number;pixelX:number;pixelY:number;
}
export interface FormationAnchor{slot:number;target:number}
export interface EntryCamera{x:number;y:number}
export interface EvacuatedActor{
  slot:number;id:number;from:number;registeredAt:number;camera:EntryCamera;
  screenX:number;screenY:number;target:number;position:number;direction:number;
  moves:number;searches:number;failedSearches:number;poolExhaustions:number;finalWrite:boolean;
}
export interface BattleEntryGeometry{
  sweeps:number;camera:EntryCamera;cameraTarget:EntryCamera;
  maxActivePaths:number;formation:{slot:number;from:number;target:number;position:number;moves:number;finalWrite:boolean}[];
  evacuated:EvacuatedActor[];
}
export interface BattleEvacuationReturn{
  sweeps:number;maxActivePaths:number;actors:{slot:number;id:number;from:number;target:number;
    position:number;moves:number;direction:number;found:boolean;finalWrite:boolean}[];
}
const uint=(n:number,max=0xffffffff)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const validDir=(n:number)=>[0,2,4,6].includes(n);
/** @2F2D6..2F356 explicitly hides these eight identities before
 * saving the battle baseline. This is a native executable table,
 * not a content-specific compatibility rule. Only the visibility
 * predicate is used here; the complete SM/MA save is not modeled. */
const originallyHidden=(id:number)=>[0x143,0x144,0x14d,0x14e,0x139,0x13a,0x13b,0x13c].includes(id);
export function originalEvacuationCandidate(a:EntryGeometryActor){
  return a.slot>=5&&!(a.flags&1)&&![3,8,13,14].includes(a.type)&&a.behavior!==0&&!originallyHidden(a.id);
}
/** @2FDAF..2FDE9: x+pixelX in [-100,319], y+pixelY in
 * [-100,199], via unsigned comparisons. At -101 or 320/200
 * the actor is not registered. @2FF82 tests BASE X instead. */
export function originalEvacuationScreen(a:EntryGeometryActor,grid:TileGrid,camera:EntryCamera){
  const p=offsetToTile(grid,a.position),x=p.x*8-camera.x*8,y=p.y*8-camera.y*8;
  const visible=(v:number,limit:number)=>((v>>>0)<limit||(v>>>0)>=0xffffff9c);
  return {x,y,visible:visible(x+a.pixelX,320)&&visible(y+a.pixelY,200)};
}
export function originalEvacuationTarget(screenX:number,left:number,right:number){
  const x=screenX>>>0;return x<160||x>60000?left:right;
}
type Live=EntryGeometryActor&{path?:LeadPath;pool?:number;target?:number;moves:number};
function checkCamera(grid:TileGrid,camera:EntryCamera){
  if(!uint(camera.x,Math.max(0,grid.width-40))||!uint(camera.y,Math.max(0,grid.height-25)))
    throw new Error('Original battle entry camera outside map');
}
function validateActor(grid:TileGrid,a:EntryGeometryActor){
  if(!uint(a.slot,199)||!uint(a.id,65535)||!a.id||!uint(a.type,255)||!uint(a.flags)||
    !uint(a.behavior,65535)||!validDir(a.direction)||!Number.isInteger(a.pixelX)||!Number.isInteger(a.pixelY))
    throw new Error('Invalid original entry actor geometry');
  offsetToTile(grid,a.position);
}
class EntryPaths{
  readonly actors:Live[];maxActivePaths=0;
  constructor(private readonly grid:TileGrid,actors:readonly EntryGeometryActor[]){
    if(actors.length>200||new Set(actors.map(a=>a.slot)).size!==actors.length)
      throw new Error('Invalid original entry slots');
    this.actors=actors.map(a=>{validateActor(grid,a);return {...a,moves:0};}).sort((a,b)=>a.slot-b.slot);
  }
  get active(){return this.actors.filter(a=>a.path).length;}
  find(slot:number){const a=this.actors.find(a=>a.slot===slot);if(!a)throw new Error('Original entry actor missing');return a;}
  /** 33D0B/1DCF6: even a failed allocation/search retains target.
   * A zero-length successful path owns a slot until its FF call.
   * 2FD01 initially clears all 40 allocations. */
  search(a:Live,target:number):'allocated'|'failed'|'pool-full'{
    if(a.path)throw new Error('Original entry path already allocated');
    offsetToTile(this.grid,target);a.target=target;
    const used=new Set(this.actors.flatMap(a=>a.pool===undefined?[]:[a.pool]));
    const pool=Array.from({length:40},(_,i)=>i).find(i=>!used.has(i));
    if(pool===undefined)return 'pool-full';
    const q=planOriginalMarkedPath(this.grid,a.position,target,0,0,true,{zeroFootprintPass:true});
    if(!q.path)return 'failed';
    a.path=q.path;a.pool=pool;this.maxActivePaths=Math.max(this.maxActivePaths,this.active);
    return 'allocated';
  }
  step(a:Live){
    if(!a.path)return;
    const step=nextLeadStep(a.path,a.position);
    if(!step){delete a.path;delete a.pool;return;}
    a.position=step.offset;a.direction=step.direction;a.moves+=step.cells.length;a.path.index++;
  }
}
/** @2F79B..2F874 / 2FF41. Bounded numeric projection with frozen
 * entry pixel geometry, one camera cell per sweep, and the shared
 * marked-path allocator. Formation allocations precede evacuation
 * allocations. A newly registered actor causes the native rescan of
 * existing list entries with no allocated path. No claim about DOS
 * elapsed>1200, GF animation/offset updates, or autonomous MAPW
 * callbacks during these entry frames. Stop on pool-empty exactly
 * after a sweep; do not extend to the camera target artificially. */
export function replayOriginalBattleEntry(grid:TileGrid,actors:readonly EntryGeometryActor[],
  formation:readonly FormationAnchor[],startCamera:EntryCamera,cameraTarget:EntryCamera,
  left:number,right:number):BattleEntryGeometry{
  checkCamera(grid,startCamera);checkCamera(grid,cameraTarget);
  const pool=new EntryPaths(grid,actors),camera={x:startCamera.x,y:startCamera.y};
  const origins=new Map(actors.map(a=>[a.slot,a.position]));
  const formationSlots=new Set(formation.map(a=>a.slot));
  if(formationSlots.size!==formation.length)throw new Error('Duplicate original formation slots');
  for(const f of formation){
    const a=pool.find(f.slot);
    if(a.type===3||a.flags&2)throw new Error('Unsupported hidden/preserved formation actor');
    pool.search(a,f.target);
  }
  const registered=new Map<number,EvacuatedActor>();let sweeps=0;
  do{
    if(++sweeps>2048)throw new Error('Original entry sweep budget exceeded (DOS elapsed not available)');
    for(const a of pool.actors)if(a.type!==3&&!(a.flags&2))pool.step(a);
    const prior=registered.size;
    for(const a of pool.actors){
      if(formationSlots.has(a.slot)||registered.has(a.slot)||!originalEvacuationCandidate(a))continue;
      const screen=originalEvacuationScreen(a,grid,camera);
      if(!screen.visible)continue;
      // Native 58A54 list has 25 dwords before count 58AB8;
      // keep room for the next FFFF sentinel.
      if(registered.size>=24)throw new Error('Original evacuation sentinel list capacity exceeded');
      if(a.flags&2)throw new Error('Original mask2-only evacuation overlap not migrated');
      registered.set(a.slot,{slot:a.slot,id:a.id,from:a.position,registeredAt:sweeps,camera:{...camera},
        screenX:screen.x,screenY:screen.y,target:a.position,position:a.position,direction:a.direction,
        moves:0,searches:0,failedSearches:0,poolExhaustions:0,finalWrite:false});
    }
    if(registered.size!==prior)for(const r of registered.values()){
      const a=pool.find(r.slot);if(a.path)continue;
      const screen=originalEvacuationScreen(a,grid,camera),target=originalEvacuationTarget(screen.x,left,right);
      offsetToTile(grid,target);
      if(target===a.position)continue;
      const result=pool.search(a,target);r.target=target;r.searches++;
      if(result==='failed')r.failedSearches++;
      if(result==='pool-full')r.poolExhaustions++;
    }
    camera.x+=Math.sign(cameraTarget.x-camera.x);camera.y+=Math.sign(cameraTarget.y-camera.y);
  }while(pool.active);
  const finish=(a:Live,target:number)=>{
    const finalWrite=a.position!==target;
    a.position=target;
    return {position:target,finalWrite,moves:a.moves,direction:a.direction};
  };
  const result=formation.map(f=>({slot:f.slot,from:origins.get(f.slot)!,target:f.target,...finish(pool.find(f.slot),f.target)}));
  for(const r of registered.values()){
    const a=pool.find(r.slot);
    // Native 2F874 writes nonzero target after loop. A search
    // failure is not a successful move; report the final write.
    r.target=a.target??a.position;Object.assign(r,finish(a,r.target));
  }
  return {sweeps,camera,cameraTarget:{...cameraTarget},maxActivePaths:pool.maxActivePaths,formation:result,evacuated:[...registered.values()]};
}
/** @2FCB3 clears the pool, then searches the saved 589F0
 * positions in registration order. @2FE44 advances that same list,
 * consumes FF separately and finally writes the target. Only the
 * unpreserved, explicitly registered numeric actors are included.
 * Defeat uses SM/MA restoration instead of this victory walk. */
export interface EvacuationReturnSample{
 phase:'prepared'|'sweep'|'final';sweep:number;
 actors:{slot:number;id:number;position:number;target:number;direction:number;moves:number;active:boolean;found:boolean}[];
}
export function replayOriginalEvacuationReturn(grid:TileGrid,entry:BattleEntryGeometry,observe?:(sample:EvacuationReturnSample)=>void):BattleEvacuationReturn{
  const pool=new EntryPaths(grid,entry.evacuated.map(a=>({slot:a.slot,id:a.id,type:0,flags:0,behavior:1,
    position:a.position,direction:a.direction,pixelX:0,pixelY:0})));
  const found=new Map<number,boolean>();
  for(const r of entry.evacuated)found.set(r.slot,pool.search(pool.find(r.slot),r.from)==='allocated');
  let sweeps=0;
  const sample=(phase:EvacuationReturnSample['phase'])=>observe?.({phase,sweep:sweeps,actors:entry.evacuated.map(r=>{
    const a=pool.find(r.slot);
    return {slot:r.slot,id:r.id,position:phase==='final'?r.from:a.position,target:r.from,direction:a.direction,
      moves:a.moves,active:!!a.path,found:found.get(r.slot)!};
  })});
  sample('prepared');
  if(entry.evacuated.length)do{
    if(++sweeps>501)throw new Error('Original evacuation return sweep budget exceeded');
    for(const r of entry.evacuated)pool.step(pool.find(r.slot));
    sample('sweep');
  }while(pool.active);
  sample('final');
  return {sweeps,maxActivePaths:pool.maxActivePaths,actors:entry.evacuated.map(r=>{
    const a=pool.find(r.slot);
    return {slot:a.slot,id:a.id,from:r.position,target:r.from,position:r.from,moves:a.moves,direction:a.direction,
      found:found.get(r.slot)!,finalWrite:a.position!==r.from};
  })};
}
