import {readSceneTriggers,containsTile} from '../../../core/scene/SceneTriggers.js';
import {labPortal,labReturnPortal,labEntered} from './LabRoute.js';
import type {SceneEntry} from '../../../core/scene/SceneCatalog.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {AnimationCatalog,AnimationFrame} from '../../../core/scene/Animation.js';
import type {PathDirection} from '../../../core/scene/CinematicPath.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {scriptFootprintAllowed} from '../../../core/scene/CinematicPath.js';

export const EXPLORATION_AREA='circle-road-v31' as const;
export const WIDE_EXPLORATION_AREA='circle-road-v32' as const;
export const BASE_APPROACH_AREA='base-approach-v36' as const;
export const BASE_RETURN_AREA='base-return-v38' as const;
export const BASE_EXIT_AREA='base-exit-v39' as const;
export type CampaignArea=typeof EXPLORATION_AREA|typeof WIDE_EXPLORATION_AREA|typeof BASE_APPROACH_AREA|typeof BASE_RETURN_AREA|typeof BASE_EXIT_AREA;
export type CampaignScene=202|262|498|205|208|201|511|481|479|477;
export function isCircleRoad(scene:number){return scene===262;}
export function isCampaignScene(id:number):id is CampaignScene{return id===202||id===262||id===498||id===205||id===208||id===201||id===511||id===481||id===479||id===477;}
export const campaignDirections:Readonly<Record<PathDirection,readonly [number,number]>>={0:[0,-1],2:[0,1],4:[-1,0],6:[1,0]};
export function campaignPosition(scene:CampaignScene,p:{x:number;y:number},expanded:boolean,wide=false,baseApproach=false){
 if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y))return false;
 if([511,481,479,477].includes(scene))return false; // stable base arrival is separately verified, no free movement yet
 if(!expanded)return scene===202&&p.x>=175&&p.x<=204&&p.y===26;
 if(wide){
   if(scene===201)return baseApproach&&p.x>=1&&p.x<=60&&p.y>=25&&p.y<=28;
   if(baseApproach&&scene!==205&&scene!==262)return p.x>=160&&p.x<=218&&p.y>=19&&p.y<=28;
   if(scene===205)return p.x>=13&&p.x<=24&&p.y>=21&&p.y<=23;
   if(isCircleRoad(scene))return p.x>=1&&p.x<=22&&p.y>=18&&p.y<=35;
   return p.x>=160&&p.x<=215&&p.y>=19&&p.y<=28;
 }
 if(scene===205||scene===208||scene===201)return false;
 return scene===262?p.x>=1&&p.x<=5&&p.y>=25&&p.y<=30:
   p.x>=175&&p.x<=215&&p.y>=22&&p.y<=28;
}
export function portalTarget(scene:CampaignScene,region:number,id:number,wide=false,baseApproach=false):id is CampaignScene{
 return (scene===202||scene===498||scene===208)&&region===20&&id===262||isCircleRoad(scene)&&region===10&&id===498||
   wide&&[202,498,208].includes(scene)&&region===3&&id===205||wide&&scene===205&&region===0&&id===208;
}
export function regionSupported(scene:CampaignScene,id:number,expanded:boolean,wide=false,baseApproach=false){
 if([511,481,479,477].includes(scene))return false;
 if(scene===201)return baseApproach&&[101,138,139,140,719,725].includes(id);
 if(baseApproach&&[202,498,208].includes(scene)&&[262,263,264].includes(id))return true;
 if(scene===205)return false;
 if(isCircleRoad(scene))return expanded&&id===1481||wide&&[1480,300,301,302,303,311].includes(id);
 return[242,1483,358,359,731].includes(id)||
   expanded&&[1482,200,201].includes(id);
}
/** V39 bounded post-197 exploration. Actual footprint, region dispatch,
 * stable follower cycle and checkpoint validation remain mandatory.
 * Unmigrated room entrances and task 247 are deliberately excluded. */
export function postBasePosition(scene:number,p:{x:number;y:number}){
 if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y))return false;
 if(scene===511)return p.x>=1&&p.x<=25&&p.y>=17&&p.y<=23;
 if(scene===481)return p.x>=1&&p.x<=58&&p.y>=16&&p.y<=22;
 if(scene===479)return p.x>=1&&p.x<=62&&p.y>=20&&p.y<=22;
 if(scene===477)return p.x>=1&&p.x<=94&&p.y>=20&&p.y<=28;
 if(scene===202)return p.x>=58&&p.x<=218&&p.y>=25&&p.y<=28;
 return false;
}
export function postBasePortal(scene:number,region:number,dest:number){
 return scene===511&&region===2&&dest===481||scene===479&&region===1&&dest===477||
   scene===477&&region===5&&dest===202;
}
export function postBaseRegion(scene:number,id:number){
 if(scene===511)return [721,758].includes(id);
 if(scene===481)return [110,113].includes(id);
 if(scene===479)return id===136;
 if(scene===477)return [300,101,197,135,138,139,140,719,725].includes(id);
 if(scene===202)return [1483,1482,358,359,731,242,238,239,262,263].includes(id);
 return false;
}
/** @147ED calls entity_array_build; @148D0..14971 projects the
 * roster at the new entry's spawn and facing with empty path/PC.
 * This Web projection carries a single actual slot0, resets animation
 * to the already validated 242 and starts the same MAPW381 program.
 * The complete DOS entity_reset_all and timing are not migrated. */
