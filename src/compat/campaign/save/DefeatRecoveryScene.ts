import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {AnimationCatalog,AnimationFrame} from '../../../core/scene/Animation.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {projectIdleRestore,restorePartyOccupancy} from '../../../core/save/BattleRestoreMap.js';
import type {DefeatRecoverySession} from './DefeatRecoverySession.js';

/** A view-only native Web reconstruction using the actual suspended
 * battle-entry scene (not an invented SM/MA image). Enemy records are
 * kept from that entry image: unobserved battle-mutated persistent
 * NPC flags/positions are NOT inferred. Follower presentation uses its
 * previously verified ordinary 242 idle sequence, not a claimed 21A7D
 * animation remap. The lead uses action23 and the conditional retreat
 * endpoint. No encounter triggers, walking or commits are enabled. */
export function buildDefeatRecoveryScene(entry:SceneScriptSnapshot,stable:SceneScriptSnapshot,
 draft:DefeatRecoverySession['snapshot'],grid:TileGrid,animations:AnimationCatalog,validate:(f:AnimationFrame)=>void){
 if(entry.entryId!==202||stable.entryId!==202||entry.world.catalog!==stable.world.catalog||
   entry.preludePhase!=='plot-247'||entry.cinematicPaths?.length||entry.temporaryLead||
   !stable.recruitedFollower||stable.recruitedFollower.entityId!==435||!entry.previewPlayerTile||
   draft.slots.length!==5||draft.slots[0].entityId!==435||draft.slots[4].entityId!==1||
   draft.leadCandidate.lead.x!==77||draft.leadCandidate.lead.y!==24||draft.followerAnchor.x!==77||draft.followerAnchor.y!==25)
   throw new Error('Unsupported original defeat scene candidate');
 const world=entry.world.fork(),e=world.entry(202),edit=world.editHeader(e.headerOffset);
 if(e.entities.records[52].field00!==562||e.entities.records[53].field00!==545||
   e.entities.records[52].field08===3||e.entities.records[53].field08===3||
   e.entities.records[0].field00!==435)throw new Error('Original battle-entry actors missing');
 const position=(x:number,y:number)=>grid.dataOffset+4*(y*grid.width+x);
 const f=structuredClone(stable.recruitedFollower),seed=stable.explicitFrames?.find(c=>c.target===0)?.cursor.frame;
 if(!seed)throw new Error('Missing verified follower presentation seed');
 const followerCursor=animations.begin(242,6,seed).cursor;
 const rf=followerCursor.frame;validate(rf);
 if(rf.spriteId!==435||rf.tileOffsetX||rf.tileOffsetY||rf.footprintWidth!==4||rf.footprintHeight!==1)
   throw new Error('Unsupported restored follower idle pose');
 f.positionOffset=position(draft.followerAnchor.x,draft.followerAnchor.y);
 f.animation=242;f.delayWord=3;
 Object.assign(f.profile,{hp:draft.slots[0].hp,mp:draft.slots[0].mp});
 for(const lane of [0,1,2,3])edit.prefixValues[lane]=f.positionOffset;
 Object.assign(edit.records[0],{field08:17,field10:6,field11:3,field16:242,field12:f.behavior,
   field02:rf.frameWord,signed04:rf.offsetY,signed05:rf.offsetX,field06:rf.footprintWidth*256+rf.footprintHeight});
 const leadSeed:AnimationFrame={spriteId:1,frameIndex:0,frameWord:0,flipX:false,offsetX:0,offsetY:0,
   tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
 const occ=markInitialOccupancy(grid,world.entry(202));
 const prior={positionOffset:position(entry.previewPlayerTile.x,entry.previewPlayerTile.y),width:3,height:1};
 const occupied=restorePartyOccupancy(occ,[],[prior]).grid;
 const lead=projectIdleRestore(occupied,draft.leadCandidate.leadOffset,6,animations,leadSeed,0,[prior]);validate(lead.cursor.frame);
 // Only static collision probes; no dynamic occupancy or path execution.
 if(!probeFootprint(occ,draft.leadCandidate.lead.x,draft.leadCandidate.lead.y,lead.footprint.width,lead.footprint.height).allowed||
    !probeFootprint(occ,draft.followerAnchor.x,draft.followerAnchor.y,rf.footprintWidth,rf.footprintHeight).allowed)
   throw new Error('Candidate restore footprint collides with battle-entry map');
 const camera=lead.camera.camera;
 const snapshot:SceneScriptSnapshot={...entry,world,previewPlayerTile:{...lead.camera.lead},playerAnimation:23,playerDirection:6,
   recruitedFollower:f,explicitFrames:[...(entry.explicitFrames??[]).filter(c=>c.target!==0&&c.target!=='player'&&c.target!==4),
     {target:0,cursor:followerCursor},{target:'player',cursor:lead.cursor}],
   cinematicCamera:{x:camera.x,y:camera.y,targetX:camera.x,targetY:camera.y,frame:entry.cinematicCamera?.frame??0},
   animationDelays:[...(entry.animationDelays??[]).filter(d=>d.target!==0&&d.target!==4),{target:0,word:3}],
   cinematicPaths:[],captions:[],sounds:[],audioCues:[],temporaryLead:undefined};
 return {snapshot,report:{complete:false as const,lead:lead.camera,leadFootprint:lead.footprint,
   follower:{positionOffset:f.positionOffset,frame:rf},occupancyMarked:lead.occupancy.markedCells.length,
   enemyEntryPoses:[52,53].map(slot=>({slot,entityId:edit.records[slot].field00,offset:edit.prefixValues[slot],type:edit.records[slot].field08}))}};
}
