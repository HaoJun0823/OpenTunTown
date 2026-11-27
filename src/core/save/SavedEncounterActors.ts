import type {DosSave} from './DosSave.js';
import type {SceneWorld} from '../scene/SceneWorld.js';
import {verifyBattleOneScene} from '../battle/BattleOneScope.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import type {TileGrid} from '../graphics/MapGraphics.js';

/** This is a pose/occupancy projection for the two confirmed actors in the
 * supplied SM0 scene 498. Not a general translation of the 66 SM arrays.
 * Resource identity must equal the static entity ID; packed runtime flags,
 * alternate sprite groups, other saved types and unknown offsets are rejected.
 */
export function projectSavedEncounterActors(world:SceneWorld,save:DosSave,grid:TileGrid,
  validateFrame:(sprite:number,frame:number)=>void):SceneWorld{
  if(save.sceneId!==498||save.state.flags.includes(525))throw new Error('Not the verified saved encounter context');
  const entry=world.entry(498),slots=verifyBattleOneScene(entry);
  const actors=slots.map((i,j)=>{
    const a=save.entities[i];
    if(!a||a.index!==i||a.id!==465+j||a.type!==2||a.resourceWord>>>16!==a.id||
      ![0,2,4,6].includes(a.direction))throw new Error('Saved encounter actor identity/type mismatch');
    const check=(v:number|undefined,min:number,max:number,label:string)=>{
      if(v===undefined||!Number.isSafeInteger(v)||v<min||v>max)throw new Error('Unsupported saved '+label);
      return v;
    };
    const cell=offsetToTile(grid,a.positionOffset),footprint=check(a.footprint,0x101,65535,'footprint');
    if(!(footprint&255)||!(footprint>>>8)||cell.x+(footprint>>>8)>grid.width||cell.y+(footprint&255)>grid.height)
      throw new Error('Saved encounter footprint outside grid');
    const frameWord=check(a.frameWord,0,65535,'frame'),animation=check(a.animation,0,65535,'animation');
    validateFrame(a.id,frameWord&1023);
    return {i,position:a.positionOffset,record:{...entry.entities.records[i],
      field02:frameWord,signed04:check(a.offsetY,-128,127,'Y offset'),signed05:check(a.offsetX,-128,127,'X offset'),
      field06:footprint,field08:2,field10:a.direction,field14:check(a.conversation,0,65535,'conversation'),field16:animation}};
  });
  const next=world.fork(),section=next.editHeader(entry.headerOffset);
  for(const a of actors){section.prefixValues[a.i]=a.position;section.records[a.i]=a.record;}
  return next;
}
