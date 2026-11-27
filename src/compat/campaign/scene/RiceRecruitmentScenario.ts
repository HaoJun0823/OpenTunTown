import {SceneWorld,type SceneScriptContext} from '../../../core/scene/SceneWorld.js';
import type {SceneCatalog} from '../../../core/scene/SceneCatalog.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import type {AnimationCatalog,AnimationFrame} from '../../../core/scene/Animation.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {RecruitmentContext} from '../../../core/scene/RecruitmentPreview.js';
import {readSceneTriggers} from '../../../core/scene/SceneTriggers.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
export const RICE_RECRUITMENT_ENTRY=216;
export const RICE_RECRUITMENT_PLAYER={x:102,y:21,direction:6} as const;
/** An explicitly reconstructed pre-join scenario using original MAPA,
 * MAPZ and a real region's rectangle. The original provided save is
 * post-recruitment; neither its pose nor its task flags are rolled back.
 * The chosen lead cell/camera and prior flags are test inputs. */
function originalPreJoinScene(catalog:SceneCatalog,grid:TileGrid,animations:AnimationCatalog,
  validateFrame:(f:AnimationFrame)=>void):SceneScriptContext{
  const world=new SceneWorld(catalog),entry=world.entry(RICE_RECRUITMENT_ENTRY),p=RICE_RECRUITMENT_PLAYER;
  const region=readSceneTriggers(catalog,entry,grid).find(r=>r.index===15);
  if(entry.headerOffset!==58358||entry.headerByte14!==2||!region||region.action.kind!=='script'||region.action.scriptId!==238||
    p.x<region.left||p.x>region.right||p.y<region.top||p.y>region.bottom)
    throw new Error('Original recruitment region mismatch');
  if(!probeFootprint(markInitialOccupancy(grid,entry),p.x,p.y,3,1).allowed)
    throw new Error('Reconstructed player cell is not passable');
  const initialCursors=[26,48,49].map((target,j)=>{
    const r=entry.entities.records[target];
    if(!r||r.field00!==[435,465,466][j]||r.field08!==[0,3,3][j])
      throw new Error('Original pre-join actors differ from supported map');
    offsetToTile(grid,entry.entities.prefixValues[target]);
    const frame:AnimationFrame={spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&0x8000),
      offsetX:r.signed05,offsetY:r.signed04,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255,tileOffsetX:0,tileOffsetY:0};
    const step=animations.begin(r.field16,r.field10,frame);validateFrame(step.cursor.frame);
    return {target,cursor:step.cursor,delayWord:r.field11};
  });
  return {world,entryId:entry.id,previewPlayerId:1,playerDirection:p.direction,playerAnimation:23,
    animations,validateFrame,
    previewPlayerTile:{x:p.x,y:p.y},
    cinematic:{camera:{x:82,y:Math.min(5,grid.height-25)},bounds:{x:grid.width-40,y:grid.height-25},
      initialCursors,movement:{grid,leadOffset:grid.dataOffset+4*(p.x+p.y*grid.width)}}};
}

export function riceRecruitmentScenario(catalog:SceneCatalog,grid:TileGrid,animations:AnimationCatalog,
  recruitment:RecruitmentContext,validateFrame:(f:AnimationFrame)=>void):SceneScriptContext{
  return {...originalPreJoinScene(catalog,grid,animations,validateFrame),recruitment:structuredClone(recruitment)};
}
/** Same original region and actors, before the first meeting. No
 * recruitment table or saved roster is required for this introduction. */
export function riceIntroductionScenario(catalog:SceneCatalog,grid:TileGrid,animations:AnimationCatalog,
  validateFrame:(f:AnimationFrame)=>void):SceneScriptContext{
  return {...originalPreJoinScene(catalog,grid,animations,validateFrame),riceIntroduction:true};
}
