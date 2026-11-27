import {V4_OPERATION_LIMIT,PostBattleTwoCampaign,type PostBattleTwoCheckpoint} from './PostBattleTwoCampaign.js';
import {projectBattleTwoVictory,forecastBattleTwoVictory,type BattleTwoVictory} from './BattleTwoVictory.js';
import {beginBattleTwoVictoryStory} from './BattleTwoVictoryStory.js';
import {replayBattleTwoCommands,replayDefeatBattle,type RecoveryOperation,type RecoveryBranchCheckpoint,type BattleTwoVictoryCheckpoint} from './RecoveryBranchCheckpoint.js';
import {walkDefeatRecovery,recoveryRetryRoute} from './DefeatRecoveryWalk.js';
import {beginDefeatRetry} from './DefeatRetryScript.js';
import {DefeatRecoverySession} from './DefeatRecoverySession.js';
import {buildDefeatRecoveryScene} from './DefeatRecoveryScene.js';
import type {WorldRecoveryClock} from '../../../core/time/WorldRecoveryClock.js';
import {rehearseDefeatSuffix} from './DefeatScriptRehearsal.js';
import type {BattleCatalog} from '../../../core/battle/BattleCatalog.js';
import {planOrdinaryDefeat} from './DefeatRestorePlan.js';
import {PdaDevelopmentCatalog,newDevelopment,type DevelopmentState} from '../../../core/item/PdaDevelopment.js';
import type {PdaCombinationCatalog} from '../../../core/item/PdaCombination.js';
import {projectEquipmentExchange} from '../../../core/item/EquipmentExchange.js';
import {CampaignPdaTutorial} from './CampaignPdaTutorial.js';
import {postBaseBattleParty} from '../battle/PostBaseBattleParty.js';
import type {BattleSettlement} from '../../../core/battle/BattleSettlement.js';
import type {VMEvent} from '../../../core/script/ScriptVM.js';
import {planPostBaseStreet} from './PostBaseRoute.js';
import {planHouseWalk} from '../scene/HouseExitPath.js';
import {type ScriptTrace} from '../../../core/script/ScriptVM.js';
import type {MoviePlayback} from '../../../core/graphics/MoviePlayback.js';
import {ScriptVM} from '../../../core/script/ScriptVM.js';
import {buildBaseMoviePlan} from '../../../core/script/BaseMoviePlan.js';
import {probeOriginalLinearFootprint} from '../../../core/scene/OriginalEdgeFootprint.js';
import {CampaignEquipmentTutorial,EQUIPMENT_VERSION,EQUIPMENT_TUTORIAL_FLAG,previewRiceEquipment} from './CampaignEquipment.js';
import {CampaignDiscovery,discoveryAt,DISCOVERY_VERSION,BRUSH} from './CampaignDiscovery.js';
import {runCampaignRegion} from './CampaignRegionEvent.js';
import {CampaignConversation,nearbyCampaignNpcs,NPC_FLAGS,NPC_VERSION,type NearbyNpc} from './CampaignConversation.js';
import {EXPLORATION_AREA,WIDE_EXPLORATION_AREA,BASE_APPROACH_AREA,BASE_RETURN_AREA,BASE_EXIT_AREA,postBasePosition,postBasePortal,postBaseRegion,type CampaignArea,type CampaignScene,isCampaignScene,isCircleRoad,campaignPosition,campaignDirections,portalTarget,regionSupported,transferCampaignParty} from './CampaignExploration.js';
import type {SceneEntry} from '../../../core/scene/SceneCatalog.js';
import type {PathDirection} from '../../../core/scene/CinematicPath.js';
import type {SceneCatalog} from '../../../core/scene/SceneCatalog.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {SceneWorld,type SceneScriptSnapshot,type SceneCaption} from '../../../core/scene/SceneWorld.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {CinematicCameraState} from '../../../core/scene/CinematicCamera.js';
import type {RecruitedFollower} from '../../../core/scene/RecruitmentPreview.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {RiceBehaviorProgram} from '../scene/MapBehavior.js';
import type {ChapterScripts} from '../../../core/script/ChapterScripts.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import type {GrowthCatalog} from '../../../core/battle/GrowthCatalog.js';
import type {ItemCatalog} from '../../../core/item/ItemCatalog.js';
import {calculateEquipment} from '../../../core/item/ItemCatalog.js';
import {RiceBehaviorRehearsal} from '../scene/RiceBehaviorRehearsal.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {scriptFootprintAllowed} from '../../../core/scene/CinematicPath.js';
import {readSceneTriggers,enteredTriggers} from '../../../core/scene/SceneTriggers.js';

export const CAMPAIGN_SOURCE='continuous-campaign-v30';
export const CAMPAIGN_MIN_X=175,CAMPAIGN_MAX_X=204;
const heroEquipment=[6,6,6,6];
const allowedEdits:ReadonlyMap<number,readonly number[]>=new Map([
 [58358,[0,26,44,45,46,48,49,65,87]],[267546,[13]],[270052,[7]],[263728,[0,16]],[47538,[0,104]],[61322,[0]]
]);
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const requireValue=(ok:unknown,message:string)=>{if(!ok)throw new Error(message);};
const int=(n:number,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export interface CampaignResources{
 source:string;catalog:SceneCatalog;grid:TileGrid;animations:AnimationCatalog;
 /** Optional original map loader enables the V31 expansion. Older
  * V30 core consumers retain their previous narrow movement scope. */
 loadGrid?:(entry:SceneEntry)=>TileGrid;
 wideExploration?:true;
 baseApproach?:true;
 baseReturn?:true;
 baseExit?:true;
 plot247?:true;
 battleCatalog?:BattleCatalog;
 randomStream?:Uint8Array;
 /** Optional original local V0004 movie, required for training replay. */
 trainingMovie?:Uint8Array;
 npcInteraction?:true;
 discoveryInteraction?:true;
 equipmentInteraction?:true;
 development?:PdaDevelopmentCatalog;combination?:PdaCombinationCatalog;
 /** Original decoded WSK dimensions for reviewed pointer interaction. */
 frameSize?:(frame:AnimationFrame)=>{width:number;height:number};
 validateFrame:(frame:AnimationFrame)=>void;program:RiceBehaviorProgram;
 chapters:ReadonlyMap<number,ChapterScripts>;growth:GrowthCatalog;items:ItemCatalog;
}
interface StableFollowerPose{
 id:number;direction:number;relative:number;frame:AnimationFrame;
}
export interface CampaignCheckpoint{
 format:'OpenTunTown-checkpoint';version:3;source:string;stage:'after-battle-1';
 area?:CampaignArea;transfers?:number;npcVersion?:typeof NPC_VERSION;discoveryVersion?:typeof DISCOVERY_VERSION;equipmentVersion?:typeof EQUIPMENT_VERSION;
 sceneId:CampaignScene;player:{x:number;y:number;direction:number;animation:23};
 state:ScriptState;edits:ReturnType<SceneWorld['exportEdits']>;
 follower:RecruitedFollower;pose:StableFollowerPose;
 pda?:DevelopmentState;heroEquipment:number[];camera:CinematicCameraState;
 captions:SceneCaption[];walked:number;updates:number;
}
function idle(res:CampaignResources,direction:number){
 const initial:AnimationFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,footprintWidth:3,footprintHeight:1,tileOffsetX:0,tileOffsetY:0};
 const c=res.animations.begin(23,direction,initial,true).cursor;res.validateFrame(c.frame);return c;
}
function poseOf(c:AnimationCursor):StableFollowerPose{
 return {id:c.id,direction:c.direction,relative:(c.nextOffset-c.start)&65535,frame:{...c.frame}};
}
function gridOf(res:CampaignResources,id:CampaignScene){
 if(![262,205,201,511,481,479,477].includes(id))return res.grid;
 if(!res.loadGrid)throw new Error('Expanded campaign requires original map loader');
 const e=res.catalog.entry(id),g=res.loadGrid(e);
 if(id===481||id===479?(e.headerOffset!==(id===481?265310:264792)||e.headerByte14!==1||g.width!==80||g.height!==25):id===511?(e.headerOffset!==266174||e.headerByte14!==1||g.width!==56||g.height!==25):id===201||id===477?(e.headerOffset!==263728||e.headerByte14!==1||g.width!==120||g.height!==31):id===262?(e.headerOffset!==47538||e.headerByte14!==1||g.width!==362||g.height!==37):
   (e.headerOffset!==61322||e.headerByte14!==2||g.width!==40||g.height!==25||!(e.flags&0x8000)))
   throw new Error('Original expanded map signature mismatch');
 return g;
}
function cameraBase(c:CinematicCameraState){return c?.x===0&&c.y===0&&c.targetX===0&&c.targetY===0&&c.frame===79;}
/** The first-victory economy is closed: every allowed new item, coin
 * and creative point must balance against original production rows. */
