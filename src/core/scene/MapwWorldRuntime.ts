import {originalMapTravelUnlocked} from '../graphics/OriginalJournalUi.js';
import {advanceFieldDaylight,resetFieldDaylight,type OriginalDaylightState} from './OriginalDaylight.js';
import {isOriginalFieldMarker,originalFieldMarkerCursor,originalFieldMarkerAnchor} from './OriginalFieldMarker.js';
import {originalFieldRowStarts} from './OriginalEdgeFootprint.js';
import {probeOriginalField,scanOriginalFieldContact,originalContactSlot,increasingResidentOverlap} from './OriginalFieldContact.js';
import {originalChnaTypeWord,originalPackedTypeByte,validateOriginalLiveType} from '../battle/OriginalLiveType.js';
import {pickOriginalActor,originalTalkFacing,originalMouseDirections,type ActorPointerBox} from './OriginalActorPointer.js';
import {projectActorCaption,type ActorCaption,type ScreenTextStyle} from '../graphics/ScreenText.js';
import {markInitialOccupancy} from './SceneGraphics.js';
import {firstRegionCell,readSceneTriggers,containsTile,type TriggerRegion} from './SceneTriggers.js';
import {projectSharedRetreatPath,type RetreatPlan} from '../battle/EnemyWithdrawal.js';
import {projectOriginalEvacuationGf,returnGfRegisters,copyReturnGfSound,type EvacuationGfSeed,type EvacuationGfStage} from '../battle/OriginalEvacuationGf.js';
import {originalEvacuationCandidate,replayOriginalBattleEntry,replayOriginalEvacuationReturn,type BattleEntryGeometry,type BattleEvacuationReturn,type EvacuationReturnSample,type EntryGeometryActor,type FormationAnchor,type EvacuatedActor} from '../battle/BattleEntryGeometry.js';
import type {EncounterDefinition} from '../battle/BattleCatalog.js';
import {OriginalBattleActionRuntime,type BattleActionActor} from '../battle/OriginalBattleAction.js';
import type {RuntimeActor} from '../battle/BattleRuntime.js';
import {nativeCombatSlot} from '../battle/Phase15Stock.js';
import type {WaveInfo,AutomaticSampleRequestInfo} from '../resource/WaveArchive.js';
import type {OrdinaryRestorePlan,OrdinaryDefeatPlan} from './ChnaBattleSession.js';
import {restoreBattleClockControl} from '../time/WorldRecoveryClock.js';
import {tickWorldRecovery,type RecoveryPulse,type WorldRecoveryClock} from '../time/WorldRecoveryClock.js';
import {exchangeInventory,validateInventory,type ItemStack} from '../item/InventoryExchange.js';
import {validateChnaParty,partyIndex,restoreParty,replacePartyEquipment,insertPartySkill,makeRecruitedSlot,dismissPartySlot,type ChnaPartyState,type RecruitmentResource,type RecruitmentOverride} from './ChnaParty.js';
import {applyChnaPalette,createChnaPalette,originalMapLoadRenderControl,type ChnaPaletteState} from './ChnaPalette.js';
import {stepPackedMapw} from './PackedMapw.js';
import {originalHorizontalFacingPixelX,originalHorizontalFacing} from './OriginalHorizontalFacing.js';
import {lookupOriginalMap,lookupOriginalPartyFirst,ORIGINAL_LOOKUP_SCRATCH_SLOT,type OriginalLookupScratch} from './OriginalEntityLookup.js';
import {setOriginalInputMode,validateOriginalInput,originalInputBranch,type OriginalInputRegisters} from './OriginalInputRegisters.js';
import {removeSkillSlot} from '../battle/SkillSlots.js';
import {searchOriginalScratchPath,stepOriginalScratchPath,type RawScratchFailureProof} from './OriginalScratchPath.js';
import {clearOriginalPath,validateOriginalPathCarrier} from './OriginalPathLeases.js';
import {copyOriginalPathPool,originalPoolBusy,originalPoolFree,writeOriginalPathBuffer,freeOriginalPathBuffer,resetOriginalPathPool,readOriginalPathStep,commitOriginalPathStep,type OriginalPathPool} from './OriginalPathPool.js';
import {CinematicCamera,type CinematicCameraState} from './CinematicCamera.js';
import {MapwVM,type MapwGlobals,type MapwStep,type MapwOperandPatch} from './MapwVM.js';
import {SceneWorld} from './SceneWorld.js';
import {offsetToTile,originalMapByteAnchor,readOriginalMapDword,type SceneEntry} from './SceneCatalog.js';
import type {EntityRecord,EntitySection} from './EntityRecords.js';
import {readEntitySection,writeEntitySection} from './EntityRecords.js';
import type {TileGrid} from '../graphics/MapGraphics.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame,AnimationSound,BattleTintRegisters} from './Animation.js';
import {OriginalRandom,type RandomDraw} from '../battle/OriginalRandom.js';
import {planOriginalMarkedPath} from './OriginalMarkedPath.js';
import {type LeadPath} from './ErrandLeadPath.js';
import {decodeScriptPathTarget,scriptFootprintAllowed,type PathDirection} from './CinematicPath.js';

export interface MapwLiveActor {
  /** Native B2D9 high bit17, recomputed on each nonparty GF draw. */
  renderFlags?:number;
  prepared:boolean;remainingDelay:number;cursor?:AnimationCursor;pose?:AnimationFrame;variant?:0|2|4;
  /** Preserved GF highword2 from the original 2FEF7 battle setup.
   * Direct GF streams ignore the high word, unlike GF remaps. */
  battleMapPhase2?:true;
  path?:LeadPath;pathSlot?:number;stalePathSlot?:number;target?:number;contactWord?:number;
}
export interface BattleMapActorFrame{
  slot:number;id:number;header:number;preserve:boolean;position:number;
  record:EntityRecord;actor:MapwLiveActor;advances:number;
}
export interface BattleMapActorOverlay{
  slot:number;id:number;header:number;position:number;record:EntityRecord;actor:MapwLiveActor;
}
export interface BattleMapSweepSummary{
  tick:number;visited:number;dispatched:number;delayed:number;opcodes:Record<string,number>;events:MapwWorldEvent[];
  /** Actual shared RNG boundary of 2FBCC, including no-draw sweeps. */
  rngBefore:number;rngAfter:number;
  clock?:'idle'|'action'|'interlude';
  registerChanges?:{addedFlags:number[];removedFlags:number[];variables:{index:number;before:number;after:number}[]};
}
/** Explicit raw BF59/AA01 register observations for one mode-1 sweep.
 * Not inferred from the combat roster or field leader anchor; AA01 has
 * independent lifetime (@2F8CE). The caller must own this frame's registers.
 * No values are persisted in the world, draft or checkpoint. */
export interface BattleMapFacingRegisters{
  leaderScreenX:number;actorScreenX:Readonly<Record<number,number>>;
}
export interface BattleMapDraft{
  state:MapwWorldState;slots:number[];ticks:number;
  /** CEF9 overrides for explicitly edited noncombat live slots.
   * The packed records retain their original type bytes. This bank
   * is transient; only preserved result actors are packed to AL on restore. */
  liveTypes?:Readonly<Record<number,number>>;
}
export function battleMapLiveType(draft:BattleMapDraft,slot:number){
  const r=draft.state.world.entry(draft.state.entryId).entities.records[slot];
  if(!r)throw new Error('Original battle live type slot out of range');
  return validateOriginalLiveType(draft.liveTypes?.[slot]??r.field08);
}
export interface MapwScriptRequest {
  scene:number;slot:number;reference:number;cause:'instruction'|'proximity'|'collision'|'system'|'interaction'|'region';
}
export interface ChnaLeadPose{
  id:number;animation:number;direction:number;frame:AnimationFrame;cursor?:AnimationCursor;
}
export interface MapwWorldState {
  world:SceneWorld;entryId:number;globals:MapwGlobals;actors:MapwLiveActor[];
  /** Original busy bytes with no remaining live descriptor. Cleared on map load. */
  detachedPathSlots?:number[];
  /** Authoritative native path bytes and per-buffer cursor; actor
   * path/pathSlot/stalePathSlot remain diagnostic descriptor views. */
  pathPool?:OriginalPathPool;
  /** Original selector-miss scratch columns, only when explicitly seeded. */
  lookupScratch?:OriginalLookupScratch;
  /** Native E7F9+31C conversation column written by CHNA0A under
   * the MAPA region dispatcher (@15320). Slot199 is reserved, not
   * a visible actor or the selector-miss slot190. Older saves may
   * omit this write-only projection until a script writes it. */
  regionConversation?:number;
  leader?:{offset:number;width:number;height:number};
  /** Explicit original RNG cursor, shared across the scene's actors. */
  randomCursor?:number;
  /** Current camera left edge in pixels (DOS screen X = world X - left). */
  viewportX?:number;
  patches?:MapwOperandPatch[];
  pendingScript?:MapwScriptRequest;
  /** Ordered MAPA contacts waiting behind a region-root CHNA transaction. */
  fieldRegion?:{scene:number;cell:number;next:number};
  resumeProximity?:boolean;
  /** @1EEC2/@1EF34: direction of the selected actor before a manual conversation. */
  interactionFacing?:{scene:number;slot:number;id:number;direction:number};
  /** Native 52303, written by manual contact and CHNA65. */
  savedInteractionDirection?:number;
  /** Native input sample and mode registers, not party controls. */
  chnaInput?:OriginalInputRegisters;
  activeChapter?:number;
  chnaLead?:ChnaLeadPose;
  /** Live EB19 map pointers and the separately held ABC1 leader
   * pointer (-1), projected as immutable parsed inline text. */
  chnaCaptions?:Record<number,ActorCaption>;
  /** Native 148CB type3 projection for the separately held lead. */
  chnaLeadHidden?:boolean;
  /** Number of loads since the suspended CHNA parent was dispatched.
   * Parent coordinates are intentionally not rebound to another room. */
  chnaLoads?:number;
  /** Original slot4 is a temporary nonparty actor during CHNA choreography.
   * Preserve its packed backing record for the bounded restore projection. */
  chnaTemporaryLead?:{record:EntityRecord;position:number;actor:MapwLiveActor};
  /** Hidden live slot4 registers retained after 3A until native
   * overwrite/reload. The descriptor still addresses the shared pool. */
  chnaRestoredLead?:{record:EntityRecord;position:number;actor:MapwLiveActor};
  chnaCamera?:CinematicCameraState;
  /** Explicit native byte_52334, including force-next value 30. */
  chnaSweepPhase?:number;
  /** Opt-in to the original packed-map scheduler for new host sessions. */
  packedSweeps?:true;
  /** Native control registers, separate from rendering and real time. */
  chnaControls?:{control:number;savedControl?:number;hudX?:number;hudY?:number;dialogueTimer?:number;skipDialoguePause?:boolean};
  elapsedSubtick?:number;
  /** 6CA2B: absolute world counter, distinct from CHNA elapsed and sweep phase. */
  worldSubtick?:number;
  chnaPalette?:ChnaPaletteState;
  /** Native global F6 tint registers, separate from VGA palette. */
  chnaTint?:BattleTintRegisters;
  chnaParty?:ChnaPartyState;
  chnaAudio?:{current:number[];saved?:number[]};
  chnaPresentation?:{defaultFrameDelay?:number;frameDelay?:number;timingWords?:number[];fadeStep?:number;hudSuppressed?:boolean;cursorGuard?:boolean;cursorEnabled?:boolean;paletteCurrent?:number[];paletteTransition?:number;musicReleaseRequested?:boolean;mapImageControl?:number;mapImageArchive?:number;mapImageNext?:number;mapImageIndex?:number;mapImageReleased?:boolean;screenTextStyle?:ScreenTextStyle;daylight?:OriginalDaylightState};
}
export type MapwWorldEvent=
  |{kind:'player-move';from:number;to:number;direction:number;collision?:number}
  |{kind:'field-contact';scene:number;slot:number;reference:number;cell:number;input:'keyboard'|'bump';step:number;flags:number;side?:PathDirection}
  |{kind:'pointer-contact';scene:number;slot:number;reference:number;x:number;y:number}
  |{kind:'region-contact';scene:number;cell:number;region:TriggerRegion}
  |{kind:'frame';slot:number;frame:AnimationFrame}
  |{kind:'camera';camera:CinematicCameraState}
  |{kind:'packed-sweep';headers:number;visited:number;executed:number;opcodes:Record<string,number>;nextPhase:number}
  |{kind:'caption-clear';selector:number;targets:number[]}
  |{kind:'caption-set';selector:number;targets:number[];caption:ActorCaption}
  |{kind:'control';opcode:number;words:number[]}
  |{kind:'clock';source:'chna-60'|'main-frame';before:WorldRecoveryClock;after:WorldRecoveryClock;pulse?:RecoveryPulse}
  |{kind:'palette';opcode:number;words:number[]}
  |{kind:'party';opcode:number;id?:number;slot?:number;words:number[]}
  |{kind:'battle-presentation';opcode:0x1c|0x56;id:number;animation:number;advances:number;
    mapFrame?:BattleMapActorFrame}
  |{kind:'battle-result-behavior';slot:number;id:number;program:number}
  |{kind:'battle-result-direction';slot:number;id:number;direction:number}
  |{kind:'battle-result-type';slot:number;id:number;from:number;to:number}
  |{kind:'battle-result-path';opcode:0x52|0x53;slot:number;id:number;from:number;to:number;target:number;pathSlot?:number}
  |{kind:'battle-entry-geometry';encounter:number;geometry:BattleEntryGeometry}
  |{kind:'battle-map-return';encounter:number;geometry:BattleEvacuationReturn}
  |{kind:'battle-map-sweep';summary:BattleMapSweepSummary}
  |{kind:'post-restore-map-sweep';summary:BattleMapSweepSummary}
  |{kind:'battle-map-restore';slot:number;id:number;animation:number;preserved:boolean}
  |{kind:'battle-retreat';encounter:number;anchor:number;sweeps:number;actors:OrdinaryDefeatPlan['retreat']['actors']}
  |{kind:'battle-result';encounter:number;outcome:1|2;phase:'resolved'|'prepared'|'restored';actions:number;rngCursor:number}

  |{kind:'presentation-request';opcode:number;words:number[];service:'fade-refresh'|'cursor-hud'|'music-release'|'music-configure'|'sample-release'|'sample-play'|'map-restore'}
  |{kind:'scene-load';from:number;to:number;raw:number;mode:'ordinary'|'GO'|'BN'|'TS'|'MT';sourceHeader:number;destinationHeader:number;sceneChapter:number;spawn:number;direction:number;hiddenLead:boolean;hiddenFollowers:boolean;exitPresentation:boolean;packedTargets:number;releasedPaths:number;music:'replace'|'preserve';musicWords?:number[];paletteWords?:number[]}
  |{kind:'type';slot:number;type:number}
  |{kind:'sound';slot:number;sound:AnimationSound}
  |{kind:'path-search';slot:number;target:number;found:boolean;attempts:number|null;proof?:RawScratchFailureProof}
  |{kind:'random';slot:number;draw:RandomDraw}
  |{kind:'move';slot:number;from:number;to:number;direction:number}
  |{kind:'place';slot:number;from:number;to:number;reason:'search-failed'|'pool-exhausted'|'path-end'|'explicit-target'|'live-edit'}
  |{kind:'temporary-lead';phase:'begin'|'restore';position:number}
  |{kind:'collision';slot:number;target:number;collision:'hard'|'leader'}
  |{kind:'script';request:MapwScriptRequest}
  |{kind:'patch';patch:MapwOperandPatch}
  |{kind:'edit';header:number;slots:number[];field:number;value:number;nativeNoop?:true}
  |{kind:'header-edit';header:number;offset:number;value:number}
  |{kind:'transfer';from:number;to:number;sourceSlot:number;destinationSlot:number};
export interface MapwWorldResult{
  kind:'advanced'|'waiting'|'delay'|'stopped'|'inactive'|'prepared'|'blocked'|'script';
  state:MapwWorldState;events:MapwWorldEvent[];slot:number;opcode?:number;address?:number;reason?:string;
}
export interface MapwWorldResources{
  loadGrid:(entry:SceneEntry)=>TileGrid;
  loadPalette?:(entry:SceneEntry)=>readonly number[];
  mapTravelDestination?:(region:number)=>number|undefined;
  sampleInfo?:(id:number)=>WaveInfo;
  automaticSampleRequestInfo?:(id:number)=>AutomaticSampleRequestInfo;
  recruitment?:(id:number,override?:RecruitmentOverride)=>RecruitmentResource;
  animations:AnimationCatalog;
  validateFrame:(frame:AnimationFrame)=>void;
  /** Field-only native draw diagnostics do not invalidate the GF cursor. */
  validateFieldFrame?:(frame:AnimationFrame)=>void;
  /** Original 4MiB allocation and map+50000h are verified for the
   * installed engine; allow proven search-result projection only. */
  projectProvenScratchFailure?:boolean;
  frameSize?:(frame:AnimationFrame)=>{width:number;height:number};
  randomStream?:Uint8Array;
}
/** Partial, explicitly bounded world-service integration; see MAPW_OPCODES.
 * A service with unavailable side effects blocks transactionally.
 * No game content is synthesized, and no historical campaign is invoked. */
