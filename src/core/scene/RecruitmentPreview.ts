import type {RecruitmentNumericSeed} from '../battle/RecruitmentSeed.js';
import type {EntityRecord,EntitySection} from './EntityRecords.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame,AnimationStep} from './Animation.js';
import {offsetToTile} from './SceneCatalog.js';
import type {TileGrid} from '../graphics/MapGraphics.js';

export interface RecruitmentContext {
  profile:RecruitmentNumericSeed;
  skillSlots:number[];
}
export interface RecruitedFollower {
  slot:number;sourceIndex:number;entityId:number;type:17;behavior:number;
  animation:number;delayWord:number;positionOffset:number;
  profile:RecruitmentNumericSeed;skillSlots:number[];
}
/** The one confirmed 43 call: CHNA5+7082, Rice (435), behavior 381.
 * No pre-existing follower is allowed in this experiment. DOS uses
 * roster count as the slot and copies the map actor, hides its source,
 * sets type 17, clears its old path, and initializes four empty
 * equipment slots and the recruitment table's numeric/skill fields.
 * This constructs a fresh scene/roster projection, not the 66 DOS arrays. */
export function recruitRice(section:EntitySection,context:RecruitmentContext,
  behavior:number,sourceCursor:AnimationCursor,delayWord:number,grid:TileGrid,
  animations:AnimationCatalog,validateFrame?:(frame:AnimationFrame)=>void
):{follower:RecruitedFollower;record:EntityRecord;step:AnimationStep}{
  const source=section.records.findIndex(r=>r.field00===435),slot=0,actor=section.records[source],empty=section.records[slot];
  if(source!==26||behavior!==381||!actor||actor.field08===3||!empty||empty.field00!==0||empty.field08!==3||
    section.records.slice(0,4).some(r=>r.field00!==0||r.field08!==3))
    throw new Error('Rice recruitment requires the original map actor and an empty follower roster');
  const p=context.profile,skills=context.skillSlots;
  if(p.entityId!==435||p.level!==1||p.experience!==0||p.hp!==19||p.maxHp!==19||p.mp!==5||p.maxMp!==5||
    p.base.join(',')!=='6,4,20'||p.calculated.join(',')!=='6,4,20'||p.equipment.join(',')!=='6,6,6,6'||
    p.actionId!==1||p.effectMask!==0||p.field6D871!==202||p.field6D8AD!==2||
    skills.length!==10||skills.some(n=>n!==0&&n!==6))
    throw new Error('Recruitment seed differs from verified original Rice defaults');
  if(!Number.isSafeInteger(delayWord)||delayWord<0||delayWord>65535||sourceCursor.id!==actor.field16)
    throw new Error('Recruitment actor animation mismatch');
  const offset=section.prefixValues[source],cell=offsetToTile(grid,offset);
  // @207FC..20845 does not copy direction; use the empty destination's
  // direction and restart the copied animation at its first frame.
  const direction=empty.field10;
  if(![0,2,4,6].includes(direction))throw new Error('Unsupported empty roster direction');
  const step=animations.begin(actor.field16,direction,sourceCursor.frame);
  const f=step.cursor.frame;
  if(f.spriteId!==435||f.tileOffsetX||f.tileOffsetY||f.footprintWidth<1||f.footprintHeight<1||
    cell.x+f.footprintWidth>grid.width||cell.y+f.footprintHeight>grid.height)throw new Error('Unsupported recruited actor footprint');
  validateFrame?.(f);
  const record:EntityRecord={...empty,field00:435,field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,
    field06:(f.footprintWidth<<8)|f.footprintHeight,field08:17,field10:direction,
    field11:delayWord&255,field12:behavior,field16:actor.field16};
  return {record,step,follower:{slot,sourceIndex:source,entityId:435,type:17,behavior,animation:actor.field16,delayWord,
    positionOffset:offset,profile:structuredClone(p),skillSlots:skills.slice()}};
}