function validateCampaignPda(c:CampaignCheckpoint,res:CampaignResources,base:boolean,discovery:boolean,equipped:boolean){
 const state=c.state,pda=c.pda,dev=res.development;
 requireValue(base&&dev&&pda&&state.flags.includes(52)&&state.flags.includes(53),'PDA requires original post-base development unlock');
 dev!.validate(pda!);
 requireValue(dev!.spent(pda!)<=3&&state.battle?.creativePoints===3-dev!.spent(pda!),'PDA creative point conservation mismatch');
 requireValue(!state.flags.includes(54)||dev!.unlocked(pda!).length>0,'Manufacturing tutorial without an unlocked product');
 requireValue(pda!.produced.every(r=>[0,1,2].includes(r))&&(!pda!.produced.length||state.flags.includes(54)),'Unsupported persistent production history');
 const rows=pda!.produced.map(r=>dev!.product(r));
 const count=(row:number)=>1+(pda!.repeats?.find(r=>r.row===row)?.count??0);
 const cost=rows.reduce((n,r)=>n+r.price+(count(r.row)-1)*(r.priceRaw&0x8000?0:r.price),0);
 requireValue(rows.every(r=>r.materials.length===0)&&state.money===520-cost,'PDA money conservation mismatch');
 requireValue(Array.isArray(c.heroEquipment)&&c.heroEquipment.length===4&&[6,151].includes(c.heroEquipment[0])&&[6,218].includes(c.heroEquipment[1])&&c.heroEquipment[2]===6&&c.heroEquipment[3]===6,'Unsupported developed hero equipment');
 const expected=new Map<number,number>(rows.map(r=>[r.id,count(r.row)]));
 for(const id of c.heroEquipment.filter(n=>n!==6)){
   const n=expected.get(id)??0;requireValue(n>0,'Unproduced equipment');expected.set(id,n-1);
 }
 if(discovery&&!equipped)expected.set(BRUSH.itemId,1);
 const bag=[...expected].filter(([,n])=>n>0).map(([id,count])=>({id,count})).sort((a,b)=>a.id-b.id);
 requireValue(equal(state.inventory.slice().sort((a,b)=>a.id-b.id),bag),'PDA inventory conservation mismatch');
}
function validateCheckpoint(c:CampaignCheckpoint,res:CampaignResources):{snapshot:SceneScriptSnapshot;state:ScriptState}{
 requireValue(c&&c.format==='OpenTunTown-checkpoint'&&c.version===3&&c.stage==='after-battle-1'&&isCampaignScene(c.sceneId),'Unsupported continuous campaign checkpoint');
 requireValue(res.source&&c.source===res.source,'Continuous campaign resource fingerprint mismatch');
 const exited=c.area===BASE_EXIT_AREA,base=c.area===BASE_RETURN_AREA||exited,approach=c.area===BASE_APPROACH_AREA||base,wide=c.area===WIDE_EXPLORATION_AREA||approach,expanded=c.area===EXPLORATION_AREA||wide,transfers=c.transfers??0;
 requireValue(c.sceneId!==201||approach,'John Road requires base approach scope');
 requireValue(exited?!!res.baseExit&&!!res.baseReturn&&[511,481,479,477,202].includes(c.sceneId):
   (c.sceneId===511)===base&&(!base||res.baseReturn)&&![481,479,477].includes(c.sceneId),'Base arrival requires completed base return scope');
 requireValue((c.area===undefined||expanded)&&(!expanded?c.transfers===undefined&&c.sceneId===202:!!res.loadGrid&&int(transfers,0,100000)&&
   (wide?!!res.wideExploration&&(approach?!!res.baseApproach&&(transfers===0?c.sceneId===202:[202,498,208,262,205,201,511,481,479,477].includes(c.sceneId)):transfers===0?c.sceneId===202:transfers%2?[262,205].includes(c.sceneId):[498,208].includes(c.sceneId)):
    transfers===0?c.sceneId===202:transfers%2?c.sceneId===262:c.sceneId===498)),'Unsupported campaign expansion scope');
 const {catalog}=res,grid=gridOf(res,c.sceneId),world=SceneWorld.fromEdits(catalog,c.edits),state=cloneScriptState(c.state),p=c.player;
 requireValue(res.grid.width===234&&res.grid.height===30&&res.grid.dataOffset===20&&catalog.entry(202).headerOffset===58358&&catalog.entry(498).headerOffset===58358&&catalog.entry(208).headerOffset===58358,'Original campaign map signature mismatch');
 requireValue(p&&(exited?postBasePosition(c.sceneId,p):base?p.x===11&&p.y===22&&p.direction===6:campaignPosition(c.sceneId,p,expanded,wide,approach))&&[0,2,4,6].includes(p.direction)&&p.animation===23,'Unsupported campaign position');
 requireValue(int(c.walked,0,100000)&&int(c.updates,0,150000000)&&(wide||c.updates>=c.walked)&&c.updates<=(wide?12000:1500)*c.walked,'Invalid campaign walk counters');
 requireValue(transfers<=c.walked&&(c.walked!==0||!expanded&&p.x===185&&p.y===26&&p.direction===6),'Invalid initial victory location');
 const npc=c.npcVersion===NPC_VERSION;
 requireValue(c.npcVersion===undefined||npc&&res.npcInteraction,'Unsupported campaign NPC extension');
 const discovery=c.discoveryVersion===DISCOVERY_VERSION;
 requireValue(c.discoveryVersion===undefined||discovery&&res.discoveryInteraction,'Unsupported campaign discovery extension');
 const equipment=c.equipmentVersion===EQUIPMENT_VERSION;
 requireValue(c.equipmentVersion===undefined||equipment&&res.equipmentInteraction&&discovery,'Unsupported campaign equipment extension');
 const equipped=equipment&&equal(c.follower?.profile?.equipment,[BRUSH.itemId,6,6,6]);
 requireValue(equipped||equal(c.follower?.profile?.equipment,heroEquipment),'Unsupported campaign follower equipment');
 requireValue(state.flags.includes(EQUIPMENT_TUTORIAL_FLAG)===equipment,'Inconsistent equipment tutorial state');
 requireValue(c.pda!==undefined|| (discovery?equal(state.inventory,equipped?[]:[{id:BRUSH.itemId,count:1}])&&res.items.definition(BRUSH.itemId).name===BRUSH.name:
   state.inventory.length===0),'Invalid campaign discovered inventory');
 if(c.pda!==undefined)validateCampaignPda(c,res,base,discovery,equipped);
 const expectedFlags=base?[42,50,52,141,154,157,158,309,310,311,504]:[50,141,154,309,310,311,525];
 requireValue(equal(state.flags.filter(n=>n!==1077&&n!==1078&&n!==EQUIPMENT_TUTORIAL_FLAG&&!(c.pda!==undefined&&[53,54].includes(n))&&!(approach&&n===727)&&!(npc&&(NPC_FLAGS as readonly number[]).includes(n))),expectedFlags)&&
   (!expanded||transfers===0?state.flags.includes(1078):true)&&equal(state.recordIds,[base?63:62])&&(c.pda!==undefined||state.money===520),
  'Campaign victory story/reward mismatch');
 requireValue(equal(state.variables,[base?8:150,...Array(14).fill(0)]),'Unsupported campaign variable state');
 if(base){
   const e=catalog.entry(c.sceneId),current=exited&&c.sceneId!==511?[...e.musicIds,...e.musicParameters]:[21,0,0,0,0,255,0,0,0,0];
   requireValue(equal(state.audio,{current,saved:[11,0,0,0,0,1,0,0,0,0]}),'Original base audio configuration mismatch');
 }
 const progress=state.battle;
 requireValue(progress?.source===CAMPAIGN_SOURCE&&equal(progress.completed,['202/1'])&&(c.pda!==undefined||progress.creativePoints===3)&&int(progress.rngCursor,4,8191),
   'Missing valid first-victory campaign progress');
 for(const s of progress!.slots){
   const id=s.slot===0?435:s.slot===4?1:0;
   requireValue(s.entityId===id&&s.active===!!id&&s.level===1&&s.experience===(id?2:0),'Campaign party identity/level mismatch');
   if(id){
     const row=res.growth.rows(id)?.[0];requireValue(row?.level===1&&row.experience===0,'Missing original growth row');
     requireValue(s.maxHp===row!.hp&&s.maxMp===row!.mp&&s.mp===row!.mp&&equal(s.base,[row!.attack,row!.defense,row!.rate]),'Campaign stats differ from original level-one data');
   }else requireValue(s.hp===1&&s.maxHp===1&&s.mp===0&&s.maxMp===0&&equal(s.base,[0,0,0]),'Campaign inactive slot mismatch');
 }
 requireValue(c.pda!==undefined||equal(c.heroEquipment,heroEquipment),'Unsupported campaign hero equipment');
 const f=c.follower,rice=progress!.slots[0];
 requireValue(f?.slot===0&&f.sourceIndex===26&&f.entityId===435&&f.type===17&&f.behavior===381&&f.animation===242&&int(f.delayWord,0,65535),'Invalid campaign follower identity/behavior');
 const profile=f.profile,calc=calculateEquipment(res.items,rice.base,profile.equipment);
 requireValue(profile&&profile.entityId===435&&profile.level===rice.level&&profile.experience===rice.experience&&profile.hp===rice.hp&&profile.maxHp===rice.maxHp&&
   profile.mp===rice.mp&&profile.maxMp===rice.maxMp&&equal(profile.base,rice.base)&&
   equal(profile.calculated,calc.stats)&&profile.actionId===calc.actionId&&profile.effectMask===calc.effectMask&&profile.field6D871===202&&profile.field6D8AD===2,
   'Campaign follower numeric profile mismatch');
 requireValue(Array.isArray(f.skillSlots)&&f.skillSlots.length===10&&f.skillSlots.every(n=>n===0||n===6),'Unsupported campaign skill slots');
 const expectedHeaders=[58358,267546,270052,263728,...(base?[266174]:[]),...(exited&&c.sceneId!==511?[265310,...(c.sceneId===481?[]:[264792])]:[]),...(wide?
   [47538,61322].filter(h=>world.changedHeaders.includes(h)):(transfers?[47538]:[]))];
 requireValue(!wide||(!transfers?expectedHeaders.length===4:approach?expectedHeaders.length>=4:expectedHeaders.length>=5)&&
   (c.sceneId!==262||expectedHeaders.includes(47538))&&(c.sceneId!==205&&c.sceneId!==208||expectedHeaders.includes(61322)),
   'Missing expanded campaign map edit');
 if(exited)requireValue((c.sceneId===511||expectedHeaders.includes(265310))&&
   (![479,477,202].includes(c.sceneId)||expectedHeaders.includes(264792)),'Missing actual post-base map edit');
 requireValue(world.changedHeaders.length===expectedHeaders.length&&world.changedHeaders.every(h=>expectedHeaders.includes(h)),'Unexpected campaign map edit scope');
 for(const edit of world.exportEdits()){
   const original=catalog.entryForHeader(edit.header).entities,allowed=([265310,264792].includes(edit.header)&&exited||edit.header===266174&&base)?[0]:edit.header===263728?(approach?[0]:[16]):allowedEdits.get(edit.header)!;
   edit.records.forEach((r,i)=>{
     if(r.field00!==original.records[i].field00&&!([58358,47538,61322,...(approach?[263728]:[]),...(base?[266174]:[]),...(exited?[265310,264792]:[])].includes(edit.header)&&i===0&&r.field00===435))
       throw new Error('Campaign changed original actor identity');
     if(base&&((edit.header===263728&&[6000,6001,6002,6003].includes(r.field00))||
       (edit.header===58358&&[6000,6001,6002,6004,6007].includes(r.field00)))){
       const ordinary={...original.records[i],field08:22};
       const follow=exited&&edit.header===58358&&r.field00===6007&&equal(r,{...ordinary,field12:445,field11:2,field20:0});
       requireValue((equal(r,ordinary)||follow)&&edit.prefixValues[i]===original.prefixValues[i],'Original base road activation mismatch');return;
     }
     if(base&&edit.header===266174&&[11,12,17].includes(i)){
       const changes=i===11?{field02:8192,signed04:-55,signed05:-8,field08:0,field10:4,field11:3,field12:445}:
         i===12?{field02:3,signed05:-16,field10:4,field11:3}:{field02:32771,signed04:-53,signed05:-9,field16:1191};
       requireValue(equal(r,{...original.records[i],...changes})&&edit.prefixValues[i]===(i===11?18652:i===12?18124:18120),'Original base actor completion mismatch');return;
     }
     if(approach&&edit.header===263728&&i===16&&[3,5].includes(r.field08)&&
       equal(r,{...original.records[i],field02:8192,signed04:-70,signed05:-24,field08:r.field08})&&edit.prefixValues[i]===original.prefixValues[i])return;
     if(approach&&edit.header===58358&&i===57&&[3,5].includes(r.field08)&&
       equal(r,{...original.records[i],field08:r.field08})&&edit.prefixValues[i]===original.prefixValues[i])return;
     if(discovery&&edit.header===BRUSH.header&&i===BRUSH.slot&&
       equal(r,{...original.records[i],field08:3})&&edit.prefixValues[i]===original.prefixValues[i])return;
     if(npc&&edit.header===61322&&i===7&&r.field14===228&&
       equal(r,{...original.records[i],field14:228})&&edit.prefixValues[i]===original.prefixValues[i])return;
     if(!allowed.includes(i)&&(!equal(r,original.records[i])||edit.prefixValues[i]!==original.prefixValues[i]))
       throw new Error('Unexpected campaign actor edit');
   });
 }
 requireValue(!npc||(!state.flags.includes(843)||state.flags.includes(842))&&
   (![841,842,843].some(n=>state.flags.includes(n))||expectedHeaders.includes(61322))&&
   (!state.flags.includes(842)||world.entry(205).entities.records[7].field14===228),'Inconsistent NPC story state');
 requireValue(world.entry(202).entities.records[BRUSH.slot].field08===(discovery?3:7),
   'Discovery actor and inventory disagree');
 const street=world.entry(202),e=world.entry(c.sceneId),r=e.entities.records[0],q=c.pose,hidden=!!(e.flags&0x8000);
 if(base){
   const b=world.entry(511).entities.records;
   requireValue(b[11].field08===0&&b[11].field12===445&&b[12].field08===3&&b[17].field08===3,'Missing original base actor state');
   if(!exited)requireValue(q.direction===6&&cameraBase(c.camera),'Unsupported base arrival camera/pose');
 }
 for(const id of [202,262,205,201,511,481,479]){
   const inactive=world.entry(id);
   if(inactive.headerOffset===e.headerOffset)continue;
   const original=catalog.entryForHeader(inactive.headerOffset).entities;
   requireValue(equal(inactive.entities.records[0],original.records[0])&&inactive.entities.prefixValues[0]===original.prefixValues[0],
     'Inactive scene retained a duplicate party actor');
 }
 requireValue(e.entities.prefixValues[0]===f.positionOffset&&r.field00===435&&r.field08===(hidden?3:17)&&r.field12===381&&r.field16===242&&
   r.field11===(f.delayWord&255)&&e.entities.records.slice(1,4).every(a=>a.field00===0&&a.field08===3)&&
   street.entities.records[26].field00===435&&street.entities.records[26].field08===3&&street.entities.records[48].field00===465&&street.entities.records[49].field00===466&&
   street.entities.records[48].field08===3&&street.entities.records[49].field08===3,'Campaign world and roster disagree');
 const xy=offsetToTile(grid,f.positionOffset);
 requireValue(exited?Math.abs(xy.x-p.x)<=24&&Math.abs(xy.y-p.y)<=6:base?f.positionOffset===18832&&xy.x===10&&xy.y===23:hidden?wide&&c.sceneId===205&&f.positionOffset===e.spawnOffset:
   xy.y===p.y&&xy.x===([262,201].includes(c.sceneId)&&p.x<4?p.x:p.x-(c.walked===0?5:4)),'Invalid stable follower position');
 requireValue(f.delayWord===(base&&!exited||hidden||c.walked===0?3:257),'Invalid stable follower delay');
 requireValue(q&&(q.id===242||exited&&q.id===254)&&(hidden?q.direction===e.direction:(wide?[0,2,4,6]:[4,6]).includes(q.direction))&&q.direction===r.field10&&int(q.relative,1,65535)&&q.frame&&(q.id===242?q.frame.spriteId===435:exited&&q.id===254&&[674,678].includes(q.frame.spriteId))&&
   q.frame.frameWord===r.field02&&q.frame.frameIndex===(r.field02&1023)&&q.frame.flipX===!!(r.field02&32768)&&q.frame.offsetX===r.signed05&&q.frame.offsetY===r.signed04&&
   q.frame.footprintWidth===(r.field06>>>8)&&q.frame.footprintHeight===(r.field06&255)&&!q.frame.tileOffsetX&&!q.frame.tileOffsetY,'Campaign pose and actor disagree');
 const cursor=res.animations.restoreSaved(q.id,q.direction,q.direction,q.relative,q.frame);
 requireValue(cursor.flags===0&&cursor.frame.footprintWidth===4&&cursor.frame.footprintHeight===1,'Unsupported follower pose');
 res.validateFrame(cursor.frame);
 const occ=markInitialOccupancy(grid,e),lead=idle(res,p.direction);
 requireValue(probeFootprint(occ,p.x,p.y,lead.frame.footprintWidth,lead.frame.footprintHeight).allowed&&
   (hidden||scriptFootprintAllowed(occ,f.positionOffset,cursor.frame.footprintWidth,cursor.frame.footprintHeight)),'Campaign actor is on a blocked tile');
 const camera=c.camera;
 requireValue(camera&&int(camera.x,0,grid.width-40)&&int(camera.y,0,grid.height-25)&&int(camera.targetX,0,grid.width-40)&&
   int(camera.targetY,0,grid.height-25)&&int(camera.frame,0,1000000),'Invalid campaign camera');
 const allowedCaptions:SceneCaption[]=base&&[511,481,479].includes(c.sceneId)?[]:c.sceneId===262?(wide?[{target:104,entityId:315,dx:52,dy:12,text:'不是約翰的路'}]:[]):
   c.sceneId===205?[]:c.sceneId===201||c.sceneId===477?(approach?[{target:16,entityId:315,dx:56,dy:14,text:'不是約翰的路'}]:[]):
     [{target:87,entityId:314,dx:0,dy:-18,text:'圓圈路'},...(approach?[{target:57,entityId:316,dx:-70,dy:18,text:'約翰的路'}]:[])];
 requireValue(Array.isArray(c.captions)&&c.captions.length<=1&&c.captions.every(v=>allowedCaptions.some(a=>equal(v,a))),'Unsupported campaign caption');
 return {state,snapshot:{world,entryId:c.sceneId,transitionCount:0,playerAnimation:23,playerDirection:p.direction,previewPlayerTile:{x:p.x,y:p.y},
  preludePhase:'campaign',recruitedFollower:structuredClone(f),cinematicCamera:{...camera},explicitFrames:[{target:'player',cursor:lead},{target:0,cursor}],
  animationDelays:[{target:0,word:f.delayWord}],cinematicPaths:[],captions:structuredClone(c.captions),sounds:[],audioCues:[]}};
}
/** A dedicated committed Web campaign. It does not modify original assets,
 * does not borrow a DOS save, and does not enter the V1/V2 laboratory.
 * All adjacent movement transactions finish a stable original MAPW381
 * loop; save boundaries intentionally contain no active path. */