export function transferCampaignParty(s:SceneScriptSnapshot,dest:SceneEntry,grid:TileGrid,
 animations:AnimationCatalog,validateFrame:(f:AnimationFrame)=>void,huntRoad=false,labRoute=false,labReturning=false,trainingReturn=false,reviewedPortal?:{from:number;to:number;region:number;grid:TileGrid;previous?:{x:number;y:number}}):SceneScriptSnapshot{
 const entry=s.world.entry(s.entryId),p0=s.previewPlayerTile;
 const proofRegions=reviewedPortal&&p0?readSceneTriggers(s.world.catalog,entry,reviewedPortal.grid):[];
 const authorized=reviewedPortal&&p0&&reviewedPortal.from===s.entryId&&reviewedPortal.to===dest.id&&
   (reviewedPortal.previous?
    Math.abs(reviewedPortal.previous.x-p0.x)+Math.abs(reviewedPortal.previous.y-p0.y)===1&&
    labEntered(markInitialOccupancy(reviewedPortal.grid,entry),proofRegions,reviewedPortal.previous,p0).some(r=>r.index===reviewedPortal.region&&r.action.kind==='portal'&&r.action.entryId===dest.id):
    proofRegions.some(r=>r.index===reviewedPortal.region&&r.action.kind==='portal'&&r.action.entryId===dest.id&&containsTile(r,p0.x,p0.y)));
 const huntPair=huntRoad&&((s.entryId===202||s.entryId===223)&&dest.id===222||s.entryId===222&&dest.id===223);
 if((!authorized&&!huntPair&&!(trainingReturn&&s.entryId===476&&dest.id===481)&&!(labRoute&&(labReturning?labReturnPortal(s.entryId,dest.id):labPortal(s.entryId,dest.id)))&&(!isCampaignScene(s.entryId)||!isCampaignScene(dest.id)))||s.entryId===dest.id||
   !s.recruitedFollower||s.recruitedFollower.entityId!==435||s.recruitedFollower.slot!==0)
   throw new Error('Unsupported campaign party transfer');
 const world=s.world.fork(),old=world.entry(s.entryId),next=world.entry(dest.id);
 if(old.headerOffset===next.headerOffset||old.entities.records[0].field00!==435||old.entities.records[0].field08!==(old.flags&0x8000?3:17)||
   next.entities.records.slice(0,5).some(r=>r.field00!==0||r.field08!==3))
   throw new Error('Campaign portal party slot mismatch');
 const hidden=!!(next.flags&0x8000);
 const p=offsetToTile(grid,next.spawnOffset),dir=next.direction;
 const oldCursor=s.explicitFrames?.find(e=>e.target===0)?.cursor;
 if(!oldCursor)throw new Error('Missing carried actor pose');
 const cursor=animations.begin(242,dir,oldCursor.frame).cursor,f=cursor.frame;
 if(f.spriteId!==435||f.footprintWidth!==4||f.footprintHeight!==1||f.tileOffsetX||f.tileOffsetY||cursor.flags)
   throw new Error('Unverified transfer frame');
 validateFrame(f);
 const occ=markInitialOccupancy(grid,next);
 if(!probeFootprint(occ,p.x,p.y,3,1).allowed||!hidden&&!scriptFootprintAllowed(occ,next.spawnOffset,4,1))
   throw new Error('Original portal spawn is blocked');
 const original=world.catalog.entryForHeader(old.headerOffset).entities,src=world.editHeader(old.headerOffset),target=world.editHeader(next.headerOffset);
 src.records[0]={...original.records[0]};src.prefixValues[0]=original.prefixValues[0];
 target.records[0]={...old.entities.records[0],field08:hidden?3:17,field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field06:(f.footprintWidth<<8)|f.footprintHeight,
   field10:dir,field11:3,field16:242};
 target.prefixValues[0]=next.spawnOffset;
 const x=Math.max(0,Math.min(grid.width-40,p.x-20)),y=Math.max(0,Math.min(grid.height-25,p.y-12));
 return {world,entryId:next.id,transitionCount:0,previewPlayerTile:p,playerDirection:dir,playerAnimation:23,preludePhase:'campaign',
   recruitedFollower:{...structuredClone(s.recruitedFollower),positionOffset:next.spawnOffset,animation:242,delayWord:3},
   explicitFrames:[{target:0,cursor}],animationDelays:[{target:0,word:3}],cinematicPaths:[],
   cinematicCamera:{x,y,targetX:x,targetY:y,frame:0},captions:[],sounds:[],audioCues:[]};
}
