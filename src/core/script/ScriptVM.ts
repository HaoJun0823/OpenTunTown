import {createOriginalBattleInterlude,type OriginalBattleInterlude} from '../battle/OriginalBattleInterlude.js';
import {checkOriginalCd,originalMediaBranch,validateOriginalMediaState,type OriginalCdProbe,type OriginalMediaState} from './OriginalCdMedia.js';
import {OriginalRandom,type RandomDraw} from '../battle/OriginalRandom.js';
import {insertSkillSlot} from '../battle/SkillSlots.js';
import {removeEquippedUmbrella} from '../item/ScriptEquipment.js';
import {cloneElapsedTaskClock,resetElapsedTaskClock,elapsedTaskAtLeast,type ElapsedTaskClock} from '../time/ElapsedTaskClock.js';
import {exchangeInventory,validateInventory} from '../item/InventoryExchange.js';
import {battleOneKey,verifyBattleOneScene} from '../battle/BattleOneScope.js';
import {applyVerifiedVictory,cloneBattleProgress,type WebBattleProgress} from '../battle/WebBattleProgress.js';
import type {BattleSettlement} from '../battle/BattleSettlement.js';
import {SceneScriptDraft,type SceneScriptContext,type SceneScriptSnapshot} from '../scene/SceneWorld.js';
import type {ActorCaption,ScreenTextRequest} from '../graphics/ScreenText.js';
import {ChapterScripts,inspectScript,resolveScriptId,type DialogueInstruction,type ScriptInstruction} from './ChapterScripts.js';

/** Experiment state, not the DOS save format. Original fields:
 * money @6CA1E, packed flags @6D38D, dword variables @6D455,
 * ordered unique record list @6D491. No hardcoded shop prices.
 */
export interface ScriptState {
  money:number;
  battle?:WebBattleProgress;
  recordIds:number[];
  inventory:{id:number;count:number}[];
  flags:number[];
  variables:number[];
  audio?:{current:number[];saved?:number[]};
}
const MAX_MONEY=99999;
const FLAG_COUNT=1600; // 50 dwords before variable base; conservative verified address range
const VAR_COUNT=15; // 15 dwords before record-list base
const RECORD_LIMIT=204; // original save record-list sentinel index
const integer=(n:number,min:number,max:number,label:string)=>{
  if(!Number.isSafeInteger(n)||n<min||n>max)throw new Error(`Invalid ${label}: ${n}`);
  return n;
};
export function createScriptState(money=0):ScriptState{
  return {money:integer(money,0,MAX_MONEY,'money'),recordIds:[],inventory:[],flags:[],variables:Array(VAR_COUNT).fill(0)};
}
export function cloneScriptState(s:ScriptState):ScriptState{
  integer(s.money,0,MAX_MONEY,'money');
  if(s.recordIds.length>RECORD_LIMIT||new Set(s.recordIds).size!==s.recordIds.length)
    throw new Error('Invalid unique record list');
  s.recordIds.forEach(n=>integer(n,1,0xfffe,'record ID'));
  validateInventory(s.inventory);
  if(new Set(s.flags).size!==s.flags.length)throw new Error('Duplicate flag');
  s.flags.forEach(n=>integer(n,0,FLAG_COUNT-1,'flag'));
  if(s.variables.length!==VAR_COUNT)throw new Error('Invalid variable count');
  s.variables.forEach(n=>integer(n,0,0xffffffff,'variable'));
  if(s.audio){for(const list of [s.audio.current,s.audio.saved].filter((x):x is number[]=>!!x)){
    if(list.length!==10)throw new Error('Invalid audio configuration');
    list.forEach(n=>integer(n,0,65535,'audio word'));
  }}
  return {money:s.money,...(s.battle?{battle:cloneBattleProgress(s.battle)}:{}),recordIds:s.recordIds.slice(),inventory:s.inventory.map(x=>({...x})),flags:s.flags.slice(),variables:s.variables.slice(),...(s.audio?{audio:{current:s.audio.current.slice(),saved:s.audio.saved?.slice()}}:{})};
}
export interface ScriptTrace{
  chapter:number;offset:number;opcode:number;detail:string;
}
export type BattleActionRequest='frame-required'|'hit-required'|'cleanup-required';
export type SharedBattleActionResume=BattleActionRequest|'advanced'|{
  kind:'advanced';flags:number[];variables:number[];randomCursor:number;
}|{
  // Ordinary action numeric RNG remains with BattleRuntime. A
  // nested 5A/5B/5D continuation can still expose the new globals.
  kind:'registers';next:BattleActionRequest|'advanced';flags:number[];variables:number[];
};
export type VMEvent =
  | {kind:'dialogue';instruction:DialogueInstruction;text:string;presentation?:{timer?:number;skipPause?:boolean}}
  | {kind:'choice';options:{label:string;target:number}[]}
  | {kind:'wait';ticks:number;frame?:'draw'|'update'|'present';requiresWorldUpdate?:true;inputInterruptible?:true;demo?:{index:number;count:number};resultPresentation?:0x46|0x47|0x25|0x48;resultMapRestored?:true}
  | {kind:'movie';archive:number;start:number;count:number;nextFrame:number;remaining:number}
  | {kind:'map-image';archive:number;start:number;count:number;nextFrame:number;remaining:number}
  | {kind:'battle-action';opcode:number;request:BattleActionRequest}
  | {kind:'battle';encounterId:number;returnScript:number;special:boolean;sceneId?:number;interlude?:OriginalBattleInterlude}
  | {kind:'end';state:ScriptState;previewOnly?:true;returnMode?:'main-loop'}
  | {kind:'stopped';reason:string};
export interface ChnaWorldService{
  /** Optional guard on a contiguous live-register transaction. */
  beforeInstruction?(instruction:ScriptInstruction):void;
  command(opcode:number,args:number[],state:ScriptState,randomCursor?:number):string|undefined;
  /** Optional distinct phase-15 battle action owner. No field
   * session may acknowledge these native loops as ordinary waits. */
  battleAction?(opcode:number,args:number[]):BattleActionRequest|'advanced';
  resumeBattleAction?(request:BattleActionRequest,state:ScriptState,randomCursor?:number):SharedBattleActionResume;
  beginMovie?(args:number[]):void;
  /** 6F owns a finite original EXE-derived image sequence.
   * A wait is acknowledged by the host, not a field update. */
  beginDemoImages?():number;
  demoImage?(index:number):number;
  finishDemoImages?():void;
  movieFrame?(archive:number,index:number):void;
  movieDialogue?(instruction:DialogueInstruction):boolean;
  drawScreenText?(request:ScreenTextRequest):void;
  setActorCaption?(selector:number,caption:ActorCaption,state:ScriptState,randomCursor?:number):void;
  chapterChanged?(chapter:number):void;
  beginMapImages?(count:number):{archive:number;start:number};
  mapImageFrame?(archive:number,index:number):void;
  frame(update:boolean,state:ScriptState,randomCursor?:number):{flags:number[];variables:number[];randomCursor?:number};
  cameraValue(axis:'x'|'y'):number;
  pathReached?(id:number):boolean;
  inputBranch?():boolean;
  exitMainLoop?():void;
  replaceEquipment?(args:number[],state:ScriptState,randomCursor?:number):boolean;
  dismissFollower?(id:number,state:ScriptState,randomCursor?:number):ScriptState['inventory'];
  audioChanged?(opcode:number,state:ScriptState):void;
  elapsedTime?():{hours:number;minutes:number};
  worldTime?():{hour:number;minute:number};
  completedBattle?(request:Extract<VMEvent,{kind:'battle'}>):{outcome:1|2;inventory:ScriptState['inventory'];rngCursor:number;flags?:number[];variables?:number[]};
  battleReward?(opcode:0x46|0x48,state:ScriptState,randomCursor?:number,deferRestore?:true):{money:number;audio?:ScriptState['audio']};
  finishBattleReward?(state:ScriptState,randomCursor?:number):{audio?:ScriptState['audio']};
  /** Diagnostic host transaction at the genuine 48 restored-map wait.
   * Preparation must be side-effect free; publish validates ownership
   * before changing the world and cannot fail after publishing. */
  preparePostRestoreUpdates?(state:ScriptState,randomCursor:number):{
    flags:number[];variables:number[];randomCursor:number;publish:()=>void;
  };
  battleDefeat?(opcode:0x47|0x25,state:ScriptState,randomCursor?:number):ScriptState['audio']|undefined;
  dialoguePresentation?():{timer?:number;skipPause?:boolean};
  dialogueAcknowledged?(instruction:DialogueInstruction):void;
  readonly sceneId:number;
  readonly sceneChapter?:number;
  transition?(args:number[],state:ScriptState,randomCursor?:number):{audio?:number[]};
}
export interface VMOptions{
  /** Scene-local IDs < 400 use this chapter, direct offsets use the active chapter. */
  sceneChapter:number;
  instructionLimit?:number;
  worldTime?:{hour:number;minute:number};
  mediaState?:OriginalMediaState;
  cdProbe?:()=>OriginalCdProbe;
  requestWorldUpdates?:true;
  worldService?:ChnaWorldService;
  random?:{stream:Uint8Array;cursor:number};
  previewOnly?:boolean;
  verifiedVictoryCommit?:boolean;
  verifiedVictoryRehearsal?:boolean;
  equipmentTutorial?:boolean;
  pdaTutorial?:53|54;
  elapsedTaskClock?:ElapsedTaskClock;
  labEquipment?:readonly (readonly number[])[];
  trainingSkills?:readonly number[];
  scene?:SceneScriptContext;
}
/** Cooperative, deterministic subset of @0x1EF67. Runs until a user-visible
 * event. Unknown opcodes stop without skipping any bytes. An isolated draft
 * state can be committed by the caller only on @@. Original DOS mutates
 * immediately; commit/rollback is a preview-host safety policy.
 */