export class ContinuousCampaign{
 private checkpoint:CampaignCheckpoint;
 private snapshot:SceneScriptSnapshot;
 private scriptState:ScriptState;
 private last:number[]=[];
 private baseReturnVM?:ScriptVM;
 private plot247VM?:ScriptVM;
 private plot247Defeat?:ReturnType<typeof planOrdinaryDefeat>;
 private plot247Settlement?:BattleSettlement;
 private plot247BattleEntry?:SceneScriptSnapshot;
 private postTwo?:PostBattleTwoCampaign;
 get postBattleTwo(){return this.postTwo;}
 get exportCheckpoint():CampaignCheckpoint|PostBattleTwoCheckpoint{return this.postTwo?.saved??this.saved;}
 commitBattleTwoVictory(){
   const proof=this.battleTwoVictoryCheckpoint,end=this.victoryStoryVM?.event;
   if(!proof||end?.kind!=='end'||!this.victoryReport||!this.victoryStoryVM?.sceneSnapshot)
     throw new Error('Complete replay-verified original second victory first');
   const next=new PostBattleTwoCampaign(proof,this.victoryReport,end.state,this.victoryStoryVM.sceneSnapshot,this.res);
   this.cancelConversation();this.postTwo=next;
 }
 static restorePostBattleTwo(text:string,res:CampaignResources){
   if(text.length>12*1024*1024)throw new Error('V4 checkpoint too large');
   const raw=JSON.parse(text) as PostBattleTwoCheckpoint;
   if(!raw||raw.format!=='OpenTunTown-checkpoint'||raw.version!==4||raw.stage!=='after-battle-2'||raw.source!==res.source||
     !Array.isArray(raw.operations)||raw.operations.length>V4_OPERATION_LIMIT)throw new Error('Invalid V4 checkpoint');
   const run=ContinuousCampaign.restoreBattleTwoVictory(JSON.stringify(raw.victory),res);run.commitBattleTwoVictory();
   for(const op of raw.operations)run.postTwo!.replay(op);
   return run;
 }
 private victoryCommands?:NonNullable<BattleSettlement['replayCommands']>;
 get battleTwoVictoryCheckpoint():BattleTwoVictoryCheckpoint|undefined{
   if(this.retryVM||!this.victoryStoryVM||this.victoryStoryVM.event?.kind!=='end'||
      this.victoryStoryVM.trace.at(-1)?.offset!==0x4f8f||!this.victoryCommands)return undefined;
   return {format:'OpenTunTown-battle2-victory',version:1,baseline:this.saved,battle:structuredClone(this.victoryCommands)};
 }
 static restoreBattleTwoVictory(text:string,res:CampaignResources){
   if(text.length>12*1024*1024||!res.randomStream||!res.battleCatalog)throw new Error('Victory journal requires matching original battle/random resources');
   const raw=JSON.parse(text) as BattleTwoVictoryCheckpoint;
   if(!raw||raw.format!=='OpenTunTown-battle2-victory'||raw.version!==1)throw new Error('Invalid victory journal format');
   const run=ContinuousCampaign.restore(JSON.stringify(raw.baseline),res);
   let ev:VMEvent=run.beginPlot247();
   for(let i=0;i<400&&(ev.kind==='dialogue'||ev.kind==='wait');i++)ev=run.advanceConversation();
   if(ev.kind!=='battle'||!run.plot247BattleParty)throw new Error('Victory journal original battle request missing');
   const result=replayBattleTwoCommands(raw.battle,res.battleCatalog,run.conversationSnapshot.world.entry(202),
     run.plot247BattleParty,res.randomStream,res.items,2);
   ev=run.resumePlot247Battle(ev,result);
   if(ev.kind!=='stopped'||!run.battleTwoVictoryReady)throw new Error('Victory journal original 48 boundary missing');
   ev=run.beginBattleTwoVictoryAftermath();
   for(let i=0;i<300&&(ev.kind==='dialogue'||ev.kind==='wait');i++)ev=run.advanceConversation();
   if(ev.kind!=='end'||!run.battleTwoVictoryCheckpoint)throw new Error('Victory journal original terminator missing');
   return run;
 }
 private victoryReport?:BattleTwoVictory;
 private victoryPreparedVM?:ScriptVM;
 private victoryStoryVM?:ScriptVM;
 get battleTwoVictoryReport(){return this.victoryReport?structuredClone(this.victoryReport):undefined;}
 get battleTwoVictoryForecast(){
   if(!this.plot247VM||!this.res.battleCatalog)return undefined;
   const state=this.retryVM?this.recoverySession!.retryState():this.state;
   return forecastBattleTwoVictory(state,this.res.battleCatalog,this.res.items);
 }
 get battleTwoVictoryReady(){return !!this.victoryPreparedVM&&!this.victoryStoryVM;}
 get battleTwoVictoryActive(){return !!this.victoryStoryVM;}
 private prepareBattleTwoVictory(vm:ScriptVM,result:BattleSettlement){
   if(!this.res.battleCatalog||!this.res.randomStream||!result.replayCommands||!this.plot247BattleParty)
     throw new Error('Battle2 victory requires replayable actual original-AI commands');
   const state=vm.snapshot,scene=vm.sceneSnapshot!,seed=this.plot247BattleParty;
   const actual=replayBattleTwoCommands(result.replayCommands,this.res.battleCatalog,scene.world.entry(202),
     seed,this.res.randomStream,this.res.items,2);
   if(!equal(actual,result))throw new Error('Battle2 victory settlement differs from command replay');
   const ids=seed.equipmentSlots.map(e=>e.equipment),skills=[scene.recruitedFollower!.skillSlots,[],[],[],Array<number>(31).fill(0)];
   const report=projectBattleTwoVictory(state,actual,this.res.battleCatalog,this.res.items,ids,skills);
   const story=beginBattleTwoVictoryStory(this.res.chapters,state,scene,report,this.res.battleCatalog,this.res);
   return {report,story};
 }
 beginBattleTwoVictoryAftermath(){
   const original=this.retryVM??this.plot247VM;
   if(!this.battleTwoVictoryReady||original?.event?.kind!=='stopped'||
     original.trace.at(-1)?.offset!==0x4c69)throw new Error('Reach actual replay-verified 48 victory boundary first');
   const vm=this.victoryPreparedVM!,event=vm.run();
   this.victoryStoryVM=vm;return event;
 }
 private recoverySession?:DefeatRecoverySession;
 private recoveryWalk?:SceneScriptSnapshot;
 private retryVM?:ScriptVM;
 private recoveryWalked=0;
 private recoveryOperations:RecoveryOperation[]=[];
 private checkRecoveryJournalBudget(){if(this.recoveryOperations.length>=256)throw new Error('Recovery branch journal is full');}
 get recoveryBranchCheckpoint():RecoveryBranchCheckpoint|undefined{
   if(!this.recoverySession||this.retryVM||!this.recoverySession.snapshot.flags.includes(507)||!this.plot247Settlement?.replayCommands||
     !this.res.randomStream||!this.res.battleCatalog)return undefined;
   return {format:'OpenTunTown-recovery-branch',version:1,baseline:this.saved,
     battle:structuredClone(this.plot247Settlement.replayCommands),operations:structuredClone(this.recoveryOperations)};
 }
 static restoreRecoveryBranch(text:string,res:CampaignResources){
   if(text.length>12*1024*1024||!res.randomStream||!res.battleCatalog)throw new Error('Recovery branch requires matching original battle/random resources');
   const raw=JSON.parse(text) as RecoveryBranchCheckpoint;
   if(!raw||raw.format!=='OpenTunTown-recovery-branch'||raw.version!==1||
     !Array.isArray(raw.operations)||raw.operations.length<1||raw.operations.length>256)
     throw new Error('Invalid recovery branch checkpoint');
   const run=ContinuousCampaign.restore(JSON.stringify(raw.baseline),res);
   let ev:VMEvent=run.beginPlot247();
   for(let i=0;i<400&&(ev.kind==='dialogue'||ev.kind==='wait');i++)ev=run.advanceConversation();
   if(ev.kind!=='battle'||!run.plot247BattleParty)throw new Error('Recovery branch original battle request missing');
   const settlement=replayDefeatBattle(raw.battle,res.battleCatalog,run.conversationSnapshot.world.entry(202),run.plot247BattleParty,res.randomStream,res.items);
   ev=run.resumePlot247Battle(ev,settlement);
   for(let i=0;i<100&&(ev.kind==='dialogue'||ev.kind==='wait');i++)ev=run.advanceConversation();
   if(ev.kind!=='stopped')throw new Error('Recovery branch original 25 boundary missing');
   run.beginDefeatRecovery();
   for(const op of raw.operations){
     if(!op||typeof op!=='object')throw new Error('Invalid recovery operation');
     switch(op.kind){
       case 'suffix':run.finishDefeatRecoverySuffix();break;
       case 'clock':run.startDefeatClock(op.clock,op.label,op.captured);break;
       case 'pulse':run.stepDefeatClock();break;
       case 'hour':run.forceDefeatHourLoop();break;
       case 'reset':run.resetDefeatClock();break;
       case 'move':if(run.moveDefeatRecovery(op.direction).trigger)throw new Error('Recovery checkpoint crosses retry battle boundary');break;
       default:throw new Error('Unknown recovery operation');
     }
   }
   if(!run.recoveryBranchCheckpoint)throw new Error('Recovery checkpoint is not at a stable branch boundary');
   return run;
 }
 get recoveryRetryActive(){return !!this.retryVM;}
 get recoveryWalkCount(){return this.recoveryWalked;}
 get recoveryCanWalk(){
   const d=this.recoverySession?.snapshot;
   return !!d&&!this.retryVM&&!!d.clock&&d.flags.includes(507)&&d.slots.filter(s=>s.active).every(s=>s.hp>0);
 }
 get defeatRetryRoute(){
   if(!this.recoveryCanWalk)return [];
   return recoveryRetryRoute(this.defeatRecoveryScene.snapshot,this.res.grid);
 }
 moveDefeatRecovery(direction:PathDirection){
   this.requireRecoveryBoundary();this.checkRecoveryJournalBudget();
   if(!this.recoveryCanWalk||this.recoveryWalked>=256)throw new Error('Recover both members first or finish the current retry');
   const session=this.recoverySession!,state=session.retryState();
   const r=walkDefeatRecovery(this.defeatRecoveryScene.snapshot,state,direction,this.res);
   // Stage and verify the original retry request before writing the new position.
   const vm=r.trigger?beginDefeatRetry(this.res.chapters,state,r.snapshot,this.res):undefined;
   if(vm)postBaseBattleParty(state.battle!,vm.sceneSnapshot!,this.checkpoint.heroEquipment,this.res.items,!!this.checkpoint.pda,true);
   this.recoveryWalk=r.snapshot;this.recoveryWalked++;this.retryVM=vm;this.recoveryOperations.push({kind:'move',direction});
   return {trigger:r.trigger,position:r.snapshot.previewPlayerTile!,ticks:r.ticks};
 }
 get defeatRecoveryDraft(){return this.recoverySession?.snapshot;}
 private requireRecoveryBoundary(){
   const vm=this.plot247VM,trace=vm?.trace.at(-1);
   if(this.retryVM||!vm||vm.event?.kind!=='stopped'||!this.plot247Defeat?.retreatReplay||!this.plot247Settlement||!this.plot247BattleEntry||
      trace?.chapter!==2||trace.offset!==0x4faf||trace.opcode!==0x25)throw new Error('Reach original battle2 defeat restoration boundary first');
   return vm;
 }
 beginDefeatRecovery(){
   const vm=this.requireRecoveryBoundary();
   if(this.recoverySession)throw new Error('Defeat recovery draft already active');
   if(this.checkpoint.pda&&this.plot247Settlement!.inventoryAfter===undefined)
     throw new Error('Missing actual carried inventory from equipped battle result');
   const ids=[this.checkpoint.follower.profile.equipment,[6,6,6,6],[6,6,6,6],[6,6,6,6],this.checkpoint.heroEquipment];
   const draft=new DefeatRecoverySession(vm.snapshot,this.plot247Settlement!,this.plot247Defeat!,this.res.items,ids,this.res.chapters);
   // Check the candidate scene before exposing any new draft.
   const scene=buildDefeatRecoveryScene(this.plot247BattleEntry!,this.sceneSnapshot,draft.snapshot,this.res.grid,this.res.animations,this.res.validateFrame);
   this.recoverySession=draft;
   return {draft:draft.snapshot,scene:scene.report};
 }
 get defeatRecoveryScene(){
   this.requireRecoveryBoundary();
   if(!this.recoverySession)throw new Error('Start the recovery draft first');
   const initial=buildDefeatRecoveryScene(this.plot247BattleEntry!,this.sceneSnapshot,this.recoverySession.snapshot,this.res.grid,this.res.animations,this.res.validateFrame);
   if(!this.recoveryWalk)return initial;
   const s={...structuredClone({...this.recoveryWalk,world:undefined}),world:this.recoveryWalk.world.fork()};
   const f=s.recruitedFollower!,rice=this.recoverySession.snapshot.slots[0];f.profile.hp=rice.hp;f.profile.mp=rice.mp;
   return {...initial,snapshot:s};

 }
 finishDefeatRecoverySuffix(){this.requireRecoveryBoundary();if(!this.recoverySession)throw new Error('No recovery draft');this.checkRecoveryJournalBudget();const d=this.recoverySession.finishSuffix();this.recoveryOperations.push({kind:'suffix'});return d;}
 startDefeatClock(clock:WorldRecoveryClock,label:string,captured:number){
   this.requireRecoveryBoundary();if(!this.recoverySession)throw new Error('No recovery draft');
   this.checkRecoveryJournalBudget();const d=this.recoverySession.startClockExperiment(clock,label,captured);this.recoveryOperations.push({kind:'clock',clock:{...clock},label,captured});return d;
 }
 stepDefeatClock(){this.requireRecoveryBoundary();if(!this.recoverySession)throw new Error('No recovery draft');this.checkRecoveryJournalBudget();const d=this.recoverySession.stepClock();this.recoveryOperations.push({kind:'pulse'});return d;}
 forceDefeatHourLoop(){this.requireRecoveryBoundary();if(!this.recoverySession)throw new Error('No recovery draft');this.checkRecoveryJournalBudget();const d=this.recoverySession.forceHourLoop();this.recoveryOperations.push({kind:'hour'});return d;}
 resetDefeatClock(){this.requireRecoveryBoundary();if(this.recoveryWalked)throw new Error('Cannot reset the health seed after recovery walking');if(!this.recoverySession)throw new Error('No recovery draft');this.checkRecoveryJournalBudget();const d=this.recoverySession.resetClock();this.recoveryOperations.push({kind:'reset'});return d;}

