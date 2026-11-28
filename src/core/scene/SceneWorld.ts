import {originalHorizontalFacingX,originalHorizontalFacing} from './OriginalHorizontalFacing.js';
import {planOriginalMarkedPath} from './OriginalMarkedPath.js';
import {planClearLeadPath,nextLeadStep,type LeadPath} from './ErrandLeadPath.js';
import {clearWaypointStep,type RiceWaypointProgram} from './MapWaypointBehavior.js';
import {recruitRice,type RecruitmentContext,type RecruitedFollower} from './RecruitmentPreview.js';
import {decodeScriptPathTarget,planStraightScriptPath,nextScriptPathCell,scriptFootprintAllowed,type ScriptPath} from './CinematicPath.js';
import {markInitialOccupancy} from './SceneGraphics.js';
import type {TileGrid} from '../graphics/MapGraphics.js';
import {CinematicCamera,type CameraPoint,type CinematicCameraState} from './CinematicCamera.js';
import {battleOneKey,verifyBattleOneScene} from '../battle/BattleOneScope.js';
import type {BattleSettlement} from '../battle/BattleSettlement.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame,AnimationSound,AnimationStep} from './Animation.js';
import {offsetToTile,type SceneCatalog,type SceneEntry} from './SceneCatalog.js';
import {writeEntitySection,readEntitySection,type EntitySection,type EntityRecord} from './EntityRecords.js';

function copy(section:EntitySection):EntitySection{
  return {prefixValues:section.prefixValues.slice(),records:section.records.map(r=>({...r})),nextOffset:section.nextOffset};
}
/** Sparse scene edits keyed by MAPA header, not by entry ID. Aliased entrances
 * share their entities. No writes to the original EXE or DOS saves.
 */
export class SceneWorld{
  private readonly edited=new Map<number,EntitySection>();
  private readonly musicFirst=new Map<number,number>();
  constructor(readonly catalog:SceneCatalog){}
  fork():SceneWorld{
    const out=new SceneWorld(this.catalog);
    for(const [key,value] of this.edited)out.edited.set(key,copy(value));
    for(const [key,value] of this.musicFirst)out.musicFirst.set(key,value);
    return out;
  }
  get changedHeaders():number[]{return [...this.edited.keys()];}
  /** JSON checkpoints store only edited records, not original assets. */
  exportEdits():{header:number;prefixValues:number[];records:EntityRecord[]}[]{
    return [...this.edited].map(([header,section])=>({header,prefixValues:section.prefixValues.slice(),records:section.records.map(r=>({...r}))}));
  }
  static fromEdits(catalog:SceneCatalog,raw:unknown):SceneWorld{
    if(!Array.isArray(raw)||raw.length>catalog.ids.length)throw new Error('Invalid scene edits');
    const world=new SceneWorld(catalog);
    for(const edit of raw){
      if(!edit||!Number.isSafeInteger(edit.header)||world.edited.has(edit.header))throw new Error('Invalid or duplicate edit header');
      let base:EntitySection;try{base=catalog.entryForHeader(edit.header).entities;}catch{base=catalog.packedSection(edit.header);}
      if(!Array.isArray(edit.records)||!Array.isArray(edit.prefixValues)||edit.records.length!==base.records.length||edit.prefixValues.length!==edit.records.length)
        throw new Error('Scene edit count mismatch');
      // Reuse the original binary field-width validator; no arbitrary property writes.
      const bytes=writeEntitySection({prefixValues:edit.prefixValues,records:edit.records});
      const checked=readEntitySection(bytes,0,edit.records.length);
      checked.nextOffset=base.nextOffset;
      world.edited.set(edit.header,checked);
    }
    return world;
  }
  /** @1F611: exact original hunt's header+16 word writes.
   * V4 journals reconstruct them, not generic V1–V3 entity checkpoints. */
  setHuntMusic(selector:number,value:number){
    if(![400,424].includes(selector)||![4,40].includes(value))throw new Error('Unsupported hunt music header word');
    const header=this.catalog.headerForSelector(selector);
    if(header!==(selector===400?58358:67828))throw new Error('Original hunt header mismatch');
    this.setFirstMusicWord(header,value);
  }
  /** Native 270F raw header word +16. Other raw offsets remain blocked. */
  setFirstMusicWord(header:number,value:number){
    if(!Number.isSafeInteger(value)||value<0||value>65535)throw new Error('Invalid original music word');
    this.catalog.entryForHeader(header);
    this.musicFirst.set(header,value);
  }
  exportHuntMusic(){return [...this.musicFirst].map(([header,value])=>({header,value}));}
  entry(id:number):SceneEntry{
    const e=this.catalog.entry(id),saved=this.edited.get(e.headerOffset);
    const music=this.musicFirst.get(e.headerOffset);
    if(music!==undefined)e.musicIds[0]=music;
    return saved?{...e,entities:copy(saved)}:e;
  }
  /** Read a detached packed section for the native off-map dispatcher. */
  packedSection(header:number):EntitySection{
    const edited=this.edited.get(header);
    return edited?copy(edited):this.catalog.packedSection(header);
  }
  editHeader(header:number):EntitySection{
    let section=this.edited.get(header);
    if(!section){
      try{section=copy(this.catalog.entryForHeader(header).entities);}
      catch{section=this.catalog.packedSection(header);}
      this.edited.set(header,section);
    }
    return section;
  }
}
export interface SceneScriptContext{
  world:SceneWorld;
  entryId:number;
  currentEntity?:number;
  /** Explicit current-map geometry for generic horizontal facing.
   * Only the lead and nonparty packed actors are represented. */
  horizontalFacing?:{grid:TileGrid;viewportX:number;leaderOffset:number};

  /** The controllable actor is an explicit preview party slot, not DOS party initialization. */
  previewPlayerId?:number;
  playerAnimation?:number;
  playerDirection?:number;
  validateTransition?:(entry:SceneEntry)=>void;
  animations?:AnimationCatalog;
  validateFrame?:(frame:AnimationFrame)=>void;
  /** Lead's actual preview pose at script entry, not a DOS cursor. */
  playerFrame?:AnimationFrame;
  recruitment?:RecruitmentContext;
  riceReturnRecruitment?:true;
  continuousBattle?:RecruitedFollower;
  riceIntroduction?:true;
  riceErrand?:true;
  riceCorridor?:true;
  riceExitGate?:true;
  postBaseExitGate?:true;
  riceStreet?:true;
  baseReturn?:RecruitedFollower;
  plot247?:RecruitedFollower;
  plot247Retry?:true;
  plot247AfterVictory?:true;
  plot247Rematch?:true;
  plot247RematchAfterVictory?:true;
  huntDialogue?:true;
  labUpgrade?:true;
  riceTraining?:true;
  roadPlot?:{reference:248|250;follower:RecruitedFollower;returnTargets?:readonly [number,number];duel?:true;duelAfterVictory?:true};
  errandMap?:(entry:SceneEntry)=>TileGrid;
  riceWaypointCursor?:number;
  riceWaypoints?:RiceWaypointProgram;
  previewPlayerTile?:{x:number;y:number};
  cinematic?:{camera:CameraPoint;bounds:CameraPoint;initialCursors:(ExplicitAnimationFrame&{delayWord:number})[];movement?:{grid:TileGrid;leadOffset:number}};

}
export interface ExplicitAnimationFrame{target:number|'player';cursor:AnimationCursor}
export interface ExplicitSound{serial:number;target:number|'player';sound:AnimationSound}
export type CinematicAudioCue={serial:number;kind:'music-release'}|{serial:number;kind:'channel-stop';channel:number}|{serial:number;kind:'channel-play';bank:number;id:number;channel:number;parameter:number};
export interface SceneCaption{target:number|'player';entityId:number;dx:number;dy:number;text:string}
export interface SceneScriptSnapshot{
  world:SceneWorld;
  entryId:number;
  transitionCount:number;
  playerAnimation?:number;
  playerDirection?:number;
  explicitFrames?:ExplicitAnimationFrame[];
  sounds?:ExplicitSound[];
  captions?:SceneCaption[];
  cinematicCamera?:CinematicCameraState;
  presentationFrames?:number;
  animationDelays?:{target:number;word:number}[];
  cinematicPaths?:{target:number;path:ScriptPath}[];
  audioCues?:CinematicAudioCue[];
  recruitedFollower?:RecruitedFollower;
  previewPlayerTile?:{x:number;y:number};
  dialogueMode?:{flag58151:boolean;timer:number};
  riceWaypointPC?:number;
  preludePhase?:'introduction'|'errand'|'laboratory-walk'|'corridor'|'house-walk'|'exit-gate'|'return-walk'|'return-recruitment'|'battle-walk'|'continuous-battle'|'campaign'|'base-return'|'plot-247';
  temporaryLead?:{slot:4;position:number;target:number;pathIndex:number;pathLength:number};
  paletteSubtract?:number;
  presentationDelay?:number;
}
const fields:Partial<Record<number,keyof EntityRecord>>={
  0:'field00',2:'field02',4:'signed04',5:'signed05',6:'field06',
  8:'field08',9:'field09',10:'field10',11:'field11',12:'field12',
  14:'field14',16:'field16',18:'field18',20:'field20',
};
/** Transactional subset of the original runtime and remote-record mutations.
 * Unknown memory offsets are rejected. Runtime pointers and derived animation,
 * occupancy and scheduling caches are rebuilt by the preview host instead.
 */