export class ScriptVM {
  private draft:ScriptState;
  private media?:OriginalMediaState;
  get mediaSnapshot(){return this.media?{...this.media}:undefined;}
  private random?:OriginalRandom;
  private readonly randomHistory:RandomDraw[]=[];
  get randomCursor(){return this.random?.cursor;}
  get randomDraws(){return this.randomHistory.map(d=>({...d}));}
  private elapsedClock?:ElapsedTaskClock;
  private labEquipment?:number[][];
  private trainingSkills?:number[];
  get trainingSkillSnapshot(){return this.trainingSkills?.slice();}
  get labEquipmentSnapshot(){return this.labEquipment?.map(row=>row.slice());}

  get elapsedTaskClock(){return this.elapsedClock?cloneElapsedTaskClock(this.elapsedClock):undefined;}
  private sceneDraft?:SceneScriptDraft;
  private chapter:number;
  private pc:number;
  private remaining:number;
  private lastDialogue?:DialogueInstruction;
  private pending?:VMEvent;
  private appliedPostRestoreWait?:VMEvent;
  private settlement?:BattleSettlement;
  private preview=false;
  private rewardPrepared=false;
  private battleBaseline?:SceneScriptSnapshot;
  private commitArmed=false;
  private rehearsalArmed=false;
  private rewardApplied=false;
  private lossPrepared=false;
  private pausePreparedVictory=false;
  private pauseRewardApplication=false;
  private pauseRewardRestored=false;
  private defeatPresentation?:'retreat'|'restore';
  private readonly history:ScriptTrace[]=[];
  constructor(private readonly chapters:ReadonlyMap<number,ChapterScripts>,
    start:{chapter:number;kind:'index'|'offset';value:number},
    state:ScriptState,private readonly options:VMOptions){
    this.draft=cloneScriptState(state);this.preview=!!options.previewOnly;
    if(options.mediaState){validateOriginalMediaState(options.mediaState);this.media={...options.mediaState};}
    if(options.worldTime){integer(options.worldTime.hour,0,0xffffffff,'world hour');integer(options.worldTime.minute,0,0xffffffff,'world minute');}
    if(options.random)this.random=new OriginalRandom(options.random.stream,options.random.cursor);
    if(options.elapsedTaskClock!==undefined){
      if(!this.preview)throw new Error('Elapsed task clock requires explicit preview transaction');
      this.elapsedClock=cloneElapsedTaskClock(options.elapsedTaskClock);
    }
    if(options.scene?.roadPlot){
      const q=options.scene.roadPlot,duel=q.duel;
      if(!this.preview||start.chapter!==2||
         (q.duelAfterVictory?start.kind!=='offset'||start.value!==0x772c||!duel:start.kind!=='index'||start.value!==q.reference)||options.scene.entryId!==222||
         !state.flags.includes(506)||!state.flags.includes(511)||state.battle?.source!=='continuous-campaign-v49'||
         (duel?q.reference!==250||(!q.duelAfterVictory&&(options.scene.previewPlayerTile?.x!==67||options.scene.previewPlayerTile.y!==26))||
           (q.duelAfterVictory?state.recordIds.join(',')!=='63'||state.battle.completed.join(',')!=='202/1,202/2,202/2@517,222/4':
             state.recordIds.join(',')!=='68'||state.battle.completed.join(',')!=='202/1,202/2,202/2@517')||
           ![510,514,516,517,524].every(f=>state.flags.includes(f))||[0,521].some(f=>state.flags.includes(f)):
           !state.recordIds.includes(63)||state.recordIds.includes(65)||state.flags.includes(524)))
        throw new Error('Road plot requires the verified actual quest branch');
    }
    if(options.scene?.labUpgrade||options.labEquipment){
      if(!options.scene?.labUpgrade||!options.labEquipment||!options.elapsedTaskClock||!this.preview||
        start.chapter!==1||start.kind!=='index'||start.value!==199||options.scene.entryId!==493||
        options.scene.currentEntity!==7||state.battle?.source!=='continuous-campaign-v49'||
        ![506,510,511,524].every(f=>state.flags.includes(f))||state.flags.includes(516)||
        !state.recordIds.includes(68)||!state.recordIds.includes(state.flags.includes(514)?67:64)||
        chapters.get(1)?.entryOffset(199)!==0x2b32)throw new Error('Laboratory upgrade requires actual radio quest and scoped equipment draft');
      // Validate matrix even if the bag branch avoids opcode61.
      removeEquippedUmbrella(options.labEquipment);
      this.labEquipment=options.labEquipment.map(row=>row.slice());
    }
    if(options.scene?.riceTraining||options.trainingSkills){
      const suffix=options.trainingSkills!==undefined;
      if(!this.preview||start.chapter!==1||options.scene?.entryId!==476||
         state.battle?.completed.join(',')!=='202/1,202/2,202/2@517'||!state.flags.includes(517)||
         state.recordIds.join(',')!=='68'||(suffix?start.kind!=='offset'||start.value!==0x2b12||options.scene.riceTraining:
           start.kind!=='index'||start.value!==196||chapters.get(1)?.entryOffset(196)!==0x25f4))
        throw new Error('Original Rice training scope required');
      if(suffix){
        if(options.trainingSkills!.includes(8)||options.trainingSkills!.length!==10||
          options.scene.world.entry(476).entities.prefixValues[8]!==12484)throw new Error('Original training suffix requires reached actor target');
        insertSkillSlot(options.trainingSkills!,8);this.trainingSkills=options.trainingSkills!.slice();
      }
    }
    const retry=!!options.scene?.plot247Retry;
    if(retry&&!options.scene?.plot247)throw new Error('Original retry requires plot247 context');
    if(options.scene?.plot247AfterVictory&&!options.scene.plot247Rematch&&(!options.scene.plot247||retry||!this.preview||start.chapter!==2||start.kind!=='offset'||start.value!==0x4c6b||
       options.scene.entryId!==202||options.scene.previewPlayerTile?.x!==56||options.scene.previewPlayerTile.y!==24||
       !state.flags.includes(504)||[0,506,525,315].some(n=>state.flags.includes(n))||state.recordIds.join(',')!=='63'||state.battle))
       throw new Error('Original battle2 victory suffix requires an isolated restored scene');
    if(options.scene?.plot247Rematch||options.scene?.plot247RematchAfterVictory){
      const q=options.scene,p=q.previewPlayerTile;
      if(!this.preview||!q.plot247||q.plot247Retry||!q.plot247Rematch||start.chapter!==2||q.entryId!==202||
         ![504,506,510,511,514,516,524].every(f=>state.flags.includes(f))||[0,507,517,525,315].some(f=>state.flags.includes(f))||
         state.recordIds.join(',')!=='68'||state.battle?.source!=='continuous-campaign-v49'||
         (q.plot247RematchAfterVictory?start.kind!=='offset'||start.value!==0x522f||p?.x!==56||p.y!==24:
           start.kind!=='index'||start.value!==247||p?.x!==57||p.y!==26))
        throw new Error('Original umbrella rematch requires the actual upgraded party');
    }
    if(options.scene?.plot247&&!options.scene.plot247Rematch&&!options.scene.plot247AfterVictory&&(!this.preview||start.chapter!==2||start.kind!=='index'||start.value!==247||
      options.scene.entryId!==202||options.scene.previewPlayerTile?.x!==57||
      (retry?options.scene.previewPlayerTile.y<24||options.scene.previewPlayerTile.y>28:options.scene.previewPlayerTile.y!==26)||
      !state.flags.includes(504)||[0,506,525,315].some(n=>state.flags.includes(n))||state.flags.includes(507)!==retry||
      state.recordIds.join(',')!=='63'||state.battle?.source!=='continuous-campaign-v30'||state.battle.completed.join(',')!=='202/1'))
      throw new Error('Original 247 requires completed 197 and actual region18 approach');
    if(options.scene?.baseReturn&&(!this.preview||start.chapter!==1||start.kind!=='offset'||start.value!==0x3c65||
      options.scene.entryId!==201||state.flags.includes(525)||state.flags.includes(504)||
      state.battle?.source!=='continuous-campaign-v30'||state.battle.completed[0]!=='202/1'||
      !state.audio||state.audio.current.join(',')!=='11,0,0,0,0,1,0,0,0,0'))
      throw new Error('Base continuation requires verified original movie prefix draft');
    if(options.equipmentTutorial&&(!this.preview||start.chapter!==5||start.kind!=='index'||start.value!==10||
      !state.flags.includes(46)))throw new Error('Equipment tutorial requires the original first-open entry');
    if(options.pdaTutorial&&(!this.preview||start.chapter!==5||start.kind!=='index'||
      start.value!==(options.pdaTutorial===53?14:15)||!state.flags.includes(52)||!state.flags.includes(options.pdaTutorial)))
      throw new Error('Original PDA tutorial requires its first-open entry');
    if(options.scene?.cinematic&&!this.preview)throw new Error('Cinematic context requires preview-only execution');
    if(options.scene?.recruitment&&(!this.preview||start.chapter!==2||start.kind!=='index'||start.value!==238||options.scene.entryId!==(options.scene.riceReturnRecruitment?202:216)||this.draft.battle||
      !this.draft.flags.includes(309)||!this.draft.flags.includes(310)||[0,311,315,525].some(n=>this.draft.flags.includes(n))))
      throw new Error('Recruitment preview must start at original CHNA2 index238');
    if(options.scene?.riceReturnRecruitment&&(!options.scene.recruitment||
      options.scene.previewPlayerTile?.x!==102||options.scene.previewPlayerTile?.y!==20||
      ![50,141,154,309,310,1078].every(n=>this.draft.flags.includes(n))||
      !this.draft.recordIds.includes(71)||this.draft.flags.includes(727)||
      options.scene.world.entry(202).entities.prefixValues[26]!==19088))
      throw new Error('Return recruitment requires the inherited completed errand and region15 approach');
    if(options.scene?.riceIntroduction&&(!this.preview||options.scene.recruitment||
      start.chapter!==2||start.kind!=='index'||start.value!==238||options.scene.entryId!==216||
      this.draft.battle||[0,309,310,311,315,525].some(n=>this.draft.flags.includes(n))||
      !this.draft.recordIds.includes(61)||this.draft.recordIds.includes(71)))
      throw new Error('First meeting requires an isolated original pre-introduction context');
    if(options.scene?.riceErrand&&(!this.preview||options.scene.riceIntroduction||options.scene.recruitment||
      start.chapter!==2||start.kind!=='index'||start.value!==239||options.scene.entryId!==216||
      options.scene.previewPlayerTile?.x!==86||options.scene.previewPlayerTile?.y!==21||
      this.draft.battle||!this.draft.flags.includes(309)||[0,310,311,315,525,642].some(n=>this.draft.flags.includes(n))||
      !this.draft.recordIds.includes(71)||this.draft.recordIds.includes(61)))
      throw new Error('Errand preview requires the completed first meeting and actual region16 position');
    if(options.scene?.riceCorridor&&(!this.preview||options.scene.riceErrand||options.scene.riceIntroduction||options.scene.recruitment||
      start.chapter!==1||start.kind!=='index'||start.value!==107||options.scene.entryId!==495||
      options.scene.previewPlayerTile?.x!==108||options.scene.previewPlayerTile?.y!==15||
      ![50,154,309,310].every(n=>this.draft.flags.includes(n))||[141,159,311,315].some(n=>this.draft.flags.includes(n))))
      throw new Error('Corridor preview requires completed laboratory and actual trigger107');
    if(options.scene?.riceExitGate&&(!this.preview||options.scene.riceErrand||options.scene.riceIntroduction||options.scene.recruitment||options.scene.riceCorridor||
      start.chapter!==1||start.kind!=='index'||start.value!==110||options.scene.entryId!==481||
      options.scene.previewPlayerTile?.x!==0||options.scene.previewPlayerTile?.y!==21||
      ![50,141,154,309,310].every(n=>this.draft.flags.includes(n))||[144,315].some(n=>this.draft.flags.includes(n))||
      (options.scene.postBaseExitGate?!this.draft.flags.includes(311)||!this.draft.flags.includes(504)||this.draft.flags.includes(525)||
        !(this.draft.recordIds.join(',')==='63'&&this.draft.battle?.source==='continuous-campaign-v30'||
          this.draft.recordIds.join(',')==='68'&&this.draft.battle?.source==='continuous-campaign-v49'&&this.draft.flags.includes(516)&&(!this.draft.flags.includes(517)||this.draft.battle.completed.join(',')==='202/1,202/2,202/2@517')):this.draft.flags.includes(311))))
      throw new Error('Exit-gate preview requires actual courtyard approach without flag144');
    if(options.scene?.riceStreet&&(!this.preview||options.scene.entryId!==477||
      start.kind!=='index'||!((start.chapter===1&&[300,101,197,139,138,140].includes(start.value))||
        (start.chapter===7&&[19,25].includes(start.value)))))
      throw new Error('Street scope requires the original checked region event');
    this.commitArmed=!!options.verifiedVictoryCommit;
    this.rehearsalArmed=!!options.verifiedVictoryRehearsal;
    if(this.rehearsalArmed&&(!this.preview||this.commitArmed||start.chapter!==2||start.kind!=='index'||start.value!==242||
      (options.scene?.entryId!==498&&!(options.scene?.entryId===202&&options.scene.continuousBattle))||!options.scene.cinematic?.movement||!this.draft.battle||
      this.draft.battle.completed.length||!this.draft.flags.includes(315)||this.draft.flags.includes(525)))
      throw new Error('Only the isolated verified scene-498 rehearsal supports full preview restoration');
    if(options.scene?.continuousBattle&&(!this.rehearsalArmed||this.commitArmed||!this.preview||
      options.scene.previewPlayerTile?.x!==185||options.scene.previewPlayerTile.y!==26||
      this.draft.battle?.source!=='continuous-recruitment-v29'||![50,141,154,309,310,311,315,1078].every(n=>this.draft.flags.includes(n))||
      !this.draft.recordIds.includes(62)||this.draft.recordIds.includes(71)))
      throw new Error('Continuous battle requires the actual recruited party approach');
    if(this.commitArmed&&(['continuous-recruitment-v29','continuous-campaign-v30','continuous-campaign-v49'].includes(this.draft.battle?.source??'')||this.preview||start.chapter!==2||start.kind!=='offset'||start.value!==0x384a||
      !options.scene||!battleOneKey(options.scene.entryId)||!this.draft.battle||this.draft.battle.completed.length||this.draft.flags.includes(525)))
      throw new Error('Only the verified, uncompleted CHNA2 battle-1 cursor supports native Web victory commit');
    if(options.scene){if(this.commitArmed||this.rehearsalArmed)verifyBattleOneScene(options.scene.world.entry(options.scene.entryId),!!options.scene.continuousBattle);this.sceneDraft=new SceneScriptDraft(options.scene);}
    this.chapter=start.chapter;
    this.pc=start.kind==='index'?this.source().entryOffset(start.value):start.value;
    this.source().word(this.pc);
    this.remaining=integer(options.instructionLimit??(options.scene?.riceErrand?8192:4096),1,100000,'instruction limit');
  }
  get activeChapter(){return this.chapter;}
  get scriptOffset(){return this.pc;}
  get sceneSnapshot():SceneScriptSnapshot|undefined{return this.sceneDraft?.snapshot();}
  get snapshot():ScriptState{return cloneScriptState(this.draft);}
  get trace():ScriptTrace[]{return this.history.map(t=>({...t}));}
  get event():VMEvent|undefined{return this.pending;}
  get previewOnly(){return this.preview;}
  get verifiedVictoryCommit(){return this.commitArmed&&!this.preview;}
  get verifiedVictoryRehearsal(){return this.rehearsalArmed&&this.preview;}
  private source():ChapterScripts{
    const c=this.chapters.get(this.chapter);
    if(!c)throw new Error(`Missing chapter ${this.chapter}`);
    return c;
  }
  private jump(target:number):void{
    const a=resolveScriptId(target,this.options.worldService?.sceneChapter??this.sceneDraft?.sceneChapter??this.options.sceneChapter,this.chapter);
    const c=this.chapters.get(a.chapter);
    if(!c)throw new Error(`Missing chapter ${a.chapter}`);
    const p=a.kind==='index'?c.entryOffset(a.value):a.value;
    c.word(p);
    if(a.chapter!==this.chapter){this.sceneDraft?.clearCaptions();this.options.worldService?.chapterChanged?.(a.chapter);}
    this.chapter=a.chapter;this.pc=p;
  }
  private varIndex(offset:number):number{
    if(offset%4!==0)throw new Error(`Unaligned variable offset ${offset}`);
    return integer(offset/4,0,VAR_COUNT-1,'variable index');
  }
  private stop(reason:string):VMEvent{
    return this.pending={kind:'stopped',reason};
  }
  /** Execute/resume until next dialogue, menu, terminator, or explicit stop.
   * Calling run twice while suspended never repeats a side effect.
   */
  run():VMEvent{
    if(this.pending)return this.pending;
    try{
      while(this.remaining-->0){
        const chapter=this.chapter,offset=this.pc,c=this.source(),opcode=c.word(offset);
        const i=inspectScript(c,offset,1)[0];
        if(!i)throw new Error('Missing decoded instruction');
        const record=(detail:string)=>this.history.push({chapter,offset,opcode,detail});
        if(i.kind==='unsupported'){record(i.reason);return this.stop(`Unsupported opcode 0x${opcode.toString(16)} at chapter ${chapter}:0x${offset.toString(16)}`);}
        // The original 25 begins with 2DAAD fade, then restores the
        // world. Suspend before consuming 25; do not charge its
        // instruction budget, call its guard, or trace it twice.
        if(opcode===0x25&&this.defeatPresentation==='restore'){
          this.defeatPresentation=undefined;this.remaining++;
          return this.pending={kind:'wait',ticks:0,inputInterruptible:true,resultPresentation:0x25};
        }
        this.options.worldService?.beforeInstruction?.(i);
        this.pc=i.nextOffset;
        if(i.kind==='end'){
          record('@@');
          if(this.options.scene?.plot247){
            const q=this.sceneDraft?.snapshot(),e=q?.world.entry(202);
            if(!this.options.scene.plot247AfterVictory||chapter!==2||offset!==(this.options.scene.plot247Rematch?0x550a:0x4f8f)||
              (this.options.scene.plot247Rematch&&!this.draft.flags.includes(517))||
              !this.draft.flags.includes(506)||this.draft.flags.includes(507)||!q||!e||q.playerAnimation!==23||
              e.entities.records[52].field08!==3||e.entities.records[53].field08!==3||
              e.entities.records[0].field12!==381||e.entities.records[0].field16!==242||
              e.entities.prefixValues[0]!==22672||q.cinematicPaths?.length)
              return this.stop('Original 247 terminator reached without verified postbattle restore');
          }
          if(this.options.scene?.baseReturn&&(chapter!==1||offset!==0x4378||
            ![42,52,157,158,504].every(n=>this.draft.flags.includes(n))||this.draft.flags.includes(525)||
            this.draft.recordIds.join(',')!=='63'||this.draft.variables[0]!==8||
            !this.sceneDraft?.verifyBaseCompletion()))return this.stop('Original base return did not reach verified completion');
          if(this.options.scene?.riceIntroduction&&
            (chapter!==5||offset!==0x68f9||!this.draft.flags.includes(309)||
            !this.draft.recordIds.includes(71)||this.draft.recordIds.includes(61)||
            this.sceneDraft?.snapshot().world.entry(216).entities.records[26].field12!==438))
            return this.stop('First meeting did not reach its verified original terminator');
          if(this.options.scene?.riceErrand){
            const snapshot=this.sceneDraft?.snapshot();
            if(chapter!==1||offset!==0x38cd||snapshot?.entryId!==506||snapshot.transitionCount!==2||
              ![309,310,154,50].every(n=>this.draft.flags.includes(n))||this.draft.flags.includes(315)||
              !this.draft.recordIds.includes(71))
              return this.stop('Errand did not reach the verified laboratory terminator');
          }
          if(this.options.scene?.riceExitGate){
            const s=this.sceneDraft?.snapshot();
            if(chapter!==1||offset!==0x6a87||s?.entryId!==479||s.transitionCount!==1||s.previewPlayerTile?.x!==62||s.previewPlayerTile.y!==21||
              this.draft.flags.includes(144))return this.stop('Courtyard exit did not reach its verified original terminator');
          }
          if(this.options.scene?.riceCorridor&&(chapter!==1||offset!==0x5815||!this.draft.flags.includes(141)||
            this.sceneDraft?.snapshot().world.entry(495).entities.records[13].field12!==445))
            return this.stop('Corridor preview did not reach original terminator');
          if(this.options.scene?.recruitment&&(!this.sceneDraft?.snapshot().recruitedFollower||
            chapter!==5||offset!==0x68f9||!this.draft.flags.includes(311)||!this.draft.flags.includes(315)||
            !this.draft.recordIds.includes(62)||this.draft.recordIds.includes(71)))
            return this.stop('Recruitment rehearsal did not reach its verified original terminator');
          if((this.verifiedVictoryCommit||(this.rehearsalArmed&&this.settlement?.outcome===2))&&(!this.rewardApplied||chapter!==2||offset!==0x39d6||!this.draft.flags.includes(525)))return this.stop('Victory transaction did not reach verified restoration and terminator');
          return this.pending={kind:'end',state:this.snapshot,...(this.preview?{previewOnly:true as const}:{})};
        }
        if(i.kind==='dialogue'){
          if(opcode===0x4f&&!this.options.worldService?.movieDialogue?.(i.value))
            return this.stop('Original movie dialogue requires the movie presentation scope');
          if(opcode===0x6c&&this.options.worldService?.drawScreenText){
            const p=i.value.screenPosition!,r=i.value.panelSize!;
            this.options.worldService.drawScreenText({opcode:0x6c,...p,...r,dialogue:i.value.dialogue});
            record('Original raw screen panel');continue;
          }
          if(opcode===0x6c&&!(this.options.equipmentTutorial&&chapter===5&&offset===0x7860)&&!(chapter===5&&((this.options.pdaTutorial===53&&offset===0x7cbe)||(this.options.pdaTutorial===54&&offset===0x7e0a))))
            return this.stop('Original menu panel is decoded but not migrated outside the equipment tutorial');
          this.lastDialogue=i.value;record('Dialogue');
          // Substitute confirmed variable tokens; original formatting remains approximate.
          const text=i.value.dialogue.tokens.map(t=>{
            if(t.kind!=='variable')return t.value;
            const index=(t.raw?.[1]??0)-65;
            if(index<0||index>=VAR_COUNT)return t.value;
            return String(this.draft.variables[index]);
          }).join('');
          return this.pending={kind:'dialogue',instruction:i.value,text,...(this.options.worldService?.dialoguePresentation?{presentation:this.options.worldService.dialoguePresentation()}: {})};
        }
        if(i.kind==='choice'){
          const labels=new Map<number,string>();
          for(const line of (this.lastDialogue?.dialogue.text??'').split('\n')){
            const m=/^\s*(\d+)\.\s*(.*)$/.exec(line);
            if(m)labels.set(Number(m[1]),m[2]);
          }
          record(`Menu: ${i.targets.length} choices`);
          return this.pending={kind:'choice',options:i.targets.map((target,j)=>({label:labels.get(j+1)||`Option ${j+1}`,target}))};
        }
        if(i.kind==='jump'){
          record(`Jump -> 0x${i.target.toString(16)}`);this.jump(i.target);continue;
        }
        if(i.kind==='random'){
          if(!this.random){record('Original RNG selection needs explicit random stream state');return this.stop('Original CHNA random selection requires explicit RNG state');}
          const draw=this.random.draw(i.count);this.randomHistory.push(draw);
          record(`Random branch ${draw.remainder}/${i.count}, cursor ${draw.cursor} -> ${draw.nextCursor}`);this.jump(i.targets[draw.remainder]);continue;
        }
        const [a,b,d]=i.operands;
        const state=this.draft;
        if(opcode===0x23&&this.options.worldService?.setActorCaption){
          if(!i.caption)throw new Error('Missing original actor caption');
          this.options.worldService.setActorCaption(a,i.caption,this.snapshot,this.randomCursor);
          record('Original map actor caption registers');continue;
        }
        if(opcode===0x5e&&this.options.worldService?.drawScreenText){
          if(!i.caption)throw new Error('Missing original positioned glyphs');
          this.options.worldService.drawScreenText({opcode:0x5e,x:a,y:b,dialogue:i.caption.text});
          record('Original raw positioned glyphs');continue;
        }
        if(opcode===0x6f&&this.options.worldService?.beginDemoImages&&this.options.worldService.demoImage){
          const count=this.options.worldService.beginDemoImages();
          integer(count,1,256,'original demo count');
          const ticks=integer(this.options.worldService.demoImage(0),1,65535,'original demo ticks');
          record('Original demo sequence '+count+' images');
          return this.pending={kind:'wait',ticks,demo:{index:0,count}};
        }
        if(opcode===0x57&&this.options.worldService?.beginMovie){
          this.options.worldService.beginMovie(i.operands);
          record('Original movie range '+a+'/'+b+'+'+d);
          return this.pending={kind:'movie',archive:a,start:b,count:d,nextFrame:b,remaining:d};
        }
        if(opcode===0x4b&&this.options.worldService?.beginMapImages){
          const {archive,start}=this.options.worldService.beginMapImages(a);
          record('Original map image range '+archive+'/'+start+'+'+a);
          return this.pending={kind:'map-image',archive,start,count:a,nextFrame:start,remaining:a};
        }
        if([0x5a,0x5b,0x5c,0x5d,0x62,0x63,0x6d].includes(opcode)&&this.options.worldService?.battleAction){
          const q=this.options.worldService.battleAction(opcode,i.operands);
          record('Original battle action 0x'+opcode.toString(16)+': '+q);
          if(q!=='advanced')return this.pending={kind:'battle-action',opcode,request:q};
          continue;
        }
        if(this.options.worldService){
          try{
            const detail=this.options.worldService.command(opcode,i.operands,this.snapshot,this.randomCursor);
            if(detail!==undefined){
              record(detail);
              if(opcode===0x71)return this.pending={kind:'wait',ticks:0,frame:'present'};
              if([0x0e,0x0f,0x1e].includes(opcode))
                return this.pending={kind:'wait',ticks:0,frame:opcode===0x1e?'update':'draw',requiresWorldUpdate:true};
              continue;
            }
          }catch(error){record(String(error));return this.stop(String(error));}
        }
        switch(opcode){
          case 0x23:case 0x24:{
            if(!this.sceneDraft){record('Scene context required');return this.stop('Scene context required for caption');}
            if(opcode===0x23&&!i.caption)return this.stop('Missing original caption data');
            record(this.sceneDraft.caption(a,i.caption?.dx??0,i.caption?.dy??0,i.caption?.text.text));break;
          }
          case 0x01:case 0x0a:case 0x15:case 0x1c:case 0x29:case 0x55:case 0x56:{
            if(!this.sceneDraft){record('Scene context required');return this.stop('Scene context required for opcode 0x'+opcode.toString(16));}
            try{record(this.sceneDraft.execute(opcode,i.operands));}
            catch(e){record(String(e));return this.stop(String(e));}break;
          }
          case 0x70:{
            if(!this.options.worldService||this.verifiedVictoryCommit||this.rehearsalArmed)
              return this.stop('Original timed battle needs a formal shared world owner');
            const interlude=createOriginalBattleInterlude(a,b);
            const encounterId=d,special=i.operands[3]===0x5354,returnScript=i.operands[special?4:3];
            record('Original timed battle '+encounterId+' · outer countdown '+a+' · callback '+b+' (suspended)');
            return this.pending={kind:'battle',encounterId,returnScript,special,sceneId:this.options.worldService.sceneId,interlude};
          }
          case 0x1f:{
            const special=b===0x5354,returnScript=special?d:b;
            if(this.options.scene?.roadPlot?.duel&&(chapter!==2||offset!==0x767a||a!==4||returnScript!==0x7886||special))
              return this.stop('Unverified original Bai Mei battle boundary');
            if(this.options.scene?.plot247&&(chapter!==2||offset!==(this.options.scene.plot247Rematch?0x5225:0x4c61)||a!==2||returnScript!==(this.options.scene.plot247Rematch?0x550c:0x4f91)||special))
              return this.stop('Unverified original plot247 battle boundary');
            if(this.verifiedVictoryCommit||this.rehearsalArmed){
              if(this.battleBaseline||special||a!==1||chapter!==2||offset!==0x384a||returnScript!==0x3854)
                return this.stop('Unexpected battle in verified victory transaction');
              this.battleBaseline=this.sceneDraft?.snapshot();
            }
            record(`Battle ${a} · outcome script 0x${returnScript.toString(16)}${special?' · TS':''} (suspended)`);
            return this.pending={kind:'battle',encounterId:a,returnScript,special,sceneId:this.options.worldService?.sceneId??this.sceneDraft?.snapshot().entryId};
          }
          case 0x46:{
            if(this.options.worldService?.battleReward){
              state.money=this.options.worldService.battleReward(0x46,this.snapshot,this.randomCursor).money;
              record('Original shared victory reward preparation');
              // 46 has really executed; the PC already points at
              // its successor. This optional host acknowledgment
              // cannot rerun 46 or apply 48 before the presentation.
              if(this.pausePreparedVictory){
                this.pausePreparedVictory=false;
                return this.pending={kind:'wait',ticks:0,inputInterruptible:true,resultPresentation:0x46};
              }
              break;
            }
            if((!this.preview&&!this.commitArmed)||!this.settlement?.reward||this.rewardPrepared||this.rewardApplied)
              return this.stop('Battle reward preparation requires a fresh victory preview');
            this.rewardPrepared=true;
            const r=this.settlement.reward;
            record(`46 ${this.verifiedVictoryCommit?'staged':'preview'} @33E04: money ${r.money}, total experience ${r.totalExperience}, creative ${r.creativePoints}; entity movement omitted`);
            break;
          }
          case 0x48:{
            if(this.options.worldService?.battleReward){
              const defer=this.pauseRewardApplication;
              const q=this.options.worldService.battleReward(0x48,this.snapshot,this.randomCursor,defer?true:undefined);
              state.money=q.money;if(q.audio)state.audio=structuredClone(q.audio);
              record('Original shared victory reward and bounded restoration');
              if(defer){
                this.pauseRewardApplication=false;
                return this.pending={kind:'wait',ticks:0,inputInterruptible:true,resultPresentation:0x48};
              }
              // A host skipping reward art may still own the restored
              // map boundary. 48 and its reward are already executed.
              if(this.pauseRewardRestored){
                this.pauseRewardRestored=false;
                return this.pending={kind:'wait',ticks:0,inputInterruptible:true,resultMapRestored:true};
              }
              break;
            }
            const r=this.settlement?.reward;
            if((!this.preview&&!this.commitArmed)||!r||!this.rewardPrepared||this.rewardApplied)
              return this.stop('Battle reward application requires opcode 46 in this preview');
            if(state.money+r.money>MAX_MONEY)return this.stop('Original monetary reward exceeds supported Web state range');
            if(this.verifiedVictoryCommit||this.rehearsalArmed){
              if(chapter!==2||offset!==0x39b8||!state.battle||!this.sceneDraft||!this.battleBaseline||!this.settlement)
                return this.stop('Unexpected victory restore boundary');
              // Stage all fields before changing the live draft; no callback
              // commits any of these until the original @@ has been reached.
              const progress=applyVerifiedVictory(state.battle,this.settlement,!!this.options.scene?.continuousBattle);
              this.sceneDraft.restoreVerifiedVictory(this.battleBaseline,this.settlement);
              state.battle=progress;state.money+=r.money;this.rewardApplied=true;
              record(`48 ${this.rehearsalArmed?'rehearsal':'native Web'} restore: money +${r.money}, EXP +${r.experiencePerSurvivor}, creative +${r.creativePoints}, RNG ${progress.rngCursor}; staged only`);
              break;
            }
            state.money+=r.money;this.rewardApplied=true;
            record(`48 preview @33F74: money +${r.money}, experience each ${r.experiencePerSurvivor}; growth/creative and full restoration not committed`);
            // Never silently proceed past the unimplemented original map reload.
            return this.stop('Opcode 0x48: numeric reward preview complete; full original map/party restoration not migrated');
          }
          case 0x47:{
            if(this.options.worldService?.battleDefeat){
              this.options.worldService.battleDefeat(0x47,this.snapshot,this.randomCursor);
              record('Original shared defeat retreat preparation');
              if(this.defeatPresentation==='retreat'){
                this.defeatPresentation='restore';
                return this.pending={kind:'wait',ticks:0,inputInterruptible:true,resultPresentation:0x47};
              }
              break;
            }
            if(!this.preview||this.settlement?.outcome!==1||this.lossPrepared)
              return this.stop('Defeat restoration requires a fresh defeat preview');
            this.lossPrepared=true;
            record('47 preview @33C2B: original clears five party types to 3; movement and runtime arrays not migrated');
            break;
          }
          case 0x25:{
            if(this.options.worldService?.battleDefeat){
              const audio=this.options.worldService.battleDefeat(0x25,this.snapshot,this.randomCursor);
              if(audio)state.audio=structuredClone(audio);
              record('Original shared defeat restoration');break;
            }
            if(this.preview&&this.lossPrepared){
              record('25 @1FF62 -> @34587: original reloads battle-entry SM0/MA0, reapplies selected postbattle arrays, rebuilds map');
              return this.stop('Opcode 0x25: original restoration boundary reached; complete DOS array restoration not migrated');
            }
            record('Original map/runtime restore not migrated');return this.stop('Opcode 0x25 restoration not migrated');
          }
          case 0x74:{
            if(!this.media||!this.options.cdProbe){
              record('Original CD TOC query requires explicit host owner');return this.stop('Original CD TOC query unavailable');
            }
            const q=checkOriginalCd(this.media,a,b,this.options.cdProbe());
            this.media=q.state;
            record(q.accepted?'Original CD track count accepted '+a:'Original CD query fallback '+b);
            if(q.fallback!==undefined)this.jump(q.fallback);
            break;
          }
          case 0x75:case 0x76:{
            if(!this.media){record('Original media state seed required');return this.stop('Original media state seed required for 0x'+opcode.toString(16));}
            const target=originalMediaBranch(this.media,opcode,i.operands);
            record(opcode===0x75?'Original media mode branch '+this.media.mode:target===undefined?'Original disc condition fallthrough':'Original disc mismatch branch '+target);
            if(target!==undefined)this.jump(target);
            break;
          }
          case 0x27:{
            if(this.options.worldService?.transition){
              try{
                const result=this.options.worldService.transition(i.operands,this.snapshot,this.randomCursor);
                // Formal @14FA4 copies the destination bank to the restore bank.
                if(result.audio)state.audio={current:result.audio.slice(),saved:result.audio.slice()};
                record('Original shared scene load -> '+this.options.worldService.sceneId);
                if(b===0x474f)this.jump(d);
                break;
              }catch(error){record(String(error));return this.stop(String(error));}
            }
            if(this.options.scene?.riceExitGate&&(chapter!==1||offset!==0x6a83||a!==958||b!==undefined||this.draft.flags.includes(144)))
              return this.stop('Unverified courtyard exit instruction');
            if(this.options.scene?.riceErrand){
              const snapshot=this.sceneDraft?.snapshot();
              const first=chapter===5&&offset===0x734a&&a===1010&&b===0x474f&&d===198&&
                snapshot?.entryId===216&&!snapshot.temporaryLead&&snapshot.paletteSubtract===63;
              const second=chapter===1&&offset===0x32a3&&a===1012&&b===undefined&&snapshot?.entryId===505&&this.draft.flags.includes(154);
              if(!first&&!second)return this.stop('Unverified errand transition');
            }
            if(!this.sceneDraft){record('Scene context required');return this.stop('Scene context required for opcode 0x27');}
            if(this.options.scene?.baseReturn){
              if(chapter!==1||offset!==0x3c65||a!==1022||b!==0x5354)return this.stop('Unverified base TS transition');
              const entry=this.sceneDraft.baseTransition(a);
              record(`Original TS transition -> ${entry.id}; preserve movie audio configuration`);
              return this.pending={kind:'wait',ticks:0,frame:'draw'};
            }
            if(b===0x4e42||b===0x5354||b===0x544d){record('Special transition suffix not migrated');return this.stop('Unsupported scene transition suffix 0x'+b.toString(16));}
            // The ordinary form continues at the existing CHNA cursor;
            // GO explicitly resolves its target using the new scene chapter.
            const entry=this.sceneDraft.transition(a);
            state.audio={current:[...entry.musicIds,...entry.musicParameters],saved:state.audio?.saved?.slice()};
            record(`Scene transition -> ${entry.id} · chapter ${entry.headerByte14}${b===0x474f?' · GO '+d:''}`);
            if(b===0x474f)this.jump(d);
            break;
          }
          case 0x2a:{
            const old=state.audio?.current;
            // Original 2A saves the ten old words then sets five IDs and five parameters.
            // With no initial configuration the previous audio state is explicitly unknown.
            state.audio={current:i.operands.slice(),saved:old?.slice()};
            this.options.worldService?.audioChanged?.(opcode,this.snapshot);
            record('Audio configuration stored (playback not migrated)');break;
          }
          case 0x64:{
            // @20179 enters the same configuration writer as 2A,
            // skipping the ten-dword save at @20164.
            state.audio={current:i.operands.slice(),saved:state.audio?.saved?.slice()};
            this.options.worldService?.audioChanged?.(opcode,this.snapshot);
            record('Replace audio configuration without saving (no playback)');break;
          }
          case 0x69:{
            const service=this.options.worldService;
            if(!service?.inputBranch)return this.stop('Original input branch requires explicit sampled registers');
            const yes=service.inputBranch();
            record('Original input branch: '+yes);if(yes)this.jump(a);break;
          }
          case 0x6e:{
            if(!this.options.worldService?.exitMainLoop)return this.stop('Original main-loop escape needs owning host');
            this.options.worldService.exitMainLoop();
            record('Original nonreturning main-loop escape');
            return this.pending={kind:'end',state:this.snapshot,returnMode:'main-loop',...(this.preview?{previewOnly:true}:{})};
          }
          case 0x2b:{
            if(!state.audio?.saved){record('Missing prior audio configuration');return this.stop('Audio restore requires prior configuration');}
            state.audio.current=state.audio.saved.slice();this.options.worldService?.audioChanged?.(opcode,this.snapshot);record('Restore audio configuration (no playback)');break;
          }
          case 0x3f:case 0x40:{
            const flags=i.operands.slice(2);
            flags.forEach(n=>integer(n,0,FLAG_COUNT-1,'flag'));
            const yes=opcode===0x3f?flags.every(n=>state.flags.includes(n)):flags.some(n=>state.flags.includes(n));
            record(`${opcode===0x3f?'All':'Any'} flags [${flags.join(', ')}]: ${yes}`);
            if(yes)this.jump(a);break;
          }
          case 0x49:case 0x4d:case 0x3e:{
            if(!this.options.scene?.baseReturn||!this.sceneDraft)return this.stop('Original base controls require explicit scope');
            record(this.sceneDraft.baseControls(opcode,i.operands));break;
          }
          case 0x38:case 0x39:case 0x3a:case 0x3b:case 0x02:case 0x07:{
            if(opcode===0x02&&chapter===1&&a===0&&b===768&&
               (this.options.scene?.riceTraining&&[[0x2660,5],[0x269c,10]].some(([pc,v])=>offset===pc&&d===v)||
                this.trainingSkills&&offset===0x2b1e&&d===70)){
              record(`02 original full palette subtract ${d} (presentation projection)`);break;
            }
            if((this.options.scene?.plot247||this.options.scene?.roadPlot)&&this.sceneDraft){
              record(this.sceneDraft.plot247Lead(opcode,i.operands));break;
            }
            if(this.options.scene?.baseReturn&&this.sceneDraft){
              record(this.sceneDraft.baseControls(opcode,i.operands));break;
            }
            if(!this.preview||!this.options.scene?.riceErrand||chapter!==5||!this.sceneDraft)
              return this.stop('Opcode 0x'+opcode.toString(16)+' decoded but execution is not implemented');
            record(this.sceneDraft.errandCommand(opcode,i.operands));break;
          }
          case 0x14:{
            if(this.options.worldService){record('Original timer wait '+a);return this.pending={kind:'wait',ticks:a};}
            if(!this.preview||!(this.options.scene?.riceTraining&&chapter===1&&[[0x2668,40],[0x2674,1]].some(([pc,v])=>offset===pc&&a===v))&&!(this.options.equipmentTutorial&&chapter===5&&offset===0x7942)&&
              !(chapter===5&&a===600&&((this.options.pdaTutorial===53&&offset===0x7e00)||(this.options.pdaTutorial===54&&offset===0x7f0e)))&&
              (!this.options.scene?.riceErrand||![1,5].includes(chapter))&&!this.options.scene?.baseReturn&&!(this.options.scene?.plot247&&chapter===2&&offset===0x4f91&&this.settlement?.outcome===1))
              return this.stop('Opcode 0x14 decoded but execution is not implemented');
            record(`14 original presentation delay ${a} (manual preview)`);return this.pending={kind:'wait',ticks:a};
          }
          case 0x43:{
            if(!this.preview||!this.options.scene?.recruitment||chapter!==5||offset!==0x7082||!this.sceneDraft)
              return this.stop('Original recruitment is not migrated outside the verified preview call');
            record(this.sceneDraft.recruit(a,b));break;
          }
          case 0x3c:case 0x42:{
            if(!this.preview||!(this.options.scene?.recruitment||this.options.scene?.riceIntroduction||this.options.scene?.riceErrand||this.options.scene?.baseReturn||this.options.scene?.plot247||this.options.scene?.roadPlot||this.options.scene?.labUpgrade)||!this.sceneDraft)
              return this.stop('Original dialogue mode/timer not migrated outside recruitment preview');
            record(this.sceneDraft.cinematicCommand(opcode,i.operands));break;
          }
          case 0x21:{
            if(this.options.worldService?.pathReached){
              const reached=this.options.worldService.pathReached(a);record('Original shared path arrival '+a+': '+reached);if(reached)this.jump(b);break;
            }
            if(!this.sceneDraft||!this.options.scene?.cinematic?.movement)return this.stop('Original path arrival condition not migrated outside cinematic preview');
            const q=this.sceneDraft.pathReached(a);record(q.detail);if(q.reached)this.jump(b);break;
          }
          case 0x52:case 0x53:case 0x0e:case 0x0f:case 0x12:case 0x13:case 0x1e:case 0x2c:case 0x2d:case 0x2e:{
            if(opcode===0x1e&&this.options.requestWorldUpdates&&!this.options.scene?.cinematic){
              record('Original scene update suspended: requires live world scheduler and render service');
              return this.pending={kind:'wait',ticks:0,frame:'update',requiresWorldUpdate:true};
            }
            if(!this.sceneDraft||!this.options.scene?.cinematic||(opcode===0x0e&&!this.options.scene.riceIntroduction)||([0x52,0x53].includes(opcode)&&!this.options.scene.cinematic.movement)){
              const reason=`Unsupported opcode 0x${opcode.toString(16)} at chapter ${chapter}:0x${offset.toString(16)}`;
              record(reason);return this.stop(reason);
            }
            try{record(this.sceneDraft.cinematicCommand(opcode,i.operands));}
            catch(e){record(String(e));return this.stop(String(e));}
            if(opcode===0x0e||opcode===0x0f||opcode===0x1e)return this.pending={kind:'wait',ticks:0,frame:opcode===0x1e?'update':'draw'};
            break;
          }
          case 0x41:{
            record(`Wait ${a} original timer ticks`);return this.pending={kind:'wait',ticks:a,
              ...(this.options.worldService?.drawScreenText?{inputInterruptible:true as const}:{})};
          }
          case 0x0b:{ // @1F3A8
            integer(a,0,FLAG_COUNT-1,'flag');
            const set=new Set(state.flags);if(b)set.add(a);else set.delete(a);
            state.flags=[...set].sort((x,y)=>x-y);record(`Flag ${a} = ${!!b}`);break;
          }
          case 0x0c:{ // @1F3E8
            integer(a,0,FLAG_COUNT-1,'flag');
            const yes=state.flags.includes(a);record(`Flag ${a}: ${yes}${yes?' -> 0x'+b.toString(16):''}`);
            if(yes)this.jump(b);break;
          }
          case 0x16:{
            const time=this.options.worldService?.worldTime?.()??this.options.worldTime;if(!time)return this.stop('Original world clock seed required');
            const reached=time.hour>a||time.hour===a&&time.minute>=b;
            record(`World time ${time.hour}:${time.minute} >= ${a}:${b}: ${reached}`);
            if(reached)this.jump(d);break;
          }
          case 0x11:{ // @1F4F7; special FFFF/FFFE camera variables not yet supported
            if((a===65535||a===65534)&&this.options.worldService){
              if((b&255)===(b>>>8)&&(b&255)>=65&&(b&255)<=90)
                throw new Error('Original camera-relative register comparison not migrated');
              const actual=this.options.worldService.cameraValue(a===65535?'x':'y'),yes=actual===b;
              record('Camera '+actual+' == '+b+': '+yes);if(yes)this.jump(d);break;
            }
            const index=this.varIndex(a),lo=b&255,hi=b>>>8;
            const rhs=lo===hi&&lo>=65&&lo<=90?state.variables[integer(lo-65,0,VAR_COUNT-1,'reference variable')]:b;
            const yes=state.variables[index]===rhs;record(`Var ${index} == ${rhs}: ${yes}`);
            if(yes)this.jump(d);break;
          }
          case 0x18:case 0x19:case 0x1a:{ // @1F940, @1F94E, @1F95C
            const index=this.varIndex(a),old=state.variables[index];
            state.variables[index]=opcode===0x1a?b:(old+(opcode===0x18?1:-1))>>>0;
            record(`Var ${index}: ${old} -> ${state.variables[index]}`);break;
          }
          case 0x28:case 0x33:{ // @20047 / @2030E -> @2006A, @20125. 28 jumps on success, 33 on failure.
            const from=a===6?0:a,to=b===6?0:b;
            integer(from,0,0xfffe,'source item');integer(to,0,0xfffe,'destination item');
            const next=exchangeInventory(state.inventory,from,to);
            if(!next){
              record(`Inventory source ${from} absent; ${opcode===0x33?'jump -> 0x'+d.toString(16):'continue'}`);
              if(opcode===0x33)this.jump(d);break;
            }
            state.inventory=next;
            record(`Inventory ${from} -> ${to}; ${opcode===0x28?'jump -> 0x'+d.toString(16):'continue'}`);
            if(opcode===0x28)this.jump(d);break;
          }
          case 0x59:{
            if(!this.trainingSkills||chapter!==1||offset!==0x2b1c)return this.stop('Original palette restore outside Rice training suffix');
            record('59 original palette restore (presentation projection)');break;
          }
          case 0x6a:{
            const e=this.sceneDraft?.snapshot().world.entry(476);
            if(!this.trainingSkills||chapter!==1||offset!==0x2b26||a!==435||b!==8||e?.entities.records[0].field00!==435)
              return this.stop('Original skill insertion outside Rice training suffix');
            this.trainingSkills=insertSkillSlot(this.trainingSkills,b);
            record('6A original Rice skill insertion 8 into first 0/6 slot');break;
          }
          case 0x54:{
            if(!this.options.worldService?.dismissFollower)return this.stop('Original dismissal needs shared party service');
            state.inventory=this.options.worldService.dismissFollower(a,this.snapshot,this.randomCursor);
            record('Original follower dismissal '+a);break;
          }
          case 0x61:{
            if(this.options.worldService?.replaceEquipment){
              const matched=this.options.worldService.replaceEquipment(i.operands,this.snapshot,this.randomCursor);
              record('Original shared equipment replacement: '+matched);
              if(!matched)this.jump(i.operands[3]);break;
            }
            if(!this.options.scene?.labUpgrade||!this.labEquipment||chapter!==1||offset!==0x2c98||
              a!==1||b!==151||d!==6||i.operands[3]!==0x2ca8)
              return this.stop('Original 61 equipment replacement not enabled outside laboratory umbrella removal');
            const r=removeEquippedUmbrella(this.labEquipment);this.labEquipment=r.equipment;
            record(`Original 61 hero equipped 151 -> 6: ${r.matched}`);
            if(!r.matched)this.jump(i.operands[3]);break;
          }
          case 0x2f:{
            if(!this.elapsedClock)return this.stop('Elapsed task clock seed required');
            this.elapsedClock=resetElapsedTaskClock();record('Elapsed task clock reset @2026B');break;
          }
          case 0x30:{
            const shared=this.options.worldService?.elapsedTime?.();
            if(shared){const yes=shared.hours>a||shared.hours===a&&shared.minutes>=b;record('Original shared elapsed threshold: '+yes);if(yes)this.jump(d);break;}
            if(!this.elapsedClock)return this.stop('Elapsed task clock seed required');
            const reached=elapsedTaskAtLeast(this.elapsedClock,a,b);
            record(`Elapsed task clock ${this.elapsedClock.hours}:${this.elapsedClock.minutes} >= ${a}:${b}: ${reached}`);
            if(reached)this.jump(d);break;
          }
          case 0x31:{ // @202C5
            if(state.money<a){record(`Money ${state.money} < ${a}; jump -> 0x${b.toString(16)}`);this.jump(b);}
            else{const old=state.money;state.money-=a;record(`Money ${old} - ${a} = ${state.money}`);}
            break;
          }
          case 0x32:{ // @202E8
            const old=state.money;state.money=Math.min(MAX_MONEY,old+a);record(`Money ${old} + ${a} = ${state.money}`);break;
          }
          case 0x34:{ // @20331/@2034F/@203C0. Unique record operation, no branch.
            integer(a,0,0xfffe,'source record');integer(b,0,0xfffe,'destination record');
            if(a!==0&&!state.recordIds.includes(a)){
              record(`Record ${a} absent; no change`);
              break;
            }
            // @20360 same source/target: success, no change.
            // @2037D target already present: success, no change (even source stays).
            if(a===b||(b!==0&&state.recordIds.includes(b))){record(`Record ID ${a} -> ${b}: unchanged`);break;}
            if(a!==0)state.recordIds=state.recordIds.filter(id=>id!==a);
            if(b!==0){
              if(state.recordIds.length>=RECORD_LIMIT)throw new Error('Preview record-list safety limit reached');
              state.recordIds.push(b);
            }
            record(`Record ID ${a} -> ${b}`);break;
          }
          default:record('Decoded, not executable');return this.stop(`Opcode 0x${opcode.toString(16)} decoded but execution is not implemented`);
        }
      }
      return this.stop('Instruction budget exceeded');
    }catch(e){return this.stop(String(e));}
  }
  /** Continue the *same suspended cursor* using a completed experiment.
   * All subsequent events are preview-only, even after dialogue/choice or
   * another battle. The host must discard, not commit, this draft. */
  /** Resolve the original 1F result branch through the installed
   * owner. The host cannot pass an arbitrary win/loss payload. */
  resumeSharedBattle(presentVictory=false,presentDefeat=false,presentReward=false,presentRestore=false):VMEvent{
    const e=this.pending,svc=this.options.worldService;
    if(e?.kind!=='battle'||!svc?.completedBattle||!this.options.random)
      throw new Error('No shared ordinary battle pending');
    const r=svc.completedBattle(e);
    this.pausePreparedVictory=presentVictory&&!presentReward&&r.outcome===2;
    this.pauseRewardApplication=presentReward&&r.outcome===2&&!!svc.finishBattleReward;
    this.pauseRewardRestored=presentRestore&&r.outcome===2;
    this.defeatPresentation=presentDefeat&&r.outcome===1?'retreat':undefined;
    const next=cloneScriptState({...this.draft,inventory:r.inventory,...(r.flags?{flags:r.flags}:{}),...(r.variables?{variables:r.variables}:{})});
    const rng=new OriginalRandom(this.options.random.stream,r.rngCursor);
    this.draft=next;this.random=rng;this.pending=undefined;
    this.history.push({chapter:this.chapter,offset:this.pc,opcode:0x1f,detail:'Shared original outcome '+r.outcome});
    try{if(r.outcome===1)this.jump(e.returnScript);return this.run();}
    catch(error){return this.stop(String(error));}
  }
  resumeBattlePreview(request:Extract<VMEvent,{kind:'battle'}>,result:BattleSettlement):VMEvent{
    return this.resumeBattle(request,result,false);
  }
  resumeVerifiedVictory(request:Extract<VMEvent,{kind:'battle'}>,result:BattleSettlement):VMEvent{
    if(!this.verifiedVictoryCommit||!this.battleBaseline||result.outcome!==2)
      throw new Error('No armed Web victory transaction');
    return this.resumeBattle(request,result,true);
  }
  private resumeBattle(request:Extract<VMEvent,{kind:'battle'}>,result:BattleSettlement,commit:boolean):VMEvent{
    if(this.pending!==request||request.kind!=='battle'||request.special||request.sceneId===undefined||
      result.sceneId!==request.sceneId||result.encounterId!==request.encounterId||![1,2].includes(result.outcome))
      throw new Error('Battle result does not match the current ordinary scene request');
    if(commit||(this.rehearsalArmed&&result.outcome===2)){
      // Validate before consuming the suspended event.
      applyVerifiedVictory(this.draft.battle!,result,!!this.options.scene?.continuousBattle);
    }
    if(!commit)this.preview=true;
    this.settlement=structuredClone(result);
    this.rewardPrepared=false;this.rewardApplied=false;this.lossPrepared=false;
    this.pending=undefined;
    const chapter=this.chapter,offset=this.pc;
    this.history.push({chapter,offset,opcode:0x1f,detail:`${commit?'WEB VICTORY':'PREVIEW'} outcome ${result.outcome}: ${result.outcome===2?'continue after operand':'resolve '+request.returnScript.toString(16)}`});
    try{
      if(result.outcome===1)this.jump(request.returnScript);
      else if(this.options.scene?.roadPlot?.duel){
        if(request.sceneId!==222||request.encounterId!==4||offset!==0x7680)throw new Error('Unexpected duel victory cursor');
        this.sceneDraft?.beginDuelVictoryPaths();
      }
      return this.run();
    }catch(e){return this.stop(String(e));}
  }
  /** The restored-map owner may explicitly apply the bounded 2FBC1
   * projection. No script PC movement, second reward, or caller
   * supplied world/register values. Validate both owners before publish. */
  get postRestoreUpdatesApplied(){return !!this.pending&&this.appliedPostRestoreWait===this.pending;}
  applyPostRestoreUpdates():void{
    const e=this.pending,svc=this.options.worldService;
    if(e?.kind!=='wait'||!e.resultMapRestored||this.postRestoreUpdatesApplied||
       !svc?.preparePostRestoreUpdates||!this.random||!this.options.random)
      throw Error('No fresh original 48 post-restore update owner');
    const q=svc.preparePostRestoreUpdates(this.snapshot,this.random.cursor);
    const draft=cloneScriptState({...this.draft,flags:q.flags,variables:q.variables});
    const random=new OriginalRandom(this.options.random.stream,q.randomCursor);
    if(this.pending!==e)throw Error('Original post-restore wait changed during preparation');
    q.publish();
    this.draft=draft;this.random=random;this.appliedPostRestoreWait=e;
  }
  advance():VMEvent{
    if(this.pending?.kind!=='dialogue'&&this.pending?.kind!=='wait')throw new Error('Not waiting for dialogue or timer advance');
    if(this.pending.kind==='wait'&&this.pending.requiresWorldUpdate)throw new Error('Original live world update continuation not integrated');
    if(this.pending.kind==='wait'&&this.pending.resultPresentation===0x48){
      const svc=this.options.worldService;
      if(!svc?.finishBattleReward)throw Error('Original 48 restoration owner missing');
      try{
        const q=svc.finishBattleReward(this.snapshot,this.randomCursor);
        if(q.audio)this.draft.audio=structuredClone(q.audio);
        if(this.pauseRewardRestored){
          this.pauseRewardRestored=false;
          return this.pending={kind:'wait',ticks:0,inputInterruptible:true,resultMapRestored:true};
        }
      }catch(error){return this.stop(String(error));}
    }
    if(this.pending.kind==='dialogue')this.options.worldService?.dialogueAcknowledged?.(this.pending.instruction);
    if(this.pending.kind==='wait'&&this.pending.demo){
      const {index,count}=this.pending.demo,service=this.options.worldService;
      if(!service?.demoImage||!service.finishDemoImages)throw new Error('Original demo owner missing');
      if(index+1<count){
        const ticks=integer(service.demoImage(index+1),1,65535,'original demo ticks');
        return this.pending={kind:'wait',ticks,demo:{index:index+1,count}};
      }
      service.finishDemoImages();
    }
    this.pending=undefined;return this.run();
  }
  /** Only the installed shared service can acknowledge a frame. A
   * blocked frame leaves the pending event and interpreter state intact. */
  advanceBattleAction():VMEvent{
    const e=this.pending,service=this.options.worldService;
    if(e?.kind!=='battle-action'||!service?.resumeBattleAction)throw new Error('No owned original battle action continuation');
    const q=service.resumeBattleAction(e.request,this.snapshot,this.randomCursor);
    if(typeof q==='object'&&q.kind==='registers'){
      if(!['advanced','frame-required','hit-required','cleanup-required'].includes(q.next))
        throw new Error('Invalid shared battle register continuation');
      this.draft=cloneScriptState({...this.draft,flags:q.flags,variables:q.variables});
      if(q.next!=='advanced')return this.pending={...e,request:q.next};
    }else if(typeof q==='object'){
      // A nested battle-global frame may execute autonomous MAPW.
      // Validate both projections before replacing the CHNA cursor's
      // registers. The legacy phase15 string-only owner is unchanged.
      if(q.kind!=='advanced'||!this.options.random)throw new Error('Original battle frame requires shared RNG');
      const draft=cloneScriptState({...this.draft,flags:q.flags,variables:q.variables});
      const random=new OriginalRandom(this.options.random.stream,q.randomCursor);
      this.draft=draft;this.random=random;
    }else if(q!=='advanced')return this.pending={...e,request:q};
    this.pending=undefined;return this.run();
  }
  advanceMovieFrame():VMEvent{
    const e=this.pending,service=this.options.worldService;
    if(e?.kind!=='movie'||!service?.movieFrame)throw new Error('No owned original movie frame pending');
    service.movieFrame(e.archive,e.nextFrame);
    if(e.remaining>1)return this.pending={...e,nextFrame:e.nextFrame+1,remaining:e.remaining-1};
    this.pending=undefined;return this.run();
  }
  advanceMapImageFrame():VMEvent{
    const e=this.pending,service=this.options.worldService;
    if(e?.kind!=='map-image'||!service?.mapImageFrame)throw new Error('No owned original map image frame pending');
    service.mapImageFrame(e.archive,e.nextFrame);
    if(e.remaining>1)return this.pending={...e,nextFrame:e.nextFrame+1,remaining:e.remaining-1};
    this.pending=undefined;return this.run();
  }
  advanceWorldFrame():VMEvent{
    const e=this.pending,service=this.options.worldService;
    if(e?.kind!=='wait'||!e.requiresWorldUpdate||!service)throw new Error('No shared world frame pending');
    const q=service.frame(e.frame==='update',this.snapshot,this.randomCursor);
    const next=cloneScriptState({...this.draft,flags:q.flags,variables:q.variables});
    if(q.randomCursor!==undefined){
      if(!this.options.random)throw new Error('Missing shared original RNG stream');
      this.random=new OriginalRandom(this.options.random.stream,q.randomCursor);
    }
    this.draft=next;this.pending=undefined;return this.run();
  }
  choose(index:number):VMEvent{
    if(this.pending?.kind!=='choice')throw new Error('Not waiting for a choice');
    integer(index,0,this.pending.options.length-1,'choice');
    const target=this.pending.options[index].target;
    this.pending=undefined;
    try{this.jump(target);return this.run();}catch(e){return this.stop(String(e));}
  }
}