 get plot247DefeatReport(){return this.plot247Defeat?structuredClone(this.plot247Defeat):undefined;}
 /** Independent suffix rehearsal, never resumes the original 25 stop or changes the checkpoint. */
 rehearsePlot247DefeatSuffix(){
   const vm=this.plot247VM,trace=vm?.trace.at(-1);
   if(!vm||vm.event?.kind!=='stopped'||!this.plot247Defeat?.retreatReplay||
      trace?.chapter!==2||trace.offset!==0x4faf||trace.opcode!==0x25)
     throw new Error('Reach original battle2 defeat restoration boundary first');
   return rehearseDefeatSuffix(this.res.chapters,vm.snapshot);
 }
 private baseWalkTicks=0;
 private dialogue?:CampaignConversation|CampaignDiscovery|CampaignEquipmentTutorial|CampaignPdaTutorial;
 private npcTrace:CampaignConversation['trace']=[];
 private npcNote='';
 private constructor(c:CampaignCheckpoint,private readonly res:CampaignResources){
   const checked=validateCheckpoint(c,res);
   this.snapshot=checked.snapshot;this.scriptState=checked.state;
   this.checkpoint=this.encode(c.walked,c.updates,c.area,c.transfers,c.npcVersion,c.discoveryVersion,c.equipmentVersion,c);
 }
 static fromVictory(snapshot:SceneScriptSnapshot,state:ScriptState,res:CampaignResources){
   const f=snapshot.recruitedFollower,p=snapshot.previewPlayerTile,c=snapshot.explicitFrames?.find(e=>e.target===0)?.cursor;
   if(snapshot.preludePhase!=='continuous-battle'||snapshot.entryId!==202||snapshot.world.catalog!==res.catalog||
     !f||!p||!c||!snapshot.cinematicCamera||snapshot.cinematicPaths?.length||state.battle?.source!=='continuous-recruitment-v29'||
     state.battle.completed[0]!=='202/1')throw new Error('Only the actual finished continuous victory can start a campaign');
   const next=cloneScriptState({...state,battle:{...state.battle,source:CAMPAIGN_SOURCE}});
   return new ContinuousCampaign({format:'OpenTunTown-checkpoint',version:3,source:res.source,stage:'after-battle-1',sceneId:202,
     player:{...p,direction:snapshot.playerDirection!,animation:23},state:next,edits:snapshot.world.exportEdits(),
     follower:f,pose:poseOf(c),heroEquipment:heroEquipment.slice(),camera:snapshot.cinematicCamera,captions:[],walked:0,updates:0},res);
 }
 static restore(text:string,res:CampaignResources){
   if(text.length>12*1024*1024)throw new Error('Campaign checkpoint too large');
   return new ContinuousCampaign(JSON.parse(text) as CampaignCheckpoint,res);
 }
 private encode(walked:number,updates:number,area?:CampaignArea,transfers?:number,npcVersion?:typeof NPC_VERSION,discoveryVersion?:typeof DISCOVERY_VERSION,equipmentVersion?:typeof EQUIPMENT_VERSION,extensions?:Pick<CampaignCheckpoint,'pda'|'heroEquipment'>):CampaignCheckpoint{
   const s=this.snapshot,ext=extensions??this.checkpoint;
   return {format:'OpenTunTown-checkpoint',version:3,source:this.res.source,stage:'after-battle-1',...(area?{area,transfers:transfers??0}:{}),...(npcVersion?{npcVersion}:{}),...(discoveryVersion?{discoveryVersion}:{}),...(equipmentVersion?{equipmentVersion}:{}),sceneId:s.entryId as CampaignScene,
    player:{...s.previewPlayerTile!,direction:s.playerDirection!,animation:23},state:cloneScriptState(this.scriptState),edits:s.world.exportEdits(),
    follower:structuredClone(s.recruitedFollower!),pose:poseOf(s.explicitFrames!.find(f=>f.target===0)!.cursor),
    ...(ext?.pda?{pda:structuredClone(ext.pda)}:{}),heroEquipment:(ext?.heroEquipment??heroEquipment).slice(),camera:{...s.cinematicCamera!},captions:structuredClone(s.captions??[]),walked,updates};
 }
 get state(){return this.postTwo?.state??cloneScriptState(this.scriptState);}
 get sceneSnapshot(){if(this.postTwo)return this.postTwo.snapshot;return {...structuredClone({...this.snapshot,world:undefined}),world:this.snapshot.world.fork()};}
 get saved(){return structuredClone(this.checkpoint);}
 get status(){if(this.postTwo){const q=this.postTwo.status;return {sceneId:q.sceneId,expanded:true,wide:true,baseReturned:true,baseExit:true,baseApproach:true,hiddenFollower:false,transfers:q.transfers,player:q.player,walked:q.walked,updates:q.updates,lastScripts:[],followerOffset:q.followerOffset};}return {sceneId:this.checkpoint.sceneId,expanded:!!this.checkpoint.area,wide:this.checkpoint.area===WIDE_EXPLORATION_AREA||this.checkpoint.area===BASE_APPROACH_AREA||this.checkpoint.area===BASE_RETURN_AREA||this.checkpoint.area===BASE_EXIT_AREA,baseReturned:this.checkpoint.area===BASE_RETURN_AREA||this.checkpoint.area===BASE_EXIT_AREA,baseExit:this.checkpoint.area===BASE_EXIT_AREA,baseApproach:this.checkpoint.area===BASE_APPROACH_AREA,hiddenFollower:!!(this.snapshot.world.entry(this.checkpoint.sceneId).flags&0x8000),transfers:this.checkpoint.transfers??0,player:{...this.checkpoint.player},walked:this.checkpoint.walked,updates:this.checkpoint.updates,lastScripts:this.last.slice(),followerOffset:this.checkpoint.follower.positionOffset};}
 get nearbyNpcs():NearbyNpc[]{
   if(this.postTwo||!this.res.npcInteraction)return [];
   return nearbyCampaignNpcs(this.snapshot.world.entry(this.snapshot.entryId),gridOf(this.res,this.checkpoint.sceneId),this.checkpoint.player);
 }
 get currentDiscovery(){
   if(this.postTwo)return undefined;
   if(!this.res.discoveryInteraction)return undefined;
   return discoveryAt(this.snapshot.world.entry(this.snapshot.entryId),gridOf(this.res,this.checkpoint.sceneId),this.checkpoint.player);
 }
 beginDiscovery(){
   if(this.conversationActive)throw new Error('Finish or cancel the current event');
   const target=this.currentDiscovery;
   if(!target)throw new Error('No supported discovery at the current tile');
   this.npcNote='';this.npcTrace=[];
   this.dialogue=new CampaignDiscovery(this.sceneSnapshot,this.state,target,gridOf(this.res,this.checkpoint.sceneId),this.res);
   return this.advanceConversation();
 }
 get equipmentAvailable(){return !this.postTwo&&!!this.res.equipmentInteraction&&this.checkpoint.discoveryVersion===DISCOVERY_VERSION;}
 get equipmentTutorialDone(){return this.checkpoint.equipmentVersion===EQUIPMENT_VERSION;}
 beginEquipmentTutorial(){
   if(this.conversationActive)throw new Error('Finish or cancel the current event');
   if(!this.equipmentAvailable||this.equipmentTutorialDone)throw new Error('Equipment tutorial not available');
   this.npcNote='';this.npcTrace=[];
   this.dialogue=new CampaignEquipmentTutorial(this.sceneSnapshot,this.state,gridOf(this.res,this.checkpoint.sceneId),this.res);
   return this.advanceConversation();
 }
 previewEquipment(slot:number,id:number){
   if(this.conversationActive||!this.equipmentAvailable||!this.equipmentTutorialDone)throw new Error('Finish original equipment tutorial before selecting equipment');
   return previewRiceEquipment(this.res.items,this.state,this.checkpoint.follower.profile,slot,id);
 }
 setEquipment(slot:number,id:number){
   const result=this.previewEquipment(slot,id);
   if(!result.changed)throw new Error('Equipment is unchanged');
   const candidate:CampaignCheckpoint={...this.saved,state:{...this.state,inventory:result.inventory},
     follower:{...this.checkpoint.follower,profile:result.profile}};
   const checked=validateCheckpoint(candidate,this.res);
   this.snapshot=checked.snapshot;this.scriptState=checked.state;
   this.checkpoint=this.encode(candidate.walked,candidate.updates,candidate.area,candidate.transfers,candidate.npcVersion,candidate.discoveryVersion,candidate.equipmentVersion,candidate);
   this.npcTrace=[];this.npcNote=id===6?'已卸下鐵刷子，返回物品栏。':'大米装备鐵刷子，已按原版属性公式更新。';
   return result;
 }
 get pdaAvailable(){return !this.postTwo&&!!this.res.development&&this.state.flags.includes(52);}
 get pdaOverview(){
   if(!this.pdaAvailable)return undefined;
   const dev=this.res.development!,pda=this.checkpoint.pda??newDevelopment();
   return {state:structuredClone(pda),thresholds:dev.thresholds(),products:dev.unlocked(pda),
     allProducts:dev.products(),creativePoints:this.state.battle!.creativePoints,heroEquipment:this.checkpoint.heroEquipment.slice(),
     tutorial:this.state.flags.includes(53),manufacturingTutorial:this.state.flags.includes(54),
     heroStats:calculateEquipment(this.res.items,this.state.battle!.slots[4].base,this.checkpoint.heroEquipment),
     recipes:this.res.combination?.recipes()??[]};
 }
 beginPdaTutorial(flag:53|54){
   if(this.conversationActive||!this.pdaAvailable||this.state.flags.includes(flag)||
      (flag===54&&(!this.checkpoint.pda||!this.res.development!.unlocked(this.checkpoint.pda).length)))throw new Error('Original PDA tutorial is not available');
   this.dialogue=new CampaignPdaTutorial(this.sceneSnapshot,this.state,gridOf(this.res,this.checkpoint.sceneId),this.res,flag);
   return this.advanceConversation();
 }
 private commitPda(candidate:CampaignCheckpoint,note:string){
   const checked=validateCheckpoint(candidate,this.res);
   this.snapshot=checked.snapshot;this.scriptState=checked.state;
   this.checkpoint=this.encode(candidate.walked,candidate.updates,candidate.area,candidate.transfers,candidate.npcVersion,candidate.discoveryVersion,candidate.equipmentVersion,candidate);
   this.npcTrace=[];this.npcNote=note;
 }
 allocatePda(group:number,amount=1){
   if(this.conversationActive||!this.pdaAvailable||!this.checkpoint.pda)throw new Error('Finish original development tutorial first');
   const c=this.saved,a=this.res.development!.allocate(c.pda!,c.state.battle!.creativePoints,group,amount);
   c.pda=a.development;c.state.battle!.creativePoints=a.creativePoints;
   this.commitPda(c,'已确认原版创意点分配');
 }
 manufacturePda(row:number,quantity=1){
   if(this.conversationActive||!this.pdaAvailable||!this.checkpoint.pda||!this.state.flags.includes(54)||![0,1,2].includes(row))
     throw new Error('Original manufacturing tutorial or supported product required');
   const c=this.saved,a=this.res.development!.manufacture(c.pda!,c.state.inventory,c.state.money,row,quantity);
   c.pda=a.development;c.state.money=a.money;c.state.inventory=a.inventory;
   this.commitPda(c,'已制造 '+a.product.name+' ×'+a.quantity+' · 扣除原版费用 '+a.totalPrice);
 }
 equipHero(slot:number,id:number){
   if(this.conversationActive||!this.checkpoint.pda||!this.pdaAvailable||!this.equipmentTutorialDone||
      !((slot===0&&[6,151].includes(id))||(slot===1&&[6,218].includes(id))))throw new Error('Unsupported hero equipment');
   const c=this.saved,r=projectEquipmentExchange(this.res.items,c.state.inventory,c.state.battle!.slots[4].base,c.heroEquipment,1,slot,id);
   if(!r.changed)throw new Error('Equipment unchanged');
   c.heroEquipment=r.equipment;c.state.inventory=r.inventory;
   this.commitPda(c,'樂樂装备已按原版公式更新');
 }
 get conversationActive(){return !!this.dialogue||!!this.baseReturnVM||!!this.plot247VM;}
 get conversationEvent(){return this.victoryStoryVM?.event??this.retryVM?.event??this.plot247VM?.event??this.baseReturnVM?.event??this.dialogue?.visible;}
 get conversationTarget(){if(this.plot247VM)return {kind:'plot-247' as const,name:'土頭與漢堡走路',reference:247};if(this.baseReturnVM)return {kind:'base-return' as const,name:'返基地',reference:197};return this.dialogue?{...this.dialogue.target}:undefined;}
 get conversationSnapshot(){return this.victoryStoryVM?.sceneSnapshot??this.retryVM?.sceneSnapshot??this.plot247VM?.sceneSnapshot??this.baseReturnVM?.sceneSnapshot??this.dialogue?.presentation??this.sceneSnapshot;}
 get conversationTrace(){if(this.victoryStoryVM)return [...(this.retryVM??this.plot247VM)!.trace,...this.victoryStoryVM.trace];return this.retryVM?.trace??this.plot247VM?.trace??this.baseReturnVM?.trace??this.dialogue?.trace??this.npcTrace.map(t=>({...t}));}
 get conversationNote(){return this.npcNote;}
 beginConversation(slot?:number){
   if(this.conversationActive)throw new Error('Finish or cancel the current NPC conversation');
   const candidates=this.nearbyNpcs,target=slot===undefined?candidates.find(n=>n.supported):candidates.find(n=>n.slot===slot);
   if(!target?.supported)throw new Error('No supported NPC in the current interaction range');
   this.npcNote='';this.npcTrace=[];
   this.dialogue=new CampaignConversation(this.sceneSnapshot,this.state,target,gridOf(this.res,this.checkpoint.sceneId),this.res);
   return this.advanceConversation();
 }
 advanceConversation(){
   if(this.victoryStoryVM){
     if(this.victoryStoryVM.event?.kind!=='dialogue'&&this.victoryStoryVM.event?.kind!=='wait')throw new Error('Victory aftermath not waiting for presentation');
     return this.victoryStoryVM.advance();
   }
   if(this.retryVM){
     if(this.retryVM.event?.kind!=='wait'&&this.retryVM.event?.kind!=='dialogue')throw new Error('Retry battle is not waiting for dialogue');
     return this.retryVM.advance();
   }
   if(this.plot247VM)return this.advancePlot247();
   if(this.baseReturnVM)return this.advanceBaseReturn();
   const dialogue=this.dialogue;
   if(!dialogue)throw new Error('No active NPC conversation');
   try{
     const next=dialogue.advance();
     if(next.result){
       const candidate:CampaignCheckpoint={...this.saved,...(dialogue instanceof CampaignPdaTutorial?{pda:this.checkpoint.pda??newDevelopment()}:dialogue instanceof CampaignEquipmentTutorial?{equipmentVersion:EQUIPMENT_VERSION}:dialogue instanceof CampaignDiscovery?{discoveryVersion:DISCOVERY_VERSION}:{npcVersion:NPC_VERSION}),state:next.result.state,edits:next.result.world.exportEdits()};
       const checked=validateCheckpoint(candidate,this.res);
       this.snapshot=checked.snapshot;this.scriptState=checked.state;
       this.checkpoint=this.encode(candidate.walked,candidate.updates,candidate.area,candidate.transfers,candidate.npcVersion,candidate.discoveryVersion,candidate.equipmentVersion,candidate);
       this.npcTrace=dialogue.trace;this.npcNote=`${dialogue.target.name} · 原脚本${dialogue.target.reference}正常@@，已提交`;
       this.dialogue=undefined;
     }
     return next.event;
   }catch(e){this.npcTrace=dialogue.trace;this.dialogue=undefined;this.npcNote=String(e)+'；保留对话前状态';throw e;}
 }
 cancelConversation(){
   if(this.plot247VM){this.npcTrace=this.plot247VM.trace;this.plot247VM=undefined;this.plot247Defeat=undefined;this.plot247Settlement=undefined;this.plot247BattleEntry=undefined;this.recoverySession=undefined;this.recoveryWalk=undefined;this.retryVM=undefined;this.recoveryWalked=0;this.recoveryOperations=[];this.victoryReport=undefined;this.victoryPreparedVM=undefined;this.victoryStoryVM=undefined;this.victoryCommands=undefined;this.npcNote='已退出247演出／第二战实验；恢复剧情触发线前的正式进度。';return;}
   if(this.baseReturnVM){this.npcTrace=this.baseReturnVM.trace;this.baseReturnVM=undefined;this.baseWalkTicks=0;this.npcNote='已取消返基地演出，未提交任何剧情修改。';return;}
   if(!this.dialogue)return;
   this.npcTrace=this.dialogue.trace;this.dialogue=undefined;this.npcNote='已取消对话，未提交任何剧情修改。';
 }
 move(dx:-1|1){
   if(dx!==-1&&dx!==1)throw new Error('Invalid horizontal direction');
   return this.moveDirection(dx<0?4:6);
 }
 private finishLoop(s:SceneScriptSnapshot,state:ScriptState,grid:TileGrid,wide:boolean,cell?:{x:number;y:number;direction:PathDirection}){
   const r=this.res,run=new RiceBehaviorRehearsal(s,state,r.program,grid,r.animations,r.validateFrame,true,wide);
   if(cell)run.exploreCell(cell);
   run.advanceToCycle(1,wide?12000:1500);
   if(run.status.cycles!==1||run.status.pc!==0||run.status.path)throw new Error('Follower loop did not reach a safe save boundary');
   return {snapshot:run.sceneSnapshot,ticks:run.status.tick,stats:{markedSearches:run.status.markedSearches??0,backtracks:run.status.backtracks??0,shortcuts:run.status.shortcuts??0,failedPaths:run.status.failedPaths??0}};
 }
 private moveHiddenLead(s:SceneScriptSnapshot,grid:TileGrid,n:{x:number;y:number;direction:PathDirection}){
   const r=this.res,lead=s.explicitFrames?.find(f=>f.target==='player')?.cursor??idle(r,s.playerDirection!);
   const next=r.animations.begin(1,n.direction,lead.frame,true).cursor,f=next.frame;
   r.validateFrame(f);
   if(f.tileOffsetX||f.tileOffsetY||!probeFootprint(markInitialOccupancy(grid,s.world.entry(s.entryId)),n.x,n.y,f.footprintWidth,f.footprintHeight).allowed)
     throw new Error('Party lead path blocked');
   return {...s,previewPlayerTile:{x:n.x,y:n.y},playerDirection:n.direction,
     explicitFrames:[{target:'player' as const,cursor:next},...s.explicitFrames!.filter(f=>f.target===0)]};
 }
 private searchStats={markedSearches:0,backtracks:0,shortcuts:0,failedPaths:0};
 get lastSearch(){return {...this.searchStats};}
 get canPreviewBaseMovie(){
   const c=this.checkpoint;
   return c.area===BASE_APPROACH_AREA&&c.sceneId===201&&c.player.x===60&&c.player.y===26&&
     c.state.flags.includes(525)&&!c.state.flags.includes(504)&&!this.conversationActive;
 }
 prepareBaseMovie(){const {preparation}=this.baseMovieDraft();return preparation;}
 private baseMovieDraft(){
   if(!this.canPreviewBaseMovie)throw new Error('Reach the original region197 approach first');
   const res=this.res,grid=gridOf(res,201),source=this.sceneSnapshot,next={x:61,y:26,direction:6 as const};
   const hits=enteredTriggers(readSceneTriggers(res.catalog,source.world.entry(201),grid),source.previewPlayerTile!,next);
   if(hits.length!==2||hits[0].index!==2||hits[1].index!==3||
     hits[0].action.kind!=='script'||hits[0].action.scriptId!==101||hits[1].action.kind!=='script'||hits[1].action.scriptId!==197)
     throw new Error('Original region197 approach signature mismatch');
   const walk=this.finishLoop(source,this.state,grid,true,next);
   const earlier=runCampaignRegion(walk.snapshot,this.state,101,grid,res,structuredClone(source.captions??[]));
   const plan=buildBaseMoviePlan(res.chapters,earlier.state,res.catalog);
   const preparation={plan,approachTrace:earlier.trace,trigger:{sceneId:201,x:61,y:26},draftWalkTicks:walk.ticks};
   return {preparation,snapshot:earlier.snapshot,state:earlier.state};
 }
 beginBaseReturnPreview(movie:MoviePlayback){
   const {preparation,snapshot,state}=this.baseMovieDraft();
   if(!equal(movie.completedPlan,preparation.plan))throw new Error('Movie result does not match the actual region197 draft');
   const res=this.res,grid=gridOf(res,201),draft=cloneScriptState(state);
   draft.flags=preparation.plan.draftFlags.slice();
   for(const action of preparation.plan.actions)if(action.kind==='music')
     draft.audio={current:action.words.slice(),saved:draft.audio?.current.slice()};
   if(!res.baseReturn)throw new Error('Base return transaction scope is not enabled');
   this.baseWalkTicks=preparation.draftWalkTicks;
   this.baseReturnVM=new ScriptVM(res.chapters,{chapter:1,kind:'offset',value:0x3c65},draft,{sceneChapter:1,previewOnly:true,scene:{
     world:snapshot.world,entryId:201,previewPlayerId:1,playerAnimation:23,playerDirection:6,
     previewPlayerTile:snapshot.previewPlayerTile,baseReturn:snapshot.recruitedFollower!,
     animations:res.animations,validateFrame:res.validateFrame,errandMap:res.loadGrid,
     cinematic:{camera:snapshot.cinematicCamera!,bounds:{x:grid.width-40,y:grid.height-25},initialCursors:[],
       movement:{grid,leadOffset:grid.dataOffset+4*(26*grid.width+61)}}
   }});
   return this.advanceBaseReturn();
 }
 private advanceBaseReturn(){
   const vm=this.baseReturnVM!;
   try{
     const ev=vm.event?vm.advance():vm.run();
     if(ev.kind==='stopped')throw new Error(ev.reason);
     if(ev.kind==='end'){
       const before=this.saved,q=vm.sceneSnapshot!;
       const expectedFlags=before.state.flags.filter(n=>n!==525).concat([42,52,157,158,504]).sort((a,b)=>a-b);
       if(!equal(ev.state.flags,expectedFlags)||!equal(ev.state.recordIds,[63])||!equal(ev.state.battle,before.state.battle)||
         ev.state.money!==before.state.money||!equal(ev.state.inventory,before.state.inventory)||!equal(q.recruitedFollower?.profile,before.follower.profile))
         throw new Error('Original base story changed inherited party or economy unexpectedly');
       const follower=q.recruitedFollower!,cursor=q.explicitFrames!.find(f=>f.target===0)!.cursor;
       const candidate:CampaignCheckpoint={...before,area:BASE_RETURN_AREA,sceneId:511,transfers:(before.transfers??0)+1,
         player:{...q.previewPlayerTile!,direction:q.playerDirection!,animation:23},state:ev.state,edits:q.world.exportEdits(),
         follower,pose:poseOf(cursor),camera:q.cinematicCamera!,captions:[],walked:before.walked+1,updates:before.updates+this.baseWalkTicks};
       const checked=validateCheckpoint(candidate,this.res);
       this.snapshot=checked.snapshot;this.scriptState=checked.state;
       this.checkpoint=this.encode(candidate.walked,candidate.updates,candidate.area,candidate.transfers,candidate.npcVersion,candidate.discoveryVersion,candidate.equipmentVersion,candidate);
       this.last=[101,197];this.npcTrace=vm.trace;this.npcNote='原197正常@@：已提交基地、任务63、旗标504与原队伍；基地自由探索暂未开放。';
       this.baseReturnVM=undefined;this.baseWalkTicks=0;
     }else if(ev.kind!=='dialogue'&&ev.kind!=='wait')throw new Error('Unsupported base presentation event');
     return ev;
   }catch(e){this.npcTrace=vm.trace;this.baseReturnVM=undefined;this.baseWalkTicks=0;this.npcNote=String(e)+'；保留返基地前状态';throw e;}
 }
 private edgeSteps:{x:number;y:number;direction:PathDirection}[]=[];
 get lastEdgeSteps(){return structuredClone(this.edgeSteps);}
 get canCrossEast(){
   const c=this.checkpoint;return !this.postTwo&&!!this.res.baseApproach&&c.area===BASE_APPROACH_AREA&&
     [202,498,208].includes(c.sceneId)&&c.player.x===218&&c.player.y===26&&!this.conversationActive;
 }
 /** The old stable-per-cell follower policy fails at x219: an original
  * MAPW381 intermediate +15 target equals the row width. Until that
  * original path behavior is migrated, cross this verified threshold
  * as one atomic lead-only walk, not 15 invented stable follower loops.
  * All 15 actual adjacent lead positions and the original region
  * dispatch are checked; no intermediate save or relocation. */
 crossEastBoundary(){
   if(!this.canCrossEast)throw new Error('Not at the verified east exit approach');
   const res=this.res,c=this.checkpoint,scene=c.sceneId,grid=gridOf(res,scene);
   let snap=this.sceneSnapshot,state=this.state,captions=structuredClone(snap.captions??[]);
   const steps:{x:number;y:number;direction:PathDirection}[]=[],scripts:number[]=[];
   let cursor=snap.explicitFrames!.find(f=>f.target==='player')!.cursor;
   const regions=readSceneTriggers(res.catalog,snap.world.entry(scene),grid);
   if(grid.width!==234||grid.height!==30||regions[0]?.action.kind!=='script'||regions[0].action.scriptId!==264||
     regions[1]?.action.kind!=='portal'||regions[1].action.entryId!==201)
     throw new Error('Original east exit signature mismatch');
   for(let x=219;x<=233;x++){
     const from=snap.previewPlayerTile!,next={x,y:26,direction:6 as const};
     if(x!==from.x+1||from.y!==26)throw new Error('Nonadjacent east exit step');
     cursor=(cursor.id===1&&cursor.direction===6?res.animations.step(cursor):res.animations.begin(1,6,cursor.frame,true)).cursor;
     const f=cursor.frame,occ=markInitialOccupancy(grid,snap.world.entry(scene));
     if(f.tileOffsetX||f.tileOffsetY||!(x>=232?
       probeOriginalLinearFootprint(occ,x,26,f.footprintWidth,f.footprintHeight):
       probeFootprint(occ,x,26,f.footprintWidth,f.footprintHeight).allowed))
       throw new Error('Original east exit footprint blocked');
     res.validateFrame(f);
     const hits=enteredTriggers(regions,from,next);
     if(x<233?hits.length!==0:hits.length!==2||hits[0].index!==0||hits[1].index!==1)
       throw new Error('Unexpected original east exit event');
     const cam=snap.cinematicCamera!,cx=Math.max(0,Math.min(grid.width-40,x-20));
     snap={...snap,previewPlayerTile:{x,y:26},playerDirection:6,playerAnimation:1,
       explicitFrames:[{target:'player',cursor},...snap.explicitFrames!.filter(f=>f.target===0)],
       cinematicCamera:{...cam,x:cx,targetX:cx,y:cam.y+Math.sign(cam.targetY-cam.y),frame:cam.frame+1}};
     steps.push(next);
     if(x===233){
       const event=runCampaignRegion(snap,state,264,grid,res,captions);
       snap=event.snapshot;state=event.state;captions=event.captions;scripts.push(264);
     }
   }
   const entry=snap.world.entry(201),nextGrid=gridOf(res,201);
   snap=transferCampaignParty(snap,entry,nextGrid,res.animations,res.validateFrame);
   state=cloneScriptState({...state,audio:{current:[...entry.musicIds,...entry.musicParameters],saved:state.audio?.saved?.slice()}});
   const result=this.finishLoop(snap,state,nextGrid,true);snap=result.snapshot;
   snap={...snap,playerAnimation:23,explicitFrames:[{target:'player',cursor:idle(res,snap.playerDirection!)},...snap.explicitFrames!.filter(f=>f.target===0)],captions:[]};
   const candidate:CampaignCheckpoint={...this.saved,area:BASE_APPROACH_AREA,transfers:(c.transfers??0)+1,sceneId:201,
     player:{...snap.previewPlayerTile!,direction:snap.playerDirection!,animation:23},state,edits:snap.world.exportEdits(),
     follower:snap.recruitedFollower!,pose:poseOf(snap.explicitFrames!.find(f=>f.target===0)!.cursor),
     camera:snap.cinematicCamera!,captions:[],walked:c.walked+steps.length,updates:c.updates+result.ticks};
   const checked=validateCheckpoint(candidate,res);
   this.snapshot=checked.snapshot;this.scriptState=checked.state;
   this.checkpoint=this.encode(candidate.walked,candidate.updates,candidate.area,candidate.transfers,candidate.npcVersion,candidate.discoveryVersion,candidate.equipmentVersion,candidate);
   this.last=scripts;this.searchStats=result.stats;this.npcNote='已沿原东侧出口逐格进入約翰的路；过渡中保留队伍身份，到达后恢复原随行循环。';
   this.npcTrace=[];this.edgeSteps=steps;
   return this.status;
 }
 get canCrossWest(){
   const c=this.checkpoint;return !this.postTwo&&!!this.res.baseApproach&&(c.area===BASE_APPROACH_AREA&&c.sceneId===201||
     this.res.baseExit&&c.area===BASE_EXIT_AREA&&c.sceneId===477)&&c.player.x===1&&c.player.y===26&&!this.conversationActive;
 }
 crossWestBoundary(){
   if(!this.canCrossWest)throw new Error('Not at the verified west exit approach');
   const res=this.res,c=this.checkpoint,grid=gridOf(res,c.sceneId),source=this.sceneSnapshot;
   let state=this.state,captions=structuredClone(source.captions??[]);
   const steps:{x:number;y:number;direction:PathDirection}[]=[];
   // Validate the original threshold with the actual walking animation.
   const run=new RiceBehaviorRehearsal(source,state,res.program,grid,res.animations,res.validateFrame,true,true);
   run.exploreCell({x:0,y:26,direction:4});let snap=run.sceneSnapshot;
   const hits=enteredTriggers(readSceneTriggers(res.catalog,source.world.entry(c.sceneId),grid),source.previewPlayerTile!,{x:0,y:26});
   if(hits.length!==2||hits[0].action.kind!=='script'||hits[0].action.scriptId!==140||
     hits[1].action.kind!=='portal'||hits[1].action.entryId!==202)throw new Error('Original west exit signature mismatch');
   steps.push({x:0,y:26,direction:4});
   const event=runCampaignRegion(snap,state,140,grid,res,captions);
   snap=event.snapshot;state=event.state;
   const entry=snap.world.entry(202),nextGrid=gridOf(res,202);
   snap=transferCampaignParty(snap,entry,nextGrid,res.animations,res.validateFrame);
   state=cloneScriptState({...state,audio:{current:[...entry.musicIds,...entry.musicParameters],saved:state.audio?.saved?.slice()}});
   if(snap.previewPlayerTile?.x!==230||snap.previewPlayerTile.y!==26)throw new Error('Original return spawn mismatch');
   let cursor=idle(res,snap.playerDirection!);
   const regions=readSceneTriggers(res.catalog,snap.world.entry(202),nextGrid),occ=markInitialOccupancy(nextGrid,snap.world.entry(202));
   for(let x=229;x>=218;x--){
     const from=snap.previewPlayerTile!,next={x,y:26,direction:4 as const};
     if(from.x-1!==x||from.y!==26||enteredTriggers(regions,from,next).length)throw new Error('Unexpected original return step');
     cursor=(cursor.id===1&&cursor.direction===4?res.animations.step(cursor):res.animations.begin(1,4,cursor.frame,true)).cursor;
     const f=cursor.frame;
     if(f.tileOffsetX||f.tileOffsetY||!probeFootprint(occ,x,26,f.footprintWidth,f.footprintHeight).allowed)
       throw new Error('Original return footprint blocked');
     res.validateFrame(f);steps.push(next);
     const cam=snap.cinematicCamera!,cx=Math.max(0,Math.min(nextGrid.width-40,x-20));
     snap={...snap,previewPlayerTile:{x,y:26},playerDirection:4,playerAnimation:1,
       explicitFrames:[{target:'player',cursor},...snap.explicitFrames!.filter(f=>f.target===0)],
       cinematicCamera:{...cam,x:cx,targetX:cx,y:cam.y+Math.sign(cam.targetY-cam.y),frame:cam.frame+1}};
   }
   const result=this.finishLoop(snap,state,nextGrid,true);snap=result.snapshot;
   snap={...snap,playerAnimation:23,explicitFrames:[{target:'player',cursor:idle(res,4)},...snap.explicitFrames!.filter(f=>f.target===0)],captions:[]};
   const candidate:CampaignCheckpoint={...this.saved,area:c.area,transfers:(c.transfers??0)+1,sceneId:202,
     player:{...snap.previewPlayerTile!,direction:4,animation:23},state,edits:snap.world.exportEdits(),
     follower:snap.recruitedFollower!,pose:poseOf(snap.explicitFrames!.find(f=>f.target===0)!.cursor),
     camera:snap.cinematicCamera!,captions:[],walked:c.walked+steps.length,updates:c.updates+result.ticks};
   const checked=validateCheckpoint(candidate,res);
   this.snapshot=checked.snapshot;this.scriptState=checked.state;
   this.checkpoint=this.encode(candidate.walked,candidate.updates,candidate.area,candidate.transfers,candidate.npcVersion,candidate.discoveryVersion,candidate.equipmentVersion,candidate);
   this.last=[140];this.searchStats=result.stats;this.npcNote='已通过原西出口返回街道；从原入口逐格走到稳定随行位置。';
   this.npcTrace=event.trace;this.edgeSteps=steps;
   return this.status;
 }
 /** The actual original region18 entry is staged, not committed, while
  * battle2 and the original map restoration remain experimental. */
 get canPreviewPlot247(){
   const c=this.checkpoint;
   return !this.postTwo&&!!this.res.plot247&&c.area===BASE_EXIT_AREA&&c.sceneId===202&&c.player.x===58&&c.player.y===26&&
     c.state.flags.includes(504)&&![506,507,525,315].some(n=>c.state.flags.includes(n))&&!this.conversationActive;
 }
 beginPlot247(){
   if(!this.canPreviewPlot247)throw new Error('Reach the actual original 247 approach first');
   const res=this.res,g=gridOf(res,202),source=this.sceneSnapshot,n={x:57,y:26,direction:4 as const};
   const hits=enteredTriggers(readSceneTriggers(res.catalog,source.world.entry(202),g),source.previewPlayerTile!,n);
   if(hits.length!==1||hits[0].index!==18||hits[0].action.kind!=='script'||hits[0].action.scriptId!==247)
     throw new Error('Original region247 signature mismatch');
   const q=this.finishLoop(source,this.state,g,true,n).snapshot,e=q.world.entry(202);
   const cursors=q.explicitFrames!.filter(f=>f.target!=='player').map(f=>({...f,delayWord:q.animationDelays!.find(d=>d.target===f.target)!.word}));
   for(const [slot,id,position,animation,delay] of [[52,562,19696,1019,5],[53,545,23472,360,12]] as const){
     const r=e.entities.records[slot];
     if(r.field00!==id||r.field08!==2||r.field12!==0||r.field16!==animation||r.field11!==delay||
       e.entities.prefixValues[slot]!==position)throw new Error('Original plot247 actor signature mismatch');
     const f:AnimationFrame={spriteId:r.field00,frameIndex:r.field02&1023,frameWord:r.field02,flipX:!!(r.field02&32768),
       offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
     const cursor=res.animations.begin(r.field16,r.field10,f).cursor;res.validateFrame(cursor.frame);
     cursors.push({target:slot,cursor,delayWord:r.field11});
   }
   this.npcTrace=[];this.npcNote='';
   this.plot247Defeat=undefined;this.plot247Settlement=undefined;this.plot247BattleEntry=undefined;this.recoverySession=undefined;this.recoveryWalk=undefined;this.retryVM=undefined;this.recoveryWalked=0;this.recoveryOperations=[];this.victoryReport=undefined;this.victoryPreparedVM=undefined;this.victoryStoryVM=undefined;this.victoryCommands=undefined;
   this.plot247VM=new ScriptVM(res.chapters,{chapter:2,kind:'index',value:247},this.state,{sceneChapter:2,previewOnly:true,scene:{
     world:q.world,entryId:202,previewPlayerId:1,previewPlayerTile:q.previewPlayerTile,playerAnimation:23,playerDirection:4,
     playerFrame:q.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,plot247:q.recruitedFollower!,
     animations:res.animations,validateFrame:res.validateFrame,cinematic:{camera:q.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},
       initialCursors:cursors,movement:{grid:g,leadOffset:g.dataOffset+4*(26*g.width+57)}}}});
   return this.advancePlot247();
 }
 get plot247BattleParty(){
   if(this.victoryStoryVM)return undefined;
   if(this.retryVM){
     if(this.retryVM.event?.kind!=='battle')return undefined;
     const s=this.recoverySession!.retryState(),seed=postBaseBattleParty(s.battle!,this.retryVM.sceneSnapshot!,this.checkpoint.heroEquipment,this.res.items,!!this.checkpoint.pda,true);
     if(this.checkpoint.pda)seed.inventory=s.inventory;
     return seed;
   }
   if(this.plot247VM?.event?.kind!=='battle')return undefined;
   const seed=postBaseBattleParty(this.state.battle!,this.plot247VM.sceneSnapshot!,this.checkpoint.heroEquipment,this.res.items,!!this.checkpoint.pda);
   if(this.checkpoint.pda)seed.inventory=this.state.inventory;
   return seed;
 }
 private advancePlot247(){
   const vm=this.plot247VM!;
   if(vm.event?.kind==='battle'||vm.event?.kind==='stopped')throw new Error('Finish battle preview or cancel before advancing');
   try{return this.acceptPlot247Event(vm.event?vm.advance():vm.run());}
   catch(e){this.cancelConversation();throw e;}
 }
 private acceptPlot247Event(ev:VMEvent){
   if(ev.kind==='battle'){
     if(ev.encounterId!==2||ev.returnScript!==0x4f91||ev.sceneId!==202||ev.special||!this.plot247BattleParty)
       throw new Error('Unexpected original 247 encounter');
   }else if(ev.kind==='stopped'){
     this.npcTrace=this.plot247VM!.trace;
     this.npcNote=ev.reason+'；未提交战斗结果或剧情旗标，可取消后重新体验。';
   }else if(ev.kind!=='dialogue'&&ev.kind!=='wait')throw new Error('Plot247 requires an unmigrated postbattle commit');
   return ev;
 }
 resumePlot247Battle(request:Extract<VMEvent,{kind:'battle'}>,result:BattleSettlement){
   if(this.retryVM){
     const vm=this.retryVM,s=this.recoverySession!.retryState();
     if(vm.event!==request||result.sceneId!==202||result.encounterId!==2||result.initialCursor!==s.battle!.rngCursor||
       result.enemyReset.length!==2||result.enemyReset.some((e,i)=>e.entityId!==[562,545][i]||e.sceneEntityIndex!==[52,53][i]))
       throw new Error('Retry result does not match suspended original request');
     const victory=result.outcome===2?this.prepareBattleTwoVictory(vm,result):undefined;
     const event=vm.resumeBattlePreview(request,result);
     if(victory&&event.kind==='stopped'&&vm.trace.at(-1)?.offset===0x4c69){
       this.victoryReport=victory.report;this.victoryPreparedVM=victory.story;this.victoryCommands=structuredClone(result.replayCommands);
     }
     return event;
   }
   const vm=this.plot247VM;
   if(!vm||vm.event!==request||request.encounterId!==2||result.sceneId!==202||result.encounterId!==2||
     result.initialCursor!==this.checkpoint.state.battle!.rngCursor||result.enemyReset.length!==2||
     result.enemyReset.some((e,i)=>e.entityId!==[562,545][i]||e.sceneEntityIndex!==[52,53][i]))
     throw new Error('Battle2 result does not match this original suspended request');
   const plan=result.outcome===1&&this.res.battleCatalog?
     planOrdinaryDefeat(result,this.res.battleCatalog.encounter(request.encounterId),gridOf(this.res,202)):undefined;
   const entry=vm.sceneSnapshot,victory=result.outcome===2?this.prepareBattleTwoVictory(vm,result):undefined;
   const event=this.acceptPlot247Event(vm.resumeBattlePreview(request,result));
   if(victory&&event.kind==='stopped'&&vm.trace.at(-1)?.offset===0x4c69){
     this.victoryReport=victory.report;this.victoryPreparedVM=victory.story;this.victoryCommands=structuredClone(result.replayCommands);
   }
   this.plot247Defeat=plan;
   this.plot247Settlement=plan?structuredClone(result):undefined;this.plot247BattleEntry=plan?entry:undefined;
   return event;
 }
 get canExploreBase(){return !this.postTwo&&!!this.res.baseExit&&(this.checkpoint.area===BASE_RETURN_AREA||this.checkpoint.area===BASE_EXIT_AREA);}
 get baseExitRoute(){
   if(!this.canExploreBase||this.conversationActive)return undefined;
   const scene=this.checkpoint.sceneId,goal=scene===511?2:scene===481?0:scene===479?1:scene===477?5:-1;
   const s=this.sceneSnapshot,g=gridOf(this.res,scene),regions=readSceneTriggers(this.res.catalog,s.world.entry(scene),g);
   if(scene===202)return planPostBaseStreet(markInitialOccupancy(g,s.world.entry(scene)),regions,s.previewPlayerTile!);
   if(goal<0)return undefined;
   const allowed=scene===511?[1,7]:scene===481?[2]:scene===479?[0]:[0,1,2,3,4,7,8,9,10,11];
   return planHouseWalk(markInitialOccupancy(g,s.world.entry(scene)),regions,s.previewPlayerTile!,goal,allowed,3,1,
     scene===481?p=>p.y===21:scene===477?p=>p.y===26:undefined,p=>postBasePosition(scene,p));
 }
 private movePostBase(direction:PathDirection){
   if(!this.canExploreBase||this.conversationActive)throw new Error('Finish active event before base exploration');
   const res=this.res,c=this.checkpoint,s=this.sceneSnapshot,scene=c.sceneId,g=gridOf(res,scene),p=c.player,[dx,dy]=campaignDirections[direction];
   const n={x:p.x+dx,y:p.y+dy,direction},hits=enteredTriggers(readSceneTriggers(res.catalog,s.world.entry(scene),g),p,n);
   const portal=hits.find(h=>h.action.kind==='portal'),gate=scene===481&&hits.some(h=>h.action.kind==='script'&&h.action.scriptId===110);
   if(portal&&portal.action.kind!=='portal')throw new Error('Invalid portal');
   const dest=portal?.action.kind==='portal'?portal.action.entryId:gate?479:undefined;
   if(dest!==undefined&&!(gate?n.x===0&&n.y===21:postBasePortal(scene,portal!.index,dest))||
     !postBasePosition(scene,n)&&dest===undefined||
     hits.some(h=>h.action.kind==='script'?!postBaseRegion(scene,h.action.scriptId):h.action.kind!=='portal')||
     scene===477&&dest===202)throw new Error('Reached verified post-base exploration boundary; west exit requires (1,26)');
   let snap=s,state=this.state,captions=structuredClone(s.captions??[]),ticks=0,transfers=c.transfers??0;
   let stats={markedSearches:0,backtracks:0,shortcuts:0,failedPaths:0};
   const trace:ScriptTrace[]=[],scripts:number[]=[];
   if(dest!==undefined){
     const run=new RiceBehaviorRehearsal(s,state,res.program,g,res.animations,res.validateFrame,true,true);run.exploreCell(n);snap=run.sceneSnapshot;
   }else{
     const loop=this.finishLoop(s,state,g,true,n);snap=loop.snapshot;ticks+=loop.ticks;stats=loop.stats;
   }
   for(const h of hits){
     if(h.action.kind==='script'){
       const id=h.action.scriptId;scripts.push(id);
       if(id===110&&gate){
         const vm=new ScriptVM(res.chapters,{chapter:1,kind:'index',value:110},state,{sceneChapter:1,previewOnly:true,scene:{
           world:snap.world,entryId:481,previewPlayerId:1,previewPlayerTile:{x:n.x,y:n.y},playerAnimation:1,playerDirection:direction,
           animations:res.animations,validateFrame:res.validateFrame,riceExitGate:true,postBaseExitGate:true,errandMap:res.loadGrid,
           cinematic:{camera:snap.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[],
             movement:{grid:g,leadOffset:g.dataOffset+4*(n.y*g.width+n.x)}}}});
         const e=vm.run(),q=vm.sceneSnapshot;
         if(e.kind!=='end'||q?.entryId!==479||q.transitionCount!==1||vm.trace.at(-1)?.offset!==0x6a87||
           !equal({...e.state,audio:state.audio},state))throw new Error('Original post-base gate did not reach verified @@');
         state=e.state;trace.push(...vm.trace);
       }else{
         const e=runCampaignRegion(snap,state,id,g,res,captions);state=e.state;snap=e.snapshot;captions=e.captions;trace.push(...e.trace);
       }
     }
   }
   if(dest!==undefined){
     if(!isCampaignScene(dest))throw new Error('Unsupported base exit destination');
     const e=snap.world.entry(dest),ng=gridOf(res,dest);
     snap=transferCampaignParty(snap,e,ng,res.animations,res.validateFrame);
     if(!gate)state=cloneScriptState({...state,audio:{current:[...e.musicIds,...e.musicParameters],saved:state.audio?.saved?.slice()}});
     const loop=this.finishLoop(snap,state,ng,true);snap=loop.snapshot;ticks+=loop.ticks;stats=loop.stats;captions=[];transfers++;
   }
   snap={...snap,playerAnimation:23,explicitFrames:[{target:'player',cursor:idle(res,snap.playerDirection!)},...snap.explicitFrames!.filter(f=>f.target===0)],captions};
   if(!isCampaignScene(snap.entryId))throw new Error('Unsupported post-base scene');
   const candidate:CampaignCheckpoint={...this.saved,area:BASE_EXIT_AREA,sceneId:snap.entryId,transfers,
     player:{...snap.previewPlayerTile!,direction:snap.playerDirection!,animation:23},state,edits:snap.world.exportEdits(),
     follower:snap.recruitedFollower!,pose:poseOf(snap.explicitFrames!.find(f=>f.target===0)!.cursor),camera:snap.cinematicCamera!,captions,
     walked:c.walked+1,updates:c.updates+ticks};
   const checked=validateCheckpoint(candidate,res);
   this.snapshot=checked.snapshot;this.scriptState=checked.state;
   this.checkpoint=this.encode(candidate.walked,candidate.updates,candidate.area,candidate.transfers,candidate.npcVersion,candidate.discoveryVersion,candidate.equipmentVersion,candidate);
   this.last=scripts;this.searchStats=stats;this.npcTrace=trace;this.npcNote='';this.edgeSteps=[];
   return this.status;
 }
 moveDirection(direction:PathDirection){
   if(this.postTwo){this.postTwo.move(direction);return;}
   if(this.canExploreBase){if(![0,2,4,6].includes(direction))throw new Error('Invalid campaign direction');return this.movePostBase(direction);}
   if(this.checkpoint.area===BASE_RETURN_AREA||this.checkpoint.area===BASE_EXIT_AREA)throw new Error('Base arrival is saved; free exploration in this map is not yet enabled');
   if(this.conversationActive)throw new Error('Finish or cancel the current NPC conversation');
   if(![0,2,4,6].includes(direction))throw new Error('Invalid campaign direction');
   const res=this.res,s=this.sceneSnapshot,p=s.previewPlayerTile!,scene=this.checkpoint.sceneId,grid=gridOf(res,scene);
   const [dx,dy]=campaignDirections[direction],n={x:p.x+dx,y:p.y+dy,direction};
   const approach=this.checkpoint.area===BASE_APPROACH_AREA||!!res.baseApproach&&[202,498,208].includes(scene)&&n.x>215;
   const wide=approach||this.checkpoint.area===WIDE_EXPLORATION_AREA||!!res.wideExploration&&!campaignPosition(scene,n,true);
   const expanded=wide||!!this.checkpoint.area||!!res.loadGrid&&!campaignPosition(scene,n,false);
   const hits=enteredTriggers(readSceneTriggers(res.catalog,s.world.entry(scene),grid),p,n);
   const portals=hits.filter(h=>h.action.kind==='portal');
   if(portals.length>1)throw new Error('Multiple simultaneous campaign portals not migrated');
   const portal=portals[0],dest=portal?.action.kind==='portal'?portal.action.entryId:undefined;
   const transfer=dest!==undefined&&expanded&&portalTarget(scene,portal.index,dest,wide,approach);
   if((!campaignPosition(scene,n,expanded,wide,approach)&&!transfer)||(dest!==undefined&&!transfer))
     throw new Error(expanded?'Reached current supported exploration boundary':'Reached the current verified campaign boundary (175–204)');
   if(hits.some(h=>h.action.kind==='portal'?!transfer:h.action.kind!=='script'||!regionSupported(scene,h.action.scriptId,expanded,wide,approach)))
     throw new Error('Next original region is not migrated');
   let snap=s,state=this.state,captions=structuredClone(s.captions??[]),ticks=0,transfers=this.checkpoint.transfers??0;
   let stats={markedSearches:0,backtracks:0,shortcuts:0,failedPaths:0};
   const sourceHidden=!!(s.world.entry(scene).flags&0x8000);
   if(sourceHidden){
     snap=this.moveHiddenLead(s,grid,n);
   }else if(transfer){
     // The original loader discards source paths/PC at this boundary.
     // Validate the lead step, but do not force a whole source loop
     // onto the narrow threshold that is about to be unloaded.
     const run=new RiceBehaviorRehearsal(s,state,res.program,grid,res.animations,res.validateFrame,true);
     run.exploreCell(n);snap=run.sceneSnapshot;
   }else{
     const result=this.finishLoop(s,state,grid,wide,n);snap=result.snapshot;ticks=result.ticks;stats=result.stats;
   }
   const scripts:number[]=[];
   for(const hit of hits){
     if(hit.action.kind==='portal'){
       if(!transfer||!isCampaignScene(hit.action.entryId))throw new Error('Unverified portal');
       const entry=snap.world.entry(hit.action.entryId),nextGrid=gridOf(res,hit.action.entryId);
       snap=transferCampaignParty(snap,entry,nextGrid,res.animations,res.validateFrame);
       state=cloneScriptState({...state,audio:{current:[...entry.musicIds,...entry.musicParameters],saved:state.audio?.saved?.slice()}});
       if(!(entry.flags&0x8000)){
         const result=this.finishLoop(snap,state,nextGrid,wide);
         snap=result.snapshot;ticks+=result.ticks;stats=result.stats;
       }
       transfers++;captions=[];
       continue;
     }
     if(hit.action.kind!=='script')throw new Error('Unverified campaign region action');
     const id=hit.action.scriptId;
     const event=runCampaignRegion(snap,state,id,grid,res,captions);
     state=event.state;snap=event.snapshot;captions=event.captions;
     scripts.push(id);
   }
   const finalScene=snap.entryId;
   if(!isCampaignScene(finalScene))throw new Error('Unsupported destination scene');
   snap={...snap,playerAnimation:23,explicitFrames:[{target:'player',cursor:idle(res,snap.playerDirection!)},...snap.explicitFrames!.filter(f=>f.target===0)],captions};
   const c:CampaignCheckpoint={...this.saved,...(expanded?{area:approach?BASE_APPROACH_AREA:wide?WIDE_EXPLORATION_AREA:EXPLORATION_AREA,transfers}:{}),sceneId:finalScene,
     player:{...snap.previewPlayerTile!,direction:snap.playerDirection!,animation:23},
     state,edits:snap.world.exportEdits(),follower:snap.recruitedFollower!,pose:poseOf(snap.explicitFrames!.find(f=>f.target===0)!.cursor),
     camera:snap.cinematicCamera!,captions,walked:this.checkpoint.walked+1,updates:this.checkpoint.updates+ticks};
   const checked=validateCheckpoint(c,res);
   this.snapshot=checked.snapshot;this.scriptState=checked.state;this.checkpoint=this.encode(c.walked,c.updates,c.area,c.transfers,c.npcVersion,c.discoveryVersion,c.equipmentVersion);this.last=scripts;this.searchStats=stats;this.npcNote='';this.npcTrace=[];this.edgeSteps=[];
   return this.status;
 }
}
