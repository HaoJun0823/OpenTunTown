import type {DosSave} from './DosSave.js';
import type {AnimationCatalog,AnimationFrame} from '../scene/Animation.js';
import type {SceneWorld,ExplicitAnimationFrame} from '../scene/SceneWorld.js';
import {verifyBattleOneScene} from '../battle/BattleOneScope.js';

/** Reconstruct only the two actors whose SM pose is already projected in
 * the verified scene. Reject unknown pending actions/delays/flags. */
export function savedEncounterCursors(save:DosSave,world:SceneWorld,animations:AnimationCatalog,
  validateFrame:(sprite:number,frame:number)=>void):(ExplicitAnimationFrame&{delayWord:number})[]{
  if(save.sceneId!==498)throw new Error('Unsupported saved cinematic scene');
  const e=world.entry(498);
  return verifyBattleOneScene(e).map(i=>{
    const a=save.entities[i],r=e.entities.records[i];
    if(!a||r.field08!==2||r.field00!==a.id||r.field16!==a.animation||r.field10!==a.direction||
      r.field02!==a.frameWord||e.entities.prefixValues[i]!==a.positionOffset||
      r.signed05!==a.offsetX||r.signed04!==a.offsetY||r.field06!==a.footprint||
      a.animationFlags!==0||a.animationMovement!==0||a.pendingAnimation!==0||a.animationDelay===undefined||a.animationDelay>65535||
      a.animationCursor===undefined||a.previousDirection===undefined)
      throw new Error('Saved cinematic actor state is not the verified stable projection');
    const pose:AnimationFrame={spriteId:a.resourceWord>>>16,frameWord:r.field02,frameIndex:r.field02&1023,
      flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,
      footprintWidth:r.field06>>>8,footprintHeight:r.field06&255,tileOffsetX:0,tileOffsetY:0};
    const cursor=animations.restoreSaved(a.animation,a.direction,a.previousDirection,a.animationCursor&65535,pose);
    validateFrame(pose.spriteId,pose.frameIndex);
    return {target:i,cursor,delayWord:a.animationDelay};
  });
}
