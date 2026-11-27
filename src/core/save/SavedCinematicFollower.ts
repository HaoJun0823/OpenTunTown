import type {DosSave} from './DosSave.js';
import type {SceneWorld,ExplicitAnimationFrame} from '../scene/SceneWorld.js';
import type {TileGrid} from '../graphics/MapGraphics.js';
import type {AnimationCatalog,AnimationFrame} from '../scene/Animation.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import {verifyBattleOneScene} from '../battle/BattleOneScope.js';

/** Explicit temporary reconstruction of SM0's follower actor at slot0.
 * The static MA contains an empty slot0 and a dormant map duplicate.
 * Do not silently move the duplicate or create a persistent follower.
 * Original saved follower behavior/path slots remain unimplemented;
 * the upcoming 52 explicitly clears that behavior before planning. */
export function projectSavedCinematicFollower(save:DosSave,world:SceneWorld,grid:TileGrid,animations:AnimationCatalog,
  validateFrame:(sprite:number,frame:number)=>void):{world:SceneWorld;initialCursor:ExplicitAnimationFrame&{delayWord:number}}{
  if(save.sceneId!==498||save.state.flags.includes(525))throw new Error('Unsupported saved follower scene');
  const e=world.entry(498);verifyBattleOneScene(e);
  const a=save.entities[0],d=save.entities[26],r=e.entities.records[0],duplicate=e.entities.records[26];
  if(!a||a.index!==0||a.id!==435||a.type!==20||a.resourceWord>>>16!==435||
    !save.followers.some(f=>f.entityId===435)||!d||d.id!==435||d.type!==3||
    r.field00!==0||r.field08!==3||duplicate.field00!==435||
    a.animationFlags!==0||a.pendingAnimation!==0||a.previousDirection===undefined||
    a.animationCursor===undefined||a.animationDelay===undefined||a.animationDelay>65535)
    throw new Error('Saved follower identity/pose mismatch');
  const check=(n:number|undefined,min:number,max:number)=>{
    if(n===undefined||!Number.isSafeInteger(n)||n<min||n>max)throw new Error('Unsupported follower field');
    return n;
  };
  const xy=offsetToTile(grid,a.positionOffset),fw=check(a.footprint,0x101,65535)>>>8,fh=a.footprint!&255;
  if(!fh||xy.x+fw>grid.width||xy.y+fh>grid.height)throw new Error('Follower footprint outside grid');
  const pose:AnimationFrame={spriteId:435,frameWord:check(a.frameWord,0,65535),frameIndex:a.frameWord&1023,flipX:!!(a.frameWord&0x8000),
    offsetX:check(a.offsetX,-128,127),offsetY:check(a.offsetY,-128,127),tileOffsetX:0,tileOffsetY:0,footprintWidth:fw,footprintHeight:fh};
  validateFrame(pose.spriteId,pose.frameIndex);
  const cursor=animations.restoreSaved(a.animation,a.direction,a.previousDirection,a.animationCursor&65535,pose);
  const next=world.fork(),edit=next.editHeader(e.headerOffset);
  edit.prefixValues[0]=a.positionOffset;
  edit.records[0]={...r,field00:435,field02:a.frameWord,field08:20,field06:a.footprint!,
    signed04:pose.offsetY,signed05:pose.offsetX,field10:a.direction,field11:a.animationDelay&255,
    field14:check(a.conversation,0,65535),field16:check(a.animation,1,65535)};
  edit.records[26].field08=3;
  return {world:next,initialCursor:{target:0,cursor,delayWord:a.animationDelay}};
}