export class SceneScriptDraft{
  world:SceneWorld;
  private entryId:number;
  private transitionCount=0;
  private currentEntity?:number;
  private readonly cursors=new Map<number|'player',AnimationCursor>();
  private readonly cursorErrors=new Map<number|'player',string>();
  private sounds:ExplicitSound[]=[];
  private cinematic?:CinematicCamera;
  private presentationFrames=0;
  private readonly animationDelays=new Map<number,number>();
  private readonly paths=new Map<number,ScriptPath>();
  private pathGrid?:TileGrid;
  private readonly audioCues:CinematicAudioCue[]=[];
  private riceWaypointPC=0;
  private errandLeadPath?:LeadPath;
  private tempLead=false;
  private errandLeadOffset?:number;
  private readonly carryPC=new Map<number,number>();
  private paletteSubtract=0;
  private paletteFadeCalls=0;
  private presentationDelay?:number;
  private recruitedFollower?:RecruitedFollower;
  private baseGroupedPaths=new Map<number,LeadPath>();
  private basePartyMode=true;
  private baseDisplayPrepared=true;
  private dialogueMode={flag58151:false,timer:0};
  private roadReturnPC=0;
  private roadReturnPath?:LeadPath;
  private roadReturnDone=false;
  private readonly captions=new Map<number|'player',SceneCaption>();
  playerAnimation?:number;
  playerDirection?:number;
  constructor(private readonly context:SceneScriptContext){
    if(context.recruitment&&(!context.cinematic?.movement||!context.animations))throw new Error('Recruitment requires explicit cinematic movement scope');
    if(context.riceWaypointCursor!==undefined){
      if(!(context.riceIntroduction||context.riceErrand)||!context.riceWaypoints||!Number.isSafeInteger(context.riceWaypointCursor)||
        context.riceWaypointCursor<0||context.riceWaypointCursor>36||context.riceWaypointCursor%6)
        throw new Error('Invalid inherited MAPW438 cursor');
      this.riceWaypointPC=context.riceWaypointCursor;
    }
    if(context.continuousBattle){
      if(context.entryId!==202||context.continuousBattle.slot!==0||context.continuousBattle.entityId!==435||
        !context.cinematic?.movement||context.world.entry(202).entities.records[0].field00!==435)
        throw new Error('Continuous battle requires actual recruited actor');
      this.recruitedFollower=structuredClone(context.continuousBattle);
    }
    if(context.plot247){
      if(context.entryId!==202||context.plot247.entityId!==435||context.plot247.slot!==0||
        !context.cinematic?.movement||!context.previewPlayerTile||
        (context.plot247AfterVictory?context.previewPlayerTile.x!==56||context.previewPlayerTile.y!==24:
          context.previewPlayerTile.x!==57||(context.plot247Retry?context.previewPlayerTile.y<24||context.previewPlayerTile.y>28:context.previewPlayerTile.y!==26))||
        context.world.entry(202).entities.records[0].field00!==435)throw new Error('Plot247 requires actual carried party at region18');
      this.recruitedFollower=structuredClone(context.plot247);
      this.errandLeadOffset=context.cinematic.movement.leadOffset;
    }
    if(context.riceTraining){
      const p=context.previewPlayerTile,e=context.world.entry(476),r=e.entities.records[8];
      if(context.entryId!==476||context.currentEntity!==8||!p||!context.cinematic?.movement||
        e.headerOffset!==264792||r.field00!==10||r.field08!==16||r.field14!==196||
        e.entities.prefixValues[8]!==12456||p.y!==21||p.x<22||p.x>24)
        throw new Error('Rice training requires the actual bridge actor');
      this.errandLeadOffset=context.cinematic.movement.leadOffset;
    }
    if(context.labUpgrade){
      const p=context.previewPlayerTile,e=context.world.entry(493),r=e.entities.records[7];
      if(context.entryId!==493||context.currentEntity!==7||!p||!context.cinematic?.movement||e.headerOffset!==270052||
        r.field00!==10||r.field14!==199||r.field08!==2||p.y!==21||p.x<26||p.x>28)
        throw new Error('Original lab dialogue requires actual NPC approach');
    }
    if(context.roadPlot){
      const q=context.roadPlot,p=context.previewPlayerTile;
      if(context.entryId!==222||!p||(!q.duelAfterVictory&&p.x!==(q.reference===248?158:67))||p.y<21||p.y>28||
        q.follower.entityId!==435||q.follower.slot!==0||!context.cinematic?.movement||context.world.entry(222).headerOffset!==67828||
        context.world.entry(222).entities.records[0].field00!==435)throw new Error('Road plot requires actual carried party at original trigger');
      this.recruitedFollower=structuredClone(q.follower);this.errandLeadOffset=context.cinematic.movement.leadOffset;
    }
    if(context.baseReturn){
      if(context.entryId!==201||context.baseReturn.entityId!==435||context.baseReturn.slot!==0||
        !context.errandMap||!context.cinematic?.movement||context.previewPlayerTile?.x!==61||context.previewPlayerTile.y!==26||
        context.world.entry(201).entities.records[0].field00!==435)throw new Error('Base return requires the actual carried party at region197');
      this.recruitedFollower=structuredClone(context.baseReturn);
    }
    this.world=context.world.fork();this.entryId=context.entryId;this.currentEntity=context.currentEntity;
    this.playerAnimation=context.playerAnimation;
    this.playerDirection=context.playerDirection;
    if(context.cinematic){
      if(context.cinematic.movement){const g=context.cinematic.movement.grid;this.pathGrid={...g,cells:g.cells.slice()};}
      this.cinematic=new CinematicCamera(context.cinematic.camera,context.cinematic.bounds);
      for(const {target,cursor,delayWord} of context.cinematic.initialCursors){
        if(target==='player'||!this.current().entities.records[target]||this.cursors.has(target))
          throw new Error('Invalid saved cinematic cursor target');
        if(!Number.isSafeInteger(delayWord)||delayWord<0||delayWord>65535)throw new Error('Unsupported saved animation delay');
        context.validateFrame?.(cursor.frame);this.cursors.set(target,structuredClone(cursor));this.animationDelays.set(target,delayWord);
      }
    }
  }
  snapshot():SceneScriptSnapshot{
    const temporary=this.tempLead?{slot:4 as const,position:this.current().entities.prefixValues[4],target:this.errandLeadPath!.target,
      pathIndex:this.errandLeadPath!.index,pathLength:this.errandLeadPath!.steps.length}:undefined;
    return {world:this.world.fork(),entryId:this.entryId,transitionCount:this.transitionCount,playerAnimation:this.playerAnimation,playerDirection:this.tempLead?this.current().entities.records[4].field10:this.playerDirection,
      explicitFrames:[...this.cursors].map(([target,cursor])=>({target,cursor:structuredClone(cursor)})),
      sounds:this.sounds.map(s=>structuredClone(s)),captions:[...this.captions.values()].map(c=>({...c})),
      ...(this.context.riceIntroduction?{riceWaypointPC:this.riceWaypointPC,preludePhase:'introduction' as const}:this.context.riceErrand?{preludePhase:'errand' as const,riceWaypointPC:this.riceWaypointPC,temporaryLead:temporary,paletteSubtract:this.paletteSubtract,presentationDelay:this.presentationDelay}:this.context.riceCorridor?{preludePhase:'corridor' as const}:this.context.riceExitGate?{preludePhase:'exit-gate' as const,temporaryLead:temporary}:(this.context.plot247||this.context.roadPlot)?{preludePhase:'plot-247' as const,temporaryLead:temporary}:this.context.baseReturn?{preludePhase:'base-return' as const,temporaryLead:temporary,paletteSubtract:this.paletteSubtract,presentationDelay:this.presentationDelay}:this.context.riceReturnRecruitment?{preludePhase:'return-recruitment' as const}:this.context.continuousBattle?{preludePhase:'continuous-battle' as const}:{}),
      ...((this.context.recruitment||this.context.riceIntroduction||this.context.riceErrand||this.context.riceCorridor||this.context.riceExitGate||this.context.continuousBattle||this.context.baseReturn||this.context.plot247||this.context.roadPlot)?{previewPlayerTile:(this.context.riceErrand||this.context.riceExitGate||this.context.baseReturn||this.context.plot247||this.context.roadPlot)&&this.errandLeadOffset!==undefined?offsetToTile(this.pathGrid!,this.tempLead?temporary!.position:this.errandLeadOffset):this.context.previewPlayerTile?{...this.context.previewPlayerTile}:undefined,dialogueMode:{...this.dialogueMode},recruitedFollower:this.recruitedFollower?{...structuredClone(this.recruitedFollower),
        ...((this.context.continuousBattle||this.context.baseReturn||this.context.plot247||this.context.roadPlot)?{positionOffset:this.current().entities.prefixValues[0],animation:this.current().entities.records[0].field16,delayWord:this.animationDelays.get(0)??this.recruitedFollower.delayWord}:{})}:undefined}:{}),
      ...(this.cinematic?{cinematicCamera:this.cinematic.snapshot,presentationFrames:this.presentationFrames,
        audioCues:this.audioCues.map(c=>({...c})),animationDelays:[...this.animationDelays].map(([target,word])=>({target,word})),cinematicPaths:[...this.paths].map(([target,path])=>({target,path:structuredClone(path)}))}:{})};
  }
  restoreVerifiedVictory(baseline:SceneScriptSnapshot,result:BattleSettlement){
    if(result.outcome!==2||(!battleOneKey(result.sceneId)&&!(this.context.continuousBattle&&result.sceneId===202))||result.encounterId!==1||
      this.entryId!==baseline.entryId||this.entryId!==result.sceneId||
      this.transitionCount!==baseline.transitionCount||result.enemyReset.length!==2)
      throw new Error('Unsupported Web victory restoration');
    const next=baseline.world.fork(),entry=next.entry(result.sceneId);
    const slots=verifyBattleOneScene(entry,!!this.context.continuousBattle),expected=[[slots[0],465],[slots[1],466]];
    for(const [i,e] of result.enemyReset.entries()){
      const [index,id]=expected[i];
      if(e.sceneEntityIndex!==index||e.entityId!==id||!e.type3OnVictory||
        entry.entities.records[index]?.field00!==id)throw new Error('Victory enemy binding mismatch');
      next.editHeader(entry.headerOffset).records[index].field08=3;
    }
    // Native Web reconstruction of the known map/party subset, not the
    // original 66-array restore or combat animations/positions.
    this.world=next;this.playerAnimation=23;this.playerDirection=baseline.playerDirection;
    this.cursors.clear();this.cursorErrors.clear();this.captions.clear();this.paths.clear();this.animationDelays.clear();
    if(this.context.continuousBattle){
      const cursor=baseline.explicitFrames?.find(f=>f.target===0)?.cursor;
      const delay=baseline.animationDelays?.find(f=>f.target===0)?.word;
      if(!cursor||delay===undefined||entry.entities.records[0].field00!==435||entry.entities.records[0].field08!==17)
        throw new Error('Missing continuous follower restoration pose');
      this.cursors.set(0,structuredClone(cursor));this.animationDelays.set(0,delay);
      const r=next.editHeader(entry.headerOffset).records[0],f=cursor.frame;
      Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field06:(f.footprintWidth<<8)|f.footprintHeight,field11:delay&255});
      const q=result.party[0],profile=structuredClone(this.context.continuousBattle.profile);
      if(q?.entityId!==435||!q.eligible||!q.growth?.complete||q.growth.levelAfter!==profile.level||q.growth.learning.length)
        throw new Error('Unsupported continuous follower growth');
      profile.hp=q.hp;profile.experience=q.growth.experienceAfter;
      this.recruitedFollower={...structuredClone(this.context.continuousBattle),profile,positionOffset:entry.entities.prefixValues[0],animation:r.field16,delayWord:delay};
    }
  }
  private current(){return this.world.entry(this.entryId);}
  get sceneChapter():number{return this.current().headerByte14;}
  /** @1537A consumes word-addressed directory index. This preview preserves
   * committed scene edits and invalidates the previous current entity.
   * Entry flags requiring special DOS setup remain unsupported. */
  verifyBaseCompletion(){
    if(!this.context.baseReturn||this.entryId!==511||this.transitionCount!==1||
      this.tempLead||this.errandLeadOffset!==18612||this.basePartyMode||this.baseDisplayPrepared)
      throw new Error('Incomplete original base mode/lead restoration');
    for(const [slot,target] of [[0,18832],[12,18124],[17,14504]] as const){
      const path=this.baseGroupedPaths.get(slot);
      if(!path||path.target!==target||path.index!==path.steps.length)throw new Error('Incomplete original base actor path');
    }
    const e=this.current(),r=e.entities.records;
    if(r[0].field08!==17||r[0].field12!==381||r[0].field16!==242||e.entities.prefixValues[0]!==18832||
      r[11].field08!==0||r[11].field12!==445||r[12].field08!==3||r[17].field08!==3||r[4].field00!==0)
      throw new Error('Original base actor completion mismatch');
    return true;
  }
  baseTransition(rawTarget:number):SceneEntry{
    if(!this.context.baseReturn||this.entryId!==201||rawTarget!==1022||this.transitionCount||
      !this.context.errandMap||!this.context.animations)throw new Error('Unverified base TS transition');
    const old=this.current(),entry=this.world.entry(511),grid=this.context.errandMap(entry),p=offsetToTile(grid,entry.spawnOffset);
    if(entry.headerOffset!==266174||entry.headerByte14!==1||entry.flags!==16550||grid.width!==56||grid.height!==25||
      entry.direction!==6||p.x!==2||p.y!==20||entry.entities.records.slice(0,5).some(r=>r.field00!==0||r.field08!==3)||
      old.entities.records[0].field00!==435||old.entities.records[0].field08!==17)
      throw new Error('Original base entry signature mismatch');
    const occ=markInitialOccupancy(grid,entry);
    if(!scriptFootprintAllowed(occ,entry.spawnOffset,3,1)||!scriptFootprintAllowed(occ,entry.spawnOffset,4,1))
      throw new Error('Original base spawn is blocked');
    const source=this.world.editHeader(old.headerOffset),original=this.world.catalog.entryForHeader(old.headerOffset).entities;
    const carried={...source.records[0]};source.records[0]={...original.records[0]};source.prefixValues[0]=original.prefixValues[0];
    this.entryId=511;this.transitionCount++;this.currentEntity=undefined;
    this.cursors.clear();this.cursorErrors.clear();this.animationDelays.clear();this.paths.clear();this.captions.clear();this.baseGroupedPaths.clear();
    this.errandLeadOffset=entry.spawnOffset;this.pathGrid={...grid,cells:grid.cells.slice()};
    this.playerDirection=6;this.playerAnimation=23;
    this.cinematic=new CinematicCamera({x:0,y:0},{x:16,y:0});
    const dest=this.world.editHeader(entry.headerOffset);
    dest.records[0]={...carried,field08:17,field10:6,field11:3,field16:242,field12:381};
    dest.prefixValues[0]=entry.spawnOffset;this.animationDelays.set(0,3);
    this.startAnimation(0,242);this.startAnimation('player',23);
    // Source slots 11/12/17 begin hidden; the original script activates
    // them and issues explicit 1C/56. Do not invent their movement.
    for(const target of [11,12,17]){
      const r=dest.records[target];this.animationDelays.set(target,r.field11);
    }
    return this.current();
  }
  plot247Lead(opcode:number,operands:readonly number[]):string{
    if(!(this.context.plot247&&this.entryId===202||this.context.roadPlot?.reference===250&&this.entryId===222)||!this.pathGrid||!this.cinematic||!this.context.animations)
      throw new Error('Original plot247 temporary lead scope required');
    const [a,b]=operands,section=this.world.editHeader(this.current().headerOffset),anim=this.context.animations;
    if(opcode===0x38){
      if(!(this.context.roadPlot?[30112,27840,25400,27996].includes(a):a===22584)||b!==0||this.tempLead||section.records[4].field00!==0||section.records[4].field08!==3||this.errandLeadOffset===undefined)
        throw new Error('Unverified 247 temporary lead target');
      const before=this.cursors.get('player')?.frame;
      if(!before)throw new Error('Missing plot247 lead image');
      const direction=this.playerDirection??4,step=anim.begin(405,direction,before);
      const f=step.cursor.frame,g=this.movementGrid(4);
      let path:LeadPath;
      try{path=planClearLeadPath(g,this.errandLeadOffset,a,f.footprintWidth,f.footprintHeight);}
      catch(e){const q=planOriginalMarkedPath(g,this.errandLeadOffset,a,f.footprintWidth,f.footprintHeight);if(!q.path)throw new Error('No original 247 lead path');path=q.path;}
      this.tempLead=true;this.errandLeadPath=path;
      section.records[4]={...section.records[4],field00:1,field08:0,field10:direction,field16:405,field11:0,field12:0};
      section.prefixValues[4]=this.errandLeadOffset;this.animationDelays.set(4,0);this.cursors.delete('player');this.capture(4,step);
      return `38 plot247 temporary lead ${path.start} -> ${path.target} (${path.steps.length} grouped updates)`;
    }
    if(!this.tempLead||!this.errandLeadPath)throw new Error('Missing 247 temporary lead');
    const path=this.errandLeadPath,r=section.records[4],cursor=this.cursors.get(4)!;
    if(opcode===0x39){
      const next=nextLeadStep(path,section.prefixValues[4]);
      if(!next){r.field16=23;this.capture(4,anim.begin(23,r.field10,cursor.frame));return '39 plot247 idle at actual target';}
      const g=this.movementGrid(4),f=cursor.frame;
      if(!next.cells.every(p=>scriptFootprintAllowed(g,p,f.footprintWidth,f.footprintHeight)))throw new Error('247 lead path blocked');
      const step=cursor.direction===next.direction?anim.step(cursor):anim.begin(r.field16,next.direction,f);
      if(!scriptFootprintAllowed(g,next.offset,step.cursor.frame.footprintWidth,step.cursor.frame.footprintHeight))throw new Error('247 lead frame blocked');
      const pos=section.prefixValues[4];this.capture(4,step);section.prefixValues[4]=next.offset;r.field10=next.direction;path.index++;
      return `39 plot247 lead ${pos} -> ${next.offset} (${path.index}/${path.steps.length})`;
    }
    if(path.index!==path.steps.length||section.prefixValues[4]!==path.target)throw new Error('Plot247 lead has not arrived');
    if(opcode===0x3b){r.field16=23;this.capture(4,anim.begin(23,r.field10,cursor.frame));return '3B actual 247 lead arrival';}
    if(opcode===0x3a){
      this.errandLeadOffset=path.target;this.playerDirection=r.field10;this.playerAnimation=23;this.capture('player',anim.begin(23,r.field10,cursor.frame,true));this.tempLead=false;
      const orig=this.world.catalog.entryForHeader(this.current().headerOffset).entities;
      section.records[4]={...orig.records[4]};section.prefixValues[4]=orig.prefixValues[4];this.cursors.delete(4);this.animationDelays.delete(4);
      return '3A restore lead at actual 247 target';
    }
    throw new Error('Unsupported 247 lead opcode');
  }
  baseControls(opcode:number,operands:readonly number[]):string{
    if(!this.context.baseReturn||this.entryId!==511||!this.pathGrid||!this.cinematic||!this.context.animations)
      throw new Error('Original base choreography scope required');
    const [a,b]=operands,section=this.world.editHeader(this.current().headerOffset),anim=this.context.animations;
    if(opcode===0x07){if(![50,150].includes(a))throw new Error('Unexpected base cadence');this.presentationDelay=a;return 'Original cadence '+a;}
    if(opcode===0x3e){if(!this.basePartyMode||this.tempLead)throw new Error('Unexpected party-mode restore');this.basePartyMode=false;return 'Restore prior original party-mode bits (projection)';}
    if(opcode===0x4d){if(!this.baseDisplayPrepared||this.basePartyMode)throw new Error('Unexpected display restore');this.baseDisplayPrepared=false;return 'Restore prepared display state (Web projection)';}
    if(opcode===0x49){if(a!==113||b!==1)throw new Error('Unexpected base automatic sample');this.sounds.push({serial:this.sounds.length,target:'player',sound:{kind:'play',id:a,parameter:b}});return 'Original available-channel sample 113 (Web single sample playback)';}
    if(opcode===0x38){
      if(a!==18612||b!==0||this.tempLead||section.records[4].field00!==0||section.records[4].field08!==3)
        throw new Error('Unverified base temporary lead setup');
      const before=this.cursors.get('player')?.frame;
      if(!before||this.errandLeadOffset===undefined)throw new Error('Missing actual base lead cursor');
      const direction=this.playerDirection??6,step=anim.begin(405,direction,before);
      const f=step.cursor.frame,path=planClearLeadPath(this.movementGrid(4),this.errandLeadOffset,a,f.footprintWidth,f.footprintHeight);
      this.tempLead=true;this.errandLeadPath=path;
      section.records[4]={...section.records[4],field00:1,field08:0,field10:direction,field16:405,field11:0,field12:0};
      section.prefixValues[4]=this.errandLeadOffset;this.cursors.delete('player');this.animationDelays.set(4,0);this.capture(4,step);
      return `38 base temporary lead ${path.start} -> ${path.target} · ${path.steps.length} grouped steps`;
    }
    if(!this.tempLead||!this.errandLeadPath)throw new Error('Missing base temporary lead path');
    const path=this.errandLeadPath,r=section.records[4],cursor=this.cursors.get(4)!;
    if(opcode===0x39){
      const next=nextLeadStep(path,section.prefixValues[4]);
      if(!next){r.field16=23;this.capture(4,anim.begin(23,r.field10,cursor.frame));return '39 base lead at target · idle';}
      const g=this.movementGrid(4),f=cursor.frame;
      if(!next.cells.every(p=>scriptFootprintAllowed(g,p,f.footprintWidth,f.footprintHeight)))throw new Error('Base temporary lead path blocked');
      const step=cursor.direction===next.direction?anim.step(cursor):anim.begin(r.field16,next.direction,f);
      if(!scriptFootprintAllowed(g,next.offset,step.cursor.frame.footprintWidth,step.cursor.frame.footprintHeight))throw new Error('Base lead frame blocked');
      this.capture(4,step);section.prefixValues[4]=next.offset;r.field10=next.direction;path.index++;
      return `39 base temporary lead ${next.offset} (${path.index}/${path.steps.length})`;
    }
    if(opcode===0x3b){
      if(path.index!==path.steps.length||section.prefixValues[4]!==path.target)throw new Error('Refuse unverified base lead relocation');
      r.field16=23;this.capture(4,anim.begin(23,r.field10,cursor.frame));return '3B verified base lead arrival';
    }
    if(opcode===0x3a){
      if(path.index!==path.steps.length||section.prefixValues[4]!==path.target)throw new Error('Base lead has not arrived');
      this.errandLeadOffset=path.target;this.playerDirection=r.field10;this.playerAnimation=23;
      this.capture('player',anim.begin(23,r.field10,cursor.frame,true));this.tempLead=false;
      const original=this.world.catalog.entryForHeader(this.current().headerOffset).entities;
      section.records[4]={...original.records[4]};section.prefixValues[4]=original.prefixValues[4];this.cursors.delete(4);this.animationDelays.delete(4);
      return '3A restore actual base lead at '+this.errandLeadOffset;
    }
    throw new Error('Unsupported base control');
  }
  transition(rawTarget:number):SceneEntry{
    if(this.context.riceErrand)return this.errandTransition(rawTarget);
    if(this.context.riceExitGate){
      if(this.entryId!==481||rawTarget!==958||!this.context.errandMap||this.transitionCount)
        throw new Error('Unverified original courtyard exit transition');
      const entry=this.world.entry(479),grid=this.context.errandMap(entry),spawn=offsetToTile(grid,entry.spawnOffset);
      if(entry.headerOffset!==264792||entry.headerByte14!==1||entry.direction!==4||spawn.x!==62||spawn.y!==21||
        !scriptFootprintAllowed(markInitialOccupancy(grid,entry),entry.spawnOffset,3,1))
        throw new Error('Original drawbridge spawn mismatch');
      this.entryId=479;this.transitionCount++;this.cursors.clear();this.cursorErrors.clear();
      this.animationDelays.clear();this.paths.clear();this.captions.clear();
      this.errandLeadOffset=entry.spawnOffset;this.pathGrid={...grid,cells:grid.cells.slice()};
      this.playerDirection=entry.direction;this.playerAnimation=23;
      const bounds={x:grid.width-40,y:grid.height-25};
      this.cinematic=new CinematicCamera({x:Math.max(0,Math.min(bounds.x,spawn.x-20)),y:Math.max(0,Math.min(bounds.y,spawn.y-12))},bounds);
      this.startAnimation('player',23);return this.current();
    }
    if(this.cinematic)throw new Error('Cinematic preview cannot cross a map boundary');
    if(!Number.isSafeInteger(rawTarget)||rawTarget<8||rawTarget%2)throw new Error('Invalid scene transition word index');
    const entry=this.world.entry(rawTarget/2);
    if(entry.flags&0x8000)throw new Error('Special scene transition initialization not migrated');
    if(![0,2,4,6].includes(entry.direction))throw new Error('Unsupported destination direction');
    this.context.validateTransition?.(entry);
    this.entryId=entry.id;this.transitionCount++;this.currentEntity=undefined;this.cursors.clear();this.cursorErrors.clear();this.captions.clear();
    this.playerAnimation=23;this.playerDirection=entry.direction;
    return entry;
  }
  /** Exact two original transitions in the region16 -> laboratory
   * sequence. The original scene catalog and draft edits stay shared.
   * Host supplies decoded local map data, never an invented grid.
   * DOS's internal map-load/cache/scroll initialization is projected
   * by the normal Web spawn/viewport rules, not replayed byte-for-byte. */
  private errandTransition(rawTarget:number):SceneEntry{
    const from=this.current(),expected=from.id===216?1010:from.id===505?1012:0;
    if(!expected||rawTarget!==expected||!this.context.errandMap||this.tempLead||
      (from.id===216&&(this.paletteFadeCalls!==22||this.errandLeadOffset!==22100))||
      (from.id===505&&from.entities.records.slice(12,14).some(r=>r.field08!==3)))
      throw new Error('Unverified errand cross-map transition');
    const entry=this.world.entry(rawTarget/2);
    if(entry.headerByte14!==1||entry.headerOffset!==(entry.id===505?267546:270052)||
      entry.flags&0x8000||![0,2,4,6].includes(entry.direction))
      throw new Error('Unverified laboratory destination entry');
    const g=this.context.errandMap(entry),spawn=offsetToTile(g,entry.spawnOffset);
    if(g.width<40||g.height<25||!scriptFootprintAllowed(markInitialOccupancy(g,entry),entry.spawnOffset,3,1))
      throw new Error('Laboratory spawn geometry invalid');
    if(from.id===216){
      // Do not serialize the temporary lead as a lasting map actor.
      const base=this.world.catalog.entry(216).entities,edited=this.world.editHeader(from.headerOffset);
      edited.records[4]={...base.records[4]};edited.prefixValues[4]=base.prefixValues[4];
    }
    this.entryId=entry.id;this.transitionCount++;this.currentEntity=undefined;
    this.cursors.clear();this.cursorErrors.clear();this.animationDelays.clear();this.paths.clear();this.carryPC.clear();this.captions.clear();
    this.errandLeadPath=undefined;this.errandLeadOffset=entry.spawnOffset;
    this.pathGrid={...g,cells:g.cells.slice()};
    this.playerDirection=entry.direction;this.playerAnimation=23;
    const bounds={x:g.width-40,y:g.height-25};
    this.cinematic=new CinematicCamera({x:Math.max(0,Math.min(bounds.x,spawn.x-20)),y:Math.max(0,Math.min(bounds.y,spawn.y-12))},bounds);
    this.paletteSubtract=0; // new original scene palette, not old faded palette
    this.startAnimation('player',23);
    return this.current();
  }
  private currentIndex():number{
    const index=this.currentEntity;
    if(index===undefined||!this.current().entities.records[index])throw new Error('Current entity context is missing');
    return index;
  }
  /** @1FA1B: party first, then first scene entity matching the original ID.
   * FFFF is special only in 1C. Do not treat ordinary IDs as record indices.
   */
  private select(id:number):number|'player'|undefined{
    if(id===0xffff)return this.currentIndex();
    if(this.context.previewPlayerId!==undefined&&id===this.context.previewPlayerId)return this.tempLead?4:'player';
    const index=this.current().entities.records.findIndex(r=>r.field00===id);
    return index<0?undefined:index;
  }
  private capture(target:number|'player',step:AnimationStep){
    this.context.validateFrame?.(step.cursor.frame);
    if(this.sounds.length+step.sounds.length>1024)throw new Error('Script audio event budget exceeded');
    this.cursors.set(target,step.cursor);this.cursorErrors.delete(target);
    if(typeof target==='number'&&(this.context.riceErrand&&[4,44].includes(target)||this.context.riceCorridor&&target===13||this.context.riceStreet&&target===16||this.context.baseReturn&&[0,4,11,12,17].includes(target)||this.context.plot247&&[0,4,52,53].includes(target)||this.context.roadPlot&&[0,4,32,34,35,36].includes(target)||this.context.labUpgrade&&[0,7].includes(target)||this.context.riceTraining&&target===8)){
      const f=step.cursor.frame;
      if(f.tileOffsetX||f.tileOffsetY)throw new Error('Errand actor animation changes tile anchor');
      const r=this.world.editHeader(this.current().headerOffset).records[target];
      Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field06:(f.footprintWidth<<8)|f.footprintHeight});
    }
    for(const sound of step.sounds)this.sounds.push({serial:this.sounds.length,target,sound});
  }
  private startAnimation(target:number|'player',id:number):void{
    if(!this.context.animations)return;
    const before=this.cursors.get(target)?.frame;
    this.cursors.delete(target);this.cursorErrors.delete(target);
    if(!(id&0x7fff))return;
    try{
      const r=target==='player'?undefined:this.current().entities.records[target];
      const direction=target==='player'?this.playerDirection??2:r!.field10;
      const initial:AnimationFrame=before??(r?{
        spriteId:r.field00,frameIndex:r.field02&1023,frameWord:r.field02,flipX:!!(r.field02&0x8000),
        offsetX:r.signed05,offsetY:r.signed04,tileOffsetX:0,tileOffsetY:0,
        footprintWidth:r.field06>>>8,footprintHeight:r.field06&255
      }:this.context.playerFrame??{
        spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,
        tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1
      });
      // Original 1C executes the first image step immediately. Keep legacy
      // 1C record assignment on unsupported data, but refuse a later 56
      // rather than inventing a cursor.
      this.capture(target,this.context.animations.begin(id,direction,initial,target==='player'));
    }catch(e){this.cursorErrors.set(target,String(e));if(this.context.cinematic?.movement)throw e;}
  }
  private pathActor(id:number):number{
    // @1FEC2 scene-only, first ID match including runtime slots 0..4.
    const index=this.current().entities.records.findIndex(r=>r.field00===id);
    if(index<0||!this.context.cinematic?.movement||!this.context.animations||
      !this.animationDelays.has(index)||!this.cursors.has(index))
      throw new Error(`Script path requires a restored runtime actor ${id}`);
    return index;
  }
  private duelVictoryPaths=false;
  beginDuelVictoryPaths(){
    if(!this.context.roadPlot?.duel||this.context.roadPlot.duelAfterVictory||this.entryId!==222||this.duelVictoryPaths)
      throw new Error('Original duel victory path scope required');
    this.duelVictoryPaths=true;
  }
  private movementGrid(target:number):TileGrid{
    const grid=this.pathGrid!,entry=this.current();
    // Rebuild from the current scene, omitting the moving actor itself.
    // Only bit31 is used by the explicit movement probe. Static occupancy
    // remains a projection rather than the entire DOS live tile buffer.
    entry.entities.records[target].field08=3;
    const out=markInitialOccupancy(grid,entry);
    // Original combat paths ignore physical occupancy. Restrict this
    // projection to the exact 768C/7694 retreat actors, not exploration.
    if(this.duelVictoryPaths&&[34,36].includes(target))for(let i=0;i<out.cells.length;i++)out.cells[i]&=0x7fffffff;
    // @1CD4C type23 marks bit31 only on its first footprint cell; the
    // ordinary preview marks its whole footprint. Keep stricter projection
    // instead of treating uncertain occupied cells as passable.
    return out;
  }
  pathReached(id:number):{reached:boolean;detail:string}{
    const index=this.pathActor(id),path=this.paths.get(index);
    if(this.context.baseReturn||this.context.plot247||this.context.roadPlot||this.context.riceTraining){
      const q=index===4&&this.tempLead?this.errandLeadPath:this.baseGroupedPaths.get(index);if(!q)throw new Error('Missing base grouped path');
      const position=this.current().entities.prefixValues[index];return {reached:position===q.target,detail:`21 ID ${id} at ${position} / ${q.target}`};
    }
    if(!path)throw new Error('No original scripted path target');
    const position=this.current().entities.prefixValues[index],reached=position===path.target;
    return {reached,detail:`21 ID ${id} position ${position} == target ${path.target}: ${reached}`};
  }
  private movePath(opcode:number,operands:readonly number[]):string{
    const [id,lo,hi]=operands,index=this.pathActor(id),entry=this.current(),pose=this.cursors.get(index)!.frame;
    if(pose.tileOffsetX||pose.tileOffsetY)throw new Error('Linked/offset path animation geometry not migrated');
    const movement=this.context.cinematic!.movement!,grid=this.movementGrid(index),position=entry.entities.prefixValues[index];
    if(this.context.baseReturn||this.context.plot247||this.context.roadPlot||this.context.riceTraining){
      if(!(this.context.riceTraining?[8]:this.context.roadPlot?(this.duelVictoryPaths?[34,36]:[0]):this.context.plot247?(this.context.plot247Rematch?[0,53]:[0]):[0,12,17]).includes(index))throw new Error('Unsupported base path actor');
      if(opcode===0x52){
        const target=decodeScriptPathTarget(lo,hi,this.errandLeadOffset!);
        let path:LeadPath,stats='';
        try{path=planClearLeadPath(grid,position,target,pose.footprintWidth,pose.footprintHeight);}
        catch(e){
          const result=planOriginalMarkedPath(grid,position,target,pose.footprintWidth,pose.footprintHeight);
          if(!result.path)throw new Error('Original base marked path found no supported route');
          path=result.path;stats=` · marked search ${result.attempts} attempts/${result.backtracks} backtracks/${result.shortcuts} shortcuts`;
        }
        this.baseGroupedPaths.set(index,path);return `52 ${this.context.plot247?'247':'base'} ID ${id}: ${position} -> ${target}, ${path.steps.length} grouped steps${stats}`;
      }
      const path=this.baseGroupedPaths.get(index);if(!path)throw new Error('Missing base grouped path');
      const r=this.world.editHeader(entry.headerOffset),actor=r.records[index];
      const from=position;let moved=0;
      do{
        const pos=r.prefixValues[index],next=nextLeadStep(path,pos),cursor=this.cursors.get(index)!;
        if(!next){
          if(!this.context.plot247&&!this.context.roadPlot&&!this.context.riceTraining)throw new Error('Unexpected base post-arrival step');
          // @20D16: arrived; reset image PC and draw first image.
          this.capture(index,this.context.animations!.begin(actor.field16,actor.field10,cursor.frame));break;
        }
        const screenX=(offsetToTile(grid,next.offset).x-this.cinematic!.snapshot.x)*8;
        if(!this.context.plot247&&!this.context.roadPlot&&!this.context.riceTraining&&(screenX<=-80||screenX>400))throw new Error('Original offscreen base 53 multistep not migrated');
        const f=cursor.frame;
        if(!next.cells.every(p=>scriptFootprintAllowed(grid,p,f.footprintWidth,f.footprintHeight)))throw new Error('Script grouped actor path blocked');
        const step=cursor.direction===next.direction?this.context.animations!.step(cursor):this.context.animations!.begin(actor.field16,next.direction,f);
        const nf=step.cursor.frame;
        if(nf.tileOffsetX||nf.tileOffsetY||!scriptFootprintAllowed(grid,next.offset,nf.footprintWidth,nf.footprintHeight))throw new Error('Script moving frame footprint blocked');
        this.capture(index,step);r.prefixValues[index]=next.offset;actor.field10=next.direction;path.index++;moved++;
        if(!this.context.plot247&&!this.context.roadPlot&&!this.context.riceTraining||screenX> -80&&screenX<=400||path.index===path.steps.length)break;
        if(moved>=499)throw new Error('Original 53 offscreen path budget exceeded');
      }while(true);
      return `53 ${this.context.plot247?'247':'base'} ID ${id}: ${from} -> ${r.prefixValues[index]} (${path.index}/${path.steps.length}${this.context.plot247?'; '+moved+' grouped updates':''})`;
    }
    const empty=!!this.context.riceCorridor&&index===13&&id===395;
    if(opcode===0x52){
      const target=decodeScriptPathTarget(lo,hi,movement.leadOffset);
      const path=planStraightScriptPath(grid,position,target,pose.footprintWidth,pose.footprintHeight,empty);
      if(this.context.riceIntroduction&&index===26){
        const r=this.world.editHeader(entry.headerOffset).records[index];r.field12=0;r.field20=0;
        this.riceWaypointPC=0;
      }
      this.paths.set(index,path);
      return `52 ID ${id} path ${position} -> ${target}, ${path.cells.length} straight cells, ${lo===65535?'lead-relative':'absolute'} target`;
    }
    const path=this.paths.get(index);if(!path)throw new Error('No initialized scripted path');
    const step=nextScriptPathCell(path,position);
    const cam=this.cinematic!.snapshot,cell=(step.offset-grid.dataOffset)/4,screenX=(cell%grid.width-cam.x)*8;
    if(screenX<=-80||screenX>400)throw new Error('Offscreen original 53 multi-step movement not migrated');
    if(path.index===path.cells.length)throw new Error('Original post-arrival 53 restart not migrated');
    if(!scriptFootprintAllowed(grid,step.offset,pose.footprintWidth,pose.footprintHeight,empty))
      throw new Error('Script path became blocked');
    const section=this.world.editHeader(entry.headerOffset),record=section.records[index],cursor=this.cursors.get(index)!;
    const animation=record.field16;
    const next=cursor.direction===path.direction?this.context.animations!.step(cursor):
      this.context.animations!.begin(animation,path.direction,cursor.frame);
    if(next.cursor.frame.tileOffsetX||next.cursor.frame.tileOffsetY)throw new Error('Moving animation changes tile anchor');
    if(!scriptFootprintAllowed(grid,step.offset,next.cursor.frame.footprintWidth,next.cursor.frame.footprintHeight,empty))
      throw new Error('Moving animation footprint blocked');
    this.capture(index,next);section.prefixValues[index]=step.offset;record.field10=path.direction;
    this.paths.set(index,step.path);
    return `53 ID ${id} ${position} -> ${step.offset} (${step.path.index}/${path.cells.length})${step.arrived?' arrived':''}`;
  }
  recruit(id:number,behavior:number):string{
    if(id!==435||!this.context.recruitment||!this.pathGrid||!this.context.animations||this.recruitedFollower)
      throw new Error('Recruitment is not enabled for this original call');
    const current=this.current(),source=this.pathActor(id),cursor=this.cursors.get(source)!;
    const result=recruitRice(current.entities,this.context.recruitment,behavior,cursor,this.animationDelays.get(source)!,
      this.pathGrid,this.context.animations,this.context.validateFrame);
    // Validate the restarted frame/audio before any scene mutations.
    this.capture(result.follower.slot,result.step);
    const section=this.world.editHeader(current.headerOffset);
    section.records[source].field08=3;section.records[result.follower.slot]=result.record;
    section.prefixValues[result.follower.slot]=result.follower.positionOffset;
    this.cursors.delete(source);this.animationDelays.delete(source);this.paths.delete(source);
    this.animationDelays.set(result.follower.slot,result.follower.delayWord);
    this.recruitedFollower=result.follower;
    return `43 ID ${id}: scene slot ${source} -> follower slot ${result.follower.slot}, type17, behavior ${behavior}, Lv${result.follower.profile.level}, HP${result.follower.profile.hp}, MP${result.follower.profile.mp}; preview only`;
  }
  errandCommand(opcode:number,operands:readonly number[]):string{
    if(!this.context.riceErrand||!this.pathGrid||!this.context.animations||!this.cinematic)
      throw new Error('Temporary lead instructions require the verified errand context');
    const [a,b,c]=operands,entry=this.current(),section=this.world.editHeader(entry.headerOffset),animations=this.context.animations;
    if(opcode===0x02){
      if(a!==0||b!==768||c!==3||!this.tempLead||this.paletteFadeCalls>=22)
        throw new Error('Only the original full-palette errand subtraction is supported');
      this.paletteFadeCalls++;this.paletteSubtract=Math.min(63,this.paletteSubtract+3);
      return `02 full palette subtract 3 · total ${this.paletteSubtract}`;
    }
    if(opcode===0x07){
      if(a!==25||this.tempLead)throw new Error('Unexpected original presentation cadence');
      this.presentationDelay=a;return '07 presentation cadence 25 (manual preview)';
    }
    if(opcode===0x38){
      if(this.tempLead||this.errandLeadPath||section.records[4].field00!==0||section.records[4].field08!==3||
        this.context.previewPlayerId!==1||a!==21876||b!==0)throw new Error('Unsupported temporary lead initialization');
      const start=this.context.cinematic!.movement!.leadOffset,direction=this.playerDirection??4;
      const before=this.cursors.get('player')?.frame;
      if(!before)throw new Error('Temporary lead requires tracked initial pose');
      const step=animations.begin(405,direction,before);
      const f=step.cursor.frame;
      if(f.spriteId!==1||f.tileOffsetX||f.tileOffsetY)throw new Error('Unexpected initial lead actor frame');
      const path=planClearLeadPath(this.movementGrid(4),start,a,f.footprintWidth,f.footprintHeight);
      this.errandLeadOffset=start;this.errandLeadPath=path;this.tempLead=true;
      section.records[4]={...section.records[4],field00:1,field08:0,field10:direction,field16:405,field11:0,field12:0};
      section.prefixValues[4]=start;
      this.animationDelays.set(4,0);this.cursors.delete('player');this.capture(4,step);
      return `38 temporary slot4 · ${start} -> ${a} · ${path.steps.length} grouped updates`;
    }
    if(!this.tempLead||!this.errandLeadPath)throw new Error('Temporary lead not initialized');
    const path=this.errandLeadPath,r=section.records[4],cursor=this.cursors.get(4);
    if(!cursor)throw new Error('Missing temporary lead animation cursor');
    if(opcode===0x39){
      const position=section.prefixValues[4],next=nextLeadStep(path,position);
      if(!next){
        // Original 39 reinitializes idle action at the reached target.
        r.field16=23;this.capture(4,animations.begin(23,r.field10,cursor.frame));
        return '39 already at target · original idle restart';
      }
      const grid=this.movementGrid(4),f=cursor.frame;
      for(const p of next.cells)if(!scriptFootprintAllowed(grid,p,f.footprintWidth,f.footprintHeight))
        throw new Error('Temporary lead path became blocked');
      const step=cursor.direction===next.direction?animations.step(cursor):animations.begin(r.field16,next.direction,f);
      if(!scriptFootprintAllowed(grid,next.offset,step.cursor.frame.footprintWidth,step.cursor.frame.footprintHeight))
        throw new Error('Temporary lead new frame footprint blocked');
      this.capture(4,step);section.prefixValues[4]=next.offset;r.field10=next.direction;path.index++;
      return `39 slot4 ${position} -> ${next.offset} · ${path.index}/${path.steps.length}`;
    }
    if(opcode===0x3b){
      // Original 3B places the actor at 5FAC9 and resets action/cursor.
      // This scope insists that all route steps have already run.
      if(section.prefixValues[4]!==path.target||path.index!==path.steps.length)
        throw new Error('Refusing unverified 3B path-completion relocation');
      r.field16=23;this.capture(4,animations.begin(23,r.field10,cursor.frame));
      return '3B arrived at verified target · action23';
    }
    if(opcode===0x3a){
      if(section.prefixValues[4]!==22100||path.index!==path.steps.length||![0,439].includes(r.field12)||this.paletteFadeCalls!==22||this.paletteSubtract!==63)
        throw new Error('Temporary lead restoration requires original post-carry relocation');
      const position=section.prefixValues[4];
      offsetToTile(this.pathGrid,position);
      this.playerDirection=r.field10;this.playerAnimation=23;
      const step=animations.begin(23,r.field10,cursor.frame,true);
      this.capture('player',step);
      this.tempLead=false;this.errandLeadOffset=position;
      // Preserve original map's reserved slot, rather than leaving a
      // duplicate visible lead. DOS sets slot4 type3.
      r.field08=3;this.cursors.delete(4);this.animationDelays.delete(4);this.carryPC.delete(4);
      return `3A restore controllable lead at ${position} · action23`;
    }
    throw new Error('Unsupported errand control opcode');
  }
  /** @1CEA2 -> @1CFB5 -> MAPW454: 03 target, 07 grouped
   * path step/FF release, second route, then 01 behavior stop.
   * PathReached reads the currently requested target, not the earlier
   * CHNA52 target at the confrontation site. */
  private stepRoadReturn(){
    const scope=this.context.roadPlot;
    if(scope?.reference!==250||this.roadReturnDone)return;
    const section=this.world.editHeader(67828),r=section.records[0];
    if(r.field12!==454)return;
    const targets=scope.returnTargets,cursor=this.cursors.get(0),delay=this.animationDelays.get(0);
    if(!targets||targets[0]!==26804||targets[1]!==28020||!cursor||delay===undefined)
      throw new Error('Original MAPW454 requires validated resource and active follower');
    if(delay>>>8){this.animationDelays.set(0,delay-256);return;}
    const period=delay&255;this.animationDelays.set(0,period*257);
    if(this.roadReturnPC===16){r.field12=0;r.field20=0;this.roadReturnDone=true;return;}
    const grid=this.movementGrid(0),pos=section.prefixValues[0],f=cursor.frame;
    if(this.roadReturnPC===0||this.roadReturnPC===8){
      const target=targets[this.roadReturnPC/8];let path:LeadPath;
      try{path=planClearLeadPath(grid,pos,target,f.footprintWidth,f.footprintHeight);}
      catch{const q=planOriginalMarkedPath(grid,pos,target,f.footprintWidth,f.footprintHeight);
        if(!q.path)throw new Error('MAPW454 original marked route unavailable');path=q.path;}
      this.roadReturnPath=path;this.baseGroupedPaths.set(0,path);
      this.roadReturnPC+=6;r.field20=this.roadReturnPC;return;
    }
    const path=this.roadReturnPath;
    if(!path||![6,14].includes(this.roadReturnPC))throw new Error('Invalid MAPW454 path state');
    const step=nextLeadStep(path,pos);
    if(!step){this.roadReturnPath=undefined;this.roadReturnPC+=2;r.field20=this.roadReturnPC;return;}
    if(!step.cells.every(p=>scriptFootprintAllowed(grid,p,f.footprintWidth,f.footprintHeight)))throw new Error('MAPW454 blocked path');
    const next=cursor.direction===step.direction?this.context.animations!.step(cursor):this.context.animations!.begin(r.field16,step.direction,f);
    const nf=next.cursor.frame;
    if(nf.tileOffsetX||nf.tileOffsetY||!scriptFootprintAllowed(grid,step.offset,nf.footprintWidth,nf.footprintHeight))
      throw new Error('MAPW454 moving footprint blocked');
    this.capture(0,next);section.prefixValues[0]=step.offset;r.field10=step.direction;path.index++;
  }
  cinematicCommand(opcode:number,operands:readonly number[]):string{
    if(!this.cinematic)throw new Error('Explicit cinematic preview context required');
    const [a,b,c,d]=operands;
    if(opcode===0x0e){
      if(!this.context.riceIntroduction)throw new Error('Relative camera control requires first-meeting preview');
      const cam=this.cinematic.shift((a<<16)>>16,(b<<16)>>16);
      if(++this.presentationFrames>2048)throw new Error('Cinematic presentation frame budget exceeded');
      return `Relative camera shift: ${cam.x},${cam.y} · draw #${this.presentationFrames}`;
    }
    if(opcode===0x3c||opcode===0x42){
      if(!this.context.recruitment&&!this.context.riceIntroduction&&!this.context.riceErrand&&!this.context.baseReturn&&!this.context.plot247&&!this.context.roadPlot&&!this.context.labUpgrade)throw new Error('Dialogue control requires explicit preview');
      if(opcode===0x3c)this.dialogueMode.flag58151=true;else this.dialogueMode.timer=a;
      return `Original dialogue ${opcode===0x3c?'mode flag 58151=1':'timer '+a} (manual preview pacing)`;
    }
    if(opcode===0x52||opcode===0x53)return this.movePath(opcode,operands);
    if(opcode===0x12||opcode===0x13){
      const axis=opcode===0x12?'y':'x';this.cinematic.target(axis,a);return `Camera target ${axis}=${a}`;
    }
    if(opcode===0x0f||opcode===0x1e){
      if(this.presentationFrames>=2048)throw new Error('Cinematic presentation frame budget exceeded');
      if(opcode===0x1e){
        // @1CEA2 only type 2/5 auto-advance in ordinary mode. This
        // bounded projection advances tracked actors, not unknown runtime
        // movement/delay, linked movement, or every scene entity.
        const records=this.current().entities.records;
        if((this.context.riceIntroduction||this.context.riceErrand)&&records[26]?.field12===438){
          const program=this.context.riceWaypoints,cursor=this.cursors.get(26),delay=this.animationDelays.get(26);
          if(!program||!cursor||delay===undefined||records[26].field08!==0)
            throw new Error('Original MAPW438 waypoint behavior requires verified source and actor');
          if(delay>>>8)this.animationDelays.set(26,delay-256);
          else {
            const period=delay&255,command=program.instruction(this.riceWaypointPC);
            if(!command)this.riceWaypointPC=0;
            else {
              const pose=cursor.frame,entry=this.current(),grid=this.movementGrid(26);
              const moved=clearWaypointStep(grid,entry.entities.prefixValues[26],command.target,
                pose.footprintWidth,pose.footprintHeight,cursor.direction as 0|2|4|6);
              const step=moved.direction===cursor.direction?this.context.animations!.step(cursor):
                this.context.animations!.begin(records[26].field16,moved.direction,cursor.frame);
              const f=step.cursor.frame;
              if(f.tileOffsetX||f.tileOffsetY||!scriptFootprintAllowed(grid,moved.position,f.footprintWidth,f.footprintHeight))
                throw new Error('Unsupported MAPW438 moving frame footprint');
              this.capture(26,step);
              const section=this.world.editHeader(entry.headerOffset);
              section.prefixValues[26]=moved.position;section.records[26].field10=moved.direction;
              if(moved.arrived)this.riceWaypointPC=command.next;
            }
            this.animationDelays.set(26,period|(period<<8));
          }
        }
        this.stepRoadReturn();
        for(const [target,cursor] of [...this.cursors]){
          if(target===0&&this.context.roadPlot?.reference===250&&records[0].field12===454)continue;
          if(target==='player'||!this.animationDelays.has(target)||![2,5].includes(records[target]?.field08))continue;
          const delay=this.animationDelays.get(target)!,remaining=delay>>>8,period=delay&255;
          if(remaining){this.animationDelays.set(target,delay-256);continue;}
          let active=cursor;
          const behavior=records[target].field12;
          if(this.context.riceErrand&&behavior){
            const expected=target===4?439:target===44?440:0;
            if(behavior!==expected||!this.context.riceWaypoints)throw new Error('Unverified tracked errand behavior');
            const pc=this.carryPC.get(target)??0,section=this.world.editHeader(this.current().headerOffset);
            if(pc===6){section.records[target].field12=0;this.carryPC.delete(target);}
            else {
              const pos=section.prefixValues[target],destination=this.context.riceWaypoints.carryTarget(behavior),f=active.frame;
              const moved=clearWaypointStep(this.movementGrid(target),pos,destination,f.footprintWidth,f.footprintHeight,active.direction as 0|2|4|6);
              const step=moved.direction===active.direction?this.context.animations!.step(active):
                this.context.animations!.begin(records[target].field16,moved.direction,active.frame);
              this.capture(target,step);active=step.cursor;
              section.prefixValues[target]=moved.position;section.records[target].field10=moved.direction;
              this.carryPC.set(target,moved.arrived?6:0);
            }
          }
          this.capture(target,this.context.animations!.step(active));
          this.animationDelays.set(target,period|(period<<8));
        }
        this.cinematic.advance();
      }
      this.presentationFrames++;
      const cam=this.cinematic.snapshot;
      return `${opcode===0x1e?'Tracked actor/camera update':'Draw only'} #${this.presentationFrames} · camera ${cam.x},${cam.y} -> ${cam.targetX},${cam.targetY}`;
    }
    if(this.audioCues.length>=1024)throw new Error('Cinematic audio cue budget exceeded');
    const serial=this.audioCues.length;
    if(opcode===0x2c){
      this.audioCues.push({serial,kind:'music-release'});
      return 'Original conditional music release request (XMI playback not migrated)';
    }
    if(opcode===0x2e){
      if(a>5)throw new Error('Unsupported original sample channel');
      this.audioCues.push({serial,kind:'channel-stop',channel:a});return `Sample channel ${a}: stop`;
    }
    if(opcode===0x2d){
      if(a>31||b<1||b>65535||c>5||d!==1)throw new Error('Unsupported direct sample playback parameters');
      this.audioCues.push({serial,kind:'channel-play',bank:a,id:b,channel:c,parameter:d});
      return `Sample bank ${a} · WAV ${b} · channel ${c} · parameter ${d}`;
    }
    throw new Error('Unknown cinematic command');
  }
  clearCaptions(){this.captions.clear();}
  caption(selector:number,dx:number,dy:number,text?:string):string{
    // @1FE46 / @1FEEC: bit15 applies to every scene record matching
    // the masked ID; unmasked lookup prefers the current party.
    const id=selector&0x7fff;
    const targets:(number|'player')[]=[];
    if(selector&0x8000){
      this.current().entities.records.forEach((r,i)=>{if(r.field00===id)targets.push(i);});
    }else if(selector!==0xffff){
      const target=this.select(id);if(target!==undefined)targets.push(target);
    }
    for(const target of targets){
      if(text===undefined)this.captions.delete(target);
      else this.captions.set(target,{target,entityId:id,dx,dy,text});
    }
    return `Caption ${text===undefined?'clear':'set'} ID ${id} (${targets.length} targets)${text===undefined?'':': '+text}`;
  }
  execute(opcode:number,operands:readonly number[]):string{
    const [a,b,c,d,e]=operands;
    if(opcode===0x1c){
      const target=this.select(a);
      if(target===undefined)return `Animation: entity ID ${a} not present (original lookup miss)`;
      if(target==='player'){this.playerAnimation=b;this.startAnimation(target,b);return `Player animation -> ${b}`;}
      const r=this.world.editHeader(this.current().headerOffset).records[target];r.field16=b;
      if(this.context.riceErrand&&target===44&&!this.animationDelays.has(target))this.animationDelays.set(target,r.field11);
      if((this.context.roadPlot&&[0,4,32,34,35,36].includes(target)||this.context.plot247Rematch&&[52,53].includes(target)||this.context.riceTraining&&target===8)&&!this.animationDelays.has(target))this.animationDelays.set(target,r.field11);
      this.startAnimation(target,b);
      return `Entity ${target} animation -> ${b}`;
    }
    if(opcode===0x56){
      // Unlike 1C, @20F5B does not special-case FFFF as current NPC.
      const target=a===0xffff?undefined:this.select(a);
      if(target===undefined)return `Animation step: entity ID ${a} absent (original lookup miss)`;
      const cursor=this.cursors.get(target);
      if(!cursor||!this.context.animations)throw new Error(`Animation step requires tracked 1C cursor for ${a}${this.cursorErrors.has(target)?': '+this.cursorErrors.get(target):''}`);
      const step=this.context.animations.step(cursor);
      this.capture(target,step);
      const f=step.cursor.frame;
      return `56 entity ${a} · animation ${cursor.id} · step ${step.cursor.steps} · WSK ${f.spriteId}/${f.frameIndex}${step.sounds.length?' · sound '+step.sounds.map(s=>s.kind+'#'+s.id).join(', '):''}`;
    }
    if(opcode===0x0a||opcode===1){
      const explicit=!!(a&0x8000),index=explicit?a&0x7fff:this.currentIndex();
      const value=explicit?b:a,scene=this.current();
      if(!scene.entities.records[index])throw new Error(`Entity index ${index} outside scene`);
      const record=this.world.editHeader(scene.headerOffset).records[index];
      if(opcode===1){
        if(value>255)throw new Error('Entity type exceeds serialized width');
        record.field08=value;return `Entity ${index} type -> ${value}`;
      }
      record.field14=value;return `Entity ${index} conversation -> ${value}`;
    }
    if(opcode===0x55){
      if(this.context.horizontalFacing){
        const ctx=this.context.horizontalFacing,e=this.current(),from=this.select(a),to=this.select(b);
        if(from===undefined||to===undefined)throw new Error('Original facing entity lookup miss requires live fallback');
        const x=(target:number|'player')=>{
          if(target==='player'){
            const frame=this.cursors.get('player')?.frame??this.context.playerFrame;
            if(!frame||frame.tileOffsetX)throw new Error('Original lead facing needs explicit nonshifted pose');
            return originalHorizontalFacingX(offsetToTile(ctx.grid,ctx.leaderOffset).x,frame.offsetX,ctx.viewportX);
          }
          const r=e.entities.records[target],f=this.cursors.get(target)?.frame;
          if(target<5||f?.tileOffsetX)throw new Error('Original facing party/linked geometry not migrated');
          return originalHorizontalFacingX(offsetToTile(ctx.grid,e.entities.prefixValues[target]).x,f?.offsetX??r.signed05,ctx.viewportX);
        };
        const dir=originalHorizontalFacing(x(from),x(to));
        const old=from==='player'?this.playerDirection:e.entities.records[from].field10;
        if(old===undefined)throw new Error('Original facing direction seed required');
        if(old!==dir){
          if(!this.context.animations)throw new Error('Original facing needs animation resource');
          const id=from==='player'?this.playerAnimation:e.entities.records[from].field16;
          if(id===undefined)throw new Error('Original facing GF seed required');
          const initial=this.cursors.get(from)?.frame??(from==='player'?this.context.playerFrame:undefined);
          if(from==='player'&&!initial)throw new Error('Original facing player pose required');
          const r=from==='player'?undefined:e.entities.records[from];
          const frame=initial??{spriteId:r!.field00,frameWord:r!.field02,frameIndex:r!.field02&1023,flipX:!!(r!.field02&0x8000),
            offsetX:r!.signed05,offsetY:r!.signed04,tileOffsetX:0,tileOffsetY:0,footprintWidth:r!.field06>>>8,footprintHeight:r!.field06&255};
          if(id&0x7fff){
            const step=this.context.animations.begin(id,dir,frame,from==='player');
            if(step.cursor.flags||step.cursor.frame.tileOffsetX||step.cursor.frame.tileOffsetY)
              throw new Error('Original facing linked animation side effect not migrated');
            this.capture(from,step);
          }else this.cursors.delete(from);
          if(from==='player')this.playerDirection=dir;
          else this.world.editHeader(e.headerOffset).records[from].field10=dir;
        }
        return `55 generic horizontal facing ${a} -> ${dir}`;
      }
      if(this.context.labUpgrade){
        if(a!==10||b!==1||!this.pathGrid||!this.context.previewPlayerTile)throw new Error('Unsupported lab facing operands');
        const e=this.current(),p=offsetToTile(this.pathGrid,e.entities.prefixValues[7]),q=this.context.previewPlayerTile;
        this.world.editHeader(e.headerOffset).records[7].field10=p.x<=q.x?6:4;this.cursors.delete(7);
        return '55 original A-Ji faces lead';
      }
      if(this.context.roadPlot){
        if(a!==542||b!==1||this.context.roadPlot.reference!==248||!this.pathGrid||this.errandLeadOffset===undefined)
          throw new Error('Unverified road facing');
        const e=this.current(),slot=32,r=e.entities.records[slot];
        if(r.field00!==542)throw new Error('Road facing actor mismatch');
        const p=offsetToTile(this.pathGrid,e.entities.prefixValues[slot]),q=offsetToTile(this.pathGrid,this.errandLeadOffset);
        this.world.editHeader(e.headerOffset).records[slot].field10=p.x<=q.x?6:4;
        this.cursors.delete(slot);return '55 original banana peel faces lead';
      }
      if(!this.context.huntDialogue||![202,223].includes(this.entryId)||this.currentEntity!==24||!this.pathGrid||!this.context.previewPlayerTile||
         !([a,b].includes(427)&&[a,b].includes(1)))throw new Error('Unverified horizontal facing context');
      const actor=this.current().entities.records[24],p=offsetToTile(this.pathGrid,this.current().entities.prefixValues[24]);
      if(actor.field00!==427||actor.field08!==0||this.context.playerFrame?.tileOffsetX)throw new Error('Unverified hunt actor anchor');
      // Original compares screen x + tile displacement. Both initial
      // anchors in this scoped dialogue have zero tracked displacement.
      const x=this.context.previewPlayerTile.x,dir=a===1?(x<=p.x?6:4):(p.x<=x?6:4);
      if(a===1){this.playerDirection=dir;this.cursors.delete('player');}
      else {this.world.editHeader(this.current().headerOffset).records[24].field10=dir;this.cursors.delete(24);}
      return `55 horizontal facing ${a} -> ${dir}`;
    }
    if(opcode===0x29){
      if(this.context.previewPlayerId===undefined)throw new Error('Preview player context is missing');
      if(![0,2,4,6].includes(a))throw new Error(`Unsupported player direction ${a}`);
      this.playerDirection=a;this.cursors.delete('player');return `Player direction -> ${a}`;
    }
    if(opcode!==0x15)throw new Error('Unknown scene command');
    if(b===0x270f){
      if(!this.context.huntDialogue||c!==16)throw new Error('Raw scene-header patch 270F not migrated');
      this.world.setHuntMusic(a,d);return `Hunt scene ${a} music word -> ${d}`;
    }
    const current=this.current(),header=a===0x8000?current.headerOffset:this.world.catalog.headerForSelector(a);
    const live=header===current.headerOffset;
    const original=live?current:this.world.entry(this.world.catalog.entryForHeader(header).id),indices:number[]=[];
    for(let i=0;i<original.entities.records.length;i++){
      if(original.entities.records[i].field00===(c&0x7fff)){indices.push(i);if(!(c&0x8000))break;}
    }
    if(!indices.length)return `Header ${header}: no entity matches ${c&0x7fff}`;
    const target=this.world.editHeader(header);
    if(b===0xffff){
      const value=(d+(e*65536))>>>0;
      for(const i of indices){
        if(live&&this.context.baseReturn){
          offsetToTile(this.pathGrid!,value);
          if(![11,12,17].includes(i))throw new Error('Unverified base position actor');
          target.prefixValues[i]=value;
        }else if(live&&(this.context.riceErrand||this.context.riceCorridor)){
          offsetToTile(this.pathGrid!,value);
          const cursor=this.cursors.get(i);
          const lab=(this.entryId===505||this.entryId===495&&this.context.riceCorridor)&&i===13&&target.records[i].field00===395;
          if(!lab&&(!cursor||![4,26,44].includes(i)))throw new Error('Unknown errand position write');
          const r=target.records[i],width=cursor?.frame.footprintWidth??(r.field06>>>8),height=cursor?.frame.footprintHeight??(r.field06&255);
          if(!lab&&!scriptFootprintAllowed(this.movementGrid(i),value,width,height))
            throw new Error('Errand position write has blocked footprint');
          if(lab&&value!==(this.context.riceCorridor?7888:8460))throw new Error('Unverified laboratory actor placement');
          target.prefixValues[i]=value;
          // @1F774 updates coordinates/derived frame geometry, preserving
          // the current animation cursor.
        }else{target.prefixValues[i]=value;if(live)this.cursors.delete(i);}
      }
      return `Header ${header}: ${indices.length} position offsets -> ${value}`;
    }
    // Remote record writes use bit15 for byte width; live writes dispatch
    // on field offset and store the full u16 in dword arrays.
    const offset=b&0x7fff,field=fields[offset];
    if(!field|| (live&&![0,2,4,5,6,8,10,11,12,14,16,18,20].includes(offset)))
      throw new Error(`Unsupported ${live?'live':'remote'} entity field 0x${b.toString(16)}`);
    if(!live){
      const byteField=[4,5,8,9,10,11].includes(offset);
      if(byteField!==!!(b&0x8000))throw new Error(`Unsupported remote write width at ${offset}`);
    }
    const value=live?d:(b&0x8000)?d&255:d;
    if((field==='signed04'||field==='signed05')&&live&&value>127)throw new Error('Live pixel offset exceeds preview range');
    if(live&&[8,10,11].includes(offset)&&value>255)throw new Error('Live field exceeds preview record width');
    for(const i of indices){
      const r=target.records[i];
      r[field]=(field==='signed04'||field==='signed05')&&value>127?value-256:value;
      if(live&&this.context.cinematic?.movement&&this.animationDelays.has(i)){
        if(offset===11)this.animationDelays.set(i,d);
        else if(offset===12){this.paths.delete(i);if(i===26&&(this.context.riceIntroduction||this.context.riceErrand))this.riceWaypointPC=0;
          if(this.context.riceErrand)this.carryPC.delete(i);}
        else if(offset===8||offset===10){
          const cursor=this.cursors.get(i);
          if((this.context.riceErrand||this.context.riceCorridor||this.context.baseReturn||this.context.plot247||this.context.roadPlot||this.context.riceStreet&&i===16)&&offset===8)continue;
          if(cursor&&[0,2,4,6].includes(r.field10)){
            this.capture(i,cursor.direction===r.field10?this.context.animations!.step(cursor):
              this.context.animations!.begin(r.field16,r.field10,cursor.frame));
          }else this.cursors.delete(i);
        }else if((this.context.baseReturn||this.context.plot247||this.context.roadPlot)&&offset===16){
          const frame=this.cursors.get(i)?.frame;if(!frame)throw new Error('Base action write requires inherited frame');
          this.cursors.set(i,this.context.animations!.startCursor(d,r.field10,frame));
        }else if([0,2,4,5,6,16].includes(offset))this.cursors.delete(i);
      }else if(live&&[0,2,4,5,6,8,10,16].includes(offset))this.cursors.delete(i);
      if(offset===12)r.field20=0; // @1F6F9 / @1F833 reset linked state
    }
    return `Header ${header} ${live?'live':'remote'}: ${indices.length} ${field} -> ${value}`;
  }
}