export const MAPW_WORLD_SERVICE_OPS=Object.freeze([2,3,7,10,11,12,13,16,17,18,19,26,27,28,29,30,31,32]);
const hidden=(type:number)=>[3,8,9,13,14].includes(type);
const uint=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const dword=(lo:number,hi:number)=>lo+65536*hi;
const packedFields:Partial<Record<number,keyof EntityRecord>>={
  0:'field00',2:'field02',4:'signed04',5:'signed05',6:'field06',8:'field08',9:'field09',
  10:'field10',11:'field11',12:'field12',14:'field14',16:'field16',18:'field18',20:'field20'
};
function copy(s:MapwWorldState):MapwWorldState{
  return {...s,world:s.world.fork(),globals:structuredClone(s.globals),actors:structuredClone(s.actors),
    ...(s.detachedPathSlots?{detachedPathSlots:s.detachedPathSlots.slice()}:{}),
    ...(s.pathPool?{pathPool:copyOriginalPathPool(s.pathPool)}:{}),
    ...(s.lookupScratch?{lookupScratch:{...s.lookupScratch}}:{}),...(s.patches?{patches:structuredClone(s.patches)}:{}),...(s.pendingScript?{pendingScript:{...s.pendingScript}}:{}),...(s.fieldRegion?{fieldRegion:{...s.fieldRegion}}:{}),...(s.interactionFacing?{interactionFacing:{...s.interactionFacing}}:{}),
    ...(s.chnaInput?{chnaInput:{...s.chnaInput}}:{}),
    ...(s.leader?{leader:{...s.leader}}:{}),...(s.chnaLead?{chnaLead:structuredClone(s.chnaLead)}:{}),...(s.chnaCaptions?{chnaCaptions:structuredClone(s.chnaCaptions)}:{}),...(s.chnaCamera?{chnaCamera:{...s.chnaCamera}}:{}),...(s.chnaTemporaryLead?{chnaTemporaryLead:structuredClone(s.chnaTemporaryLead)}:{}),...(s.chnaRestoredLead?{chnaRestoredLead:structuredClone(s.chnaRestoredLead)}:{}),...(s.chnaControls?{chnaControls:{...s.chnaControls}}:{}),...(s.chnaPalette?{chnaPalette:structuredClone(s.chnaPalette)}:{}),...(s.chnaTint?{chnaTint:structuredClone(s.chnaTint)}:{}),...(s.chnaParty?{chnaParty:structuredClone(s.chnaParty)}:{}),...(s.chnaAudio?{chnaAudio:structuredClone(s.chnaAudio)}:{}),...(s.chnaPresentation?{chnaPresentation:structuredClone(s.chnaPresentation)}:{})};
}
function blankActor(r:EntityRecord):MapwLiveActor{return {prepared:false,remainingDelay:r.field11};}
function direction(n:number):PathDirection{
  if(![0,2,4,6].includes(n))throw new Error('Unsupported original cardinal direction '+n);
  return n as PathDirection;
}
function rectOverlap(a:{x:number;y:number;width:number;height:number},b:{x:number;y:number;width:number;height:number}){
  return a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
}
class Draft{
  readonly state:MapwWorldState;readonly entry:SceneEntry;readonly sec:EntitySection;readonly grid:TileGrid;
  readonly events:MapwWorldEvent[]=[];
  battleLiveTypes?:Record<number,number>;
  constructor(source:MapwWorldState,private readonly res:MapwWorldResources,readonly battleMap=false,readonly battleSlots?:ReadonlySet<number>,
    battleLiveTypes?:Readonly<Record<number,number>>,readonly deferReturnSounds=false,
    readonly battleFacing?:BattleMapFacingRegisters){
    this.battleLiveTypes=battleLiveTypes?{...battleLiveTypes}:undefined;
    this.state=copy(source);this.entry=this.state.world.entry(source.entryId);
    this.sec=this.state.world.editHeader(this.entry.headerOffset);this.grid=res.loadGrid(this.entry);
    if(this.sec.records.length!==this.state.actors.length||this.grid.cells.length!==this.grid.width*this.grid.height)
      throw new Error('Invalid original map/actor projection');
  }
  actor(slot:number){
    const r=this.sec.records[slot],a=this.state.actors[slot];
    if(!r||!a||(slot<5&&!(slot===4&&this.state.chnaTemporaryLead)&&!(slot<(this.state.chnaParty?.count??0)&&this.state.chnaParty?.slots[slot].id===r.field00)))throw new Error('World service requires a nonparty original entity slot');
    return {r,a};
  }
  /** Dynamic original type23 occupancy is hard; other NPC occupancy
   * is not a hard wall. Original leader contact side effects need
   * the later contact dispatcher, so never suppress such a collision. */
  hardGrid(except:number,markRestricted=false):TileGrid{
    const cells=this.grid.cells.slice(),g={...this.grid,cells};
    for(let i=5;i<this.sec.records.length;i++){
      const r=this.sec.records[i],type=this.battleLiveTypes?.[i]??r.field08;
      if(i===except||type!==23&&!(markRestricted&&[8,9,10,11,13].includes(type))||!r.field06)continue;
      const p=offsetToTile(g,this.sec.prefixValues[i]),w=r.field06>>>8,h=r.field06&255;
      if(p.x+w>g.width||p.y+h>g.height)throw new Error('Hard entity footprint outside original grid');
      for(let y=p.y;y<p.y+h;y++)for(let x=p.x;x<p.x+w;x++)cells[y*g.width+x]|=type===23?0x80000000:0x10000000;
    }
    return g;
  }
  footprint(slot:number){
    const {r}=this.actor(slot),width=r.field06>>>8,height=r.field06&255;
    if((!width)!==(!height))throw new Error('Partial nonzero packed footprint not yet migrated');
    return {width,height};
  }
  leaderAt(x:number,y:number){
    if(x<0||x>=this.grid.width||y<0||y>=this.grid.height)return false;
    if(this.grid.cells[y*this.grid.width+x]&0x20000000)return true;
    const lead=this.state.leader;if(!lead||this.state.chnaTemporaryLead||this.state.chnaLeadHidden)return false;
    return rectOverlap({x,y,width:1,height:1},{...offsetToTile(this.grid,lead.offset),width:lead.width,height:lead.height});
  }
  collision(slot:number,target:number,g:TileGrid,scriptMode=false):'hard'|'leader'|'clear'{
    const {r,a}=this.actor(slot),{width,height}=this.footprint(slot);
    const p=offsetToTile(g,target);
    if(this.battleMap||width===0&&height===0)return 'clear';
    if(p.x+width>g.width||p.y+height>g.height)return 'hard';
    let hit=false;
    const contact=a.contactWord??r.field18;
    // @1DC30 checks bit31 before bit29, in row order. Types16/17
    // and the 20000000h contact latch allow passage through leader.
    for(let y=p.y;y<p.y+height;y++)for(let x=p.x;x<p.x+width;x++){
      if(g.cells[y*g.width+x]&0x80000000)return 'hard';
      if(!scriptMode&&this.leaderAt(x,y)){
        hit=true;
        if(r.field08!==16&&r.field08!==17&&!(contact&0x20000000))return 'leader';
      }
    }
    if(!hit&&a.contactWord!==undefined)a.contactWord=contact&0x0fffffff;
    return 'clear';
  }
  request(slot:number,reference:number,cause:MapwScriptRequest['cause']){
    if(!uint(reference,65535))throw new Error('Script reference outside original word');
    if(this.state.pendingScript)throw new Error('Nested original script request needs continuation service');
    const request:MapwScriptRequest={scene:this.entry.id,slot,reference,cause};
    this.state.pendingScript=request;this.events.push({kind:'script',request:{...request}});
  }
  /** @1EE8A followed by @1D2C4 or @1DB53. Type22 dispatches
   * low 15 bits immediately; other types use the original counter
   * and high-bit suppression. The live dword is separate from MAPA. */
  onCollision(slot:number){
    const {r,a}=this.actor(slot);
    if(r.field08===5||r.field08===24)this.draw(slot,r.field10);
    else this.draw(slot,r.field10,true);
    let value=a.contactWord??r.field18;
    if(r.field08===22){this.request(slot,value&0x7fff,'collision');return;}
    if(value&0x8000)return;
    a.contactWord=(value+0x10000)>>>0;
    if(!(value&0x80000))return;
    a.contactWord=((value+0x10000000)&0xfff0ffff)>>>0;
    if(value&65535)this.request(slot,value&65535,'collision');
  }
  /** @1D935 scans w+3 by h+3 starting one row and cell before
   * anchor. For safety, use valid map cells only; original unchecked
   * reads beyond the decoded grid are not emulated. */
  proximity(slot:number){
    const {r}=this.actor(slot),{width,height}=this.footprint(slot);
    const raw=this.sec.prefixValues[slot];
    if((raw-this.grid.dataOffset)%4){
      originalMapByteAnchor(this.grid,raw);
      const stride=this.grid.width*4,limit=this.grid.dataOffset+this.grid.cells.length*4;
      // 1D935/1D98A use raw byte addresses, including unaligned DWORDs.
      // Do not reinterpret bit29 as the aligned tile's leader flag.
      for(let y=0;y<height+3;y++)for(let x=0;x<width+3;x++){
        const at=raw-stride-4+y*stride+x*4;
        if(at>=limit)return false;
        if(readOriginalMapDword(this.grid,at,i=>this.projectedCell(this.grid,i))&0x20000000){
          this.request(slot,r.field14,'proximity');return true;
        }
      }
      return false;
    }
    const p=offsetToTile(this.grid,raw);
    for(let y=p.y-1;y<p.y+height+2;y++)for(let x=p.x-1;x<p.x+width+2;x++)
      if(this.leaderAt(x,y)){this.request(slot,r.field14,'proximity');return true;}
    return false;
  }
  /** @1C756: a direction change restarts the cursor; GF change
   * also resets it. Nonzero tile offsets and unsupported flags
   * require further original runtime geometry/animation services. */
  draw(slot:number,dir:number,reset=false){
    const {r,a}=this.actor(slot);direction(dir);r.field10=dir;
    if(!(r.field16&0x7fff)){delete a.cursor;return;}
    const initial:AnimationFrame=a.pose??{spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,
      flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,
      footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
    const cursor=!reset&&a.cursor?.direction===dir&&a.cursor.id===r.field16?{...a.cursor,frame:{...initial}}:
      (a.battleMapPhase2?this.res.animations.startBattleMapCursor(r.field16,dir,initial):a.variant?this.res.animations.startMapVariantCursor(r.field16,dir,initial,a.variant):this.res.animations.startCursor(r.field16,dir,initial));
    const step=this.res.animations.step(cursor,undefined,undefined,!this.battleMap),f=step.cursor.frame;
    // FC/FB are ignored in the original noncombat path @1C847/1C88C.
    // @1C8B4 sets FDD9 bit29 on FA even outside combat. The field
    // scheduler has no numeric hit consumer; keep the marker in the
    // explicit GF cursor without invoking a combat callback. Battle-owned
    // map actors and other unprojected geometry/effects remain guarded.
    const unsupportedFlags=this.battleMap?step.cursor.flags:step.cursor.flags&~0x20000000;
    if(this.battleMap&&(step.skippedBattleWords.length||(!this.deferReturnSounds&&step.sounds.length))||unsupportedFlags||f.tileOffsetX||f.tileOffsetY)
      throw new Error('Original linked/tile-shift or animation flag effect not yet integrated');
    (this.battleMap?this.res.validateFrame:(this.res.validateFieldFrame??this.res.validateFrame))(f);
    if(!uint(f.footprintWidth,255)||!uint(f.footprintHeight,255))throw new Error('Invalid GF geometry');
    r.field02=f.frameWord;r.field06=(f.footprintWidth<<8)|f.footprintHeight;
    r.signed04=f.offsetY;r.signed05=f.offsetX;
    // @1C756 clears 2352 on each draw; F5 ORs bit17 into B2D9.
    // Store the high bit separately from the packed u16 record.
    if(step.fieldPresentation?.tint)this.state.chnaTint=step.fieldPresentation.tint;
    if(step.fieldPresentation?.renderFlags)a.renderFlags=step.fieldPresentation.renderFlags;
    else delete a.renderFlags;
    a.cursor=step.cursor;a.pose={...f};this.events.push({kind:'frame',slot,frame:{...f}});
    for(const sound of step.sounds)this.events.push({kind:'sound',slot,sound:this.deferReturnSounds?copyReturnGfSound(sound):{...sound}});
  }
  prepare(slot:number){
    const {r,a}=this.actor(slot);
    if(a.prepared)return;
    if(!r.field00||hidden(r.field08))return;
    // @14FC1..150B1 unpacks field20 but clears path and animation
    // runtime offsets. A newly loaded room may have a nonzero MAPW PC
    // because another room's behavior transferred the resident.
    // This is packed-room activation, not a full live-save restore.
    if(r.field16&0x7fff)this.draw(slot,r.field10);
    a.prepared=true;
  }
  setType(slot:number,type:number,explicitLive=false){
    if(!uint(type,this.battleMap?65535:255))throw new Error('Live type outside supported range');
    const {r}=this.actor(slot);
    // @1D3A6/@1D3A9 (MAPW10), @1F81C (MAPW11/CHNA15):
    // MOVZX word -> the shared CEF9 dword, then @1CBC9 GF.
    // An existing explicit live column MUST supersede the packed byte;
    // preserve the legacy byte projection for ordinary narrow MAPW writes.
    // Wide/explicit writes retain their word until the packed restore.
    if(this.battleMap&&(explicitLive||type>255||this.battleLiveTypes?.[slot]!==undefined))
      (this.battleLiveTypes??={})[slot]=type;
    else r.field08=type;
    // @1CBC9 updates occupancy and advances animation even when hiding.
    this.draw(slot,r.field10);
  }
  private move(slot:number,target:number,dir:number,animate=true){
    const {r}=this.actor(slot),from=this.sec.prefixValues[slot];
    this.sec.prefixValues[slot]=target;r.field10=dir;
    if(animate)this.draw(slot,dir);
    if(from!==target)this.events.push({kind:'move',slot,from,to:target,direction:dir});
  }
  pool(){return this.state.pathPool??={};}
  descriptor(a:MapwLiveActor){return a.pathSlot??a.stalePathSlot;}
  private carriers(){
    return [...this.state.actors,
      ...(this.state.chnaRestoredLead?[this.state.chnaRestoredLead.actor]:[]),
      ...(this.state.chnaTemporaryLead?[this.state.chnaTemporaryLead.actor]:[])];
  }
  syncPoolViews(){
    const busy=new Set(originalPoolBusy(this.pool())),owners=new Set<number>();
    for(const a of this.carriers()){
      if(a.pathSlot===undefined)continue;
      if(!busy.has(a.pathSlot)){
        a.stalePathSlot=a.pathSlot;delete a.pathSlot;delete a.path;
      }else owners.add(a.pathSlot);
    }
    const detached=[...busy].filter(n=>!owners.has(n));
    if(detached.length)this.state.detachedPathSlots=detached;
    else delete this.state.detachedPathSlots;
  }
  release(a:MapwLiveActor){
    const slot=this.descriptor(a);
    // A battle overlay may be an external carrier, not a descriptor
    // in the live world's pool. Never free its same-numbered slot here.
    if(slot!==undefined&&this.carriers().includes(a))freeOriginalPathBuffer(this.pool(),slot);
    clearOriginalPath(a);this.syncPoolViews();
  }
  /** @1F833 releases busy byte even if the old descriptor now aliases
   * another allocated buffer. Retain the descriptor itself. */
  cancelPath(slot:number){
    const {r,a}=this.actor(slot),index=this.descriptor(a);
    r.field20=0;delete a.target;
    if(index!==undefined){
      freeOriginalPathBuffer(this.pool(),index);
      clearOriginalPath(a);a.stalePathSlot=index;
    }
    this.syncPoolViews();
  }
  detachPath(a:MapwLiveActor){
    clearOriginalPath(a);this.syncPoolViews();
  }
  /** @1DD7E scans busy bytes before overwriting the descriptor. */
  search(slot:number,target:number,markRestricted=false){
    const {a}=this.actor(slot),g=this.hardGrid(slot,markRestricted),pos=this.sec.prefixValues[slot],{width,height}=this.footprint(slot);
    const index=originalPoolFree(this.pool());
    this.detachPath(a);a.target=target;
    if(index===undefined)return false;
    const q=planOriginalMarkedPath(g,pos,target,this.battleMap?0:width,this.battleMap?0:height,true,{zeroFootprintPass:true,markRestricted});
    writeOriginalPathBuffer(this.pool(),index,q.rawBytes);
    if(q.path){a.path=q.path;a.pathSlot=index;}
    this.syncPoolViews();
    this.events.push({kind:'path-search',slot,target,found:!!q.path,attempts:q.attempts});
    return true;
  }
  advancePath(slot:number,scriptMode=false){
    const {r,a}=this.actor(slot),pos=this.sec.prefixValues[slot],index=this.descriptor(a);
    if(index===undefined)return true;
    const step=readOriginalPathStep(this.pool(),index,this.grid,pos);
    if(step.kind==='end'){this.release(a);return true;}
    const g=this.hardGrid(slot);r.field10=step.direction;
    const collision=this.collision(slot,step.offset,g,scriptMode);
    if(collision!=='clear'){
      this.events.push({kind:'collision',slot,target:step.offset,collision});
      if(collision==='leader')this.onCollision(slot);
      return false;
    }
    this.move(slot,step.offset,step.direction);
    commitOriginalPathStep(this.pool(),index,step);
    // The planned absolute route is observational only; its progress
    // follows the buffer even when another descriptor consumed it.
    for(const q of this.carriers())if(q.pathSlot===index&&q.path&&q.path.index<q.path.steps.length)q.path.index++;
    return false;
  }
  /** @1D9C6..1DB42: vertical first; the horizontal attempt may
   * succeed after a vertical obstruction. A later obstruction keeps
   * an accepted vertical displacement but does not advance animation. */
  private projectedCell(grid:TileGrid,index:number){
    const word=grid.cells[index];
    return (word|(this.leaderAt(index%grid.width,Math.floor(index/grid.width))?0x20000000:0))>>>0;
  }
  /** 1D9C6 uses the byte remainder of BC39, not a tile index.
   * Preserve residue across +/- stride and +/-4. Raw collision
   * reads use the same projected grid as aligned movement; no
   * arbitrary header or trailing allocation access is allowed. */
  private directRaw(slot:number,target:number,g:TileGrid){
    const {r,a}=this.actor(slot),start=this.sec.prefixValues[slot],p=originalMapByteAnchor(g,start),goal=originalMapByteAnchor(g,target);
    const {width,height}=this.footprint(slot),stride=g.width*4;
    a.target=target;let blocked=false,leaderBlocked=false;
    const attempt=(byteX:number,y:number,dir:PathDirection)=>{
      const next=g.dataOffset+y*stride+byteX;
      let collision:'hard'|'leader'|'clear'='clear',hit=false;
      if(byteX<0||byteX>=stride||y<0||y>=g.height)collision='hard';
      else if(!this.battleMap&&width&&height){
        const contact=a.contactWord??r.field18;
        scan:for(let dy=0;dy<height;dy++)for(let dx=0;dx<width;dx++){
          const word=readOriginalMapDword(g,next+dy*stride+dx*4,i=>this.projectedCell(g,i));
          if(word&0x80000000){collision='hard';break scan;}
          if(word&0x20000000){
            hit=true;
            if(r.field08!==16&&r.field08!==17&&!(contact&0x20000000)){
              collision='leader';break scan;
            }
          }
        }
        if(collision==='clear'&&!hit&&a.contactWord!==undefined)a.contactWord=contact&0x0fffffff;
      }
      if(collision!=='clear'){
        this.events.push({kind:'collision',slot,target:next,collision});blocked=true;leaderBlocked=collision==='leader';return;
      }
      blocked=false;leaderBlocked=false;p.byteX=byteX;p.y=y;this.move(slot,next,dir,false);
    };
    if(p.y!==goal.y){const dy=Math.sign(goal.y-p.y);attempt(p.byteX,p.y+dy,dy<0?0:2);}
    if(p.byteX!==goal.byteX){const dx=Math.sign(goal.byteX-p.byteX);attempt(p.byteX+dx*4,p.y,dx<0?4:6);}
    if(!blocked)this.draw(slot,r.field10);
    else if(leaderBlocked)this.onCollision(slot);
    return !blocked&&this.sec.prefixValues[slot]===target;
  }
  direct(slot:number,target:number){
    const {r,a}=this.actor(slot),g=this.hardGrid(slot);
    if((this.sec.prefixValues[slot]-g.dataOffset)%4||(target-g.dataOffset)%4)
      return this.directRaw(slot,target,g);
    const p=offsetToTile(g,this.sec.prefixValues[slot]),goal=offsetToTile(g,target);
    this.footprint(slot);a.target=target;let blocked=false,leaderBlocked=false;
    const attempt=(x:number,y:number,dir:PathDirection)=>{
      const next=g.dataOffset+4*(y*g.width+x);
      const collision=x<0||x>=g.width||y<0||y>=g.height?'hard':this.collision(slot,next,g);
      if(collision!=='clear'){
        this.events.push({kind:'collision',slot,target:next,collision});blocked=true;leaderBlocked=collision==='leader';return;
      }
      blocked=false;leaderBlocked=false;p.x=x;p.y=y;this.move(slot,next,dir,false);
    };
    if(p.y!==goal.y){const dy=Math.sign(goal.y-p.y);attempt(p.x,p.y+dy,dy<0?0:2);}
    if(p.x!==goal.x){const dx=Math.sign(goal.x-p.x);attempt(p.x+dx,p.y,dx<0?4:6);}
    if(!blocked)this.draw(slot,r.field10);
    else if(leaderBlocked)this.onCollision(slot);
    return !blocked&&this.sec.prefixValues[slot]===target;
  }
  /** @1D623: two original random draws, height first, width second.
   * For nonzero footprint/type !=18 the original premarks bit28
   * cells with all four tried-direction bits (@1EBF8). */
  randomPath(slot:number){
    const {r,a}=this.actor(slot);
    if(this.state.randomCursor===undefined||!this.res.randomStream)
      throw new Error('Original random stream/cursor required');
    const rng=new OriginalRandom(this.res.randomStream,this.state.randomCursor);
    const y=rng.draw(this.grid.height),x=rng.draw(this.grid.width);
    this.events.push({kind:'random',slot,draw:y},{kind:'random',slot,draw:x});
    this.state.randomCursor=rng.cursor;
    this.search(slot,this.grid.dataOffset+4*(y.remainder*this.grid.width+x.remainder),!!r.field06&&r.field08!==18);
    // @1D682: restore dispatcher PC and clear target even if no path.
    delete a.target;
  }
  /** @1D6E0: an optional signed byte displacement is accepted only
   * when unsigned (row-byte remainder + displacement) <= row stride.
   * Equality is an original next-row edge, not a strict row check. */
  leaderPath(slot:number,args:number[],clear:boolean){
    const {a}=this.actor(slot),lead=this.state.leader;
    if(!lead)throw new Error('Original leader offset required');
    let target=lead.offset;
    if(args.length){
      const delta=(args[1]<<16)>>16,stride=this.grid.width*4;
      const x=(target-this.grid.dataOffset)%stride;
      if(((x+delta)>>>0)<=stride)target+=delta;
    }
    offsetToTile(this.grid,target);
    this.search(slot,target);
    if(clear)delete a.target;
  }
  screenX(offset:number){
    if(this.state.viewportX===undefined)throw new Error('Original viewport X required');
    return (offsetToTile(this.grid,offset).x*8-this.state.viewportX)>>>0;
  }
  /** @1D847: use the original unsigned screen-X comparisons;
   * advance at most 20 path steps per instruction. At cap release a
   * path only when the actor has made no net displacement. */
  accelerated(slot:number){
    const {a}=this.actor(slot),start=this.sec.prefixValues[slot];
    // Mode 1 has no authoritative BF59 update/camera for repeated
    // accelerated moves yet. @1D10F returns with F479 zero on a
    // missing descriptor or FF; @1D8A1 then exits BEFORE reading BF59.
    // Admit only those two proven branches, never approximate motion.
    if(this.battleMap){
      const index=this.descriptor(a);
      if(index===undefined)return true;
      const b=this.pool()[index];
      if(a.pathSlot!==index||!b?.busy||b.bytes?.[b.cursor]!==255||
         this.carriers().some(q=>q!==a&&this.descriptor(q)===index))
        throw new Error('Original accelerated battle path needs live screen registers or exclusive terminal descriptor');
      return this.advancePath(slot);
    }
    if(this.descriptor(a)!==undefined&&this.state.viewportX===undefined)throw new Error('Original viewport X required');
    for(let i=1;i<=20;i++){
      if(this.advancePath(slot))return true;
      if(this.state.pendingScript)return false;
      if(i===20){
        if(this.sec.prefixValues[slot]===start)this.release(a);
        break;
      }
      const x=this.screenX(this.sec.prefixValues[slot]);
      if(x>0xffffffb0||x<=400)break;
    }
    return this.descriptor(a)===undefined;
  }
  /** @31E85: update the high-word GF variant, reset animation and
   * delay cursor, but do not force a frame advance. Ordinary GF
   * variants supported by AnimationCatalog are 0,2,4. */
  setVariant(slot:number,variant:number){
    const {a}=this.actor(slot);
    if(![0,2,4].includes(variant))throw new Error('Unimplemented GF variant '+variant);
    if(a.battleMapPhase2){
      if(variant===2)return;
      delete a.battleMapPhase2;delete a.cursor;a.remainingDelay=0;
    }
    if((a.variant??0)===variant)return;
    // Re-enter the same phase-2 map decoder used at battle setup.
    // A direct GF ignores the high word; a remap still uses the
    // existing bounded descriptor/health policy (no guessed 2/7).
    if(this.battleMap&&variant===2){a.battleMapPhase2=true;delete a.variant;}
    else a.variant=variant as 0|2|4;
    delete a.cursor;a.remainingDelay=0;
  }
  faceLeader(slot:number){
    // @1D904 compares raw unsigned screen bases, not the clamped
    // sprite-offset comparison used by CHNA 20E80. Battle AA01 is
    // independent of the party's current map anchor (@2F8CE).
    if(this.battleMap){
      const registers=this.battleFacing,actor=registers?.actorScreenX[slot],lead=registers?.leaderScreenX;
      if(actor===undefined||lead===undefined||!uint(actor,0xffffffff)||!uint(lead,0xffffffff))
        throw new Error('Original battle MAPW facing requires explicit BF59/AA01 registers');
      this.draw(slot,actor>lead?4:6);return;
    }
    const lead=this.state.leader,viewport=this.state.viewportX;
    if(!lead)throw new Error('Original leader offset required');
    if(viewport===undefined)throw new Error('Original viewport X required');
    const x=(offset:number)=>(originalMapByteAnchor(this.grid,offset).pixelX-viewport)>>>0;
    this.draw(slot,x(this.sec.prefixValues[slot])>x(lead.offset)?4:6);
  }
  /** CHNA's 01 updates occupancy without a GF step; MAPW10 calls
   * the different 1CBC9 wrapper. Keep this native distinction. */
  scriptType(slot:number,type:number){
    if(!uint(type,255))throw new Error('CHNA type outside packed range');
    const {r}=this.actor(slot);
    r.field08=type;this.events.push({kind:'type',slot,type});
  }
  scriptSelect(id:number,current:number,allowCurrent=false):number|undefined{
    if(id===65535&&allowCurrent){if(current<0||this.state.pendingScript?.cause==='system'||this.state.pendingScript?.cause==='region')throw new Error('Original system/region current scratch actor not migrated');if(this.state.chnaLoads)throw new Error('CHNA original current-entity continuation across load not migrated');return current;}
    const q=this.partySelection(id);
    if(q.miss)return undefined; // native 1C/23/24/56 check 2F8
    if(q.bank==='independent')return -1;
    this.actor(q.slot);return q.slot;
  }
  captionTargets(selector:number,slot:number){
    const targets:number[]=[];
    if(selector&0x8000){
      for(const [i,r] of this.sec.records.entries())if(r.field00===(selector&0x7fff))targets.push(i);
    }else{
      const target=this.scriptSelect(selector,slot);
      if(target!==undefined)targets.push(target);
    }
    return targets;
  }
  setActorCaption(selector:number,slot:number,caption:ActorCaption,style:ScreenTextStyle){
    const targets=this.captionTargets(selector,slot);
    if(targets.some(n=>n>=0&&n<5))throw new Error('Original follower/temporary actor caption display not migrated');
    projectActorCaption(caption,0,0,style,targets.includes(-1)?'independent':'map');
    for(const target of targets)(this.state.chnaCaptions??={})[target]=structuredClone(caption);
    this.events.push({kind:'caption-set',selector,targets,caption:structuredClone(caption)});
  }
  scriptLeadDraw(animation?:number,dir?:number,dormantDirection=false){
    const p=this.state.chnaLead,lead=this.state.leader;
    if(!p||!lead||this.state.chnaTemporaryLead&&!dormantDirection)throw new Error('CHNA active party pose seed required');
    const id=animation??p.animation,d=direction(dir??p.direction);
    const cursor=animation===undefined&&p.cursor?.direction===d&&p.cursor.id===id?
      p.cursor:this.res.animations.startCursor(id,d,p.frame,true);
    const step=this.res.animations.step(cursor),f=step.cursor.frame;
    if(step.cursor.flags||f.tileOffsetX||f.tileOffsetY)throw new Error('CHNA party linked geometry not migrated');
    this.res.validateFrame(f);
    // 2812E copies the GF packed footprint directly. 27DEF skips
    // collision reads for a zero dword; this can occur in CHNA
    // presentation before a temporary-lead walk installs GF405.
    const empty=f.footprintWidth===0&&f.footprintHeight===0;
    if((!f.footprintWidth||!f.footprintHeight)&&!(empty&&this.state.pendingScript))
      throw new Error('Original zero footprint requires script-owned independent lead');
    const pos=offsetToTile(this.grid,lead.offset);
    if(!empty&&!originalFieldRowStarts(this.grid,pos.x,pos.y,f.footprintWidth,f.footprintHeight))
      throw new Error('CHNA party footprint outside map allocation');
    Object.assign(p,{animation:id,direction:d,frame:{...f},cursor:step.cursor});
    lead.width=f.footprintWidth;lead.height=f.footprintHeight;
    this.events.push({kind:'frame',slot:0,frame:{...f}});
    for(const sound of step.sounds)this.events.push({kind:'sound',slot:0,sound:{...sound}});
  }
  camera(){
    const s=this.state.chnaCamera;
    if(!s)throw new Error('Explicit original camera seed required');
    return CinematicCamera.restore(s,{x:Math.max(0,this.grid.width-40),y:Math.max(0,this.grid.height-25)});
  }
  saveCamera(c:CinematicCamera){
    this.state.chnaCamera=c.snapshot;this.state.viewportX=c.snapshot.x*8;
    this.events.push({kind:'camera',camera:c.snapshot});
  }
  /** @1FEC2 map-first: include dormant/hidden records and native slot4
   * shadow. Never skip a first match just because it is not projectable. */
  mapSelection(id:number){
    return lookupOriginalMap(this.sec.records,id,this.state.chnaTemporaryLead?undefined:this.state.chnaRestoredLead?.record);
  }
  partySelection(id:number){
    const lead=this.state.chnaLead;
    return lookupOriginalPartyFirst(lead?[this.state.chnaTemporaryLead?0:lead.id]:[],this.sec.records,id,
      this.state.chnaTemporaryLead?undefined:this.state.chnaRestoredLead?.record);
  }
  scriptPathSlot(id:number){
    const q=this.mapSelection(id);
    if(q.miss){
      if(!this.state.lookupScratch)throw new Error('Original CHNA path actor lookup miss: '+id+' (slot190 registers not seeded)');
      return ORIGINAL_LOOKUP_SCRATCH_SLOT;
    }
    if(q.slot!==4||this.state.chnaTemporaryLead||!this.state.chnaRestoredLead)this.actor(q.slot);
    return q.slot;
  }
  /** Native 1F774 places an actor without a collision search. Keep
   * this visibly distinct from a walked step. Decoded grid bounds
   * remain mandatory; unsafe native reads are not emulated. */
  scriptPlace(slot:number,target:number,reason:Extract<MapwWorldEvent,{kind:'place'}>['reason'],redraw=true){
    const {r,a}=this.actor(slot),from=this.sec.prefixValues[slot],p=offsetToTile(this.grid,target);
    this.sec.prefixValues[slot]=target;
    // 1F774 -> 1CBC9 -> 1C756 updates GF geometry after the anchor
    // write. Bound the NEW footprint, not the old frame's geometry.
    // The transaction still rejects a genuinely out-of-map footprint.
    // 1F774/205B3 do not cancel F479 or its shared path buffer.
    if(redraw)this.draw(slot,r.field10);
    const {width,height}=this.footprint(slot);
    // 1F774 stores the anchor; 1CD4C returns before installing
    // occupancy for type3. A hidden resident may be staged across
    // a row edge before the subsequent explicit show/path commands.
    // Keep the complete footprint inside the decoded allocation and
    // retain the ordinary rectangular guard for other placements.
    const hiddenStaging=reason==='live-edit'&&slot>=5&&r.field08===3&&
      !!originalFieldRowStarts(this.grid,p.x,p.y,width,height);
    if(!hiddenStaging&&(p.x+width>this.grid.width||p.y+height>this.grid.height))
      throw new Error('CHNA placement footprint outside decoded map');
    this.events.push({kind:'place',slot,from,to:target,reason});
  }
  /** @20C7F/20470 disable autonomous MAPW, free old path, then
   * invoke the same original marked-path and forty-slot pool. Native
   * fallback places at the explicit target when search cannot allocate
   * or produce a path. Never invent a target or report a walked route. */
  scriptPathSearch(slot:number,target:number){
    if(slot===ORIGINAL_LOOKUP_SCRATCH_SLOT){
      const s=this.state.lookupScratch!;
      const from=s.position;
      const q=searchOriginalScratchPath(s,this.pool(),this.hardGrid(slot),target,this.state.viewportX??0,(this.state.chnaCamera?.y??0)*8,this.res.projectProvenScratchFailure===true);
      this.syncPoolViews();
      if(q.allocated)this.events.push({kind:'path-search',slot,target,found:q.found,attempts:q.attempts,...(q.proof?{proof:q.proof}:{})});
      if(!q.found)this.events.push({kind:'place',slot,from,to:s.position,reason:q.allocated?'search-failed':'pool-exhausted'});
      return;
    }
    offsetToTile(this.grid,target);
    const {r,a}=this.actor(slot);
    r.field12=0;this.cancelPath(slot);
    // 20CBB/2049B prescan: no call to 1DCF6 if all busy.
    // Thus the canceled target/PC and old descriptor remain.
    if(originalPoolFree(this.pool())===undefined){this.scriptPlace(slot,target,'pool-exhausted');return;}
    this.search(slot,target);r.field20=4;
    if(this.descriptor(a)===undefined)this.scriptPlace(slot,target,'search-failed');
  }
  scriptArrive(slot:number,temporary:boolean){
    const {r,a}=this.actor(slot);
    if(a.target===undefined)throw new Error('CHNA path target register missing');
    this.scriptPlace(slot,a.target,'path-end');
    if(temporary){r.field16=23;delete a.variant;delete a.battleMapPhase2;}
    this.draw(slot,r.field10,true);
  }
  /** Native 39 takes one grouped step. 53 repeats while screen X is
   * outside [-79,400] under the unsigned original comparisons.
   * The original explicit script mode suppresses leader-contact tests,
   * not hard terrain. A stuck offscreen loop is diagnosed, not spun. */
  scriptPathStep(slot:number,temporary:boolean){
    if(slot===ORIGINAL_LOOKUP_SCRATCH_SLOT){
      stepOriginalScratchPath(this.state.lookupScratch!,this.pool(),this.grid,this.state.viewportX??0,(this.state.chnaCamera?.y??0)*8);
      this.syncPoolViews();return;
    }
    const {r,a}=this.actor(slot);
    if(this.sec.prefixValues[slot]===(a.target??0)||this.descriptor(a)===undefined){
      this.scriptArrive(slot,temporary);return;
    }
    if(!temporary&&this.state.viewportX===undefined)throw new Error('CHNA script path viewport required');
    for(let i=0;i<500;i++){
      const from=this.sec.prefixValues[slot];
      const ended=this.advancePath(slot,true);
      if(ended){this.scriptArrive(slot,temporary);return;}
      // @1D25F subtracts the behavior PC before collision testing.
      r.field20=(r.field20-2)&65535;
      if(temporary)return;
      const x=this.screenX(this.sec.prefixValues[slot]);
      if(x>0xffffffb0||x<=400)return;
      if(from===this.sec.prefixValues[slot])throw new Error('Original offscreen CHNA path blocked without progress');
    }
    throw new Error('Original CHNA path step safety budget exhausted');
  }
  /** @20450 / 2FFC3 copies lead into reserved slot4, GF405,
   * clears its behavior and original party occupancy. FFFFFFFF
   * leaves no path, for scripts that only need a temporary actor. */
  beginTemporaryLead(lo:number,hi:number){
    const p=this.state.chnaLead,lead=this.state.leader,r=this.sec.records[4];
    if(!p||p.id!==1||!lead||this.state.chnaTemporaryLead||!r||r.field00||r.field08!==3||
       this.sec.records.slice(0,4).some((r,i)=>i<(this.state.chnaParty?.count??0)?
         r.field00!==this.state.chnaParty!.slots[i].id:r.field00!==0))
      throw new Error('CHNA temporary lead requires explicit lead, bound followers and free original slot4');
    // 2FFC3 overwrites slot4's descriptor without freeing its
    // buffer. The hidden old slot must not become a second owner.
    delete this.state.chnaRestoredLead;
    this.detachPath(this.state.actors[4]);
    this.state.chnaTemporaryLead={record:{...r},position:this.sec.prefixValues[4],actor:structuredClone(this.state.actors[4])};
    this.sec.prefixValues[4]=lead.offset;
    Object.assign(r,{field00:p.id,field02:p.frame.frameWord,signed04:p.frame.offsetY,signed05:p.frame.offsetX,
      field06:(lead.width<<8)|lead.height,field08:0,field10:p.direction,field11:0,field12:0,field14:0,field16:405,field18:0,field20:0});
    this.state.actors[4]={prepared:true,remainingDelay:0,pose:{...p.frame}};
    this.draw(4,r.field10,true);
    this.events.push({kind:'temporary-lead',phase:'begin',position:lead.offset});
    if(lo!==65535||hi!==65535)this.scriptPathSearch(4,dword(lo,hi));
  }
  /** @20546 hides slot4 without clearing ID, position, target or
   * F479. Keep the full supported live shadow until map reload or
   * 2FFC3 overwrites it; it is not an extra visible actor. */
  private captureRestoredLead(){
    const {r,a}=this.actor(4),position=this.sec.prefixValues[4];
    this.state.chnaRestoredLead={record:{...r,field08:3},position,actor:structuredClone(a)};
  }
  private unmountTemporaryLead(){
    const saved=this.state.chnaTemporaryLead;
    if(!saved)throw new Error('CHNA temporary lead not active');
    this.sec.records[4]={...saved.record};this.sec.prefixValues[4]=saved.position;
    this.state.actors[4]=structuredClone(saved.actor);delete this.state.chnaTemporaryLead;
    this.syncPoolViews();
  }
  /** Temporarily address the hidden native slot4 without making
   * it visible to a field sweep or moving the independent lead. */
  private withTemporaryLead(action:()=>void){
    if(this.state.chnaTemporaryLead){action();return;}
    const q=this.state.chnaRestoredLead,r=this.sec.records[4];
    if(!q||!this.state.pendingScript||!r||r.field00||r.field08!==3||
       q.record.field08!==3||q.record.field00!==this.state.chnaLead?.id)
      throw new Error('CHNA temporary lead not active');
    this.state.chnaTemporaryLead={record:{...r},position:this.sec.prefixValues[4],actor:structuredClone(this.state.actors[4])};
    this.sec.records[4]={...q.record};this.sec.prefixValues[4]=q.position;
    this.state.actors[4]=structuredClone(q.actor);
    delete this.state.chnaRestoredLead;
    action();
    // A repeated 3A restores and unmounts the scratch itself.
    if(this.state.chnaTemporaryLead){this.captureRestoredLead();this.unmountTemporaryLead();}
  }
  restoreTemporaryLead(){
    this.withTemporaryLead(()=>{
      const p=this.state.chnaLead,lead=this.state.leader;
      if(!p||!lead)throw new Error('CHNA temporary lead pose seed missing');
      const {r,a}=this.actor(4),position=this.sec.prefixValues[4],dir=r.field10,pose=a.pose;
      if(!pose)throw new Error('CHNA temporary lead pose missing');
      this.captureRestoredLead();this.unmountTemporaryLead();
      lead.offset=position;p.direction=dir;p.frame={...pose};delete p.cursor;
      this.scriptLeadDraw(23,dir);
      this.events.push({kind:'temporary-lead',phase:'restore',position});
    });
  }
  /** Same native routines as MAPW, with CHNA-specific selector and
   * type semantics. Only representable live fields are accepted. */
  /** @20772: native first matching live actor, allocate slot=count
   * (max four followers), copy only original fields, restart GF.
   * The stat/skill row is resolved from the supplied original SM/ORC.
   * Roster motion and transition remain a separate service boundary. */
  recruit(id:number,behavior:number){
    const p=this.state.chnaParty;
    if(!p)throw new Error('Explicit native party registers required');
    if(p.count>=4)return;
    const selection=this.mapSelection(id);
    if(selection.miss)throw new Error('Original recruitment actor lookup miss: '+id+' (native scratch recruitment not migrated)');
    const source=selection.slot;
    if(source<5)return;
    if(partyIndex(p,id)>=0)throw new Error('Original recruitment would duplicate active roster identity');
    if(!this.res.recruitment)throw new Error('Original recruitment resources required');
    const {r,a}=this.actor(source),slot=p.count,dest=this.sec.records[slot];
    if(!dest||dest.field00!==0&&dest.field08!==3||this.state.chnaTemporaryLead)
      throw new Error('Original recruitment destination is not a free follower slot');
    // @2077F -> 1CD03 removes source occupancy, NOT its path.
    // @20851 clears only destination F479; source may be moving,
    // arrived or hidden. Retain its descriptor and busy byte.
    this.detachPath(this.state.actors[slot]);
    if(p.count&&!p.followers)throw new Error('Original persistent follower words required');
    const profile=this.res.recruitment(id,p.recruitmentOverrides?.[id]);
    const next=makeRecruitedSlot(profile,p.slots[slot].equipment[4]);
    p.slots[slot]=next;
    // @207AE..2082B installs the original roster's GF and behavior;
    // conversation/contact words in the resident roster slot are not
    // copied from the source actor by 43. Preserve explicit original
    // dormant words; synthetic callers without the resident array
    // must provide a clear reserved slot.
    const persistent=p.dormantLoad?.[slot];
    if(!persistent&&(dest.field14||dest.field18))throw new Error('Explicit dormant follower words required');
    (p.followers??=[]).push({id,animation:r.field16,behavior,conversation:persistent?.conversation??0,
      contactWord:persistent?.contactWord??0,delayWord:(a.remainingDelay<<8)|r.field11});
    p.count++;
    this.sec.prefixValues[slot]=this.sec.prefixValues[source];
    Object.assign(dest,{field00:id,field02:r.field02,signed04:r.signed04,signed05:r.signed05,
      field06:r.field06,field08:17,field11:r.field11,field12:behavior,field16:r.field16,field20:0});
    // Native 43 leaves destination direction intact; validate its GF.
    this.state.actors[slot]={prepared:true,remainingDelay:a.remainingDelay,...(a.pose?{pose:{...a.pose}}:{})};
    this.draw(slot,dest.field10,true);
    const g=this.footprint(slot),pos=offsetToTile(this.grid,this.sec.prefixValues[slot]);
    // @207AE..2082B copies C2xx geometry unchanged; no nonzero
    // footprint requirement. Some original follower GFs use 0×0,
    // and the shared occupancy/path services already accept it.
    if(pos.x+g.width>this.grid.width||pos.y+g.height>this.grid.height)
      throw new Error('Original recruited footprint outside map');
    r.field08=3;validateChnaParty(p);
    this.events.push({kind:'party',opcode:0x43,id,slot,words:[id,behavior]});
  }
  dismiss(id:number,inventory:readonly ItemStack[]):ItemStack[]{
    const p=this.state.chnaParty;
    if(!p)throw new Error('Explicit native party registers required');
    validateInventory(inventory);
    if(!p.count)return inventory.map(x=>({...x}));
    // @20D90 calls the map-only portion of 1FA1B, not the
    // independent leader table. First match outside active followers
    // is an ordinary nonmember/no-op.
    const selection=this.mapSelection(id);
    if(selection.miss||selection.slot>=p.count)return inventory.map(x=>({...x}));
    const slot=selection.slot;
    const {r,a}=this.actor(slot);
    if(r.field00!==id)throw new Error('Original dismissal slot identity mismatch');
    // @20E17 calls occupancy removal, which immediately returns
    // for party slots. @300E8 swaps all live columns; neither a
    // moving nor a terminal path is freed by dismissal.
    if(!this.res.recruitment)throw new Error('Original mutable recruitment row binding required');
    const original=this.res.recruitment(id,p.recruitmentOverrides?.[id]);
    if(original.skills.length!==p.slots[slot].skills.length)throw new Error('Original recruitment skill storage size mismatch');
    let bag=inventory.map(x=>({...x}));
    for(const item of dismissPartySlot(p,slot)){
      const next=exchangeInventory(bag,0,item);
      if(!next)throw new Error('Original dismissal inventory exchange failed');
      bag=next;
    }
    r.field00=0;r.field08=3;
    // @300E8 swaps all live arrays through slot3, including dormant
    // records. This is not a respawn of the original hidden NPC.
    for(let i=slot;i<3;i++){
      [this.sec.records[i],this.sec.records[i+1]]=[this.sec.records[i+1],this.sec.records[i]];
      [this.sec.prefixValues[i],this.sec.prefixValues[i+1]]=[this.sec.prefixValues[i+1],this.sec.prefixValues[i]];
      [this.state.actors[i],this.state.actors[i+1]]=[this.state.actors[i+1],this.state.actors[i]];
    }
    this.events.push({kind:'party',opcode:0x54,id,slot,words:[id]});
    return bag;
  }
  /** @148F0..14971: reconstruct resident followers for a room
   * entry, including the original hidden-map type. This is neither
   * arbitrary live save restoration nor copying stale old-map poses. */
  loadFollowers(offset:number,dir:number,hiddenFollowers:boolean){
    const party=this.state.chnaParty;
    if(!party)return;
    validateChnaParty(party);
    const count=party.count,followers=party.followers??[];
    if(followers.length!==count)throw new Error('Original persistent follower load words required');
    const pos=offsetToTile(this.grid,offset);direction(dir);
    for(let i=0;i<count;i++){
      const f=followers[i],r=this.sec.records[i];
      if(!r||r.field00)throw new Error('Original destination follower slot unavailable');
      this.sec.prefixValues[i]=offset;
      Object.assign(r,{field00:f.id,field08:hiddenFollowers?3:17,field10:dir,field11:f.delayWord&255,
        field12:f.behavior,field14:f.conversation,field16:f.animation,field18:f.contactWord&65535,field20:0});
      this.state.actors[i]={prepared:false,remainingDelay:f.delayWord>>>8,contactWord:f.contactWord};
      if(!hiddenFollowers){
        this.prepare(i);
        const g=this.footprint(i);
        if(pos.x+g.width>this.grid.width||pos.y+g.height>this.grid.height)throw new Error('Original loaded follower footprint outside map');
      }
    }
  }
  /** @21068 calls 11C57 directly. The main loop's 1186F/frame_step
   * calls the same routine. CHNA 1E deliberately calls 11B0D,
   * skipping frame_delta; a draw or off-map sweep is NOT a clock tick. */
  clockTick(source:'chna-60'|'main-frame'){
    const p=this.state.chnaParty,c=this.state.chnaControls;
    if(!p||!c||this.state.worldSubtick===undefined||this.state.elapsedSubtick===undefined)
      throw new Error('Explicit original clock and five recovery slots required');
    const before:WorldRecoveryClock={
      ...this.state.globals.worldTime,subtick:this.state.worldSubtick,
      elapsedHours:this.state.globals.elapsedTime.hours,elapsedMinutes:this.state.globals.elapsedTime.minutes,
      elapsedSubtick:this.state.elapsedSubtick,control:c.control
    };
    const r=tickWorldRecovery(before,p.slots,p.slots[4].level);
    this.state.globals.worldTime={hour:r.clock.hour,minute:r.clock.minute};
    this.state.globals.elapsedTime={hours:r.clock.elapsedHours,minutes:r.clock.elapsedMinutes};
    this.state.worldSubtick=r.clock.subtick;this.state.elapsedSubtick=r.clock.elapsedSubtick;c.control=r.clock.control;
    for(let i=0;i<5;i++){p.slots[i].hp=r.party[i].hp;p.slots[i].mp=r.party[i].mp;}
    this.events.push({kind:'clock',source,before,after:r.clock,...(r.pulse?{pulse:r.pulse}:{})});
  }
  scriptCommand(slot:number,op:number,args:number[]){
    const [a,b]=args;
    switch(op){
      case 1:case 10:{
        // @15320 sets 2317=31Ch (physical slot199). @1F380..1F3A7
        // is a pure zero-extended conversation dword write. Region
        // roots have no live current actor: never write follower 0.
        // Do not extend this to opcode01 (occupancy side effects),
        // system roots, or an unresolved current slot after load.
        if(op===0x0a&&!(a&0x8000)&&this.state.pendingScript?.cause==='region'&&!this.state.chnaLoads){
          if(!uint(a,0x7fff)||this.sec.records.length>ORIGINAL_LOOKUP_SCRATCH_SLOT)throw new Error('Invalid original region conversation register');
          this.state.regionConversation=a;
          this.events.push({kind:'control',opcode:op,words:[a]});
          break;
        }
        if(!(a&0x8000)&&(this.state.chnaLoads||this.state.pendingScript?.cause==='system'||this.state.pendingScript?.cause==='region'))throw new Error('CHNA original current-entity continuation/scratch not migrated');
        const target=a&0x8000?a&0x7fff:slot,value=a&0x8000?b:a;
        if(op===1)this.scriptType(target,value);
        else this.actor(target).r.field14=value;
        break;
      }
      case 0x15:{
        const [selector,field]=args,header=this.header(selector);
        if(header===this.entry.headerOffset&&field!==65535&&field!==9999&&
          ![0,6,8,10,11,12,14,16,18,20,26].includes(field&0x7fff))
          throw new Error('Unverified CHNA live field '+(field&0x7fff));
        this.edit(args,true);break;
      }
      case 0x17:this.transfer(args);break;
      case 0x1c:case 0x56:{
        const target=this.scriptSelect(a,slot,op===0x1c);
        // @1F9DC/@20F65: lookup miss returns without a frame.
        if(target===undefined)break;
        if(target===-1){this.scriptLeadDraw(op===0x1c?b:undefined);break;}
        const {r,a:live}=this.actor(target);
        if(op===0x1c){r.field16=b;delete live.variant;delete live.battleMapPhase2;this.draw(target,r.field10,true);}
        else this.draw(target,r.field10);
        live.prepared=true;
        break;
      }
      case 0x29:
        // @20154 writes A801, then calls 27F48. @20450 clears
        // A741 (party ID), not A801/AB81. @2FFC3 copied A801
        // to slot4 B609 already: the direction registers are
        // independent until @20546 restores B609 into A801.
        this.scriptLeadDraw(undefined,a,true);break;
      case 0x24:{
        // @1FEEC..1FF60: the same selector clears EB19/ABC1.
        // This subset installs map captions and the independent lead caption.
        const targets=this.captionTargets(a,slot);
        for(const target of targets)if(this.state.chnaCaptions)delete this.state.chnaCaptions[target];
        if(this.state.chnaCaptions&&!Object.keys(this.state.chnaCaptions).length)delete this.state.chnaCaptions;
        this.events.push({kind:'caption-clear',selector:a,targets});break;
      }
      case 0x55:{
        const from=this.partySelection(a),to=this.partySelection(b);
        if(this.state.viewportX===undefined)throw new Error('CHNA facing viewport required');
        const x=(target:ReturnType<Draft['partySelection']>)=>{
          if(target.miss){
            const scratch=this.state.lookupScratch;
            if(!scratch)throw new Error('CHNA facing lookup fallback not migrated: slot190 registers not seeded');
            const x=(scratch.screenX+scratch.offsetX)>>>0;
            return x>=0x8fffffff?0:x;
          }
          if(target.bank==='independent'){
            if(!this.state.leader||!this.state.chnaLead)throw new Error('CHNA facing leader pose required');
            return originalHorizontalFacingPixelX(originalMapByteAnchor(this.grid,this.state.leader.offset).pixelX,this.state.chnaLead.frame.offsetX,this.state.viewportX!);
          }
          const {r,a}=this.actor(target.slot);
          return originalHorizontalFacingPixelX(originalMapByteAnchor(this.grid,this.sec.prefixValues[target.slot]).pixelX,a.pose?.offsetX??r.signed05,this.state.viewportX!);
        };
        const d=originalHorizontalFacing(x(from),x(to));
        if(from.miss){
          const scratch=this.state.lookupScratch!;
          // Native 55 writes direction even for the fallback slot.
          // With GF=0, 1C756 returns before changing its old direction.
          if(scratch.animation&0x7fff)throw new Error('Original slot190 nonzero GF continuation not migrated');
          scratch.direction=d;
          if(scratch.flags!==undefined)scratch.flags=(scratch.flags&0xbfffffff)>>>0;
        }else if(from.bank==='independent'){if(this.state.chnaLead!.direction!==d)this.scriptLeadDraw(undefined,d);}
        else {const {r,a:live}=this.actor(from.slot);if(r.field10!==d){this.draw(from.slot,d);live.prepared=true;}}
        break;
      }
      case 0x22:
        // 1FE1A: three target words from base, then low transition byte.
        if(args.length!==1||!uint(a,65535))throw new Error('Invalid original palette restore word');
        this.state.globals.palette.target=this.state.globals.palette.base.slice() as [number,number,number];
        this.state.globals.palette.transition=a&255;
        this.events.push({kind:'palette',opcode:op,words:args.slice()});break;
      case 0x65:
        if(args.length!==1||!uint(a,65535))throw new Error('Invalid native saved direction word');
        this.state.savedInteractionDirection=a;
        this.events.push({kind:'control',opcode:op,words:args.slice()});break;
      case 0x67:case 0x68:
        if(args.length||!this.state.chnaInput)throw new Error('Explicit original input register seed required');
        this.state.chnaInput=setOriginalInputMode(this.state.chnaInput,op===0x67);
        this.events.push({kind:'control',opcode:op,words:[]});break;
      case 0x73:{
        if(args.length!==2||!uint(a,65535)||!uint(b,65535))throw new Error('Invalid original skill removal words');
        const p=this.state.chnaParty,q=this.mapSelection(a);
        // @212B0 -> 1FEC2 (map-only); 1D9B1[EBX] selects a
        // skill-list pointer. Never substitute independent leader ID
        // on lookup miss. Require the represented numeric row.
        if(!p||q.miss||q.slot!==4&&q.slot>=p.count||p.slots[q.slot].id!==a)
          throw new Error('Original skill removal needs bound native map-slot skill row');
        p.slots[q.slot].skills=removeSkillSlot(p.slots[q.slot].skills,b);
        this.events.push({kind:'party',opcode:op,id:a,slot:q.slot,words:args.slice()});break;
      }
      case 0x60:this.clockTick('chna-60');break;
      case 0x43:this.recruit(a,b);break;
      case 0x6b:case 0x6a:case 0x66:{
        const p=this.state.chnaParty;if(!p)throw new Error('Explicit native party registers required');
        if(op===0x6b)restoreParty(p);
        else if(op===0x6a)insertPartySkill(p,a,b);
        else p.creativePoints=(p.creativePoints+a)>>>0;
        this.events.push({kind:'party',opcode:op,words:args.slice()});break;
      }
      case 7:case 8:case 0x45:case 0x49:case 0x5f:case 0x4d:case 0x4e:case 0x26:case 0x2c:case 0x2d:case 0x2e:{
        const p=this.state.chnaPresentation;
        if(!p)throw new Error('Explicit native presentation register seed required');
        if(op===7)p.frameDelay=a;
        else if(op===8)p.timingWords=args.slice();
        else if(op===0x45){
          this.state.globals.palette.target=args.slice(0,3) as [number,number,number];
          this.state.globals.palette.transition=args[3]&255;
        }else if(op===0x4d||op===0x4e){
          p.cursorGuard=op===0x4e;p.cursorEnabled=op===0x4e;p.hudSuppressed=op===0x4e;
          this.events.push({kind:'presentation-request',opcode:op,words:args.slice(),service:'cursor-hud'});
        }else if(op===0x26){
          const palette=this.state.chnaPalette,step=p.fadeStep;
          if(!palette||step===undefined||step<1||step>63)throw new Error('Original fade buffer/step required');
          palette.current=palette.current.map(()=>0);
          p.paletteCurrent=this.state.globals.palette.base.slice();
          this.state.globals.palette.target=this.state.globals.palette.base.slice() as [number,number,number];
          this.events.push({kind:'presentation-request',opcode:op,words:args.slice(),service:'fade-refresh'});
        }else if(op===0x49){
          // @20A19 selects an available sample channel. Emit the
          // original one-based sample request, not a fabricated channel.
          if(args.length!==2||!a||!args.every(n=>uint(n,65535)))
            throw new Error('Invalid original automatic sample operands');
          const request=this.res.automaticSampleRequestInfo?.(a);
          const accepted=request===undefined?!!this.res.sampleInfo?.(a).dataBytes:
            request.kind==='pcm'?!!request.info.dataBytes:
              uint(request.archiveBytes,0x8000)&&request.archiveBytes>=12;
          if(!accepted)throw new Error('Original automatic sample needs bounded archive resource');
          // Unknown native file type produces a null handle. Emit the
          // original request; the WebAudio PCM owner reports the
          // unplayable sample rather than blocking CHNA or faking audio.
          this.events.push({kind:'presentation-request',opcode:op,words:args.slice(),service:'sample-play'});
        }else if(op===0x5f){
          const info=this.res.sampleInfo?.(a);
          if(!info||args.length!==1||!a||!uint(a,65535)||!info.dataBytes)
            throw new Error('Original sample-ID release needs bounded WAV resource');
          this.events.push({kind:'presentation-request',opcode:op,words:args.slice(),service:'sample-release'});
        }else if(op===0x2d){
          // @201E4 reads buffer index, one-based WAV entry, channel,
          // play parameter. Retain the original register/request
          // contract; no assertion of physical audio playback.
          const info=this.res.sampleInfo?.(args[1]);
          if(!info||args.length!==4||!args.every(n=>uint(n,65535))||
             !args[1]||!uint(info.riffBytes,0xffffffff)||!info.dataBytes)
            throw new Error('Original direct sample needs bounded WAV resource');
          this.events.push({kind:'presentation-request',opcode:op,words:args.slice(),service:'sample-play'});
        }else if(op===0x2e){
          this.events.push({kind:'presentation-request',opcode:op,words:args.slice(),service:'sample-release'});
        }else{
          p.musicReleaseRequested=true;
          this.events.push({kind:'presentation-request',opcode:op,words:args.slice(),service:'music-release'});
        }
        this.events.push({kind:'control',opcode:op,words:args.slice()});break;
      }
      case 0x44:{
        const p=this.state.chnaPresentation,palette=this.state.chnaPalette;
        if(!p||!palette)throw new Error('Original tone registers and VGA buffer required');
        p.paletteCurrent=args.slice();this.state.globals.palette.target=args.slice() as [number,number,number];
        for(let i=0;i<768;i++){
          const tone=args[i%3];if(tone===128)continue;
          const value=Math.min(63,((Math.imul(palette.fadeBase[i],(tone-128)>>>0)>>>7)+palette.fadeBase[i])&255);
          palette.current[i]=value;palette.reference[i]=value;
        }
        this.events.push({kind:'palette',opcode:op,words:args.slice()});break;
      }
      case 2:case 3:case 4:case 5:case 6:case 0x58:case 0x59:{
        if(!this.state.chnaPalette)throw new Error('Explicit original VGA palette seed required');
        this.state.chnaPalette=applyChnaPalette(this.state.chnaPalette,op,args);
        if(op===0x59)this.state.globals.palette.target=this.state.globals.palette.base.slice() as [number,number,number];
        this.events.push({kind:'palette',opcode:op,words:args.slice()});break;
      }
      case 0x36:case 0x37:case 0x3c:case 0x3d:case 0x3e:case 0x42:{
        const c=this.state.chnaControls;
        if(!c)throw new Error('Explicit native control register seed required');
        switch(op){
          case 0x36:c.hudX=a;c.hudY=b;c.control&=0xdf;break;
          case 0x37:c.control|=0x20;break;
          case 0x3c:c.skipDialoguePause=true;break;
          case 0x3d:c.savedControl=c.control;c.control|=0x14;break;
          case 0x3e:if(c.savedControl===undefined)throw new Error('Original saved control byte required');c.control=(c.control&0xeb)|(c.savedControl&0x14);break;
          case 0x42:c.dialogueTimer=a;break;
        }
        this.events.push({kind:'control',opcode:op,words:args.slice()});break;
      }
      case 0x2f:this.state.globals.elapsedTime={hours:0,minutes:0};this.state.elapsedSubtick=0;
        this.events.push({kind:'control',opcode:op,words:[]});break;
      case 0x38:this.beginTemporaryLead(a,b);break;
      case 0x39:this.withTemporaryLead(()=>this.scriptPathStep(4,true));break;
      case 0x3a:this.restoreTemporaryLead();break;
      case 0x3b:this.withTemporaryLead(()=>{
        const {r,a}=this.actor(4);
        if(a.target===undefined)throw new Error('CHNA temporary target missing');
        this.scriptPlace(4,a.target,'explicit-target',false);r.field16=23;delete a.cursor;delete a.variant;delete a.battleMapPhase2;
      });break;
      case 0x52:{
        const target=this.scriptPathSlot(a);
        if(b===65535&&!this.state.leader)throw new Error('CHNA relative path needs original lead anchor');
        const action=()=>this.scriptPathSearch(target,decodeScriptPathTarget(b,args[2],this.state.leader?.offset??0));
        if(target===4&&!this.state.chnaTemporaryLead)this.withTemporaryLead(action);else action();
        break;
      }
      case 0x53:{
        const target=this.scriptPathSlot(a),action=()=>this.scriptPathStep(target,false);
        if(target===4&&!this.state.chnaTemporaryLead)this.withTemporaryLead(action);else action();
        break;
      }
      case 0x12:case 0x13:{
        const c=this.camera();c.target(op===0x12?'y':'x',a);this.saveCamera(c);break;
      }
      case 0x0e:{
        const c=this.camera();c.shift((a<<16)>>16,(b<<16)>>16);this.saveCamera(c);break;
      }
      default:throw new Error('CHNA shared service not implemented');
    }
  }
  header(selector:number){
    return selector===0x8000?this.entry.headerOffset:this.state.world.catalog.headerForSelector(selector);
  }
  section(header:number){
    return header===this.entry.headerOffset?this.sec:this.state.world.editHeader(header);
  }
  /** @1F5E3: first or all matching records; remote writes are byte
   * addressed, current-map writes use the original live-field dispatch.
   * 270F supports the verified first music word; other raw offsets and auxiliary array selectors remain blocked. */
  edit(args:number[],allowFollowerAlias=false){
    const [selector,field,actor,value,high]=args,header=this.header(selector),live=header===this.entry.headerOffset;
    if(field===9999){
      // 1F611 writes a word to header+third operand before live/packed
      // record dispatch. Offset 16 is the first native music word.
      if(selector===0x8000||args.length!==4||actor!==16)throw new Error('Unsupported original raw MAPA header edit');
      this.state.world.setFirstMusicWord(header,value);
      this.events.push({kind:'header-edit',header,offset:actor,value});return;
    }
    const sec=this.section(header),slots:number[]=[];
    for(let i=0;i<sec.records.length;i++)if(sec.records[i].field00===(actor&0x7fff)){
      slots.push(i);if(!(actor&0x8000))break;
    }
    const nativeNoop=live&&allowFollowerAlias&&(field&0x7fff)===26;
    for(const slot of slots){
      if(live){
        // @1F7BC..1F8FB: field 0x1A matches none of the native
        // live-array cases, and bit14 is clear. The original
        // dispatcher consumes the operand and returns unchanged.
        // This is not a packed-record write beyond offset21.
        if(nativeNoop)continue;
        if((field&0x7fff)===0&&slot<4&&allowFollowerAlias){
          // 1F71D searches AC99 in physical slot order, including
          // active followers. 1F7CB writes AC99 only, not the
          // persistent roster/statistics owner. A contiguous CHNA
          // identity-edit sequence may temporarily expose a hidden
          // resident with the same ID. Do not migrate arbitrary
          // persistent roster identity changes through this service.
          const p=this.state.chnaParty,r=sec.records[slot],canonical=p?.slots[slot].id;
          if(!this.state.pendingScript||!p||slot>=p.count||!canonical||!r.field00||
             actor&0x8000||!uint(value,0x7fff)||!value||
             r.field00!==canonical&&value!==canonical||
             value!==canonical&&value!==r.field00&&sec.records.some((q,i)=>i!==slot&&q.field00===value))
            throw new Error('Unsupported original temporary follower identity alias');
          r.field00=value;continue;
        }
        const {r,a}=this.actor(slot);
        if(field===65535){
          // 1F768 -> 1F774 -> 1CBC9: replace the anchor and
          // refresh GF/occupancy without touching FAB9, F479,
          // E4D9 or the shared buffer cursor. Relative path bytes
          // are consumed from the new position, not replanned.
          this.scriptPlace(slot,dword(value,high),'live-edit');continue;
        }
        const off=field&0x7fff,key=packedFields[off];
        if(!key||off===9||off>=0x4000)throw new Error('Unmapped live record field '+off);
        // Live arrays are dwords; reject values not representable in
        // the current packed projection rather than silently truncate.
        if(off===0){
          // @1F7CB writes AC99 only. Identity is not the WSK id.
          // Keep all live geometry, GF, behavior and path columns.
          // Roster/empty-slot reassignment needs a separate owner.
          if(slot<5||!r.field00||!uint(value,65535)||!value)
            throw new Error('Original live identity edit needs a resident nonparty entity');
          r.field00=value;continue;
        }
        if(off===11){r.field11=value&255;a.remainingDelay=value>>>8;continue;}
        if(off===8){this.setType(slot,value);continue;}
        if(off===10){this.draw(slot,value);continue;}
        if(off===12){r.field12=value;this.cancelPath(slot);continue;}
        if(off===18){r.field18=value;delete a.contactWord;continue;}
        if(off===16){r.field16=value;delete a.cursor;delete a.variant;delete a.battleMapPhase2;continue;}
        if(off===4||off===5){
          if(value>127)throw new Error('Live pixel offset exceeds signed byte projection');
          r[key]=value;
          if(a.pose){if(off===4)a.pose.offsetY=value;else a.pose.offsetX=value;}
          continue;
        }
        r[key]=value;
        if(off===2&&a.pose){delete a.renderFlags;a.pose.frameWord=value;a.pose.frameIndex=value&1023;a.pose.flipX=!!(value&0x8000);}
        if(off===6){if(a.pose){a.pose.footprintWidth=value>>>8;a.pose.footprintHeight=value&255;}this.draw(slot,r.field10);}
      }else{
        if(field===65535){sec.prefixValues[slot]=dword(value,high);continue;}
        const off=field&0x7fff,byte=!!(field&0x8000),size=byte?1:2;
        if(off+size>22)throw new Error('Remote record write outside packed record');
        // Preserve actual byte/word write, including overlap with two
        // packed byte fields. Reuse the binary serializer.
        const bytes=writeEntitySection({prefixValues:[sec.prefixValues[slot]],records:[sec.records[slot]]});
        const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
        if(byte)v.setUint8(4+off,value);else v.setUint16(4+off,value,true);
        if(!byte&&off===12)v.setUint16(24,0,true);
        sec.records[slot]=readEntitySection(bytes,0,1).records[0];
      }
    }
    this.events.push({kind:'edit',header,slots,field,value:field===65535?dword(value,high):value,...(nativeNoop?{nativeNoop:true}:{})});
  }
  /** @1D3C7..1D5D4: copy seven packed behavioral fields, hide the
   * source, do NOT copy the target record's position/identity/geometry.
   * Active source already holds post-dispatch PC, as in the EXE. */
  transfer(args:number[]){
    const [source,sourceId,dest,destId]=args,from=this.state.world.catalog.headerForSelector(source),to=this.state.world.catalog.headerForSelector(dest),src=this.section(from),dst=this.section(to);
    const si=src.records.findIndex(r=>r.field00===sourceId);
    if(si<0)return;
    const di=dst.records.findIndex(r=>r.field00===destId);
    // Original source is hidden even when destination is absent.
    const s=src.records[si];
    const fields=['field08','field11','field14','field18','field12','field20','field16'] as const;
    const carried=Object.fromEntries(fields.map(k=>[k,s[k]]));
    if(from===this.entry.headerOffset){
      const {a}=this.actor(si);validateOriginalPathCarrier(a);
      // @1D477 copies the low word of the live contact register.
      if(a.contactWord!==undefined)carried.field18=a.contactWord&65535;
    }
    s.field08=3;
    if(di<0){this.events.push({kind:'transfer',from,to,sourceSlot:si,destinationSlot:-1});return;}
    Object.assign(dst.records[di],carried);
    if(to===this.entry.headerOffset){
      const {r,a}=this.actor(di);
      // @1D577..1D5CD writes only seven live columns and invokes
      // 1CBC9. No target/F479/position writes. Delay/contact are
      // zero-extended packed values. Preserve both endpoints' leases.
      a.remainingDelay=0;
      if(a.variant||a.battleMapPhase2)delete a.cursor;
      delete a.variant;delete a.battleMapPhase2;delete a.contactWord;a.prepared=true;
      this.draw(di,r.field10,false);
    }
    this.events.push({kind:'transfer',from,to,sourceSlot:si,destinationSlot:di});
  }
}
export class MapwWorldRuntime {
  constructor(readonly vm:MapwVM,private readonly res:MapwWorldResources){}
  /** A CHNA session owns the draft; these calls never mutate input. */
  chnaSetActorCaption(state:MapwWorldState,slot:number,selector:number,caption:ActorCaption,style:ScreenTextStyle):MapwWorldResult{
    try{
      const d=new Draft(state,this.res);
      d.setActorCaption(selector,slot,caption,style);
      return {kind:'advanced',state:d.state,events:d.events,slot,opcode:0x23};
    }catch(error){return {kind:'blocked',state,events:[],slot,opcode:0x23,reason:String(error)};}
  }
  hasFollowerIdentityAlias(state:MapwWorldState):boolean{
    const p=state.chnaParty;
    if(!p?.count)return false;
    const records=state.world.entry(state.entryId).entities.records;
    return p.slots.slice(0,p.count).some((a,i)=>records[i]?.field00!==a.id);
  }
  canContinueFollowerIdentityAlias(state:MapwWorldState,opcode:number,args:number[]):boolean{
    if(opcode===0x43)return true;
    if(opcode!==0x15||args.length!==4)return false;
    const e=state.world.entry(state.entryId),[selector,field,id]=args;
    if(selector!==0x8000&&state.world.catalog.headerForSelector(selector)!==e.headerOffset)return false;
    if((field&0x7fff)===0)return true;
    if((field&0x7fff)!==16)return false;
    // The original chained recruitment sequence prepares the
    // newly renamed nonparty source's GF before copying it.
    const matches=e.entities.records.flatMap((r,i)=>r.field00===(id&0x7fff)?[i]:[]);
    return (id&0x8000?matches:matches.slice(0,1)).every(i=>i>=5);
  }
  chnaCommand(state:MapwWorldState,slot:number,opcode:number,args:number[]):MapwWorldResult{
    try{
      const d=new Draft(state,this.res);
      if(this.hasFollowerIdentityAlias(state)&&!this.canContinueFollowerIdentityAlias(state,opcode,args))
        throw new Error('Original temporary follower identity alias must be restored before other world services');
      d.scriptCommand(slot,opcode,args);writeEntitySection(d.sec);
      return {kind:'advanced',state:d.state,events:d.events,slot,opcode};
    }catch(error){return {kind:'blocked',state,events:[],slot,opcode,reason:String(error)};}
  }
  /** @1FF86 -> 1537A -> 147ED: save old entity array, then
   * load destination packed records and reconstruct live state.
   * 153F0 is optional exit presentation, NOT the packed writeback.
   * This single-lead projection exposes presentation requests without
   * pretending to run the native fade, follower gathering or audio. */
  chnaTransition(state:MapwWorldState,args:number[]):MapwWorldResult{
    return this.transitionRoom(state,args,false);
  }
  /** @2977B -> 1537A: original PDA travel has its own permission
   * bit and region table, but shares the ordinary map owner. Never
   * create a fake CHNA request or accept an arbitrary raw selector. */
  pdaMapTravelAvailable(state:MapwWorldState){
    return originalMapTravelUnlocked(state.globals.flags)&&!state.pendingScript&&!state.fieldRegion&&!state.resumeProximity&&
      !state.interactionFacing&&!state.chnaLoads&&!state.chnaTemporaryLead&&!state.chnaLeadHidden&&!state.chnaInput?.mouseButtons&&
      state.chnaPresentation?.mapImageIndex===undefined;
  }
  pdaMapTravel(state:MapwWorldState,region:number):MapwWorldResult{
    try{
      if(!this.pdaMapTravelAvailable(state))throw Error('Original map travel requires unlocked ordinary field');
      const raw=this.res.mapTravelDestination?.(region);
      if(raw===undefined)throw Error('Unknown original map travel region');
      return this.transitionRoom(state,[raw],true);
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  /** Share the original ordinary map pack/load with field portals.
   * A portal is not a fabricated CHNA request; no parent slot or @@. */
  private transitionRoom(state:MapwWorldState,args:number[],fieldPortal:boolean):MapwWorldResult{
    const request=state.pendingScript,slot=request?.slot??-1;
    try{
      if(!state.chnaLead||!state.leader||
        (fieldPortal?!!request:!request||slot<5&&request.cause!=='system'&&request.cause!=='region'))
        throw new Error('Original transition needs matching field/CHNA owner and explicit lead');
      if(state.chnaTemporaryLead||state.resumeProximity||state.fieldRegion)
        throw new Error('Original transition with temporary lead, collision or remaining source-region rows not migrated');
      const [raw,suffix]=args;
      if(!uint(raw,65535)||raw<8||raw%2)throw new Error('Invalid original raw scene word index');
      const mode=args.length===1?'ordinary':suffix===0x474f&&args.length===3?'GO':
        suffix===0x4e42&&args.length===2?'BN':suffix===0x5354&&args.length===2?'TS':
        suffix===0x544d&&args.length===5?'MT':undefined;
      if(!mode||args.some(n=>!uint(n,65535)))throw new Error('Invalid original transition suffix');
      const source=new Draft(state,this.res),destination=source.state.world.entry(raw/2);
      const count=state.chnaParty?.count??0,followers=state.chnaParty?.followers??[];
      if(followers.length!==count||
        source.sec.records.slice(0,count).some((r,i)=>r.field00!==followers[i].id)||
        source.sec.records.slice(count,5).some(r=>r.field00)||
        (destination.headerOffset!==source.entry.headerOffset&&destination.entities.records.slice(0,5).some(r=>r.field00)))
        throw new Error('CHNA transition with unbound party slots not migrated');
      const g=this.res.loadGrid(destination),spawn=offsetToTile(g,destination.spawnOffset),dir=direction(destination.direction);
      if(g.width<40||g.height<25)throw new Error('Original transition viewport below native 40x25 bounds');
      let packedTargets=0,releasedPaths=originalPoolBusy(source.pool()).length;
      // @15128 clears the first four live party records before pack.
      // In this projection no actual packed party member is present.
      for(let i=0;i<4;i++){
        source.sec.records[i].field00=0;source.sec.records[i].field08=3;
      }
      // @151A5: nonzero live targets replace the position array
      // BEFORE the original records are written. This is not a walk.
      for(let i=5;i<source.sec.records.length;i++){
        const a=source.state.actors[i],r=source.sec.records[i];
        if(a.target!==undefined&&a.target!==0){
          offsetToTile(source.grid,a.target);
          source.sec.prefixValues[i]=a.target;packedTargets++;
        }
        if(a.contactWord!==undefined)r.field18=a.contactWord&65535;
      }
      writeEntitySection(source.sec);
      // Reload via SceneWorld after writeback: aliases sharing a header
      // must see the saved records, but never old live path leases.
      const loaded=this.create(source.state.world,destination.id,source.state.globals,
        {offset:destination.spawnOffset,width:state.leader.width,height:state.leader.height},
        {randomCursor:state.randomCursor,activeChapter:state.activeChapter,patches:state.patches,viewportX:0});
      loaded.pathPool=resetOriginalPathPool(source.pool());
      if(state.lookupScratch)loaded.lookupScratch={...state.lookupScratch};
      if(state.regionConversation!==undefined)loaded.regionConversation=state.regionConversation;
      if(state.chnaInput)loaded.chnaInput={...state.chnaInput};
      if(state.savedInteractionDirection!==undefined)loaded.savedInteractionDirection=state.savedInteractionDirection;
      if(request){loaded.pendingScript={...request};loaded.chnaLoads=(state.chnaLoads??0)+1;}
      // @1480C..14853 initializes the independent A8C1/AB81
      // player. @148B6..14971 tests AC29 bit15 only for the
      // counted follower CEF9 column, not independent lead draw
      // or input. The same distinction applies on fresh activation.
      const hiddenFollowers=!!(destination.flags&0x8000);
      loaded.chnaLeadHidden=false;
      loaded.chnaLead=structuredClone(state.chnaLead);delete loaded.chnaLead.cursor;
      // The native phase counter belongs to the scheduler, not to a
      // room. Do not manufacture an extra tick or reset it here.
      if(state.chnaSweepPhase!==undefined)loaded.chnaSweepPhase=state.chnaSweepPhase;
      if(state.packedSweeps)loaded.packedSweeps=true;
      if(state.chnaControls)loaded.chnaControls={...state.chnaControls};
      if(state.elapsedSubtick!==undefined)loaded.elapsedSubtick=state.elapsedSubtick;
      if(state.worldSubtick!==undefined)loaded.worldSubtick=state.worldSubtick;
      if(state.chnaParty)loaded.chnaParty=structuredClone(state.chnaParty);
      // @14F71..14FB6 loads the destination's ten music words
      // and copies them into the restore bank. TS @14F52 skips both.
      if(mode!=='TS'){
        const current=[...destination.musicIds,...destination.musicParameters];
        loaded.chnaAudio={current,saved:current.slice()};
      }else if(state.chnaAudio)loaded.chnaAudio=structuredClone(state.chnaAudio);
      if(state.chnaTint)loaded.chnaTint=structuredClone(state.chnaTint);
      if(state.chnaPresentation)loaded.chnaPresentation=structuredClone(state.chnaPresentation);
      if(state.chnaPalette){
        if(!this.res.loadPalette)throw new Error('Original destination VGA palette required');
        loaded.chnaPalette=createChnaPalette(this.res.loadPalette(destination));
        loaded.chnaPalette.renderControl=originalMapLoadRenderControl(state.chnaPalette.renderControl);
        if(loaded.chnaPresentation?.mapImageControl!==undefined)
          loaded.chnaPresentation.mapImageControl=originalMapLoadRenderControl(loaded.chnaPresentation.mapImageControl);
        loaded.chnaPalette.saved=state.chnaPalette.saved?.slice();
      }
      // 2D94D initializes palette current/target from the base words.
      // MT supplies temporary base words; 2001D restores prior base.
      const paletteWords=mode==='MT'?args.slice(2):undefined;
      loaded.globals.palette.target=(paletteWords??state.globals.palette.base).slice() as [number,number,number];
      resetFieldDaylight(loaded);
      const next=new Draft(loaded,this.res);
      next.scriptLeadDraw(23,dir);
      next.loadFollowers(destination.spawnOffset,dir,hiddenFollowers);
      // @14A92: lead x-18, y-12, clipped to the native viewport.
      next.saveCamera(new CinematicCamera({x:Math.max(0,Math.min(g.width-40,spawn.x-18)),y:Math.max(0,Math.min(g.height-25,spawn.y-12))},{x:g.width-40,y:g.height-25}));
      writeEntitySection(next.sec);
      const event:MapwWorldEvent={kind:'scene-load',from:state.entryId,to:destination.id,raw,mode,
        sourceHeader:source.entry.headerOffset,destinationHeader:destination.headerOffset,sceneChapter:destination.headerByte14,
        spawn:destination.spawnOffset,direction:dir,hiddenLead:loaded.chnaLeadHidden,hiddenFollowers,
        exitPresentation:!(source.entry.flags&0x8000)&&!(destination.flags&0x8000)&&mode!=='BN',
        packedTargets,releasedPaths,music:mode==='TS'?'preserve':'replace',...(mode==='TS'?{}:{musicWords:loaded.chnaAudio!.current.slice()}),...(paletteWords?{paletteWords}:{})};
      return {kind:'advanced',state:next.state,events:[event,...next.events],slot,opcode:0x27};
    }catch(error){return {kind:'blocked',state,events:[],slot,opcode:0x27,reason:String(error)};}
  }
  /** Isolated native 2FD50/2FF41 entry geometry. Use the actual
   * entry projection, ORC formation anchors, and camera registers.
   * No exploration record or combat profile is changed here. */
  /** Actual formal encounter bank, after native five-slot swaps.
   * @21A7D selects party GF from EXE data, @2F641 enemy GF from
   * ORC. @2FEF7 sets variant2/direction. This is a bounded restart
   * of the GF cursor for an explicit stock action, not the full
   * continuous native combat scheduler. */
  battleActionContext(state:MapwWorldState,encounter:EncounterDefinition,partyGF:ReadonlyMap<number,number>,camera?:{x:number;y:number}){
    const e=state.world.entry(state.entryId),grid=this.res.loadGrid(e);
    const screenOrigin=camera??{x:encounter.rawHeader[7],y:encounter.rawHeader[8]};
    const runtime=new OriginalBattleActionRuntime(this.res.animations,grid,this.res.validateFrame);
    const seed=(a:RuntimeActor):BattleActionActor=>{
      const slot=nativeCombatSlot(a),sourceSlot=a.side==='party'?a.sourceSlot!:slot;
      const record=e.entities.records[sourceSlot];
      const id=a.entityId,animation=a.side==='party'?partyGF.get(id):encounter.bindings[a.slot]?.definition.animation;
      if(!animation||!record||a.side==='enemy'&&record.field00!==id||
         a.side==='party'&&sourceSlot!==4&&record.field00!==id)
        throw new Error('Original phase15 GF/live binding missing');
      const position=a.positionOffset,pos=offsetToTile(grid,position),direction=a.side==='party'?encounter.partyDirection:encounter.enemyDirection;
      const old=a.side==='party'&&sourceSlot===4?state.chnaLead?.frame:state.actors[sourceSlot]?.pose;
      const initial:AnimationFrame=old?{...old}:{spriteId:record.field00,frameWord:record.field02,frameIndex:record.field02&1023,
        flipX:!!(record.field02&0x8000),offsetX:record.signed05,offsetY:record.signed04,
        footprintWidth:record.field06>>>8,footprintHeight:record.field06&255,tileOffsetX:0,tileOffsetY:0};
      const variant=a.hp<=(a.maxHp>>>2)?7:2;
      const step=this.res.animations.battleStep(animation,variant,direction,initial,{phaseWord:0,movementWord:1});
      this.res.validateFrame(step.cursor.frame);
      if(step.cursor.frame.tileOffsetX||step.cursor.frame.tileOffsetY||step.sounds.length||
         step.battleRegisters?.tint||step.battleRegisters?.linkedScreen?.length||step.battleRegisters?.videoFills?.length)
        throw new Error('Original phase15 idle GF seed needs unprojected entry effects');
      return {slot,id,type:a.entityType,position,target:position,home:position,direction,animation,variant,
        phaseWord:step.battleRegisters!.phaseWord,movementWord:step.battleRegisters!.movementWord,
        flags:(a.flags|step.cursor.flags)>>>0,hp:a.hp,maxHp:a.maxHp,frame:step.cursor.frame,cursor:step.cursor,
        screenX:(pos.x-screenOrigin.x)*8,screenY:(pos.y-screenOrigin.y)*8,targetLocks:0,savedAnimation:0,
        actionKind:0,actionBits:0,actionWord:0};
    };
    return {runtime,seed,records:e.entities.records.map(r=>({field00:r.field00,field08:r.field08})),screenOrigin:{...screenOrigin},sampleInfo:this.res.sampleInfo,
      palette:state.chnaPalette?structuredClone(state.chnaPalette):undefined,tint:state.chnaTint?structuredClone(state.chnaTint):undefined};
  }
  battleEntryGeometry(state:MapwWorldState,encounter:EncounterDefinition):BattleEntryGeometry|undefined{
    const e=state.world.entry(state.entryId),p=state.chnaParty,lead=state.chnaLead;
    if(!p||!lead||!state.leader)throw new Error('Original entry geometry requires party and lead');
    const bindings=encounter.bindings.map(b=>({b,slot:e.entities.records.findIndex(r=>r.field00===b.entityId)}));
    if(bindings.some(x=>x.slot<5)||new Set(bindings.map(x=>x.slot)).size!==bindings.length)
      throw new Error('Original entry geometry requires distinct map bindings');
    const combat=new Set(bindings.map(x=>x.slot));
    const candidates:EntryGeometryActor[]=e.entities.records.flatMap((r,slot)=>{
      if(slot<5||combat.has(slot))return [];
      const a:EntryGeometryActor={slot,id:r.field00,type:r.field08,flags:r.field09,behavior:r.field12,
        position:e.entities.prefixValues[slot],direction:r.field10,pixelX:r.signed05,pixelY:r.signed04};
      return originalEvacuationCandidate(a)?[a]:[];
    });
    if(!candidates.length)return undefined;
    const grid=this.res.loadGrid(e),camera=state.chnaCamera;
    // In existing core sessions without an explicit camera, do not
    // invent an evacuation viewport. The caller must provide it.
    if(!camera)throw new Error('Original evacuation requires camera seed');
    const actors:EntryGeometryActor[]=candidates.slice(),formation:FormationAnchor[]=[];
    const sourceSlots=[0,1,4,2,3];
    for(let slot=0;slot<5;slot++){
      const source=sourceSlots[slot];
      if(source!==4&&(source>=p.count||e.entities.records[source].field08===3))continue;
      const r=e.entities.records[source],position=source===4?state.leader.offset:e.entities.prefixValues[source];
      actors.push({slot,id:p.slots[source].id,type:0,flags:0x80000000,behavior:0,position,
        direction:source===4?lead.direction:r.field10,pixelX:0,pixelY:0});
      formation.push({slot,target:encounter.partyPositions[slot]});
    }
    for(const {b,slot} of bindings){
      const r=e.entities.records[slot];
      actors.push({slot,id:r.field00,type:0,flags:(r.field09|0x80000000|b.flags)>>>0,behavior:0,
        position:b.initialOffset??e.entities.prefixValues[slot],direction:r.field10,pixelX:r.signed05,pixelY:r.signed04});
      formation.push({slot,target:b.targetOffset});
    }
    return replayOriginalBattleEntry(grid,actors,formation,camera,{x:encounter.rawHeader[7],y:encounter.rawHeader[8]},
      encounter.rawHeader[2],encounter.rawHeader[3]);
  }
  battleEnemyWithdrawal(state:MapwWorldState,source:number,anchor:number):RetreatPlan{
    return projectSharedRetreatPath(this.res.loadGrid(state.world.entry(state.entryId)),source,anchor);
  }
  battleMapReturn(state:MapwWorldState,geometry:BattleEntryGeometry,observe?:(sample:EvacuationReturnSample)=>void):BattleEvacuationReturn{
    return replayOriginalEvacuationReturn(this.res.loadGrid(state.world.entry(state.entryId)),geometry,observe);
  }
  battleReturnGrid(state:MapwWorldState){return this.res.loadGrid(state.world.entry(state.entryId));}
  /** Seed from the actual result-phase explicit GF when available;
   * otherwise reconstruct the 2FEF7 phase2 pose from original MAPZ.
   * This is a local visual projection, never an exploration edit. */
  battleReturnGf(state:MapwWorldState,samples:readonly EvacuationReturnSample[],explicit:readonly BattleMapActorFrame[],enemyDirection:number){
    const entry=state.world.entry(state.entryId),grid=this.res.loadGrid(entry);
    direction(enemyDirection);
    const seeds:EvacuationGfSeed[]=(samples[0]?.actors??[]).map(a=>{
      const r=entry.entities.records[a.slot],live=state.actors[a.slot];
      if(a.slot<5||!r||r.field00!==a.id||!live||r.field09&3||!r.field12||entry.entities.prefixValues[a.slot]!==a.target)
        throw Error('Original return GF map binding mismatch');
      for(const sample of samples){const row=sample.actors.find(x=>x.slot===a.slot);if(!row)throw Error('Original return GF actor missing');offsetToTile(grid,row.position);}
      const e=explicit.find(f=>f.slot===a.slot);
      if(e){
        if(e.id!==a.id||e.header!==entry.headerOffset||e.position!==a.position||e.preserve||!e.actor.pose||!e.actor.cursor)
          throw Error('Original return GF explicit cursor binding mismatch');
        return {slot:a.slot,id:a.id,animation:e.record.field16,direction:e.record.field10,frame:e.actor.pose,cursor:e.actor.cursor,phase2:false};
      }
      // @1C76A..1C779 masks F159 with 7FFF and returns at 1CBC8
      // on zero. 2FEF7 still supplies the battle direction, and the
      // numeric return path still moves/releases the actor. Preserve
      // the validated packed WSK pose, with no fabricated GF cursor.
      if(!(r.field16&0x7fff)){
        const frame:AnimationFrame=live.pose??{spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,
          flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,
          footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
        this.res.validateFrame(frame);
        return {slot:a.slot,id:a.id,animation:r.field16,direction:enemyDirection,frame:{...frame},phase2:true};
      }
      // Without captured entry GF state require the first phase2 draw to
      // establish its own sprite and geometry rather than guess inherited values.
      const initial:AnimationFrame={spriteId:0,frameWord:0,frameIndex:0,flipX:false,offsetX:-999,offsetY:-999,
        tileOffsetX:0,tileOffsetY:0,footprintWidth:999,footprintHeight:999};
      let q:ReturnType<AnimationCatalog['battleStep']>;
      try{q=this.res.animations.battleStep(r.field16,2,enemyDirection,initial,{phaseWord:0,movementWord:0});}
      catch(error){
        // Direct MAPZ streams may omit FD and inherit the same validated
        // room-loader WSK/geometry used by the preserved 2FEF7 seed.
        // Do not extend this to remaps, unknown prefixes or other failures.
        if(this.res.animations.isBattleRemap(r.field16)||!(error instanceof Error)||error.message!=='Explicit animation has no WSK resource')throw error;
        const packed:AnimationFrame=live.pose??{spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,
          flipX:!!(r.field02&0x8000),offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,
          footprintWidth:r.field06>>>8,footprintHeight:r.field06&255};
        this.res.validateFrame(packed);
        q=this.res.animations.battleStep(r.field16,2,enemyDirection,packed,{phaseWord:0,movementWord:0});
      }
      // This reconstructs an earlier phase2 draw, not a new return draw.
      // Validate its requests but never replay them at the prepared boundary.
      const registers=returnGfRegisters(q,true);
      return {slot:a.slot,id:a.id,animation:r.field16,direction:enemyDirection,frame:q.cursor.frame,cursor:q.cursor,registers,phase2:true};
    });
    return projectOriginalEvacuationGf(samples,seeds,this.res.animations,this.res.validateFrame);
  }
  /** Read-only @2FCB3/@2FE44 compound return projection. The numeric
   * return and its GF draws are checked against the existing path samples.
   * All actors share the reset 40-buffer bank. After each direct draw the
   * map-only 2FBCC callback runs; @2FD2F tests *all* busy bytes, not just
   * evacuation descriptors. @34137 sets 75F1=15, @2FCC2 resets 75ED,
   * @2DB45 waits for 75E9>=75F1. Model nominal 15 counter ticks per
   * callback (no measured hardware/work time); @2FEA9 exits strictly
   * above 1200 before the busy test. Keep the actual last pose on snap.
   * No result of this projection is committed to the battle or field. */
  projectBattleReturnCallbacks(source:BattleMapDraft,samples:readonly EvacuationReturnSample[],
    stages:readonly EvacuationGfStage[],randomCursor:number){
    if(samples.length<3||samples.length!==stages.length||samples[0].phase!=='prepared'||samples.at(-1)?.phase!=='final')
      throw Error('Original compound return sample boundary');
    for(const [i,sample] of samples.entries()){
      const stage=stages[i],last=i===samples.length-1;
      if(sample.phase!==(i===0?'prepared':last?'final':'sweep')||sample.sweep!==(last?i-1:i)||
        stage.phase!==sample.phase||stage.sweep!==sample.sweep||stage.actors.length!==sample.actors.length||
        stage.actors.some((a,j)=>a.slot!==sample.actors[j].slot||a.id!==sample.actors[j].id||a.position!==sample.actors[j].position))
        throw Error('Original compound return sample/GF binding');
      for(const cue of stage.sounds??[]){
        if(stage.phase!=='sweep'||!stage.actors.some(a=>a.slot===cue.slot&&a.draw!=='none'))
          throw Error('Original compound return sound owner');
        copyReturnGfSound(cue.sound);
      }
    }
    const d=new Draft(source.state,this.res,true,new Set(source.slots),source.liveTypes);
    const returning=new Set(samples[0].actors.map(a=>a.slot)),preserved=new Set(source.slots);
    if(!returning.size||returning.size!==samples[0].actors.length||source.slots.some(slot=>returning.has(slot)))
      throw Error('Original compound return actor ownership');
    for(const a of [...d.state.actors,...(d.state.chnaRestoredLead?[d.state.chnaRestoredLead.actor]:[]),
      ...(d.state.chnaTemporaryLead?[d.state.chnaTemporaryLead.actor]:[])]){clearOriginalPath(a);delete a.target;}
    d.state.pathPool=resetOriginalPathPool(d.pool());delete d.state.detachedPathSlots;
    const setPose=(draft:Draft,stage:EvacuationGfStage)=>{
      for(const a of stage.actors){
        const {r,a:live}=draft.actor(a.slot),f=a.frame;
        if(!returning.has(a.slot)||r.field00!==a.id||r.field09&3)throw Error('Original compound return GF ownership');
        draft.sec.prefixValues[a.slot]=a.position;r.field10=a.direction;r.field02=f.frameWord;
        r.signed04=f.offsetY;r.signed05=f.offsetX;r.field06=(f.footprintWidth<<8)|f.footprintHeight;
        live.pose={...f};
      }
    };
    setPose(d,stages[0]);
    for(const row of samples[0].actors){
      const {a}=d.actor(row.slot),index=originalPoolFree(d.pool());
      const plan=planOriginalMarkedPath(d.grid,row.position,row.target,0,0,true,{zeroFootprintPass:true});
      if(index===undefined||!row.found||!row.active||!plan.path||!plan.rawBytes)
        throw Error('Original compound return path allocation');
      writeOriginalPathBuffer(d.pool(),index,plan.rawBytes);a.pathSlot=index;a.path=plan.path;a.target=row.target;
    }
    d.syncPoolViews();writeEntitySection(d.sec);
    let current:BattleMapDraft={...source,state:d.state,slots:source.slots.slice(),ticks:0};
    const overlay=(draft:BattleMapDraft)=>this.battleMapOverlays(draft).map(q=>({...q,type:battleMapLiveType(draft,q.slot)}));
    const output=[{stage:structuredClone(stages[0]),actors:overlay(current),busy:originalPoolBusy(d.pool()),summary:undefined as BattleMapSweepSummary|undefined}];
    const audioRequests:{sweep:number;owner:'return-gf'|'mapw';slot:number;sound:AnimationSound}[]=[];
    let rng=randomCursor,tick=0,elapsedTicks=0;
    let exitReason:'timer'|'pool-empty'='pool-empty';
    const planned=samples.length-2,nominalTicksPerSweep=15,timeoutTicks=1200;
    do{
      if(++tick>501)throw Error('Original compound return shared pool did not drain within budget');
      const step=new Draft(current.state,this.res,true,preserved,current.liveTypes);
      const previous=samples[Math.min(tick-1,planned)],sample=samples[Math.min(tick,planned)];
      for(const row of sample.actors){
        const {a}=step.actor(row.slot),old=previous.actors.find(x=>x.slot===row.slot);
        if(!old||old.id!==row.id)throw Error('Original compound return sample actor mismatch');
        if(old.active){
          const index=a.pathSlot;
          if(index===undefined||!step.pool()[index]?.busy)throw Error('Original compound return path lost');
          const q=readOriginalPathStep(step.pool(),index,step.grid,step.sec.prefixValues[row.slot]);
          if(q.kind==='end'){
            if(row.active||row.position!==old.position||row.moves!==old.moves)throw Error('Original compound return release mismatch');
            step.release(a);
          }else{
            if(!row.active||q.offset!==row.position||q.direction!==row.direction||row.moves-old.moves!==q.cells.length)
              throw Error('Original compound return movement mismatch');
            commitOriginalPathStep(step.pool(),index,q);a.path!.index++;
          }
        }else if(row.active||row.position!==old.position||a.pathSlot!==undefined)
          throw Error('Original compound return unexpected path');
      }
      const stage:EvacuationGfStage=tick<=planned?stages[tick]:{phase:'sweep',sweep:tick,
        actors:stages[planned].actors.map(a=>({...a,draw:'none'}))};
      setPose(step,stage);
      // 2FC27 advances the camera before 2FBCC. Retain the original
      // projected camera here; the renderer can still use its follow view.
      if(step.state.chnaCamera){const c=step.camera();c.advance();step.saveCamera(c);}
      writeEntitySection(step.sec);
      const protectedRows=()=>[...returning].map(slot=>({slot,record:step.sec.records[slot],position:step.sec.prefixValues[slot],actor:step.state.actors[slot]}));
      const before=JSON.stringify(protectedRows()),leases=new Map([...returning].flatMap(slot=>{
        const index=step.state.actors[slot].pathSlot;return index===undefined?[]:[[index,JSON.stringify(step.pool()[index])] as const];
      }));
      const q=this.battleMapSweep({...current,state:step.state},rng,true),entry=q.draft.state.world.entry(q.draft.state.entryId);
      // Limit to map-owned effects. Cross-owner writes, room changes,
      // unknown presentation and raw alias corruption are not approximated.
      if(q.draft.state.entryId!==source.state.entryId||q.summary.events.some(e=>
        !('slot' in e)||e.slot===undefined||!preserved.has(e.slot)||!['frame','move','path-search','random','type','collision','sound'].includes(e.kind)))
        throw Error('Original compound return unsupported callback effect');
      if(before!==JSON.stringify([...returning].map(slot=>({slot,record:entry.entities.records[slot],position:entry.entities.prefixValues[slot],actor:q.draft.state.actors[slot]})))||
        [...leases].some(([index,value])=>JSON.stringify(q.draft.state.pathPool?.[index])!==value)||q.draft.state.detachedPathSlots?.length)
        throw Error('Original compound return callback changed protected path/actor');
      // @2FE7D/@2FE99 direct GF precedes @2FEA4/2FBCC.
      // Only executed sweeps contribute; a late failure returns no receipt.
      for(const e of stage.sounds??[])audioRequests.push({sweep:tick,owner:'return-gf',slot:e.slot,sound:copyReturnGfSound(e.sound)});
      for(const e of q.summary.events)if(e.kind==='sound')audioRequests.push({sweep:tick,owner:'mapw',slot:e.slot,sound:copyReturnGfSound(e.sound)});
      current=q.draft;rng=q.summary.rngAfter;
      const busy=originalPoolBusy(current.state.pathPool??{});
      if(tick<planned&&!busy.length)throw Error('Original compound return premature pool drain');
      output.push({stage:structuredClone(stage),actors:overlay(current),busy,summary:structuredClone(q.summary)});
      elapsedTicks+=nominalTicksPerSweep;
      // @2FEB3 JA, not JAE; even if the bank emptied this sweep,
      // the timer branch takes precedence. Never execute later GF draws.
      if(elapsedTicks>timeoutTicks){exitReason='timer';break;}
    }while(tick<planned||originalPoolBusy(current.state.pathPool??{}).length);
    const busyAtExit=originalPoolBusy(current.state.pathPool??{});
    const lastSample=samples[Math.min(tick,planned)];
    const activeReturnSlots=lastSample.actors.filter(a=>a.active).map(a=>a.slot);
    // @2FEE0 clears native occupancy and writes BC39 from FAB9. It
    // does NOT release the pool, draw a GF frame, or run a callback.
    // Project only the terminal position write for this read-only view;
    // keep the actual last GF pose and the observed busy bytes as evidence.
    const finalStage:EvacuationGfStage={phase:'final',sweep:tick,
      actors:output.at(-1)!.stage.actors.map(a=>({...a,frame:{...a.frame},
        position:lastSample.actors.find(r=>r.slot===a.slot)!.target,draw:'none'}))};
    output.push({stage:finalStage,actors:overlay(current),busy:busyAtExit.slice(),summary:undefined});
    return {frames:output,sweeps:tick,extraSweeps:Math.max(0,tick-planned),unplayedSweeps:Math.max(0,planned-tick),rngAfter:rng,
      // Evidence only: the map reload and its occupancy cleanup still own any future commit.
      effects:{audioRequests,registers:{before:{flags:source.state.globals.flags.slice(),variables:source.state.globals.variables.slice(),rng:randomCursor},
        after:{flags:current.state.globals.flags.slice(),variables:current.state.globals.variables.slice(),rng}}},
      timing:{model:'nominal-frame-wait' as const,nominalTicksPerSweep,timeoutTicks,elapsedTicks,exitReason,busyAtExit,activeReturnSlots}};
  }
  /** Diagnostic 34587 input boundary. The return projection owns only
   * its preserved MAPW rows and shared script registers. The field
   * baseline still owns unflagged actors, party, map and path bank.
   * No caller of this helper publishes the candidate in Batch293. */
  projectReturnRestoreInputs(state:MapwWorldState,expected:readonly BattleMapActorOverlay[],
    projected:ReturnType<MapwWorldRuntime['projectBattleReturnCallbacks']>,geometry:BattleEntryGeometry){
    const {before,after}=projected.effects.registers,entry=state.world.entry(state.entryId),last=projected.frames.at(-1);
    const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
    if(state.randomCursor!==before.rng||!same(state.globals.flags,before.flags)||!same(state.globals.variables,before.variables))
      throw Error('Original return restore stale shared registers');
    if(!this.res.randomStream)throw Error('Original return restore RNG owner missing');
    new OriginalRandom(this.res.randomStream,after.rng);
    if(after.rng!==projected.rngAfter||after.variables.length!==15||after.variables.some(v=>!uint(v,0xffffffff))||
       after.flags.some(f=>!uint(f,1599))||new Set(after.flags).size!==after.flags.length)
      throw Error('Original return restore invalid shared registers');
    if(!last||last.stage.phase!=='final'||last.stage.sweep!==projected.sweeps||
       last.stage.actors.length!==geometry.evacuated.length||!same(last.busy,projected.timing.busyAtExit)||
       projected.frames.length!==projected.sweeps+2)
      throw Error('Original return restore terminal boundary mismatch');
    const returning=new Set<number>();
    for(const a of last.stage.actors){
      const g=geometry.evacuated.find(x=>x.slot===a.slot),r=entry.entities.records[a.slot];
      if(!g||returning.has(a.slot)||a.slot<5||!r||r.field00!==a.id||g.id!==a.id||r.field09&3||
         a.position!==g.from||entry.entities.prefixValues[a.slot]!==g.from||a.draw!=='none')
        throw Error('Original return restore unpreserved actor mismatch');
      returning.add(a.slot);
    }
    const owned=new Map(expected.map(a=>[a.slot,a]));
    if(owned.size!==expected.length||last.actors.length!==owned.size)
      throw Error('Original return restore preserved set mismatch');
    const seen=new Set<number>();
    const overlays:BattleMapActorOverlay[]=last.actors.map(a=>{
      const old=owned.get(a.slot),r=entry.entities.records[a.slot];
      if(!old||seen.has(a.slot)||returning.has(a.slot)||a.slot<5||!r||!(r.field09&2)||
         r.field00!==a.id||old.id!==a.id||old.header!==entry.headerOffset||a.header!==entry.headerOffset||
         a.record.field00!==a.id||a.record.field09!==r.field09||old.record.field09!==r.field09)
        throw Error('Original return restore preserved actor mismatch');
      seen.add(a.slot);validateOriginalPathCarrier(a.actor);
      const {type:_,...row}=a;
      return structuredClone(row);
    });
    // Do not install the battle path bank or terminal return poses.
    // restoreOrdinaryBattle owns 346BA's descriptor cleanup and PC+2.
    const candidate=copy(state);
    candidate.globals.flags=after.flags.slice();candidate.globals.variables=after.variables.slice();candidate.randomCursor=after.rng;
    return {state:candidate,overlays,discardedReturnSlots:[...returning]};
  }
  /** Known subset of 2FD01 and 2FEF7 for preserved autonomous
   * actors. Battle placement/evacuation and its elapsed frames are
   * not simulated. The isolated callback starts at the projected
   * numeric combat boundary, not the actual DOS battle-entry frame. */
  beginBattleMapActors(state:MapwWorldState,combatSlots:readonly number[],dir:number,includeEmpty=false):BattleMapDraft|undefined{
    const entry=state.world.entry(state.entryId),slots=entry.entities.records.flatMap((r,i)=>i>=5&&(r.field09&2)&&r.field12?[i]:[]);
    if(!slots.length&&!includeEmpty)return undefined;
    if(slots.some(i=>combatSlots.includes(i)))throw new Error('Original preserved actor is also a combat binding');
    const d=new Draft(state,this.res,true);
    // 2FD01 resets path/target for all actors; 2FEF7 clears
    // path state once more. The unrelated map baseline stays intact.
    for(const a of [...d.state.actors,
      ...(d.state.chnaRestoredLead?[d.state.chnaRestoredLead.actor]:[]),
      ...(d.state.chnaTemporaryLead?[d.state.chnaTemporaryLead.actor]:[])]){
      clearOriginalPath(a);delete a.target;
    }
    d.state.pathPool=resetOriginalPathPool(d.pool());delete d.state.detachedPathSlots;
    for(const slot of slots){
      const {r,a}=d.actor(slot);
      if(!r.field00)throw new Error('Original preserved behavior actor missing identity');
      // 2FEF7 -> 31E85 -> 1C756; reset variant/delay when
      // entering phase2. 2FBCC then reloads the low delay byte.
      a.remainingDelay=0;delete a.variant;a.battleMapPhase2=true;delete a.cursor;
      // The packed map's base WSK identity/geometry is the
      // existing room-loader seed. Direct GF215/216-style streams
      // need not issue FD; validate the actual resulting WSK.
      d.draw(slot,dir,true);
      if(a.pose&&(a.pose.offsetX< -128||a.pose.offsetX>127||a.pose.offsetY< -128||a.pose.offsetY>127))
        throw new Error('Original preserved battle GF inherited geometry unavailable');
      a.prepared=true;
    }
    writeEntitySection(d.sec);
    return {state:d.state,slots,ticks:0};
  }
  /** 2FBCC: scan packed slot order, mask2 AND nonzero behavior;
   * no type filter, no exploration prepare/automatic GF draw.
   * Commit one full projected sweep or reject it atomically. */
  withBattlePathPool(draft:BattleMapDraft,pool:OriginalPathPool):BattleMapDraft{
    const state={...draft.state,pathPool:copyOriginalPathPool(pool)};
    const carriers=[...state.actors,...(state.chnaRestoredLead?[state.chnaRestoredLead.actor]:[]),
      ...(state.chnaTemporaryLead?[state.chnaTemporaryLead.actor]:[])];
    const owned=new Set(carriers.flatMap(a=>a.pathSlot===undefined?[]:[a.pathSlot]));
    const detached=originalPoolBusy(pool).filter(n=>!owned.has(n));
    if(detached.length)state.detachedPathSlots=detached;else delete state.detachedPathSlots;
    return {...draft,state};
  }
  battleMapSweep(draft:BattleMapDraft,randomCursor:number,deferReturnSounds=false,facing?:BattleMapFacingRegisters):{draft:BattleMapDraft;summary:BattleMapSweepSummary}{
    const d=new Draft(draft.state,this.res,true,new Set(draft.slots),draft.liveTypes,deferReturnSounds,facing);
    d.syncPoolViews();
    const pending=d.state.pendingScript;
    delete d.state.pendingScript;delete d.state.resumeProximity;
    d.state.randomCursor=randomCursor;
    const summary:BattleMapSweepSummary={tick:draft.ticks+1,visited:0,dispatched:0,delayed:0,opcodes:{},events:d.events,
      rngBefore:randomCursor,rngAfter:randomCursor};
    for(const slot of draft.slots){
      const {r,a}=d.actor(slot);
      if(!(r.field09&2)||!r.field12)continue;
      summary.visited++;
      if(a.remainingDelay){a.remainingDelay--;summary.delayed++;continue;}
      a.remainingDelay=r.field11;
      let q:ReturnType<MapwWorldRuntime['dispatch']>;
      const program=r.field12,pc=r.field20;
      try{q=this.dispatch(d,slot);}
      catch(error){throw new Error(`Battle MAPW scene=${d.entry.id} slot=${slot} program=${program} pc=${pc}: ${String(error)}`);}
      if(d.state.pendingScript)throw new Error('Original nested battle MAPW script not migrated');
      summary.dispatched++;
      if(q.opcode!==undefined)summary.opcodes[q.opcode]=(summary.opcodes[q.opcode]??0)+1;
    }
    d.state.pendingScript=pending;d.state.resumeProximity=draft.state.resumeProximity;
    summary.rngAfter=d.state.randomCursor!;
    writeEntitySection(d.sec);
    return {draft:{...draft,state:d.state,slots:draft.slots.slice(),ticks:summary.tick,...(d.battleLiveTypes?{liveTypes:d.battleLiveTypes}:{})},summary};
  }
  /** Read-only bounded projection of the twenty @341C5 callbacks
   * after @34587. Mode 2 retains field collision/GF semantics, unlike
   * the in-battle mode-1 sweep. No main-loop or packed-world sweep,
   * clock tick, reward or native hardware presentation is simulated.
   * All twenty local drafts must succeed before any preview is returned. */
  projectPostRestoreUpdates(state:MapwWorldState){
    if(!state.pendingScript||!state.chnaCamera||state.randomCursor===undefined||state.chnaTemporaryLead)
      throw Error('Original post-restore preview requires suspended restored map, camera and RNG');
    const frames:{state:MapwWorldState;summary:BattleMapSweepSummary}[]=[];
    let current=state;
    for(let tick=1;tick<=20;tick++){
      const slots=current.world.entry(current.entryId).entities.records.flatMap((r,i)=>r.field09&2?[i]:[]);
      const d=new Draft(current,this.res,false,new Set(slots));
      const pending=d.state.pendingScript,proximity=d.state.resumeProximity;
      delete d.state.pendingScript;delete d.state.resumeProximity;
      const c=d.camera();c.advance();d.saveCamera(c);
      d.syncPoolViews();
      const summary:BattleMapSweepSummary={tick,visited:0,dispatched:0,delayed:0,opcodes:{},events:d.events,
        rngBefore:current.randomCursor!,rngAfter:current.randomCursor!};
      for(const slot of slots){
        const r=d.sec.records[slot];if(!r.field12)continue;
        if(slot<5||!r.field00||!d.state.actors[slot].prepared)
          throw Error('Original post-restore preview has unowned live actor '+slot);
        const a=d.state.actors[slot];summary.visited++;
        if(a.remainingDelay){a.remainingDelay--;summary.delayed++;continue;}
        a.remainingDelay=r.field11;
        const program=r.field12,pc=r.field20;
        let q:ReturnType<MapwWorldRuntime['dispatch']>;
        try{q=this.dispatch(d,slot);}
        catch(error){throw Error(`Post-restore MAPW tick=${tick} scene=${d.entry.id} slot=${slot} program=${program} pc=${pc}: ${String(error)}`);}
        if(d.state.pendingScript)throw Error('Original nested post-restore MAPW script not migrated');
        summary.dispatched++;
        if(q.opcode!==undefined)summary.opcodes[q.opcode]=(summary.opcodes[q.opcode]??0)+1;
      }
      d.state.pendingScript=pending;d.state.resumeProximity=proximity;
      summary.rngAfter=d.state.randomCursor!;
      writeEntitySection(d.sec);current=d.state;
      frames.push({state:current,summary});
    }
    return frames;
  }
  /** @1F9E8/1FA09 and @20F88 on an actor already owned by
   * 2FBCC. Both CHNA and MAPW must modify the SAME live columns.
   * 1C writes a new full GF word (high word becomes zero), clears
   * the frame PC, then calls 1C756. It does not reset the MAPW PC,
   * delay, movement target or allocation. 56 calls 1CBC9 using
   * the current live direction and GF cursor, not the ORC direction.
   * The shared numeric map still has only bounded occupancy effects.
   * No unknown animation callbacks or extra scheduler tick here. */
  battleMapPresentation(draft:BattleMapDraft,slot:number,animation?:number):{draft:BattleMapDraft;frame:Omit<BattleMapActorFrame,'advances'>}{
    if(!draft.slots.includes(slot))throw new Error('Original battle map actor is not owned by the live scheduler');
    const d=new Draft(draft.state,this.res,true,new Set(draft.slots),draft.liveTypes),{r,a}=d.actor(slot);
    if(!r.field00||!(r.field09&2)||!a.prepared)throw new Error('Invalid original owned battle actor');
    const dir=direction(r.field10);
    if(animation!==undefined){
      if(!uint(animation,65535)||!(animation&0x7fff))throw new Error('Unsupported original battle GF word');
      r.field16=animation;delete a.cursor;delete a.variant;delete a.battleMapPhase2;
    }else if(!a.cursor||a.cursor.direction!==dir||a.cursor.id!==r.field16)
      throw new Error('Original owned battle actor GF cursor unavailable');
    // A direct descriptor may inherit the already validated live
    // WSK/geometry (unlike the detached static actor projection).
    // Refuse unknown data, even if the numeric frame index parses.
    d.draw(slot,dir,animation!==undefined);
    const f=a.pose;
    if(!f||!a.cursor||!Number.isInteger(f.offsetX)||!Number.isInteger(f.offsetY)||
       f.offsetX< -128||f.offsetX>127||f.offsetY< -128||f.offsetY>127)
      throw new Error('Original owned battle actor GF geometry unavailable');
    const pos=offsetToTile(d.grid,d.sec.prefixValues[slot]);
    if(pos.x+f.footprintWidth>d.grid.width||pos.y+f.footprintHeight>d.grid.height)
      throw new Error('Original owned battle actor footprint outside map');
    writeEntitySection(d.sec);
    return {draft:{...draft,state:d.state,slots:draft.slots.slice(),ticks:draft.ticks},
      frame:{slot,id:r.field00,header:d.entry.headerOffset,preserve:true,position:d.sec.prefixValues[slot],record:{...r},actor:structuredClone(a)}};
  }
  /** Explicit nested CHNA commands on a noncombat map record.
   * This uses the same live map draft and forty-slot path pool as
   * 2FBCC, not a second field world. The caller must exclude the
   * physical party/combat slots (including a combatant hidden later).
   * Nested interludes remain restricted to ordinary non-autonomous
   * records. An explicitly bound result-phase mask2 slot may reuse
   * its existing live draft; the other owners stay excluded.
   * 52/53 do not consume an outer tick.
   */
  battleInterludeMapCommand(draft:BattleMapDraft,reservedSlots:readonly number[],opcode:number,args:number[],resultOwnerSlot?:number){
    const d=new Draft(draft.state,this.res,true,new Set(draft.slots),draft.liveTypes);
    const [a,b,id]=args;
    if(args.some(n=>!uint(n,65535)))throw new Error('Invalid original nested battle map operands');
    let slots:number[];
    if(opcode===0x15){
      if(a!==0x8000||!(b===65535&&args.length===5||
          (b===0x8008||b===0x800a&&[0,2,4,6].includes(args[3]))&&args.length===4))
        throw new Error('Original interlude map edit form not migrated');
      slots=d.sec.records.flatMap((r,i)=>r.field00===(id&0x7fff)?[i]:[]);
      if(!(id&0x8000))slots=slots.slice(0,1);
    }else if(opcode===0x1c||opcode===0x56){
      if(args.length!==(opcode===0x1c?2:1)||a===65535)
        throw new Error('Original interlude GF selector not migrated');
      const q=d.partySelection(a);
      slots=q.miss||q.bank==='independent'?[]:[q.slot];
    }else if(opcode===0x52||opcode===0x53){
      if(args.length!==(opcode===0x52?3:1)||opcode===0x52&&b===65535)
        throw new Error('Original interlude path selector not migrated');
      const q=d.mapSelection(a);slots=q.miss?[]:[q.slot];
    }else throw new Error('Original interlude map opcode not owned');
    // A result-phase explicit path can operate on an existing mask2
    // MAPW owner. Keep that exact physical slot in the same draft:
    // 20C7F clears its behavior and releases the previous path.
    // Do not relax the independent nested-interlude ownership guard.
    const preservedResult=resultOwnerSlot!==undefined;
    if(preservedResult&&(slots.length!==1||slots[0]!==resultOwnerSlot||!draft.slots.includes(resultOwnerSlot)))
      throw new Error('Original result preserved map owner mismatch');
    if(!slots.length||slots.some(i=>i<5||reservedSlots.includes(i)||!d.sec.records[i].field00||
      (preservedResult?!(d.sec.records[i].field09&2):draft.slots.includes(i)||!!d.sec.records[i].field09||!!d.sec.records[i].field12)))
      throw new Error('Original interlude requires explicitly bound noncombat map record');
    if(opcode===0x15&&b===0x8008){
      const type=originalChnaTypeWord(args[3]);
      // @1F81C -> 1CBC9. The actual GF refresh is part of this
      // write; publish the override only if the entire draft succeeds.
      // This battle map projection does not install native occupancy.
      for(const slot of slots){
        d.setType(slot,type,true);
        d.events.push({kind:'type',slot,type});
      }
    }else d.scriptCommand(-1,opcode,args);
    // Only the map actor columns and pool are touched. No outer
    // tick, numeric HP, combat selection, or field world sweep.
    writeEntitySection(d.sec);
    return {draft:{...draft,state:d.state,...(d.battleLiveTypes?{liveTypes:d.battleLiveTypes}: {})},events:d.events,slots};
  }
  battleInterludeMapPathReached(draft:BattleMapDraft,reservedSlots:readonly number[],id:number,resultOwnerSlot?:number){
    const d=new Draft(draft.state,this.res,true,new Set(draft.slots),draft.liveTypes),q=d.mapSelection(id);
    const preservedResult=resultOwnerSlot!==undefined;
    if(q.miss||q.slot<5||reservedSlots.includes(q.slot)||
       (preservedResult?q.slot!==resultOwnerSlot||!draft.slots.includes(q.slot)||!(d.sec.records[q.slot].field09&2):
        draft.slots.includes(q.slot)||!!d.sec.records[q.slot].field09||!!d.sec.records[q.slot].field12))
      throw new Error('Original interlude path comparison needs noncombat map owner');
    return (d.state.actors[q.slot].target??0)===d.sec.prefixValues[q.slot];
  }
  battleMapOverlays(draft:BattleMapDraft):BattleMapActorOverlay[]{
    const e=draft.state.world.entry(draft.state.entryId);
    return draft.slots.map(slot=>({slot,id:e.entities.records[slot].field00,header:e.headerOffset,
      position:e.entities.prefixValues[slot],record:{...e.entities.records[slot],
        field08:originalPackedTypeByte(battleMapLiveType(draft,slot))},actor:structuredClone(draft.state.actors[slot])}));
  }
  /** Original 1F9B1/20F5B on a noncombat map slot in battle.
   * 2FEF7 sets the enemy-side direction even on noncombat slots.
   * The first reset must establish FD and full geometry itself;
   * the unmodeled earlier battle animation cannot seed inherited
   * coordinates. 56 advances only a known explicit cursor. */
  battleMapActorFrame(state:MapwWorldState,slot:number,dir:number,animation?:number,previous?:BattleMapActorFrame,evacuated?:EvacuatedActor):BattleMapActorFrame{
    const entry=state.world.entry(state.entryId),r=entry.entities.records[slot],live=state.actors[slot];
    if(slot<5||!r?.field00||!live)throw new Error('Invalid original noncombat battle slot');
    direction(dir);
    const preserve=!!(r.field09&2);
    let position=entry.entities.prefixValues[slot];
    if(evacuated){
      if(preserve||r.field09&1||!r.field12||evacuated.slot!==slot||evacuated.id!==r.field00||evacuated.from!==position)
        throw new Error('Original evacuation frame identity mismatch');
      position=evacuated.position;offsetToTile(this.res.loadGrid(entry),position);
      // Entry clears all old path/target registers. The explicit GF
      // below must establish its own WSK and geometry; no guessed
      // animation inherited from the numeric evacuation walk.
    }else if(r.field12||r.field20||live.path||live.pathSlot!==undefined||live.target!==undefined)
      throw new Error('Original noncombat battle MAPW behavior not migrated');
    if(previous&&(previous.slot!==slot||previous.id!==r.field00||previous.header!==entry.headerOffset||
       previous.preserve!==preserve||previous.position!==position))
      throw new Error('Original battle actor cursor identity mismatch');
    if(animation!==undefined&&(!uint(animation,65535)||!(animation&0x7fff)))
      throw new Error('Unsupported original battle GF word');
    const record={...r,...previous?.record},actor:MapwLiveActor=previous?structuredClone(previous.actor):{prepared:true,remainingDelay:live.remainingDelay};
    // Poison inherited values until a full frame has been decoded.
    const seed:AnimationFrame=previous?.actor.pose??{spriteId:0,frameIndex:0,frameWord:0,flipX:false,
      offsetX:-999,offsetY:-999,tileOffsetX:0,tileOffsetY:0,footprintWidth:999,footprintHeight:999};
    const cursor=animation!==undefined?this.res.animations.startCursor(animation,dir,seed):actor.cursor;
    if(!cursor)throw new Error('Original map actor GF cursor not explicitly initialized');
    const step=this.res.animations.step(cursor),f=step.cursor.frame;
    if(step.skippedBattleWords.length||step.cursor.flags||step.sounds.length||f.tileOffsetX||f.tileOffsetY||
       !uint(f.footprintWidth,255)||!uint(f.footprintHeight,255)||!Number.isInteger(f.offsetX)||!Number.isInteger(f.offsetY)||
       f.offsetX< -128||f.offsetX>127||f.offsetY< -128||f.offsetY>127)
      throw new Error('Original noncombat battle GF needs unimplemented inherited geometry, audio, or combat side effects');
    this.res.validateFrame(f);
    if(preserve&&f.footprintWidth&&f.footprintHeight){
      const grid=this.res.loadGrid(entry),pos=offsetToTile(grid,entry.entities.prefixValues[slot]);
      if(pos.x+f.footprintWidth>grid.width||pos.y+f.footprintHeight>grid.height)
        throw new Error('Original preserved battle actor footprint outside map');
    }
    record.field10=dir;record.field16=cursor.id;record.field02=f.frameWord;record.field06=(f.footprintWidth<<8)|f.footprintHeight;
    record.signed04=f.offsetY;record.signed05=f.offsetX;
    actor.cursor=step.cursor;actor.pose={...f};actor.prepared=true;
    return {slot,id:r.field00,header:entry.headerOffset,preserve,position,record,actor,
      advances:animation===undefined?previous!.advances+1:0};
  }
  /** Ordinary numeric restoration after 46/48 or 47/25. Preserves
   * the battle-entry map projection instead of installing transient
   * battle actors. Known final anchors, victory-only enemy hiding,
   * retained party registers; no full DOS array copy implied. */
  prepareOrdinaryDefeat(state:MapwWorldState,plan:(grid:TileGrid)=>OrdinaryDefeatPlan){
    // 47 owns the isolated numeric retreat, not the exploration map.
    return plan(this.res.loadGrid(state.world.entry(state.entryId)));
  }
  restoreOrdinaryBattle(state:MapwWorldState,plan:OrdinaryRestorePlan,frames:readonly BattleMapActorFrame[]=[],overlays:readonly BattleMapActorOverlay[]=[],geometry?:BattleEntryGeometry,preserveMusic=false):MapwWorldResult{
    const slot=state.pendingScript?.slot??-1;
    try{
      const d=new Draft(state,this.res),p=d.state.chnaParty,lead=d.state.leader,c=d.state.chnaControls;
      if(!p||!lead||!c||!d.state.chnaLead||d.state.chnaTemporaryLead||state.entryId!==plan.sceneId||
         plan.party.count!==p.count||plan.party.slots.some((s,i)=>s.id!==p.slots[i].id))
        throw new Error('Original victory restoration roster mismatch');
      const r=plan.settlement;
      const victory=r.outcome===2,opcode=victory?0x48:0x25;
      if(victory!==!!r.reward||r.encounterId!==plan.encounterId||r.sceneId!==plan.sceneId)
        throw new Error('Original battle settlement mismatch');
      direction(plan.direction);
      const behaviorEdits=new Map<number,number>();
      for(const edit of plan.followerBehaviorEdits??[]){
        if(!Number.isInteger(edit.slot)||edit.slot<0||edit.slot>=p.count||
           d.sec.records[edit.slot]?.field00!==edit.id||p.slots[edit.slot].id!==edit.id||
           !uint(edit.program,65535)||behaviorEdits.has(edit.slot))
          throw new Error('Original result follower behavior binding mismatch');
        behaviorEdits.set(edit.slot,edit.program);
      }
      for(const enemy of r.enemyReset){
        const i=enemy.sceneEntityIndex;
        if(i===undefined||i<5||d.sec.records[i]?.field00!==enemy.entityId||(!victory&&enemy.type3OnVictory))
          throw new Error('Original victory enemy binding mismatch');
        // @2FAE9 returns immediately on defeat: the entry actor
        // remains present with its original noncombat map state.
        // @2FB10: protected (67499 & 4000) enemies retain the map
        // record instead of becoming type 3. Only retire the unprotected.
        if(victory&&enemy.type3OnVictory){
          const a=d.state.actors[i];d.release(a);delete a.target;
          d.sec.records[i].field08=3;d.sec.records[i].field20=0;
          d.events.push({kind:'type',slot:i,type:3});
        }
      }
      // 345D9 / 34693: only bit1 (mask 2) selects saved battle
      // map actors for overlay after the SM/MA reload. Unflagged
      // explicit GF frames remain isolated and are discarded.
      const seen=new Set<number>(),evacuated=new Map<number,EvacuatedActor>();
      for(const a of geometry?.evacuated??[]){
        const r=d.sec.records[a.slot];
        if(a.slot<5||evacuated.has(a.slot)||!r||r.field00!==a.id||(r.field09&3)||!r.field12||
           a.from!==d.sec.prefixValues[a.slot]||plan.settlement.enemyReset.some(e=>e.sceneEntityIndex===a.slot))
          throw new Error('Original evacuation restore identity mismatch');
        offsetToTile(d.grid,a.position);evacuated.set(a.slot,a);
      }
      for(const frame of frames){
        const i=frame.slot,r=d.sec.records[i];
        if(i<5||seen.has(i)||!r||r.field00!==frame.id||frame.header!==d.entry.headerOffset||
           frame.preserve!==!!(r.field09&2)||frame.position!==(evacuated.get(i)?.position??d.sec.prefixValues[i])||
           frame.record.field00!==r.field00||frame.record.field09!==r.field09||plan.settlement.enemyReset.some(e=>e.sceneEntityIndex===i))
          throw new Error('Original battle map overlay identity mismatch');
        seen.add(i);
        if(frame.preserve){
          const a=d.state.actors[i];
          if(r.field12||r.field20||a.path||a.pathSlot!==undefined||a.target!==undefined||
             frame.actor.path||frame.actor.pathSlot!==undefined||frame.actor.target!==undefined)
            throw new Error('Original preserved battle path/behavior not migrated');
          if(!frame.actor.pose||!frame.actor.cursor||frame.actor.cursor.id!==frame.record.field16||
             frame.actor.cursor.direction!==frame.record.field10||
             frame.actor.pose.frameWord!==frame.record.field02||
             frame.actor.pose.offsetX!==frame.record.signed05||frame.actor.pose.offsetY!==frame.record.signed04||
             (frame.actor.pose.footprintWidth<<8|frame.actor.pose.footprintHeight)!==frame.record.field06)
            throw new Error('Original battle map overlay pose mismatch');
          this.res.validateFrame(frame.actor.pose);
          // Restrict this overlay to the explicitly decoded GF
          // fields, not a caller-provided whole map actor array.
          for(const key of ['field02','field06','field10','field16','signed04','signed05'] as const)r[key]=frame.record[key];
          a.pose=structuredClone(frame.actor.pose);a.cursor=structuredClone(frame.actor.cursor);a.prepared=true;delete a.variant;delete a.battleMapPhase2;
        }
        d.events.push({kind:'battle-map-restore',slot:i,id:frame.id,animation:frame.record.field16,preserved:frame.preserve});
      }
      // 345D9/34693 selects the actual live preserved slots.
      // 346BA path != 0 releases its allocation, clears target,
      // and adds two bytes to the saved relative behavior PC.
      for(const frame of overlays){
        const i=frame.slot,r=d.sec.records[i],a=d.state.actors[i],live=frame.actor;
        if(i<5||seen.has(i)||!r||!a||r.field00!==frame.id||frame.header!==d.entry.headerOffset||
           !(r.field09&2)||frame.record.field09!==r.field09||frame.record.field00!==r.field00||
           plan.settlement.enemyReset.some(e=>e.sceneEntityIndex===i))
          throw new Error('Original autonomous battle overlay identity mismatch');
        seen.add(i);offsetToTile(d.grid,frame.position);
        if(!!live.path!==(live.pathSlot!==undefined)||live.pathSlot!==undefined&&!uint(live.pathSlot,39)||
           !uint(live.remainingDelay,255))throw new Error('Original battle overlay path/delay allocation mismatch');
        direction(frame.record.field10);
        if(live.cursor&&(live.cursor.id!==frame.record.field16||live.cursor.direction!==frame.record.field10||!live.pose))
          throw new Error('Original autonomous battle overlay cursor mismatch');
        if(live.pose)this.res.validateFrame(live.pose);
        const restored={...frame.record},actor=structuredClone(live);
        if(actor.pathSlot!==undefined||actor.stalePathSlot!==undefined){
          restored.field20=(restored.field20+2)&65535;
          d.release(actor);delete actor.target;
        }
        // Type/behavior/PC, geometry, low delay and countdown
        // are the supported live columns. The path pool belongs
        // to the battle, never install its slot numbers in world.
        d.sec.records[i]=restored;d.sec.prefixValues[i]=frame.position;d.state.actors[i]=actor;
        d.events.push({kind:'battle-map-restore',slot:i,id:frame.id,animation:restored.field16,preserved:true});
      }
      d.state.chnaParty=structuredClone(plan.party);
      for(let i=0;i<p.count;i++){
        const {r,a}=d.actor(i),target=plan.positions[i],pos=offsetToTile(d.grid,target);
        const from=d.sec.prefixValues[i];d.release(a);delete a.target;delete a.variant;delete a.battleMapPhase2;
        d.sec.prefixValues[i]=target;r.field08=17;r.field10=plan.followerDirections?.[i]??plan.direction;r.field20=0;
        if(behaviorEdits.has(i))r.field12=behaviorEdits.get(i)!;
        // Native @348B6/@348C1 recalculates equipment and restores
        // map GF from the original resident/animation binding.
        // Known map GF is retained; no battle frame is persisted.
        d.draw(i,r.field10,true);
        const g=d.footprint(i);if(pos.x+g.width>d.grid.width||pos.y+g.height>d.grid.height)
          throw new Error('Original victory follower footprint outside map');
        if(from!==target)d.events.push({kind:'place',slot:i,from,to:target,reason:'explicit-target'});
      }
      lead.offset=plan.positions[4];offsetToTile(d.grid,lead.offset);
      d.scriptLeadDraw(23,plan.direction);
      const pos=offsetToTile(d.grid,lead.offset);
      d.saveCamera(new CinematicCamera({x:Math.max(0,Math.min(d.grid.width-40,pos.x-18)),y:Math.max(0,Math.min(d.grid.height-25,pos.y-12))},
        {x:Math.max(0,d.grid.width-40),y:Math.max(0,d.grid.height-25)}));
      c.control=restoreBattleClockControl(c.control,plan.capturedControl);
      d.state.randomCursor=state.randomCursor??r.rngCursor;
      writeEntitySection(d.sec);
      // 34587 -> 28CBD -> 14EFA: the ordinary reload initializes
      // both music banks. 1FAF0 sets 2358 for TS, and 14F5F consumes
      // it once, skipping both banks. The shared transaction cannot
      // load another map until this result owner is restored.
      if(!preserveMusic){
        const current=[...d.entry.musicIds,...d.entry.musicParameters];
        d.state.chnaAudio={current,saved:current.slice()};
        d.events.push({kind:'presentation-request',opcode,words:current.slice(),service:'music-configure'});
      }
      d.events.push({kind:'presentation-request',opcode,words:[],service:'map-restore'});
      d.events.push({kind:'battle-result',encounter:r.encounterId,outcome:r.outcome,phase:'restored',actions:r.actions,rngCursor:r.rngCursor});
      return {kind:'advanced',state:d.state,events:d.events,slot,opcode};
    }catch(error){return {kind:'blocked',state,events:[],slot,opcode:plan.settlement.outcome===2?0x48:0x25,reason:String(error)};}
  }
  /** Fresh room entry with resident SM roster registers. Use only
   * for a newly activated room; live-save geometry/cursors need a
   * different decoder. The caller provides the actual lead pose. */
  activateParty(state:MapwWorldState,party:ChnaPartyState,player:ChnaLeadPose):MapwWorldResult{
    try{
      if(state.chnaParty||state.chnaTemporaryLead||state.pendingScript||!state.leader)
        throw new Error('Fresh party activation requires unbound room and explicit lead');
      const d=new Draft(state,this.res);
      validateChnaParty(party);
      if(party.slots[4].id!==player.id||d.sec.records.slice(0,5).some(r=>r.field00))
        throw new Error('Original room party binding mismatch');
      direction(player.direction);this.res.validateFrame(player.frame);
      if(player.frame.tileOffsetX||player.frame.tileOffsetY||player.frame.footprintWidth!==state.leader.width||
        player.frame.footprintHeight!==state.leader.height)throw new Error('Original activation lead geometry mismatch');
      d.state.chnaParty=structuredClone(party);d.state.chnaLead=structuredClone(player);
      d.state.chnaLeadHidden=false;
      d.loadFollowers(state.leader.offset,player.direction,!!(d.entry.flags&0x8000));
      writeEntitySection(d.sec);
      return {kind:'advanced',state:d.state,events:d.events,slot:-1};
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  /** Native WSK frame hit rectangles from the live actor pose, in slot order.
   * This is not the draw-depth order or a static MAPA anchor selection.
   * The verified visible nonparty subset excludes hidden/event-only actors.
   * No preview-only actor whitelist or adjacency rule. */
  private *pointerBoxes(d:Draft):IterableIterator<ActorPointerBox>{
    if(!this.res.frameSize||!d.state.chnaCamera)throw new Error('Original pointer needs actual frame extents and camera');
    // 2D43A..2D575 returns at the first hit. Do not dereference
    // later frame extents before the current rectangle is tested.
    const {x,y}=d.state.chnaCamera;
    for(const [slot,r] of d.sec.records.entries()){
      const marker=isOriginalFieldMarker(r);
      if(slot<5||!r.field14||(!marker&&(!r.field00||[3,7,8,9,10,11,13,14].includes(r.field08))))continue;
      const f=d.state.actors[slot]?.pose??originalFieldMarkerCursor(r,this.res.animations)?.frame;
      if(!f)continue;
      const p=(marker?originalFieldMarkerAnchor:originalMapByteAnchor)(d.grid,d.sec.prefixValues[slot]),size=this.res.frameSize(f);
      // 2D477/2D47D read unsigned WORDs. Unlike 2B349/2B35B,
      // pointer rectangle arithmetic has no render-size guard.
      if(!uint(size.width,65535)||!uint(size.height,65535))
        throw new Error('Invalid original pointer frame extent');
      yield {slot,x:p.pixelX-x*8+f.offsetX,y:p.pixelY-y*8+f.offsetY,...size};
    }
  }
  pointerTarget(state:MapwWorldState,x:number,y:number){
    if(state.pendingScript||state.fieldRegion||state.chnaTemporaryLead||state.chnaLeadHidden)return undefined;
    const d=new Draft(state,this.res),slot=pickOriginalActor(this.pointerBoxes(d),x,y);
    if(slot===undefined)return undefined;
    const r=d.sec.records[slot];
    return {slot,id:r.field00,type:r.field08,reference:r.field14&0x7fff};
  }
  /** @21C21/@1EDD0/@1EF55. Host click selects a live actor and then
   * uses its current conversation word. No movement or proximity hack. */
  playerInteract(state:MapwWorldState,x:number,y:number):MapwWorldResult{
    try{
      if(state.pendingScript||state.fieldRegion||state.interactionFacing||state.chnaTemporaryLead||state.chnaLeadHidden||
         !state.leader||!state.chnaLead||!state.chnaCamera)
        throw new Error('Original interaction requires idle independent lead');
      const d=new Draft(state,this.res),slot=pickOriginalActor(this.pointerBoxes(d),x,y);
      if(slot===undefined)return {kind:'advanced',state,events:[],slot:-1};
      const {r,a}=d.actor(slot);
      // Anonymous high-bit pickup uses the same live slot and native
      // facing/CHNA path as 6B/6C. Initialize only the selected marker.
      if(isOriginalFieldMarker(r)&&!a.pose){d.draw(slot,r.field10);a.prepared=true;}
      const p=d.state.chnaLead!,c=d.state.chnaCamera!,
        l=originalMapByteAnchor(d.grid,d.state.leader!.offset),n=originalMapByteAnchor(d.grid,d.sec.prefixValues[slot]);
      const dir=originalTalkFacing(
        {x:l.pixelX-c.x*8,y:l.pixelY-c.y*8,offsetX:p.frame.offsetX,offsetY:p.frame.offsetY},
        {x:n.pixelX-c.x*8,y:n.pixelY-c.y*8,offsetX:a.pose!.offsetX,offsetY:a.pose!.offsetY});
      if(!isOriginalFieldMarker(r)&&![0,1,2,5,16,24].includes(r.field08))throw new Error('Original pointer actor type not migrated: '+d.sec.records[slot].field08);
      const reference=d.sec.records[slot].field14&0x7fff;
      d.events.push({kind:'pointer-contact',scene:d.entry.id,slot,reference,x,y});
      return this.openFieldContact(d,slot,dir,reference,'interaction');
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  private openFieldContact(d:Draft,slot:number,dir:PathDirection,reference:number,cause:'interaction'|'collision'):MapwWorldResult{
    const {r,a}=d.actor(slot),c=d.state.chnaCamera!,
      l=originalMapByteAnchor(d.grid,d.state.leader!.offset),n=originalMapByteAnchor(d.grid,d.sec.prefixValues[slot]);
    if(!isOriginalFieldMarker(r)&&![0,1,2,5,16,19,22,24].includes(r.field08))
      throw new Error('Original field-contact actor type not migrated: '+r.field08);
    // The native footprint dispatcher does not require a WSK image:
    // zero-GF hard contact records can own scripts. Their signed
    // packed draw offset is available even without an animation pose.
    if(!a.pose&&(r.field16&0x7fff))throw new Error('Original contact pose not initialized');
    d.state.interactionFacing={scene:d.entry.id,slot,id:r.field00,direction:r.field10};
    d.state.savedInteractionDirection=r.field10;
    d.scriptLeadDraw(23,dir);
    // @1EEC2..1EEDD and @1EE87: type5/24 record the old
    // direction but bypass the automatic turn and GF restart.
    // Their script (e.g. a mechanism) owns the animation.
    if(r.field08!==5&&r.field08!==24){
      const actorX=originalHorizontalFacingPixelX(n.pixelX,a.pose?.offsetX??r.signed05,c.x*8),
        leadX=originalHorizontalFacingPixelX(l.pixelX,d.state.chnaLead!.frame.offsetX,c.x*8);
      d.draw(slot,actorX>=leadX?4:6);
    }
    d.request(slot,reference,cause);writeEntitySection(d.sec);
    return {kind:'script',state:d.state,events:d.events,slot};
  }
  private scanFieldContact(d:Draft,dir:PathDirection,input:'keyboard'|'bump',g:TileGrid):MapwWorldResult|undefined{
    const hit=scanOriginalFieldContact(g,d.state.leader!,dir,!!(d.state.chnaControls!.control&8));
    if(!hit)return;
    const word=(slot:number)=>d.state.actors[slot]?.contactWord??d.sec.records[slot].field18;
    const slot=originalContactSlot(g,d.sec,hit.cell,word);
    if(slot===undefined)return; // native scan has no eligible script actor
    const r=d.sec.records[slot],automatic=input==='bump'&&!!(word(slot)&0x8000);
    // @1ED60 has a separate automatic type6 removal path; do not
    // pretend it is a script or delete an item before its service exists.
    if(r.field08===6)throw new Error('Original type6 pickup contact not migrated');
    if(!automatic&&!r.field14)throw new Error('Original manual contact has no conversation word');
    const reference=(automatic?word(slot):r.field14)&0x7fff;
    d.events.push({kind:'field-contact',scene:d.entry.id,slot,reference,...hit,input});
    return this.openFieldContact(d,slot,dir,reference,automatic?'collision':'interaction');
  }
  /** @225AB: explicit input scan, distinct from the automatic bump
   * field18 branch. Miss consumes no movement or script ownership. */
  playerTalk(state:MapwWorldState):MapwWorldResult{
    try{
      if(state.pendingScript||state.fieldRegion||state.interactionFacing||state.chnaTemporaryLead||state.chnaLeadHidden||
        !state.leader||!state.chnaLead||!state.chnaCamera||!state.chnaControls)
        throw new Error('Original keyboard interaction requires idle independent lead');
      const d=new Draft(state,this.res),g=markInitialOccupancy(d.grid,{...d.entry,entities:d.sec});
      return this.scanFieldContact(d,direction(d.state.chnaLead!.direction),'keyboard',g)??{kind:'advanced',state,events:[],slot:-1};
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  mouseDirection(state:MapwWorldState,x:number,y:number){
    if(!state.leader||!state.chnaCamera||state.chnaLeadHidden||state.chnaTemporaryLead)
      throw new Error('Original right-click requires visible lead');
    const p=offsetToTile(this.res.loadGrid(state.world.entry(state.entryId)),state.leader.offset),c=state.chnaCamera;
    const dirs=originalMouseDirections(x,y,(p.x-c.x)*8,(p.y-c.y)*8);
    if(dirs.length>1)throw new Error('Original diagonal mouse movement not migrated; use cardinal directions');
    return dirs[0];
  }
  /** @21DDB/27DD5: one bounded cardinal movement intent.
   * The original automatic sidestep, repeat input timer, special
   * pickup and bump callbacks are not yet emulated. Do not mutate
   * a flag or actor to permit walking through an unknown event. */
  playerStep(state:MapwWorldState,dir:PathDirection,avoidResidents=false):MapwWorldResult{
    try{
      if(state.pendingScript||state.fieldRegion||state.chnaTemporaryLead||state.chnaLeadHidden||!state.leader||!state.chnaLead||!state.chnaControls)
        throw new Error('Original field input requires a visible independent lead and no pending script');
      direction(dir);
      // @22740..22771 keeps AB81 when >23 instead of selecting
      // the standard walking GF. The existing lead decoder still
      // verifies footprint, tile offsets, flags and actual WSK frame.
      const special=state.chnaLead.animation>23;
      // 6CA22 bit 4 is a HUD/input-hotspot toggle (@226B0,
      // @2D22B), not a global movement lock. The native cardinal
      // path @21AD0..21DDB is independent of this bit. Script ownership
      // and hidden/temporary lead checks above still guard movement.
      const d=new Draft(state,this.res),lead=d.state.leader!,from=lead.offset,p=offsetToTile(d.grid,from);
      const [dx,dy]=dir===0?[0,-1]:dir===2?[0,1]:dir===4?[-1,0]:[1,0],x=p.x+dx,y=p.y+dy;
      const g=markInitialOccupancy(d.grid,{...d.entry,entities:d.sec});
      const probe=probeOriginalField(g,x,y,lead.width,lead.height,!!(d.state.chnaControls!.control&8));
      const collision=probe.flags;
      if(!probe.allowed){
        if(collision&0x0a000000){
          const contact=this.scanFieldContact(d,dir,'bump',g);
          if(contact)return contact;
        }
        // No eligible original contact actor: retain the blocked lead
        // position. Automatic native sidestep is still not migrated.
        d.scriptLeadDraw(special?state.chnaLead.animation:23,dir);
        d.events.push({kind:'player-move',from,to:from,direction:dir,collision});
        return {kind:'advanced',state:d.state,events:d.events,slot:-1};
      }
      if(avoidResidents&&increasingResidentOverlap(g,d.sec,lead,x,y)!==undefined){
        d.scriptLeadDraw(special?state.chnaLead.animation:23,dir);
        d.events.push({kind:'player-move',from,to:from,direction:dir,collision:0x02000000});
        return {kind:'advanced',state:d.state,events:d.events,slot:-1};
      }
      const cell=firstRegionCell(g,x,y,lead.width,lead.height);
      if(cell){
        // Original types 10/11/13 also mark bit28 (@1CE19).
        // The MAPA rectangle list, NOT the marking actor's id,
        // determines the region action.
        const hits=this.fieldRegionHits(d,cell.offset);
        // @152A1/152AD/152C9/152D5 reject nonmatching rows;
        // @152DE/152E3 returns at the F000 terminator even when
        // no row matched. Bit28 is a request to scan, not proof
        // of a region. Only retain a cursor for an actual match.
        if(hits.length)d.state.fieldRegion={scene:state.entryId,cell:cell.offset,next:0};
      }
      lead.offset=g.dataOffset+4*(y*g.width+x);
      const animation=special?state.chnaLead.animation:(d.state.chnaControls!.control&2)?0x16:1;
      // Same movement GF does not restart on each key event.
      d.scriptLeadDraw(d.state.chnaLead!.animation===animation?undefined:animation,dir);
      const cam=d.camera(),c=cam.snapshot;
      // Known original horizontal threshold (0x90 pixels), vertical
      // center threshold is 0x60; clamp only the walked axis.
      if(dx&&((x-c.x)*8>=144&&dx>0||(x-c.x)*8<=144&&dx<0))
        cam.target('x',Math.max(0,Math.min(g.width-40,c.x+dx)));
      if(dy&&((y-c.y)*8>=96&&dy>0||(y-c.y)*8<=96&&dy<0))
        cam.target('y',Math.max(0,Math.min(g.height-25,c.y+dy)));
      cam.advance();d.saveCamera(cam);
      d.events.push({kind:'player-move',from,to:lead.offset,direction:dir});
      if(d.state.fieldRegion){
        const q=this.continueFieldRegion(d.state);
        if(q.kind==='blocked')throw new Error(q.reason);
        return {...q,events:[...d.events,...q.events]};
      }
      return {kind:'advanced',state:d.state,events:d.events,slot:-1};
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  private fieldRegionHits(d:Draft,cell:number){
    const p=offsetToTile(d.grid,cell),hits=readSceneTriggers(d.state.world.catalog,d.entry,d.grid)
      .filter(r=>containsTile(r,p.x,p.y));
    // @1528C..15353: scripts and camera rows resume the source
    // list. The portal branch @15355..1548C loads the destination
    // and returns directly, never reaching the 152DB increment.
    // Matching source rows after the first portal are unreachable.
    const portal=hits.findIndex(r=>r.action.kind==='portal');
    const reachable=portal<0?hits:hits.slice(0,portal+1);
    for(const r of reachable){
      if(r.action.kind==='actor')throw new Error('Original region actor action not migrated at '+cell);
      if(r.action.kind==='script'&&r.action.scriptId>=0x898)
        throw new Error('Original region direct-offset chapter context not migrated at '+cell);
    }
    return reachable;
  }
  /** Continue a suspended region list, without replaying movement
   * or running an ordinary sweep before the list is exhausted. */
  continueFieldRegion(state:MapwWorldState):MapwWorldResult{
    try{
      const q=state.fieldRegion;
      if(!q||state.pendingScript||q.scene!==state.entryId)throw new Error('No resumable original field region list');
      const d=new Draft(state,this.res),hits=this.fieldRegionHits(d,q.cell);
      if(!uint(q.next,hits.length-1))throw new Error('Invalid original region continuation');
      for(let i=q.next;i<hits.length;i++){
        const region=hits[i],action=region.action;
        if(i+1===hits.length)delete d.state.fieldRegion;
        else d.state.fieldRegion={...q,next:i+1};
        d.events.push({kind:'region-contact',scene:state.entryId,cell:q.cell,region});
        if(action.kind==='script'){
          const request:MapwScriptRequest={scene:state.entryId,slot:0,reference:action.scriptId,cause:'region'};
          d.state.pendingScript=request;d.events.push({kind:'script',request});
          return {kind:'script',state:d.state,events:d.events,slot:0};
        }
        if(action.kind==='portal'){
          const loaded=this.transitionRoom(d.state,[action.entryId*2],true);
          if(loaded.kind==='blocked')throw new Error(loaded.reason);
          return {...loaded,events:[...d.events,...loaded.events]};
        }
        if(action.kind==='cameraY'){
          // @152F3 -> 1F578, same target geometry as CHNA 12.
          const c=d.camera();c.target('y',action.tileY);d.saveCamera(c);
        }
      }
      return {kind:'advanced',state:d.state,events:d.events,slot:-1};
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  playerIdle(state:MapwWorldState):MapwWorldResult{
    try{
      if(state.pendingScript||state.fieldRegion)throw new Error('Original field input suspended');
      const p=state.chnaLead;
      if(!p||state.chnaLeadHidden||state.chnaTemporaryLead||state.chnaControls?.control===undefined||
        p.animation<=23&&![1,0x16].includes(p.animation))
        return {kind:'advanced',state,events:[],slot:-1};
      // @226F0 jumps to 2271E for special GF: clear the frame
      // PC but retain AB81. This is not a return to standard idle23.
      const d=new Draft(state,this.res);d.scriptLeadDraw(p.animation>23?p.animation:23,p.direction);
      return {kind:'advanced',state:d.state,events:d.events,slot:-1};
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  /** @1186A, 1CEA2, 11B08: finish an ordered ordinary sweep
   * (possibly resumed after an original CHNA request), off-map
   * packed callback, camera and numeric clock exactly once.
   * The host retains nextSlot while a CHNA transaction is pending.
   * 11874 state-machine/UI and native input timing remain separate. */
  fieldFrame(state:MapwWorldState,startSlot=0):MapwWorldResult&{nextSlot?:number}{
    try{
      if(state.pendingScript||state.fieldRegion)throw new Error('Field frame suspended by CHNA or region list');
      if(!uint(startSlot,state.actors.length))throw new Error('Invalid original sweep continuation');
      const count=state.chnaParty?.count??0,slots=state.actors.map((_,i)=>i)
        .filter(i=>i>=startSlot&&(i<count||i>=5||i===4&&!!state.chnaTemporaryLead));
      const q=this.frameSweep(state,slots);
      if(q.kind==='blocked')return {...q.blocker!,state,events:[]};
      const events=q.events;
      if(q.kind==='script')return {kind:'script',state:q.state,events,slot:q.state.pendingScript!.slot,nextSlot:q.state.pendingScript!.slot+1};
      const d=new Draft(q.state,this.res),phase=d.state.chnaSweepPhase;
      if(phase===undefined||!d.state.packedSweeps)throw new Error('Original field frame needs packed scheduler seed');
      d.state.chnaSweepPhase=(phase+1)&255;if(d.state.chnaSweepPhase>=25)this.packedSweep(d);
      if(d.state.chnaCamera){const c=d.camera();c.advance();d.saveCamera(c);}
      d.clockTick('main-frame');
      advanceFieldDaylight(d.state);
      return {kind:'advanced',state:d.state,events:[...events,...d.events],slot:-1};
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  /** Numeric half of main-loop frame_step @11B08. Caller must
   * have completed the original sweep; this is not a renderer or
   * a general-purpose elapsed wall clock. */
  mainFrameClock(state:MapwWorldState):MapwWorldResult{
    try{
      if(state.pendingScript)throw new Error('Main-loop clock must wait for suspended CHNA');
      const d=new Draft(state,this.res);d.clockTick('main-frame');
      return {kind:'advanced',state:d.state,events:d.events,slot:-1};
    }catch(error){return {kind:'blocked',state,events:[],slot:-1,reason:String(error)};}
  }
  chnaDismiss(state:MapwWorldState,id:number,inventory:readonly ItemStack[]):{result:MapwWorldResult;inventory:ItemStack[]}{
    const slot=state.pendingScript?.slot??-1;
    try{
      const d=new Draft(state,this.res),bag=d.dismiss(id,inventory);writeEntitySection(d.sec);
      return {result:{kind:'advanced',state:d.state,events:d.events,slot,opcode:0x54},inventory:bag};
    }catch(error){return {result:{kind:'blocked',state,events:[],slot,opcode:0x54,reason:String(error)},inventory:inventory.map(x=>({...x}))};}
  }
  chnaReplaceEquipment(state:MapwWorldState,args:number[]):{result:MapwWorldResult;matched:boolean}{
    const slot=state.pendingScript?.slot??-1;
    try{
      const d=new Draft(state,this.res),p=d.state.chnaParty;
      if(!p)throw new Error('Explicit native party registers required');
      const [id,from,to]=args;
      if(!uint(id,65534)||!uint(from,65534)||!uint(to,65534))throw new Error('Invalid original equipment words');
      const matched=replacePartyEquipment(p,id,from,to);
      return {matched,result:{kind:'advanced',state:d.state,events:[{kind:'party',opcode:0x61,id,words:args.slice()}],slot,opcode:0x61}};
    }catch(error){return {matched:false,result:{kind:'blocked',state,events:[],slot,opcode:0x61,reason:String(error)}};}
  }
  chnaInputBranch(state:MapwWorldState){
    if(!state.chnaInput)throw new Error('Original input branch needs explicit sampled registers');
    return originalInputBranch(state.chnaInput);
  }
  chnaPathReached(state:MapwWorldState,id:number){
    const d=new Draft(state,this.res),q=d.mapSelection(id);
    // @1FDF5 compares raw dwords even on selector miss. The scratch
    // register is not a map actor and is never inserted into a sweep.
    if(q.miss){
      const scratch=d.state.lookupScratch;
      if(!scratch)throw new Error('Original CHNA path actor lookup miss: '+id+' (slot190 registers not seeded)');
      return scratch.position===scratch.target;
    }
    const restored=d.state.chnaRestoredLead;
    if(q.slot===4&&!d.state.chnaTemporaryLead&&restored)
      return (restored.actor.target??0)===restored.position;
    // Native read-only comparison also works for dormant map records.
    return (d.state.actors[q.slot].target??0)===d.sec.prefixValues[q.slot];
  }
  seedChna(state:MapwWorldState,player:ChnaLeadPose|undefined,camera:{x:number;y:number}|undefined,sweepPhase?:number,
    options:{packedSweeps?:true;controls?:MapwWorldState['chnaControls'];elapsedSubtick?:number;worldSubtick?:number;paletteEffects?:true;party?:ChnaPartyState;presentation?:MapwWorldState['chnaPresentation']}={}){
    const d=new Draft(state,this.res);
    if(player){
      if(!d.state.leader||!uint(player.id,65535)||!player.id||!uint(player.animation,65535)||!player.animation)
        throw new Error('Invalid explicit CHNA lead');
      direction(player.direction);this.res.validateFrame(player.frame);
      if(player.frame.tileOffsetX||player.frame.tileOffsetY||player.frame.footprintWidth!==d.state.leader.width||player.frame.footprintHeight!==d.state.leader.height)
        throw new Error('CHNA lead geometry seed mismatch');
      d.state.chnaLead=structuredClone(player);
    }
    if(camera)d.saveCamera(new CinematicCamera(camera,{x:Math.max(0,d.grid.width-40),y:Math.max(0,d.grid.height-25)}));
    if(sweepPhase!==undefined){if(!uint(sweepPhase,255))throw new Error('Invalid native sweep phase');d.state.chnaSweepPhase=sweepPhase;}
    if(options.party){
      validateChnaParty(options.party);
      if(!d.state.chnaLead||options.party.slots[4].id!==d.state.chnaLead.id||
        options.party.slots.slice(0,options.party.count).some((p,i)=>d.sec.records[i]?.field00!==p.id))
        throw new Error('Original party roster does not match explicit scene binding');
      d.state.chnaParty=structuredClone(options.party);
    }
    if(options.presentation)d.state.chnaPresentation=structuredClone(options.presentation);
    if(options.paletteEffects&&!d.state.chnaPalette){
      if(!this.res.loadPalette)throw new Error('Original VGA palette resource required');
      d.state.chnaPalette=createChnaPalette(this.res.loadPalette(d.entry));
    }
    if(options.packedSweeps){d.state.world.catalog.headerDirectory();d.state.packedSweeps=true;}
    if(options.controls){
      const c=options.controls;
      if(!uint(c.control,255)||c.savedControl!==undefined&&!uint(c.savedControl,255)||
        [c.hudX,c.hudY,c.dialogueTimer].some(v=>v!==undefined&&!uint(v,65535)))throw new Error('Invalid native CHNA control seed');
      d.state.chnaControls={...c};
    }
    if(options.worldSubtick!==undefined){if(!uint(options.worldSubtick,17))throw new Error('Invalid absolute world subtick');d.state.worldSubtick=options.worldSubtick;}
    if(options.elapsedSubtick!==undefined){if(!uint(options.elapsedSubtick,17))throw new Error('Invalid elapsed subtick');d.state.elapsedSubtick=options.elapsedSubtick;}
    return d.state;
  }
  /** Bounded original 1CEA2 nonparty projection. No nested scripts,
   * live party records or native 25-sweep callback may be skipped.
   * Returns events to the host; does not render a DOS frame. */
  private packedSweep(d:Draft){
    const headers=d.state.world.catalog.headerDirectory(),opcodes:Record<string,number>={};
    let visited=0,executed=0;
    d.state.chnaSweepPhase=0;
    for(const header of headers){
      if(header===d.entry.headerOffset)continue;
      visited++;
      const initial=d.state.world.packedSection(header);
      if(!initial.records.some(r=>r.field08!==3&&r.field12))continue;
      const sec=d.section(header);
      for(let slot=0;slot<sec.records.length;slot++){
        const r=sec.records[slot];if(r.field08===3||!r.field12)continue;
        try{
          const q=stepPackedMapw(this.vm.archive(r.field12),sec,slot,d.state.globals,
            {edit:args=>d.edit(args),transfer:args=>d.transfer(args),forceNextSweep:()=>{d.state.chnaSweepPhase=30;}},d.state.patches);
          opcodes[q.opcode]=(opcodes[q.opcode]??0)+1;executed++;
        }catch(error){throw new Error('Packed MAPW header '+header+' slot '+slot+' program '+r.field12+' PC '+r.field20+': '+String(error));}
      }
      writeEntitySection(sec);
    }
    d.events.push({kind:'packed-sweep',headers:headers.length,visited,executed,opcodes,nextPhase:d.state.chnaSweepPhase});
  }
  chnaFrame(state:MapwWorldState,update:boolean):MapwWorldResult{
    const slot=state.pendingScript?.slot??-1;
    try{
      if(!state.pendingScript)throw new Error('CHNA frame requires suspended parent request');
      if(this.hasFollowerIdentityAlias(state))throw new Error('Original temporary follower identity alias must be restored before drawing');
      const d=new Draft(state,this.res);
      if(!update)return {kind:'advanced',state:d.state,events:d.events,slot};
      const count=d.state.chnaParty?.count??0;
      if(d.sec.records.slice(0,count).some((r,i)=>r.field00!==d.state.chnaParty!.slots[i].id)||
         d.sec.records.slice(count,d.state.chnaTemporaryLead?4:5).some(r=>r.field00))
        throw new Error('CHNA unbound packed party slots not migrated');
      const phase=d.state.chnaSweepPhase;
      if(phase===undefined||phase>=24&&!d.state.packedSweeps)throw new Error('CHNA native packed-map callback needs explicit phase and scheduler');
      const parent=d.state.pendingScript,continuation=d.state.resumeProximity;
      delete d.state.pendingScript;delete d.state.resumeProximity;
      const sweep=this.frameSweep(d.state);
      if(sweep.kind==='blocked')throw new Error(sweep.blocker?.reason);
      if(sweep.kind==='script')throw new Error('CHNA nested script stack not migrated');
      const next=new Draft(sweep.state,this.res);
      next.state.pendingScript=parent;next.state.resumeProximity=continuation;
      next.state.chnaSweepPhase=(phase+1)&255;
      if(next.state.chnaSweepPhase>=25)this.packedSweep(next);
      if(next.state.chnaCamera){const c=next.camera();c.advance();next.saveCamera(c);}
      return {kind:'advanced',state:next.state,events:[...sweep.events,...next.events],slot};
    }catch(error){return {kind:'blocked',state,events:[],slot,reason:String(error)};}
  }
  /** The shared session has already applied live writes, so do not
   * diff/replay them through the legacy packed-only commit bridge. */
  completeChna(state:MapwWorldState,activeChapter:number,returnMode:'normal'|'main-loop'='normal'):MapwWorldResult{
    const slot=state.pendingScript?.slot??-1;
    try{
      if(!state.pendingScript||slot<5&&state.pendingScript.cause!=='system'&&state.pendingScript.cause!=='region')throw new Error('No suspended CHNA parent');
      if(state.chnaTemporaryLead)throw new Error('CHNA temporary lead must be restored before commit');
      if(this.hasFollowerIdentityAlias(state))throw new Error('Original temporary follower identity alias must be restored before commit');
      const d=new Draft(state,this.res);d.state.activeChapter=activeChapter;
      // @@ does not clear native slot4. A new map load replaces it.
      delete d.state.pendingScript;
      if(returnMode==='main-loop'){
        // 2121C -> 127EC restores SS:ESP and jumps to the outer
        // main loop. Do not execute the abandoned caller's facing,
        // proximity, region-list, animation or normal-return cleanup.
        delete d.state.resumeProximity;delete d.state.interactionFacing;
        delete d.state.fieldRegion;delete d.state.chnaLoads;
        d.events.push({kind:'control',opcode:0x6e,words:[]});
        writeEntitySection(d.sec);
        return {kind:'advanced',state:d.state,events:d.events,slot};
      }
      const again=d.state.resumeProximity;delete d.state.resumeProximity;
      const facing=d.state.interactionFacing;delete d.state.interactionFacing;
      if(!d.state.chnaLoads&&slot>=5){
        if(again)d.proximity(slot);
        if(facing){
          const {r}=d.actor(slot);
          if(facing.scene!==d.entry.id||facing.slot!==slot||facing.id!==r.field00)
            throw new Error('Original interaction actor identity changed before return');
          const saved=d.state.savedInteractionDirection??facing.direction;
          if(r.field08!==3&&r.field10!==saved)d.draw(slot,saved);
        }else if(!d.state.pendingScript){const {r}=d.actor(slot);if(r.field08===2||r.field08===5)d.draw(slot,r.field10);}
      }
      delete d.state.chnaLoads;
      if(d.state.chnaControls)d.state.chnaControls.dialogueTimer=0;
      if(d.state.chnaPresentation?.defaultFrameDelay!==undefined)d.state.chnaPresentation.frameDelay=d.state.chnaPresentation.defaultFrameDelay;
      writeEntitySection(d.sec);
      return {kind:d.state.pendingScript?'script':'advanced',state:d.state,events:d.events,slot};
    }catch(error){return {kind:'blocked',state,events:[],slot,reason:String(error)};}
  }
  scriptFacing(state:MapwWorldState,player:{id:number;animation:number;direction:number;frame:AnimationFrame}){
    if(!state.leader||state.viewportX===undefined)throw new Error('Generic CHNA facing needs leader and viewport');
    this.res.validateFrame(player.frame);
    return {previewPlayerId:player.id,playerAnimation:player.animation,playerDirection:player.direction,
      playerFrame:structuredClone(player.frame),animations:this.res.animations,validateFrame:this.res.validateFrame,
      horizontalFacing:{grid:this.res.loadGrid(state.world.entry(state.entryId)),viewportX:state.viewportX,leaderOffset:state.leader.offset}};
  }
  scriptRandom(state:MapwWorldState){
    return state.randomCursor!==undefined&&this.res.randomStream?{stream:this.res.randomStream.slice(),cursor:state.randomCursor}:undefined;
  }
  create(world:SceneWorld,entryId:number,globals:MapwGlobals,leader?:MapwWorldState['leader'],
    runtime:{randomCursor?:number;viewportX?:number;activeChapter?:number;patches?:MapwOperandPatch[];lookupScratch?:OriginalLookupScratch;chnaInput?:OriginalInputRegisters;savedInteractionDirection?:number}={}):MapwWorldState{
    const e=world.entry(entryId),grid=this.res.loadGrid(e);
    if(leader){offsetToTile(grid,leader.offset);if(!uint(leader.width,255)||!uint(leader.height,255)||!leader.width||!leader.height)
      throw new Error('Invalid leader footprint');}
    if(runtime.randomCursor!==undefined){
      if(!this.res.randomStream)throw new Error('Original random stream required');
      new OriginalRandom(this.res.randomStream,runtime.randomCursor);
    }
    if(runtime.viewportX!==undefined&&!Number.isSafeInteger(runtime.viewportX))throw new Error('Invalid viewport X');
    if(runtime.chnaInput)validateOriginalInput(runtime.chnaInput);
    if(runtime.savedInteractionDirection!==undefined&&!uint(runtime.savedInteractionDirection,0xffffffff))throw new Error('Invalid native saved direction register');
    if(runtime.lookupScratch&&Object.values(runtime.lookupScratch).some(n=>!uint(n,0xffffffff)))
      throw new Error('Invalid original lookup scratch registers');
    return {...structuredClone(runtime),world:world.fork(),entryId,globals:{...structuredClone(globals),mapFlags:e.flags},
      actors:e.entities.records.map(blankActor),pathPool:{},...(leader?{leader:{...leader}}:{})};
  }
  /** Explicit activation is useful when a caller needs the initial
   * pose independently of the behavior countdown. */
  prepare(state:MapwWorldState,slot:number):MapwWorldResult{
    try{
      if(state.pendingScript)throw new Error('Original CHNA request awaiting completion');
      const d=new Draft(state,this.res);d.prepare(slot);
      return {kind:'prepared',state:d.state,events:d.events,slot};
    }catch(error){return {kind:'blocked',state,events:[],slot,reason:String(error)};}
  }
  /** Dispatch one original instruction; op18 recursively dispatches
   * its patched successor without another countdown or automatic frame. */
  private dispatch(d:Draft,slot:number,depth=0):{kind:MapwWorldResult['kind'];opcode?:number;address?:number}{
    if(depth>8)throw new Error('Original recursive MAPW dispatch safety budget');
    const {r,a}=d.actor(slot);
    if(!r.field12)return {kind:'inactive'};
    if(d.battleSlots){
      const archive=this.vm.archive(r.field12),instruction=archive.instruction(r.field12,archive.start(r.field12)+((r.field20<<16)>>16));
      const op=instruction.opcode;
      if(![0,1,2,3,4,6,7,8,9,10,11,12,14,15,16,20,21,22,23,24,25,27,28,29,30].includes(op))
        throw new Error('Original battle MAPW side effect not migrated: '+op);
      if(op===10){
        const target=instruction.operands[0]&0x8000?instruction.operands[0]&0x7fff:slot;
        if(target<5||!d.battleSlots?.has(target)||!(d.sec.records[target]?.field09&2))
          throw new Error('Original battle MAPW type edit outside preserved slots');
      }
      if(op===11){
        const [selector,field,id]=instruction.operands;
        if(d.header(selector)!==d.entry.headerOffset||field!==0x8008)
          throw new Error('Original battle MAPW edit requires known current-room type field');
        const matches=d.sec.records.map((r,i)=>({r,i})).filter(x=>x.r.field00===(id&0x7fff));
        const targets=id&0x8000?matches:matches.slice(0,1);
        if(targets.some(x=>x.i<5||!d.battleSlots?.has(x.i)||!(x.r.field09&2)))
          throw new Error('Original battle MAPW edit outside preserved slots');
      }
    }
    const result=this.vm.step({actor:{programId:r.field12,pc:r.field20,delay:r.field11,remainingDelay:a.remainingDelay},globals:d.state.globals},d.state.patches);
    if(result.kind==='blocked')throw new Error(result.reason);
    if(result.kind==='advanced'||result.kind==='waiting'||result.kind==='stopped'){
      r.field12=result.state.actor.programId;r.field20=result.state.actor.pc;d.state.globals=result.state.globals;
      return {kind:result.kind,opcode:result.instruction.opcode,address:result.instruction.address};
    }
    if(result.kind!=='service-required')throw new Error('Unexpected control result');
    const i=result.instruction,{opcode,address}=i;
    const archive=this.vm.archive(r.field12),start=archive.start(r.field12),prior=r.field20,next=(i.next-start)&65535;
    let waiting=false;
    switch(opcode){
      case 2:r.field20=next;d.draw(slot,i.operands[0]);break;
      case 3:if(d.search(slot,dword(i.operands[0],i.operands[1])))r.field20=next;else waiting=true;break;
      case 7:if(d.advancePath(slot))r.field20=next;else waiting=true;break;
      case 10:{r.field20=next;const x=i.operands[0];d.setType(x&0x8000?x&0x7fff:slot,x&0x8000?i.operands[1]:x);break;}
      case 11:r.field20=(prior+2)&65535;d.edit(i.operands);r.field20=(r.field20+2*i.operands.length)&65535;break;
      case 12:case 32:
        if(d.direct(slot,dword(i.operands[0],i.operands[1])))r.field20=next;else waiting=true;
        // @1D9BF: proximity follows direct movement. A synchronous
        // collision script must return first; that double-call case
        // needs a continuation and is not silently skipped.
        if(opcode===32){
          if(d.state.pendingScript)d.state.resumeProximity=true;
          else d.proximity(slot);
        }
        break;
      case 13:r.field20=next;d.transfer(i.operands);break;
      case 16:r.field20=next;d.randomPath(slot);break;
      case 17:r.field20=next;d.request(slot,i.operands[0],'instruction');break;
      case 18:{
        const lead=d.state.leader;if(!lead)throw new Error('Original leader offset required for bytecode patch');
        const successor=archive.instruction(r.field12,i.next);
        if(![3,12,32].includes(successor.opcode)||successor.operands.length!==2)
          throw new Error('Unverified original self-modifying successor layout');
        const patch:MapwOperandPatch={bank:archive.bank,address:i.next,target:lead.offset};
        d.state.patches=[...(d.state.patches??[]).filter(p=>p.bank!==patch.bank||p.address!==patch.address),patch];
        d.events.push({kind:'patch',patch:{...patch}});r.field20=next;
        const nested=this.dispatch(d,slot,depth+1);delete a.target;
        waiting=nested.kind==='waiting';break;
      }
      case 19:case 26:r.field20=next;d.leaderPath(slot,i.operands,opcode===19);break;
      case 27:r.field20=next;r.field16=i.operands[0];delete a.variant;delete a.battleMapPhase2;d.draw(slot,r.field10,true);break;
      case 28:if(d.accelerated(slot))r.field20=next;else waiting=true;break;
      case 29:r.field20=next;d.setVariant(slot,i.operands[0]);break;
      case 30:r.field20=next;d.faceLeader(slot);break;
      case 31:r.field20=next;d.proximity(slot);break;
      default:throw new Error('World service not integrated: '+result.service);
    }
    return {kind:d.state.pendingScript?'script':waiting?'waiting':'advanced',opcode,address};
  }
  /** One slot in the original scan order. A frame owner may retain its
   * private draft across slots; the public tick still owns an isolated
   * one-slot transaction. Never expose a draft after a failed handler. */
  private tickDraft(d:Draft,slot:number):MapwWorldResult{
    let opcode:number|undefined,address:number|undefined;
    const firstEvent=d.events.length;
    try{
      if(d.state.pendingScript)throw new Error('Original CHNA request awaiting completion');
      const {r,a}=d.actor(slot);
      const done=(kind:MapwWorldResult['kind']):MapwWorldResult=>{
        writeEntitySection(d.sec);
        return {kind,state:d.state,events:d.events.slice(firstEvent),slot,...(opcode===undefined?{}:{opcode,address})};
      };
      if(!r.field00||hidden(r.field08))return done('inactive');
      d.prepare(slot);
      if(a.remainingDelay){a.remainingDelay--;return done('delay');}
      a.remainingDelay=r.field11;
      // Retain diagnostics even when the service blocks mid-transaction.
      if(r.field12){const a=this.vm.archive(r.field12),i=a.instruction(r.field12,a.start(r.field12)+((r.field20<<16)>>16));opcode=i.opcode;address=i.address;}
      const result=this.dispatch(d,slot);
      if(!d.state.pendingScript&&(r.field08===2||r.field08===5))d.draw(slot,r.field10);
      return done(result.kind);
    }catch(error){
      return {kind:'blocked',state:d.state,events:[],slot,...(opcode===undefined?{}:{opcode,address}),reason:String(error)};
    }
  }
  tick(state:MapwWorldState,slot:number):MapwWorldResult{
    try{
      if(state.pendingScript)return {kind:'blocked',state,events:[],slot,reason:'Original CHNA request awaiting completion'};
      const q=this.tickDraft(new Draft(state,this.res),slot);
      return q.kind==='blocked'?{...q,state}:q;
    }catch(error){return {kind:'blocked',state,events:[],slot,reason:String(error)};}
  }
  /** Same scan as sweep(), without allocating a full world snapshot
   * for every intermediate slot. The only observers are the terminal
   * frame owner and its ordered events. All per-slot packed validators,
   * script suspension and whole-scan rollback remain in place. */
  private frameSweep(state:MapwWorldState,slots?:readonly number[]){
    const list=this.sweepSlots(state,slots);
    if(!list.length)return {kind:'advanced' as const,state,events:[] as MapwWorldEvent[]};
    const d=new Draft(state,this.res);
    for(const slot of list){
      const q=this.tickDraft(d,slot);
      if(q.kind==='blocked')return {kind:'blocked' as const,state,events:[] as MapwWorldEvent[],blocker:{...q,state}};
      if(q.kind==='script')return {kind:'script' as const,state:d.state,events:d.events};
    }
    return {kind:'advanced' as const,state:d.state,events:d.events};
  }
  /** Commit a completed CHNA transaction. Until the full live-array
   * bridge is available, accept only same-map, unchanged geometry/PC,
   * conversation/contact reference writes, and remote packed edits.
   * A battle or unsupported script cannot be committed through this API. */
  resumeScript(state:MapwWorldState,world:SceneWorld,globals:MapwGlobals,activeChapter:number):MapwWorldResult{
    const request=state.pendingScript,slot=request?.slot??-1;
    try{
      if(!request||request.scene!==state.entryId||world.catalog!==state.world.catalog)
        throw new Error('No matching original CHNA request');
      const old=state.world.entry(state.entryId).entities,sec=world.entry(state.entryId).entities;
      if(old.records.length!==sec.records.length||old.prefixValues.some((p,i)=>p!==sec.prefixValues[i]))
        throw new Error('CHNA live geometry continuation not yet integrated');
      for(let i=0;i<old.records.length;i++){
        const a=old.records[i],b=sec.records[i];
        for(const k of Object.keys(a) as (keyof EntityRecord)[])
          if(k!=='field14'&&k!=='field18'&&a[k]!==b[k])throw new Error('CHNA live record continuation not yet integrated: '+k);
      }
      const d=new Draft({...state,world,globals,activeChapter},this.res);
      for(let i=0;i<old.records.length;i++)if(old.records[i].field18!==sec.records[i].field18)
        delete d.state.actors[i].contactWord;
      delete d.state.pendingScript;
      const again=d.state.resumeProximity;delete d.state.resumeProximity;
      if(again)d.proximity(slot);
      if(!d.state.pendingScript){
        const {r}=d.actor(slot);if(r.field08===2||r.field08===5)d.draw(slot,r.field10);
      }
      writeEntitySection(d.sec);
      return {kind:d.state.pendingScript?'script':'advanced',state:d.state,events:d.events,slot};
    }catch(error){return {kind:'blocked',state,events:[],slot,reason:String(error)};}
  }
  /** Ordered actor sweep, atomic if any selected actor needs an
   * unimplemented service. A caller may explicitly test a subset.
   * Original global 25-sweep callbacks are not yet implemented. */
  private sweepSlots(state:MapwWorldState,slots?:readonly number[]){
    const count=state.chnaParty?.count??0,allowed=(n:number)=>n<count||n===4&&!!state.chnaTemporaryLead||n>=5;
    const list=slots??state.actors.map((_,i)=>i).filter(allowed);
    if(list.some((n,i)=>!uint(n,state.actors.length-1)||!allowed(n)||i>0&&n<=list[i-1]))throw new Error('Invalid slot-ordered sweep');
    return list;
  }
  sweep(state:MapwWorldState,slots?:readonly number[]){
    const list=this.sweepSlots(state,slots);
    let current=state;const results:MapwWorldResult[]=[];
    for(const slot of list){
      const q=this.tick(current,slot);
      if(q.kind==='blocked')return {kind:'blocked' as const,state,results:[],blocker:{...q,state}};
      results.push(q);current=q.state;
      if(q.kind==='script')return {kind:'script' as const,state:current,results};
    }
    return {kind:'advanced' as const,state:current,results};
  }
}
