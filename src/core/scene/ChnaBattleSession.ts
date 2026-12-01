import type {BattleEntryGeometry,BattleEvacuationReturn,EvacuatedActor} from '../battle/BattleEntryGeometry.js';
import {BattleRuntime,alive,type BattleAction,type EnemyTurn,type BattlePartyInput,type NativeDelayUpdate,type NativeExitUpdate,type RuntimeActor} from '../battle/BattleRuntime.js';
import type {BattleCatalog,EncounterDefinition} from '../battle/BattleCatalog.js';
import type {ChapterScripts} from '../script/ChapterScripts.js';
import {advanceOriginalStockMenu,groupOriginalStockRows,initialStockMenuCache,projectOriginalStockMenu,originalStockRowAt,originalStockTargetEligible,type StockMenuCache,type StockMenuInput,type OriginalStockMenuTables} from '../battle/OriginalStockMenu.js';
import {openOriginalCommandMenu,advanceOriginalCommandMenu,originalCommandMenuHit,originalCommandMenuGlyphs,originalTargetAt,ORIGINAL_COMMANDS,type OriginalCommand,type OriginalCommandMenuState,type OriginalCommandMenuTables} from '../battle/OriginalCommandMenu.js';
import {initialOriginalTargetPreview,advanceOriginalTargetPreview,originalTargetMarkerSlots,originalTargetMarkerGlyphs,originalTargetRemapFlags} from '../battle/OriginalTargetPreview.js';
import {advanceOriginalIdleRegisters,originalMainScanClock,chooseOriginalStance,type OriginalIdleScanEvent} from '../battle/OriginalIdleRegisters.js';
import {ORIGINAL_NUMERIC_FLAGS,type OriginalStance} from '../battle/OriginalStance.js';
import {nativeCombatSlot,rebindOriginalIdleActor,type OriginalActionBoundary,type Phase15StockContext} from '../battle/Phase15Stock.js';
import type {BattleActionActor,BattleActionState,BattleExitFrame,OriginalBattleActionRuntime} from '../battle/OriginalBattleAction.js';
import {BATTLE_TARGET_NONE} from '../battle/OriginalBattleAction.js';
import {OriginalRandom} from '../battle/OriginalRandom.js';
import {originalHitBarInputs,originalStatusInputs,type OriginalHitBarInput,type OriginalStatusInput} from '../battle/OriginalBattleHud.js';
import {originalHitNumberInputs,type OriginalHitNumberInput} from '../battle/OriginalHitNumbers.js';
import {advanceBattleRowPhase,captureOriginalBattleView,type OriginalBattleRowRaster,type OriginalBattleVisualFrame} from '../battle/OriginalBattleView.js';
import {originalImpactAnimation,type OriginalImpactSlot,type OriginalImpactEvent} from '../battle/OriginalImpact.js';
import {applyOriginalHitReaction,type OriginalHitPoseEvent} from '../battle/OriginalHitReaction.js';
import {planOriginalBattleReturn,type OriginalReturnPlan} from '../battle/OriginalBattleReturn.js';
import {nativeEffectLocks} from '../battle/BattleEffectPool.js';
import {advanceOriginalHitDisplay,type OriginalHitDisplayMode} from '../battle/OriginalHitDisplay.js';
import {planOriginalEffectTick} from '../battle/OriginalEffectClock.js';
import type {BattleTintRegisters,AnimationSound,AnimationFrame} from './Animation.js';
import type {BattleSettlement} from '../battle/BattleSettlement.js';
import type {OriginalPathPool} from './OriginalPathPool.js';
import {calculateEquipment,type ItemCatalog,type StatTriplet} from '../item/ItemCatalog.js';
import {insertSkillSlot} from '../battle/SkillSlots.js';
import {SM_BASE,SM_LENGTH} from '../save/DosSave.js';
import type {VMEvent,ScriptState} from '../script/ScriptVM.js';
import {validateChnaParty,type ChnaPartyState} from './ChnaParty.js';
import type {TileGrid} from '../graphics/MapGraphics.js';
import {replayOriginalBattleRetreat} from '../battle/RetreatPathRuntime.js';
import type {MapwWorldState,BattleMapActorFrame,BattleMapDraft,BattleMapSweepSummary,MapwWorldRuntime} from './MapwWorldRuntime.js';

export type BattleRequest=Extract<VMEvent,{kind:'battle'}>;
export type NativeBattleIntent={kind:'attack';target:string}|{kind:'stock';id:number;target:string;skill:boolean}|{kind:'enemy';whilePartySelecting?:boolean};
export type NativeBattleProgress=
 |{kind:'running';boundary:OriginalActionBoundary;views:OriginalBattleVisualFrame[]}
 |{kind:'finished';turn:EnemyTurn;views:OriginalBattleVisualFrame[]};

export interface OrdinaryBattleRegisters {
  slots:{gaugeCap:number;evadeWord:number;runtimeFlags:number;persistentFlags:number;statusGuard?:number}[];
  /** Current bounded engine only supports the observed 999 enemy cap. */
  enemyGaugeCap:number;
  hitDisplayMode?:OriginalHitDisplayMode;
}
export function readOrdinaryBattleRegisters(sm:Uint8Array):OrdinaryBattleRegisters{
  if(sm.length!==SM_LENGTH)throw new Error('Invalid original SM battle register span');
  const v=new DataView(sm.buffer,sm.byteOffset,sm.byteLength),w=(a:number)=>v.getUint32(a-SM_BASE,true);
  if(w(0x6e141)!==0x24242424)throw new Error('Invalid original SM terminator');
  return {slots:Array.from({length:5},(_,i)=>({gaugeCap:w(0x63619+4*i),evadeWord:w(0x65879+4*i),
    runtimeFlags:w(0x5fdd9+4*i),persistentFlags:w(0x6d899+4*i),...(w(0x67499+4*i)?{statusGuard:w(0x67499+4*i)}:{})})),enemyGaugeCap:w(0x63619+5*4),hitDisplayMode:(sm[0x6ca22-SM_BASE]&0x40)?'bars':'numbers'};
}
export interface SharedBattleResources{catalog:BattleCatalog;items:ItemCatalog;registers:OrdinaryBattleRegisters;
  partyBattleAnimations?:ReadonlyMap<number,number>;rowRaster?:OriginalBattleRowRaster;commandMenuTables?:OriginalCommandMenuTables;stockMenuTables?:OriginalStockMenuTables}
export interface OrdinaryRestorePlan{
  sceneId:number;encounterId:number;party:ChnaPartyState;settlement:BattleSettlement;
  positions:number[];direction:number;capturedControl:number;
  followerDirections?:number[];
}
export type OrdinaryVictoryPlan=OrdinaryRestorePlan;
export interface OrdinaryDefeatPlan extends OrdinaryRestorePlan{
  retreat:{anchor:number;sweeps:number;actors:{sourceSlot:number;entityId:number;from:number;target:number;direction:number;moves:number;found:boolean;finalWrite:boolean}[]};
}
/** One actual numeric battle owned by the current CHNA transaction.
 * No campaign IDs, no externally supplied outcome, no world mutation
 * before 46/48. Native choreography is not implied by numeric actions. */
export class ChnaBattleSession{
  private readonly engine:BattleRuntime;
  private readonly originalParty:ChnaPartyState;
  private readonly encounter:EncounterDefinition;
  private readonly capturedControl:number;
  private readonly hitDisplayMode:OriginalHitDisplayMode;
  private readonly rowRaster?:OriginalBattleRowRaster;
  private readonly commandMenuTables?:OriginalCommandMenuTables;
  private readonly stockMenuTables?:OriginalStockMenuTables;
  private readonly stockCaches=new Map<string,StockMenuCache>();
  private stockChoice?:{owner:string;skill:boolean;id:number};
  private commandMenu?:OriginalCommandMenuState;
  private commandChoice?:{owner:string;command:OriginalCommand};
  private targetPointer?:{x:number;y:number;owner:string};
  private targetPreviewClock=initialOriginalTargetPreview();
  private readonly items:ItemCatalog;
  private readonly slotIds:number[];
  private readonly combatSlots:Set<number>;
  private readonly explicitAnimations=new Map<number,{animation:number;advances:number}>();
  private readonly mapFrames=new Map<number,BattleMapActorFrame>();
  private mapDraft?:BattleMapDraft;
  private readonly entryGeometry?:BattleEntryGeometry;
  private readonly mapSweeps:BattleMapSweepSummary[]=[];
  private readonly originalRequest:BattleRequest;
  private readonly phase15Seed:{world:MapwWorldState;script:ScriptState;stream:Uint8Array;partyGF?:ReadonlyMap<number,number>};
  private phase15Script:ScriptState;
  private nativeFrames?:{runtime:OriginalBattleActionRuntime;actors:BattleActionActor[];
    tint?:BattleTintRegisters;idleUpdates:number;idleDraws:number;actionUpdates:number;actionDraws:number;sounds:AnimationSound[];
    delayFrames:number;delayReturns:{slot:number;tick:number;plan:OriginalReturnPlan}[];
    videoFills:{slot:number;index:number;bytes:number}[];
    hitPoseEvents:OriginalHitPoseEvent[];
    hitNumberInputs:OriginalHitNumberInput[];
    hitBarInputs:OriginalHitBarInput[];statusIcons:OriginalStatusInput[];
    rowPhase?:number;rowViewPhase?:number;
    mainClock:number;stanceEvents:OriginalIdleScanEvent[];
    impacts:OriginalImpactSlot[];impactEvents:OriginalImpactEvent[];
    exitFrames:BattleExitFrame[];exitEntryDraws:number;exitReturns:{slot:number;tick:number;plan:OriginalReturnPlan}[]};
  private captureVisuals=false;
  private actionViews:OriginalBattleVisualFrame[]=[];
  private actionContinuation?:{
    steps:Generator<OriginalActionBoundary,EnemyTurn,void>;
    takeViews:()=>OriginalBattleVisualFrame[];
  };
  get actionRunning(){return !!this.actionContinuation;}
  private requireActionBoundary(){
    if(this.actionContinuation)throw new Error('Original battle action continuation is still running');
  }
  private lastNativeAction?:{actionId:number;callbacks:number;frames:number;hits:number};
  get request(){return structuredClone(this.originalRequest);}

  constructor(request:BattleRequest,state:MapwWorldState,script:ScriptState,stream:Uint8Array,resources:SharedBattleResources,private readonly worldRuntime?:MapwWorldRuntime,
    private readonly chapters?:ReadonlyMap<number,ChapterScripts>){
    // @30285 belongs to the outer battle loop; existing action
    // continuations do not reproduce that interleave. Only a zero
    // countdown is equivalent to ordinary 1F. Never silently skip
    // a live interlude or substitute a numeric victory.
    if(request.interlude?.counter)
      throw new Error('Original timed battle outer interlude owner not migrated: '+request.interlude.counter+' / '+request.interlude.reference);
    const p=state.chnaParty,c=state.chnaControls;
    if(request.special||request.sceneId!==state.entryId||!state.pendingScript||!p||!c||
       !state.chnaLead||!state.leader||state.chnaTemporaryLead||state.chnaLeadHidden||
       state.randomCursor===undefined)throw new Error('Ordinary battle requires original scene, bound party, RNG and control registers');
    validateChnaParty(p);
    const e=state.world.entry(state.entryId),r=resources.registers;
    this.hitDisplayMode=r.hitDisplayMode??'numbers';this.rowRaster=resources.rowRaster;this.commandMenuTables=resources.commandMenuTables;this.stockMenuTables=resources.stockMenuTables;
    if(r.slots.length!==5||r.enemyGaugeCap!==999||r.slots.some(s=>s.gaugeCap!==999||
      !Number.isSafeInteger(s.evadeWord)||s.evadeWord<0||s.evadeWord>0xffffffff||
      s.runtimeFlags!==0||s.persistentFlags!==0||s.statusGuard!==undefined&&![0,0x8000].includes(s.statusGuard)))
      throw new Error('Original special gauge/status registers not migrated');
    if(state.chnaLead.id!==p.slots[4].id||
      e.entities.records.slice(0,p.count).some((x,i)=>x.field00!==p.slots[i].id||x.field08!==17)||
      e.entities.records.slice(p.count,5).some(x=>x.field00))
      throw new Error('Ordinary battle roster/live-slot mismatch');
    if(p.slots.some((s,i)=>(i<p.count||i===4)&&(!s.maxHp||!s.level)))
      throw new Error('Original invalid entry roster');
    this.originalRequest=structuredClone(request);this.originalParty=structuredClone(p);this.capturedControl=c.control;
    this.items=resources.items;
    this.phase15Seed={world:state,script:structuredClone(script),stream:stream.slice(),partyGF:resources.partyBattleAnimations};
    this.phase15Script=structuredClone(script);
    const enc=resources.catalog.encounter(request.encounterId);this.encounter=enc;
    const input:BattlePartyInput={
      party:[{id:p.slots[4].id}],followers:p.slots.slice(0,p.count).map(s=>({entityId:s.id})),
      entities:e.entities.records.map((x,i)=>i<5?{id:i<p.count?x.field00:0,type:i<p.count?17:3}:{id:x.field00,type:x.field08}),
      combatProfiles:p.slots.map((s,i)=>({slot:i,hp:s.hp,maxHp:s.maxHp,shownHp:s.hp,mp:s.mp,maxMp:s.maxMp,gauge:0,
        gaugeCap:r.slots[i].gaugeCap,actionParameter:s.level,evadeWord:r.slots[i].evadeWord,
        runtimeFlags:r.slots[i].runtimeFlags,persistentFlags:r.slots[i].persistentFlags,effectMarker:s.experience,...(r.slots[i].statusGuard?{statusGuard:r.slots[i].statusGuard}:{})})),
      equipmentSlots:p.slots.map((s,i)=>({slot:i,equipment:s.equipment.slice(0,4),base:s.base.slice() as StatTriplet,
        calculated:s.calculated.slice() as StatTriplet,actionId:s.actionId,effectMask:s.effectMask})),
      rngCursor:state.randomCursor,inventory:script.inventory.map(x=>({...x})),skillSlots:p.slots.map(s=>s.skills.slice())
    };
    // 2FA10 reverses the two party swaps before the original
    // 1F result branch. 300E8 moves all parallel columns.
    this.slotIds=e.entities.records.map((r,i)=>i===4?p.slots[4].id:i<5?(i<p.count?p.slots[i].id:0):r.field00);
    this.combatSlots=new Set([...Array.from({length:p.count},(_,i)=>i),4,
      ...enc.bindings.map(b=>e.entities.records.findIndex(r=>r.field00===b.entityId))]);
    if(worldRuntime){
      this.entryGeometry=worldRuntime.battleEntryGeometry(state,enc);
      this.mapDraft=worldRuntime.beginBattleMapActors(state,[...this.combatSlots],enc.enemyDirection,!!resources.partyBattleAnimations);
    }
    else if(e.entities.records.some((r,i)=>i>=5&&(r.field09&2)&&r.field12))
      throw new Error('Original autonomous battle MAPW requires owned world runtime');
    this.engine=new BattleRuntime(resources.catalog,enc,e,input,stream,state.randomCursor,worldRuntime?actor=>worldRuntime.battleEnemyWithdrawal(state,actor.positionOffset,enc.rawHeader[5]):undefined,'shared-ordinary',this.mapDraft?cursor=>{
      const staged=this.stageNativeIdle(cursor);
      if(!this.mapDraft!.slots.length&&!staged)return cursor;
      // Bound the diagnostic journal just as other shared paths
      // bound original dispatch loops. Do not skip callbacks at cap.
      if(this.mapSweeps.length>=100000)throw new Error('Original battle MAPW journal budget exceeded');
      const q=this.worldRuntime!.battleMapSweep(staged?.draft??this.mapDraft!,staged?.cursor??cursor);
      if(staged){
        // One owned global view, using the staged map after the
        // actual sweep. Repeated browser paints do not advance it.
        if(this.rowRaster&&staged.bank.rowPhase!==undefined){
          const phase=staged.bank.rowPhase;
          const v=this.visualFrame({...this.nativeScanState(staged.bank.actors,q.draft.state.pathPool??{},staged.bank.tint),
            impacts:staged.bank.impacts},q.draft);
          staged.bank.rowViewPhase=phase;staged.bank.rowPhase=advanceBattleRowPhase(v,this.rowRaster,phase);
        }
        this.mapDraft=q.draft;this.mapSweeps.push({...q.summary,clock:'idle'});
        this.nativeFrames=staged.bank;
        return {cursor:q.draft.state.randomCursor!,delays:staged.delays,exits:staged.exits,effectCommit:staged.effectCommit,displayRoster:staged.displayRoster};
      }
      this.mapDraft=q.draft;this.mapSweeps.push({...q.summary,clock:'idle'});
      return q.draft.state.randomCursor!;
    }:undefined);
  }
  get snapshot(){return this.engine.snapshot;}
  get initialization(){return structuredClone(this.engine.initialization);}
  advance(limit=10000){
    this.requireActionBoundary();const n=this.engine.advance(limit);this.reconcileCommandOwner();return n;
  }
  advanceWhileSelecting(limit=1){
    this.requireActionBoundary();
    if(!this.nativeFrames)throw new Error('Original active selection requires native clock');
    const n=this.engine.advance(limit,true);this.reconcileCommandOwner();return n;
  }
  get canCyclePartySelection(){return !this.actionRunning&&this.engine.canCycleNativeParty;}
  cyclePartySelection(){
    this.requireActionBoundary();const result=this.engine.cycleNativeParty();this.closeCommandMenu();return result;
  }
  /** A bounded command-selection front end, not the original
   * modal phase4/13/14/17 stack. Numeric ownership is unchanged. */
  get commandMenuAvailable(){return !!this.commandMenuTables&&!!this.nativeFrames&&!!this.rowRaster;}
  get commandMenuSnapshot(){
    const owner=this.snapshot.ready.party;
    if(this.actionRunning||!owner)return undefined;
    return this.commandMenu?.owner===owner?structuredClone(this.commandMenu):undefined;
  }
  get selectedCommand(){
    const owner=this.snapshot.ready.party;
    return !this.actionRunning&&owner&&this.commandChoice?.owner===owner?this.commandChoice.command:undefined;
  }
  openCommandMenu(x:number,y:number){
    this.requireActionBoundary();const owner=this.snapshot.ready.party;
    if(!this.commandMenuAvailable||!owner)throw new Error('Original command menu requires ready native party');
    this.commandMenu=openOriginalCommandMenu(owner,x,y);this.commandChoice=undefined;this.stockChoice=undefined;this.targetPointer=undefined;
  }
  closeCommandMenu(){this.commandMenu=undefined;this.commandChoice=undefined;this.stockChoice=undefined;this.targetPointer=undefined;}
  private reconcileCommandOwner(){
    const owner=this.commandMenu?.owner??this.commandChoice?.owner;if(!owner)return;
    const s=this.snapshot;
    if(s.outcome||s.party.find(a=>a.key===owner)?.slot!==((s.selection?.party??255)/4))this.closeCommandMenu();
  }
  advanceCommandMenu(){
    const m=this.commandMenuSnapshot;if(!m)return false;
    this.commandMenu=advanceOriginalCommandMenu(m);return true;
  }
  pointCommandMenu(x:number,y:number){
    const m=this.commandMenuSnapshot;if(!m)return false;
    const highlight=originalCommandMenuHit(m,x,y);
    if(highlight===m.highlight)return false;
    this.commandMenu={...m,highlight};return true;
  }
  selectCommandMenu(x:number,y:number){
    this.requireActionBoundary();const m=this.commandMenuSnapshot;if(!m)return undefined;
    const i=originalCommandMenuHit(m,x,y);if(i<0)return undefined;
    this.commandChoice={owner:m.owner,command:ORIGINAL_COMMANDS[i]};this.commandMenu=undefined;this.stockChoice=undefined;this.targetPointer=undefined;
    return this.commandChoice.command;
  }
  private stockMenuProjection(){
    const command=this.selectedCommand,owner=this.snapshot.ready.party;
    if(!owner||!this.stockMenuTables||!(command==='skill'||command==='item'))return undefined;
    const skill=command==='skill',key=skill?'skill:'+owner:'item',
      groups=groupOriginalStockRows(this.engine.originalStockMenuEntries(this.items,skill)),
      cache=this.stockCaches.get(key)??initialStockMenuCache(skill?this.stockMenuTables.skillTab:this.stockMenuTables.itemTab);
    const source=this.snapshot.party.find(a=>a.key===owner)!;
    return {owner,skill,key,groups,cache,mp:source.mp};
  }
  get stockMenuSnapshot(){
    const p=this.stockMenuProjection();if(!p)return undefined;
    return structuredClone(projectOriginalStockMenu(p.owner,p.skill,p.cache,p.groups,p.mp,
      this.stockChoice?.owner===p.owner&&this.stockChoice.skill===p.skill?this.stockChoice.id:undefined));
  }
  moveStockMenu(input:StockMenuInput){
    this.requireActionBoundary();const p=this.stockMenuProjection();if(!p)return false;
    this.stockCaches.set(p.key,advanceOriginalStockMenu(p.cache,p.groups,input));
    this.stockChoice=undefined;this.targetPointer=undefined;return true;
  }
  /** Confirm a currently displayed usable row, retaining its
   * ID, not an index into a stale browser target list. */
  confirmStockMenu(){
    this.requireActionBoundary();const view=this.stockMenuSnapshot;
    if(!view)return false;
    const e=view.rows[view.cursor.row];
    if(!e||e.reason||!e.targets.length)return false;
    this.stockChoice={owner:view.owner,skill:view.skill,id:e.id};this.targetPointer=undefined;return true;
  }
  cancelStockTarget(){this.requireActionBoundary();this.stockChoice=undefined;this.targetPointer=undefined;}
  get stockTargetChoices(){
    const view=this.stockMenuSnapshot,q=this.stockChoice;
    if(!view||!q||view.owner!==q.owner||view.skill!==q.skill)return [];
    const p=this.stockMenuProjection()!,e=p.groups.flat().find(e=>e.id===q.id);
    return !e||e.reason?[]:e.targets.map(target=>({kind:'stock' as const,id:q.id,skill:q.skill,target}));
  }
  stockMenuClick(x:number,y:number){
    this.requireActionBoundary();const view=this.stockMenuSnapshot;if(!view||view.chosenId!==undefined)return false;
    if(y>=48&&y<64&&x>=104&&x<176)return this.moveStockMenu({kind:'tab',tab:Math.floor((x-104)/24) as 0|1|2});
    const row=originalStockRowAt(x,y);if(row===undefined)return false;
    if(row===view.cursor.row)return this.confirmStockMenu();
    return this.moveStockMenu({kind:'row',row});
  }
  /** Revalidate ID, source and target against the shared owner
   * at click time; no stock use is committed by the menu. */
  stockIntent(target:string){
    return this.stockTargetChoices.find(q=>q.target===target);
  }
  stockTargetAt(x:number,y:number){
    const choices=this.stockTargetChoices,roster=[...this.snapshot.party,...this.snapshot.enemies],
      selection=this.stockMenuSnapshot;
    if(!selection||selection.chosenId===undefined)return undefined;
    const entry=this.stockMenuProjection()!.groups.flat().find(e=>e.id===selection.chosenId);
    if(!entry)return undefined;
    const keys=new Set(choices.map(c=>c.target));
    const candidates=roster.filter(a=>a.active&&!a.nativeExit&&originalStockTargetEligible(selection.owner,a,entry.actionFlags)&&
      (keys.has(a.key)||keys.has(a.side==='party'?'ABCD':'FALL')));
    const hit=this.targetAt(candidates,x,y);
    if(!hit)return undefined;
    const actor=roster.find(a=>a.key===hit)!;
    return this.stockIntent(hit)??this.stockIntent(actor.side==='party'?'ABCD':'FALL');
  }
  /** Native physical selection geometry over actual GF extents.
   * Eligibility remains with the already-supported numeric action.
   * Party portrait row selection and unsupported action flags are
   * not fabricated by this path. */
  attackTargetAt(x:number,y:number){
    if(this.selectedCommand!=='attack')return undefined;
    return this.targetAt(this.snapshot.enemies.filter(alive),x,y);
  }
  private targetAt(actors:readonly RuntimeActor[],x:number,y:number){
    if(!this.rowRaster)return undefined;
    const bank=this.nativeFrames;if(!bank)return undefined;
    return originalTargetAt(actors.flatMap(a=>{
      const p=bank.actors.find(v=>v.slot===nativeCombatSlot(a));if(!p||p.type===3||!p.frame.spriteId||p.screenX===undefined||p.screenY===undefined)return [];
      const f=this.rowRaster!.frameInfo(p.frame);
      return [{key:a.key,slot:p.slot,screenX:p.screenX,screenY:p.screenY,
        offsetX:p.frame.offsetX,offsetY:p.frame.offsetY,frameWord:p.frame.frameWord,width:f.width,height:f.height}];
    }),x,y);
  }
  get targetPreviewAvailable(){
    return !!this.rowRaster&&!this.actionRunning&&!!this.snapshot.ready.party&&
      (this.selectedCommand==='attack'||!!this.stockChoice&&this.stockChoice.owner===this.snapshot.ready.party&&
       (this.selectedCommand==='skill'||this.selectedCommand==='item'));
  }
  private targetPreviewIntent(){
    const point=this.targetPointer;
    if(!point||!this.targetPreviewAvailable||point.owner!==this.snapshot.ready.party)return undefined;
    if(this.selectedCommand==='attack'){
      const target=this.attackTargetAt(point.x,point.y);
      return target?{target,flags:0}:undefined;
    }
    const q=this.stockTargetAt(point.x,point.y);
    const row=q?this.stockMenuProjection()?.groups.flat().find(e=>e.id===q.id):undefined;
    return q&&row?{target:q.target,flags:row.actionFlags}:undefined;
  }
  get targetPreviewSnapshot(){
    const q=this.targetPreviewIntent();if(!q)return undefined;
    const roster=[...this.snapshot.party,...this.snapshot.enemies];
    const slots=originalTargetMarkerSlots(q.target,roster.filter(a=>a.active&&a.entityType!==3)
      .map(a=>({...a,slot:nativeCombatSlot(a)})),q.flags);
    return {target:q.target,slots,...this.targetPreviewClock};
  }
  pointTargetPreview(x:number,y:number){
    if(!this.targetPreviewAvailable)return false;
    const before=this.targetPreviewSnapshot;
    const owner=this.snapshot.ready.party!;
    this.targetPointer=Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<320&&y>=0&&y<200?{x,y,owner}:undefined;
    const after=this.targetPreviewSnapshot;
    return JSON.stringify(before)!==JSON.stringify(after);
  }
  advanceTargetPreview(){
    if(!this.targetPreviewAvailable)return false;
    const valid=!!this.targetPreviewIntent();
    this.targetPreviewClock=advanceOriginalTargetPreview(this.targetPreviewClock,valid);return valid;
  }
  /** Enter one continuous native GF clock at fresh battle entry.
   * The existing numeric scheduler still owns gauge/effect timing.
   * No reseed at every ready action and no numeric fallback. */
  enableNativeFrames(captureVisuals=false){
    this.requireActionBoundary();if(this.nativeFrames)return;
    this.captureVisuals=captureVisuals;
    const s=this.snapshot,seed=this.phase15Seed;
    if(!this.phase15Available||s.ticks||s.actions||s.pending||s.outcome||s.blocked)
      throw new Error('Original continuous GF clock requires fresh native battle');
    const g=this.worldRuntime!.battleActionContext(this.mapDraft!.state,this.encounter,seed.partyGF!,this.entryGeometry?.camera);
    const actors=[...s.party,...s.enemies].filter(a=>a.active&&a.entityType!==3).map(g.seed).sort((a,b)=>a.slot-b.slot);
    this.engine.enableNativeHitDisplay(this.hitDisplayMode,a=>{
      const pose=this.nativeFrames?.actors.find(p=>p.slot===nativeCombatSlot(a));
      return !!pose&&!(pose.flags&0x08000000)&&!(pose.phaseWord>>>16);
    });
    this.nativeFrames={runtime:g.runtime,actors,rowPhase:this.rowRaster?.wave.initialPhase,rowViewPhase:this.rowRaster?.wave.initialPhase,mainClock:0,stanceEvents:[],idleUpdates:0,idleDraws:0,actionUpdates:0,actionDraws:0,sounds:[],
      delayFrames:0,delayReturns:[],videoFills:[],hitPoseEvents:[],hitNumberInputs:[],hitBarInputs:[],statusIcons:[],impacts:[],impactEvents:[],exitFrames:[],exitEntryDraws:0,exitReturns:[]};
  }
  /** Read-only live presentation including noncombat map poses.
   * Do not replace combatants with the pre-battle field leader. */
  private visualFrame(state:BattleActionState,draft:BattleMapDraft,afterFill=0,sounds:readonly AnimationSound[]=[]):OriginalBattleVisualFrame{
    const view=captureOriginalBattleView(state,afterFill,sounds);
    const world=draft.state,entry=world.world.entry(world.entryId);
    // Use the real map-owned preserved overlays; evacuated actors
    // have a projected anchor but not their original full entry GF.
    const runtime=this.nativeFrames!.runtime;
    const excluded=new Set([...this.combatSlots,...view.actors.map(a=>a.slot)]);
    const evacuated=this.entryGeometry?.evacuated??[];
    for(const [slot,r] of entry.entities.records.entries()){
      if(slot<5||excluded.has(slot)||!r.field00||[3,7,8,9,10,11,13,14].includes(r.field08))continue;
      const f=world.actors[slot]?.pose;if(!f)continue;
      const position=evacuated.find(a=>a.slot===slot)?.position??entry.entities.prefixValues[slot];
      const origin=runtime.screenBase(position,view.camera);
      view.actors.push({slot,type:r.field08,position,screenX:origin.x,screenY:origin.y,frame:{...f},renderFlags:0});
    }
    view.palette??=structuredClone(world.chnaPalette);
    return view;
  }
  get battleVisualFrame(){
    const bank=this.nativeFrames,draft=this.mapDraft;
    if(!bank||!draft)return undefined;
    const view=this.visualFrame({...this.nativeScanState(bank.actors,draft.state.pathPool??{},bank.tint),hitNumberInputs:bank.hitNumberInputs,
      hitBarInputs:bank.hitBarInputs},draft);
    view.statusIcons=structuredClone(bank.statusIcons);view.rowPhase=bank.rowViewPhase;
    const menu=this.commandMenuSnapshot;
    if(menu&&this.commandMenuTables){
      const source=this.snapshot.party.find(a=>a.key===menu.owner);
      if(source&&source.sourceSlot!==undefined)
        view.commandMenu=originalCommandMenuGlyphs(menu,this.commandMenuTables,this.originalParty.slots[source.sourceSlot].field6D871,this.encounter.partyDirection);
    }
    const stock=this.stockMenuSnapshot;
    if(stock&&stock.chosenId===undefined&&this.stockMenuTables)view.stockMenu={view:stock,tables:this.stockMenuTables};
    const target=this.targetPreviewSnapshot;
    if(target&&this.rowRaster){
      view.targetMarkers=[];
      for(const a of view.actors.filter(a=>target.slots.includes(a.slot))){
        const f=this.rowRaster.frameInfo(a.frame);
        a.renderFlags=originalTargetRemapFlags(a.renderFlags,target.counter);
        view.targetMarkers.push(...originalTargetMarkerGlyphs({key:'',slot:a.slot,screenX:a.screenX,screenY:a.screenY,
          offsetX:a.frame.offsetX,offsetY:a.frame.offsetY,frameWord:a.frame.frameWord,width:f.width,height:f.height},target.cornerPhase));
      }
    }
    return view;
  }
  /** Consume only after a successful native action commit. */
  drainBattleVisuals(){const q=this.actionViews;this.actionViews=[];return q;}
  get nativeFramesEnabled(){return !!this.nativeFrames;}
  nativeSoundsSince(cursor:number){
    const sounds=this.nativeFrames?.sounds??[];
    if(!Number.isInteger(cursor)||cursor<0||cursor>sounds.length)throw new Error('Invalid battle audio cursor');
    return {next:sounds.length,sounds:structuredClone(sounds.slice(cursor))};
  }
  get nativeFrameSnapshot(){
    if(!this.nativeFrames)return undefined;
    const {runtime,...state}=this.nativeFrames;return structuredClone(state);
  }
  get nativePathPoolSnapshot(){
    return this.nativeFrames?structuredClone(this.mapDraft?.state.pathPool??{}):undefined;
  }
  private nativeScanState(actors:BattleActionActor[],pool:OriginalPathPool,tint?:BattleTintRegisters):BattleActionState{
    return {actors,pathPool:pool,impacts:structuredClone(this.nativeFrames?.impacts??[]),currentSlot:-1,targetSlot:BATTLE_TARGET_NONE,
      partyDirection:this.encounter.partyDirection,enemyDirection:this.encounter.enemyDirection,
      partyAnchor:this.encounter.rawHeader[4],enemyAnchor:this.encounter.rawHeader[5],tint,
      screenOrigin:this.entryGeometry?.camera??{x:this.encounter.rawHeader[7],y:this.encounter.rawHeader[8]}};
  }
  /** 30D6F ends at 30D88. The old recursive mod63 branch was
   * actually the separate party-reaction function at 30D89.
   * 35468 installs one direct enemy-anchor exit path; delay
   * completion only updates a pending saved animation word. */
  private stageNativeReturn(source:BattleActionState,slot:number,gauge:number,cursor:number,directRetreat=false){
    const runtime=this.nativeFrames!.runtime;
    let state=structuredClone(source),pose=state.actors.find(a=>a.slot===slot)!;
    const frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
    if(directRetreat){Object.assign(pose,runtime.prepareExitActor(pose));delete pose.cursor;}
    if(pose.savedAnimation===undefined||pose.targetLocks===undefined)
      throw new Error('Original return registers not seeded');
    const plan=planOriginalBattleReturn({savedAnimation:pose.savedAnimation,
      animationWord:(pose.animation|(pose.variant<<16))>>>0,targetLocks:pose.targetLocks,flags:pose.flags,gauge},
      new OriginalRandom(this.phase15Seed.stream,cursor));
    pose.savedAnimation=plan.registers.savedAnimation;
    let path:ReturnType<OriginalBattleActionRuntime['installExitPath']>['plan']|undefined;
    if(directRetreat){
      const q=runtime.installExitPath(state,slot,state.enemyAnchor);
      state=q.state;path=q.plan;frames.push(...q.frames);sounds.push(...q.sounds);
    }
    return {state,gauge,cursor,plans:[plan],path,frames,sounds};
  }
  private stageNativeIdle(cursor:number){
    const bank=this.nativeFrames;if(!bank)return undefined;
    const s=this.snapshot,actors=[...s.party,...s.enemies].filter(a=>a.active&&a.entityType!==3).map(a=>{
      const prior=bank.actors.find(p=>p.slot===nativeCombatSlot(a));
      if(!prior)throw new Error('Original continuous GF slot missing');
      return rebindOriginalIdleActor(prior,a,nativeEffectLocks(s.statusEffects??[],a.key));
    });
    const active=[...s.party,...s.enemies].filter(a=>a.active&&a.entityType!==3);
    const countdowns=active.filter(a=>a.delayUpdates).map(a=>({slot:nativeCombatSlot(a),remaining:a.delayUpdates!}));
    const completedReturns=new Map<number,ReturnType<ChnaBattleSession['stageNativeReturn']>>();
    const clock=originalMainScanClock(bank.mainClock),terminalDrain=this.engine.projectNativeTickRoster([],[],false).terminalDrain,
      postUpdates=new Map<string,RuntimeActor>(),stanceEvents:OriginalIdleScanEvent[]=[];

    const step=bank.runtime.idleFrame(this.nativeScanState(actors,this.mapDraft!.state.pathPool??{},bank.tint),countdowns,(state,slot)=>{
      const a=active.find(a=>nativeCombatSlot(a)===slot)!;
      const q=this.stageNativeReturn(state,slot,a.gauge,cursor);cursor=q.cursor;completedReturns.set(slot,q);
      return q;
    },(state,slot)=>{
      if(terminalDrain)return;
      const prior=active.find(a=>nativeCombatSlot(a)===slot)!,pose=state.actors.find(a=>a.slot===slot)!;
      const completed=completedReturns.get(slot);
      const actor={...prior,gauge:completed?.gauge??prior.gauge,
        flags:((prior.flags&~ORIGINAL_NUMERIC_FLAGS)|(pose.flags&ORIGINAL_NUMERIC_FLAGS))>>>0};
      const q=advanceOriginalIdleRegisters(actor,pose,actor.gaugeRate,actor.gaugeCap,clock.clock);
      postUpdates.set(actor.key,q.actor);
      Object.assign(pose,q.pose);if(!q.pose.cursor)delete pose.cursor;
      if(q.event&&(q.event.hpAfter!==q.event.hpBefore||q.event.stanceCleared))stanceEvents.push(q.event);
    });
    if(step.kind!=='advanced')throw new Error(step.kind==='blocked'?step.reason:'Unexpected original idle continuation');
    const state=step.state;
    const delays:NativeDelayUpdate[]=[],exits:NativeExitUpdate[]=[],returns=bank.delayReturns.slice(),
      exitReturns=bank.exitReturns.slice();let entryDraws=0;
    for(const x of state.exitFrames??[]){
      const a=active.find(a=>nativeCombatSlot(a)===x.slot)!;
      if(!a.nativeExit||a.side!=='enemy')throw new Error('Original phase10 numeric exit owner mismatch');
      exits.push({key:a.key,kind:a.nativeExit,position:x.to,done:x.done,gauge:a.gauge});
    }
    for(const d of state.delayFrames??[]){
      const a=active.find(a=>nativeCombatSlot(a)===d.slot)!;
      if(a.delayUpdates!==d.before)throw new Error('Original phase16 countdown owner mismatch');
      let gauge=a.gauge,flags=a.flags;
      if(!d.after){
        const q=completedReturns.get(d.slot);
        if(!q)throw new Error('Original phase16 return missing from ordered scan');
        gauge=q.gauge;
        const pose=state.actors.find(a=>a.slot===d.slot)!;
        flags=((flags&~ORIGINAL_NUMERIC_FLAGS)|(pose.flags&ORIGINAL_NUMERIC_FLAGS))>>>0;
        returns.push({slot:d.slot,tick:s.ticks+1,plan:q.plans[0]});
        if(q.path)throw new Error('Original 30D6F delay cannot allocate a path');
      }
      delays.push({key:a.key,before:d.before,after:d.after,gauge,flags});
    }
    if(delays.length!==countdowns.length)throw new Error('Original phase16 scan lost a delayed slot');
    // Validate committed geometry and numeric/GF agreement.
    for(const a of active){
      const d=delays.find(x=>x.key===a.key),x=exits.find(x=>x.key===a.key);
      const pose=state.actors.find(p=>p.slot===nativeCombatSlot(a))!;
      if(x?.done){
        if(pose.type!==3||pose.position!==x.position)throw new Error('Original phase10 terminal slot mismatch');
        continue;
      }
      rebindOriginalIdleActor(pose,{...a,...(d?{gauge:d.gauge,flags:d.flags,delayUpdates:d.after||undefined}:{}),
        ...(x?{positionOffset:x.position,nativeExit:x.kind,gauge:x.gauge}:{}),
        ...(postUpdates.has(a.key)?{hp:postUpdates.get(a.key)!.hp,flags:postUpdates.get(a.key)!.flags}: {})},nativeEffectLocks(s.statusEffects??[],a.key));
    }
    const effects=s.statusEffects??[];
    const projected=this.engine.projectNativeTickRoster(delays,exits,false);
    for(const a of projected.roster){
      const update=postUpdates.get(a.key);
      if(update){a.hp=update.hp;a.flags=update.flags;a.gauge=update.gauge;}
    }
    const poolBase=this.mapDraft!.state.world.entry(this.mapDraft!.state.entryId).entities.records.length;
    let nextImpactSlot=0;
    const sweepBefore=(limit:number,presentation:{frames:AnimationFrame[];sounds:AnimationSound[]}=step)=>{
      for(;nextImpactSlot<limit;nextImpactSlot++)bank.runtime.sweepImpact(state,nextImpactSlot,presentation.frames,presentation.sounds);
    };
    const effectCommit=!effects.length||projected.terminalDrain?undefined:planOriginalEffectTick(projected.roster,effects,
      new OriginalRandom(this.phase15Seed.stream,cursor),s.counters,s.ticks+1,key=>this.engine.nativeEffectBase(key),key=>{
        const a=projected.roster.find(a=>a.key===key),p=a&&state.actors.find(p=>p.slot===nativeCombatSlot(a));
        return p?{flags:p.flags,footprintWidth:p.frame.footprintWidth,direction:p.direction}:undefined;
      },r=>bank.runtime.advanceEffectGF(r),state.partyDirection,state.enemyDirection,(target,hit,action,e,rng,occupied,presentation)=>{
        const p=state.actors.find(a=>a.slot===nativeCombatSlot(target));
        if(!p)throw new Error('Original periodic hit pose not seeded');
        const sourceSlot=poolBase+e.poolSlot;
        bank.runtime.allocateImpact(state,originalImpactAnimation(action,hit),sourceSlot,p,poolBase,occupied,presentation.frames,presentation.sounds);
        const pose={...p,flags:((p.flags&~ORIGINAL_NUMERIC_FLAGS)|(target.flags&ORIGINAL_NUMERIC_FLAGS))>>>0};
        const q=applyOriginalHitReaction(pose,sourceSlot,action,hit,rng);
        Object.assign(p,q.actor);if(!q.actor.cursor)delete p.cursor;
        if(q.cancelDelay)delete target.delayUpdates;
        (state.hitPoseEvents??=[]).push(...q.events);
        if(hit.lethal)(state.videoFills??=[]).push({slot:p.slot,index:15,bytes:64000});
      },(slot,presentation)=>{sweepBefore(slot,presentation);nextImpactSlot=slot+1;});
    if(effectCommit){
      cursor=effectCommit.cursor;
      step.frames.push(...effectCommit.frames);step.sounds.push(...effectCommit.sounds);
    }
    sweepBefore(20);
    // Same 12203 global HP pass during main scans and action frames.
    // A terminal drain keeps ordinary selection disabled until the
    // remaining pending display words clear. No forced HP copy.
    const preDisplay=effectCommit?.roster??projected.roster;
    const profiles=preDisplay.filter(a=>a.active).map(a=>({slot:nativeCombatSlot(a),actor:a}));
    const hitNumberInputs=originalHitNumberInputs(state.actors,profiles,this.hitDisplayMode),
      hitBarInputs=originalHitBarInputs(state.actors,profiles,this.hitDisplayMode),statusIcons=originalStatusInputs(profiles);
    const displayRoster=preDisplay.map(a=>advanceOriginalHitDisplay(a,this.hitDisplayMode));
    if(effectCommit)effectCommit.roster=displayRoster;
    for(const a of displayRoster){
      const p=state.actors.find(p=>p.slot===nativeCombatSlot(a));if(!p)continue;
      if(effectCommit)p.targetLocks=nativeEffectLocks(effectCommit.effects,a.key);
      p.hp=a.hp;p.flags=((p.flags&~ORIGINAL_NUMERIC_FLAGS)|(a.flags&ORIGINAL_NUMERIC_FLAGS))>>>0;
    }
    if(bank.stanceEvents.length+stanceEvents.length>=100000)throw new Error('Original stance journal budget exceeded');
    if(bank.sounds.length+step.sounds.length>=100000)throw new Error('Original GF sound journal budget exceeded');
    if(bank.exitFrames.length+(state.exitFrames?.length??0)>=100000)throw new Error('Original exit frame budget exceeded');
    if(bank.impactEvents.length+(state.impactEvents?.length??0)>=100000)throw new Error('Original impact journal budget exceeded');
    if(bank.hitPoseEvents.length+(state.hitPoseEvents?.length??0)>=100000)throw new Error('Original hit pose journal budget exceeded');
    if(bank.videoFills.length+(state.videoFills?.length??0)>=100000)throw new Error('Original video fill journal budget exceeded');
    return {cursor,delays,exits,effectCommit,displayRoster,draft:this.worldRuntime!.withBattlePathPool(this.mapDraft!,state.pathPool!),
      bank:{...bank,actors:state.actors,tint:state.tint,mainClock:clock.after,stanceEvents:[...bank.stanceEvents,...stanceEvents],hitNumberInputs,hitBarInputs,statusIcons,idleUpdates:bank.idleUpdates+1,
      idleDraws:bank.idleDraws+step.frames.length,sounds:[...bank.sounds,...step.sounds],
      delayFrames:bank.delayFrames+delays.length,delayReturns:returns,
      exitFrames:[...bank.exitFrames,...(state.exitFrames??[])],exitEntryDraws:bank.exitEntryDraws+entryDraws,
      videoFills:[...bank.videoFills,...(state.videoFills??[])],hitPoseEvents:[...bank.hitPoseEvents,...(state.hitPoseEvents??[])],impacts:state.impacts??[],impactEvents:[...bank.impactEvents,...(state.impactEvents??[])],exitReturns}};
  }
  private requireNumericCompatibility(){
    if(this.nativeFrames)throw new Error('Original continuous GF clock requires native action route');
  }
  get battleEntryGeometry(){return this.entryGeometry?structuredClone(this.entryGeometry):undefined;}
  /** Victory 48 invokes 2FCB3; defeat 25 instead reloads map.
   * The geometric walk is isolated from persistent exploration. */
  mapEvacuationReturn(state:MapwWorldState):BattleEvacuationReturn|undefined{
    if(this.snapshot.outcome!==2)throw new Error('Original evacuation return requires victory');
    return this.entryGeometry?.evacuated.length?this.worldRuntime!.battleMapReturn(state,this.entryGeometry):undefined;
  }
  get mapActorSweeps(){return structuredClone(this.mapSweeps);}
  mapActorOverlays(){return this.mapDraft?this.worldRuntime!.battleMapOverlays(this.mapDraft):[];}
  mapActorGlobals(){
    const g=this.mapDraft?.state.globals;
    return g?{flags:g.flags.slice(),variables:g.variables.slice()}:undefined;
  }
  attack(target:string){this.requireNumericCompatibility();return this.engine.attackParty(target);}
  enemy(){this.requireNumericCompatibility();return this.engine.actEnemy(this.items);}
  item(id:number,target:string){this.requireNumericCompatibility();return this.engine.useSharedStock(this.items,id,target,false);}
  skill(id:number,target:string){this.requireNumericCompatibility();return this.engine.useSharedStock(this.items,id,target,true);}
  /** Explicit formal phase15 route. The original action body, actual
   * numeric owner and staged map callbacks run before the existing
   * stock commit; never call item()/skill() again on success.
   * Until full native timing is installed the ordinary methods
   * remain a separately named compatibility path. No fallback. */
  get lastPhase15Action(){return this.lastNativeAction?{...this.lastNativeAction}:undefined;}
  phase15StockChoices(includePhase11=false){
    if(!this.worldRuntime||!this.chapters||!this.phase15Seed.partyGF||!this.mapDraft)return [];
    return this.engine.phase15StockChoices(this.items,includePhase11);
  }
  private phase15Transaction(includePhase11=false,includePhysical=false,stream=false){
    this.requireActionBoundary();
    const seed=this.phase15Seed;
    if(!this.worldRuntime||!this.chapters||!seed.partyGF||!this.mapDraft)
      throw new Error('Original phase15 formal resource owner unavailable');
    const source=this.snapshot;
    let draft=this.mapDraft;
    const summaries:BattleMapSweepSummary[]=[],visuals:OriginalBattleVisualFrame[]=[];
    let fillCursor=0,visualCount=0;
    const script={...structuredClone(this.phase15Script),inventory:source.inventory!.map(x=>({...x})),
      flags:draft.state.globals.flags.slice(),variables:draft.state.globals.variables.slice()};
    const geometry=this.worldRuntime.battleActionContext(draft.state,this.encounter,seed.partyGF,this.entryGeometry?.camera);
    const entry=seed.world.world.entry(seed.world.entryId);
    const bank=this.nativeFrames;
    let rowPhase=bank?.rowPhase,rowViewPhase=bank?.rowViewPhase;
    let delayed:BattleActionActor|undefined,retreated:ReturnType<ChnaBattleSession['stageNativeReturn']>|undefined;
    const context:Phase15StockContext={...geometry,
      ...(bank?{runtime:bank.runtime,continuousFrames:true,nativeHitDisplay:this.hitDisplayMode,tint:bank.tint,soundBudget:99999-bank.sounds.length,videoFillBudget:99999-bank.videoFills.length,hitPoseBudget:99999-bank.hitPoseEvents.length,impactBudget:99999-bank.impactEvents.length,impacts:bank.impacts,
        prepareDelay:a=>{
          const prior=bank.actors.find(p=>p.slot===nativeCombatSlot(a));
          if(!prior)throw new Error('Original continuous delay slot missing');
          delayed=bank.runtime.beginDelay(rebindOriginalIdleActor(prior,a,nativeEffectLocks(source.statusEffects??[],a.key)));
        },prepareRetreat:(a,cursor)=>{
          const actors=[...source.party,...source.enemies].filter(x=>x.active&&x.entityType!==3).map(x=>{
            const prior=bank.actors.find(p=>p.slot===nativeCombatSlot(x));
            if(!prior)throw new Error('Original exit slot missing');
            return rebindOriginalIdleActor(prior,x,nativeEffectLocks(source.statusEffects??[],x.key));
          });
          const q=this.stageNativeReturn(this.nativeScanState(actors,draft.state.pathPool??{},bank.tint),
            nativeCombatSlot(a),0,cursor,true);
          if(!q.path||bank.sounds.length+q.sounds.length>=100000||bank.videoFills.length+(q.state.videoFills?.length??0)>=100000)
            throw new Error('Original exit entry failed to stage');
          retreated=q;draft=this.worldRuntime!.withBattlePathPool(draft,q.state.pathPool!);
          return {plan:q.path,nextCursor:q.cursor};
        },seed:a=>{
        const prior=bank.actors.find(p=>p.slot===nativeCombatSlot(a));
        if(!prior)throw new Error('Original continuous GF slot missing');
        return rebindOriginalIdleActor(prior,a,nativeEffectLocks(source.statusEffects??[],a.key));
      }}:{}),chapters:this.chapters,sceneId:entry.id,sceneChapter:entry.headerByte14,
      activeChapter:seed.world.activeChapter,script,randomStream:seed.stream,includePhase11:includePhase11||!!bank,includePhysical:includePhysical||!!bank,
      partyDirection:this.encounter.partyDirection,enemyDirection:this.encounter.enemyDirection,
      partyAnchor:this.encounter.rawHeader[4],enemyAnchor:this.encounter.rawHeader[5],
      ...(bank&&(this.captureVisuals||this.rowRaster||stream)?{captureView:(state:BattleActionState,sounds:readonly AnimationSound[],globalFrame:boolean)=>{
        if(++visualCount>4097)throw new Error('Original visual callback budget exceeded');
        const view=this.visualFrame(state,draft,fillCursor,sounds);
        if(this.rowRaster&&rowPhase!==undefined){
          if(globalFrame){rowViewPhase=rowPhase;rowPhase=advanceBattleRowPhase(view,this.rowRaster,rowPhase);}
          view.rowPhase=rowViewPhase;
        }
        if(this.captureVisuals||stream)visuals.push(view);fillCursor=state.videoFills?.length??0;
      }}:{}),
      mapFrame:cursor=>{
        if(this.mapSweeps.length+summaries.length>=100000)throw new Error('Original battle MAPW journal budget exceeded');
        const before=draft.state.globals,q=this.worldRuntime!.battleMapSweep(draft,cursor);
        if(JSON.stringify(q.draft.state.globals.flags)!==JSON.stringify(before.flags)||
           JSON.stringify(q.draft.state.globals.variables)!==JSON.stringify(before.variables))
          throw new Error('Original phase15 simultaneous MAPW/CHNA register writes not migrated');
        draft=q.draft;summaries.push({...q.summary,clock:'action'});return draft.state.randomCursor!;
      }};
    const commit=(action:BattleAction)=>{
    const result=action.phase15;
    if(!result){
      if(bank&&action.nativeRetreat){
        if(!retreated)throw new Error('Original phase10 entry not staged');
        this.mapDraft={...draft,state:{...draft.state,randomCursor:this.snapshot.rngCursor}};
        this.nativeFrames={...bank,actors:retreated.state.actors,tint:retreated.state.tint,
          exitEntryDraws:bank.exitEntryDraws+retreated.frames.length,sounds:[...bank.sounds,...retreated.sounds],
          videoFills:[...bank.videoFills,...(retreated.state.videoFills??[])],
          hitPoseEvents:[...bank.hitPoseEvents,...(retreated.state.hitPoseEvents??[])],
          exitReturns:[...bank.exitReturns,...retreated.plans.map(plan=>({slot:nativeCombatSlot(source.enemies.find(a=>a.key===action.source)!),
            tick:source.ticks,plan}))]};
      }
      if(bank&&action.withdrawal?.kind==='delay'){
        if(!delayed)throw new Error('Original phase16 entry not staged');
        this.nativeFrames={...bank,actors:bank.actors.map(a=>a.slot===delayed!.slot?delayed!:a)};
      }
      return;
    }

    this.phase15Script=structuredClone(result.script);
    this.mapDraft={...draft,state:{...draft.state,randomCursor:this.snapshot.rngCursor,
      globals:{...draft.state.globals,flags:result.script.flags.slice(),variables:result.script.variables.slice()},
      ...(result.state.palette?{chnaPalette:structuredClone(result.state.palette)}:{})}};
    this.mapSweeps.push(...summaries);
    if(bank)this.nativeFrames={...bank,rowPhase,rowViewPhase,actors:structuredClone(result.state.actors),tint:structuredClone(result.state.tint),
      hitNumberInputs:structuredClone(result.state.hitNumberInputs??[]),hitBarInputs:structuredClone(result.state.hitBarInputs??[]),
      statusIcons:originalStatusInputs(result.state.numeric?.profiles??[]),
      actionUpdates:bank.actionUpdates+(result.state.frameUpdates??0),actionDraws:bank.actionDraws+result.frames.length,
      sounds:[...bank.sounds,...result.sounds],videoFills:[...bank.videoFills,...(result.state.videoFills??[])],hitPoseEvents:[...bank.hitPoseEvents,...(result.state.hitPoseEvents??[])],impacts:structuredClone(result.state.impacts??[]),impactEvents:[...bank.impactEvents,...(result.state.impactEvents??[])]};
    this.actionViews=stream?[]:visuals;
    this.lastNativeAction={actionId:result.actionId,callbacks:result.callbacks,frames:result.frames.length,hits:result.state.numeric!.hits.length};
    };
    return {context,commit,takeViews:()=>visuals.splice(0)};
  }
  /** Begin a single native action without resolving its body or
   * committing HP/MP/RNG. The same original owners are retained
   * across host frames. No competing action or idle tick may
   * enter this isolated transaction before its terminal return. */
  beginNativeAction(intent:NativeBattleIntent){
    this.requireActionBoundary();
    if(!this.nativeFrames)throw new Error('Original resumable action requires native battle clock');
    const s=this.snapshot;
    if(s.pending||s.outcome||s.blocked||(intent.kind==='enemy'?(!intent.whilePartySelecting&&s.ready.party)||!s.ready.enemy:!s.ready.party))
      throw new Error('Original resumable action requires a ready actor');
    const q=this.phase15Transaction(true,true,true),engine=this.engine,items=this.items,input=structuredClone(intent);
    function* run():Generator<OriginalActionBoundary,EnemyTurn,void>{
      const turn:EnemyTurn=input.kind==='enemy'?yield* engine.actEnemySteps(items,q.context,!!input.whilePartySelecting):
        {kind:'action',action:input.kind==='attack'?yield* engine.attackPartySteps(input.target,q.context):
          yield* engine.useSharedStockSteps(items,input.id,input.target,input.skill,q.context)};
      if(turn.kind==='action')q.commit(turn.action);
      return turn;
    }
    this.actionViews=[];
    this.actionContinuation={steps:run(),takeViews:q.takeViews};
  }
  /** One real phase or CHNA continuation. Views are delivered
   * once as they become available; they do not replay simulation.
   * A failing/cancelled staged body has no numeric or MAPW commit. */
  stepNativeAction():NativeBattleProgress{
    const p=this.actionContinuation;
    if(!p)throw new Error('No original battle action continuation');
    try{
      const q=p.steps.next(),views=p.takeViews();
      if(q.done){
        this.actionContinuation=undefined;
        return {kind:'finished',turn:q.value,views:q.value.kind==='action'?views:[]};
      }
      return {kind:'running',boundary:q.value,views};
    }catch(error){this.actionContinuation=undefined;throw error;}
  }
  /** Explicit discard of an uncommitted continuation. Audio and
   * images already delivered to the host cannot be undone. */
  cancelNativeAction(){
    const p=this.actionContinuation;this.actionContinuation=undefined;
    p?.steps.return(undefined as never);
  }
  /** Host confirmation of the original phase17 choice. */
  chooseStance(stance:OriginalStance){
    this.requireActionBoundary();
    const bank=this.nativeFrames;
    if(!bank)throw new Error('Original stance requires native battle clock');
    let staged:BattleActionActor|undefined;
    const action=this.engine.chooseNativeStance(stance,source=>{
      const prior=bank.actors.find(p=>p.slot===nativeCombatSlot(source));
      if(!prior)throw new Error('Original stance slot not bound');
      const q=chooseOriginalStance(source,rebindOriginalIdleActor(prior,source,nativeEffectLocks(this.snapshot.statusEffects??[],source.key)),stance);
      bank.runtime.validateIdleVariant(q.pose);
      staged=q.pose;return q.actor;
    });
    this.nativeFrames={...bank,actors:bank.actors.map(a=>a.slot===staged!.slot?staged!:a)};
    this.actionViews=[];
    return action;
  }
  scriptedStock(id:number,target:string,skill:boolean,includePhase11=false){
    const q=this.phase15Transaction(includePhase11),action=this.engine.useSharedStock(this.items,id,target,skill,q.context);
    q.commit(action);return action;
  }
  /** Explicit native AI route: the actual selected phase15 action
   * uses the shared script owner. Other phases keep the existing
   * ordinary path until their native entry handlers are installed. */
  scriptedAttack(target:string){
    const q=this.phase15Transaction(true,true),action=this.engine.attackParty(target,q.context);
    q.commit(action);return action;
  }
  scriptedEnemy(includePhase11=false,includePhysical=false):EnemyTurn{
    const q=this.phase15Transaction(includePhase11,includePhysical),turn=this.engine.actEnemy(this.items,q.context);
    if(turn.kind==='action')q.commit(turn.action);
    return turn;
  }
  get phase15Available(){return !!(this.worldRuntime&&this.chapters&&this.phase15Seed.partyGF&&this.mapDraft);}

  complete(){
    this.requireActionBoundary();const pending=this.snapshot.pending;
    const result=this.engine.complete();
    const owner=this.commandMenu?.owner??this.commandChoice?.owner;
    if(result||owner&&pending?.source===owner)this.closeCommandMenu();
    else this.reconcileCommandOwner();
    return result;
  }
  result(){this.requireActionBoundary();return this.engine.settlement();}
  /** @1F9B1 / @20F5A use original live lookup after inverse
   * battle slot swaps. Preserve explicit GF requests separately from
   * the battle-entry world. No DOS combat animation is claimed. */
  presentation(op:0x1c|0x56,args:number[],currentSlot:number,decode:(slot:number,direction:number,animation?:number,previous?:BattleMapActorFrame,evacuated?:EvacuatedActor)=>BattleMapActorFrame){
    this.requireActionBoundary();
    // Only 1C gives FFFF the current-map-slot meaning; 56 goes
    // through ordinary ID lookup. Never select a later duplicate.
    if(op===0x1c&&args.length!==2||op===0x56&&args.length!==1)
      throw new Error('Invalid original battle GF operands');
    const id=args[0],slot=op===0x1c&&id===65535?currentSlot:this.slotIds.findIndex(x=>x===id);
    if(slot<0||slot>=this.slotIds.length||!this.slotIds[slot])return undefined;
    const actual=this.slotIds[slot];
    if(this.mapDraft?.slots.includes(slot)){
      // Result-phase CHNA presentation mutates the existing MAPW
      // draft; never insert a second overlay for this slot.
      const q=this.worldRuntime!.battleMapPresentation(this.mapDraft,slot,op===0x1c?args[1]:undefined);
      const advances=op===0x1c?0:(this.explicitAnimations.get(slot)?.advances??0)+1;
      this.mapDraft=q.draft;
      this.explicitAnimations.set(slot,{animation:q.frame.record.field16,advances});
      return {id:actual,animation:q.frame.record.field16,advances,mapFrame:{...q.frame,advances}};
    }
    if(!this.combatSlots.has(slot)){
      const frame=decode(slot,this.encounter.enemyDirection,op===0x1c?args[1]:undefined,this.mapFrames.get(slot),this.entryGeometry?.evacuated.find(a=>a.slot===slot));
      this.mapFrames.set(slot,frame);
      return {id:actual,animation:frame.record.field16,advances:frame.advances,mapFrame:structuredClone(frame)};
    }
    if(op===0x1c){
      if(!Number.isInteger(args[1])||args[1]<1||args[1]>65535)throw new Error('Invalid original GF word');
      this.explicitAnimations.set(slot,{animation:args[1],advances:0});
    }else{
      const a=this.explicitAnimations.get(slot);
      if(!a)throw new Error('Original battle GF cursor not explicitly initialized');
      a.advances++;
    }
    return {id:actual,...this.explicitAnimations.get(slot)!};
  }
  mapPresentationRestores(){return [...this.mapFrames.values()].map(f=>structuredClone(f));}
  /** Five inverse-swapped numeric slots retained by 34587. For
   * ordinary status, defeat bit4 means HP0, NOT an implicit revival.
   * Original 341D4 awards XP only to survivors; 34884/24CAB
   * normalize words and recalculate equipment on all five slots. */
  private postParty(settlement:BattleSettlement):ChnaPartyState{
    const p=structuredClone(this.originalParty),snap=this.snapshot,r=settlement.reward;
    let surviving=0;
    for(let i=0;i<5;i++){
      const s=p.slots[i],q=settlement.party[i],a=snap.party.find(x=>x.sourceSlot===i),active=i<p.count||i===4;
      if(!a||q.sourceSlot!==i||a.active!==active||a.maxHp!==s.maxHp||a.maxMp!==s.maxMp||
        (active&&(a.entityId!==s.id||a.mp===undefined||a.entityType===3||a.flags&0x200000))||
        q.eligible!==alive(a)||!active&&q.eligible)
        throw new Error('Original postbattle slot identity/status mismatch');
      if(active){
        if(!q.eligible&&(!(a.flags&4)||q.hp!==0))throw new Error('Original nonordinary defeated slot');
        s.hp=q.hp;s.mp=a.mp!;
        if(q.eligible){
          surviving++;
          const g=q.growth;
          if(!r||!g?.complete||g.levelBefore!==s.level||g.experienceBefore!==s.experience)
            throw new Error('Original growth row unavailable');
          s.experience=g.experienceAfter&65535;s.level=g.levelAfter;
          if(g.levelAfter>g.levelBefore){
            s.maxHp+=g.hpIncrease;s.maxMp+=g.mpIncrease;s.hp=s.maxHp;s.mp=s.maxMp;
            s.base=[s.base[0]+g.attackIncrease,s.base[1]+g.defenseIncrease,s.base[2]+g.rateIncrease];
            for(const skill of g.learning)s.skills=insertSkillSlot(s.skills,skill.itemId);
          }
        }
      }
      // All five slots undergo the original low-word cleanup/recalculate.
      s.level&=65535;s.experience&=65535;
      const calc=calculateEquipment(this.items,s.base as StatTriplet,s.equipment.slice(0,4));
      s.calculated=calc.stats;s.actionId=calc.actionId;s.effectMask=calc.effectMask;
    }
    if(settlement.outcome===1?(surviving!==0||!!r):(!r||surviving!==r.survivors||!surviving))
      throw new Error('Original outcome survivor count mismatch');
    if(r)p.creativePoints=(p.creativePoints+r.creativePoints)>>>0;
    validateChnaParty(p);return p;
  }
  /** @33F74, @341D4..34448 and 34884..348F1.
   * Mixed ordinary survivors preserve defeated HP0 and omit their
   * XP reward. Explicitly reject withdrawal/special enemy cleanup. */
  victoryPlan():OrdinaryVictoryPlan{
    const settlement=this.result();
    if(settlement.outcome!==2||!settlement.reward||
       settlement.enemyReset.some(e=>!e.type3OnVictory))
      throw new Error('Original ordinary victory result required');
    const p=this.postParty(settlement),f=this.encounter.partyPositions;
    return {sceneId:settlement.sceneId,encounterId:settlement.encounterId,party:p,settlement,
      positions:[f[0],f[1],f[3],f[4],f[2]],direction:this.encounter.partyDirection,capturedControl:this.capturedControl};
  }
  /** @33C61..33C90, @33D2E, @33CD9..33CEF, @1FF68.
   * Numeric formation is the bounded combat geometry, not a DOS
   * animation trace. The path is replayed with battle collision off,
   * clean scratch and original paired byte/release order.
   * 589DC all five anchors are the ORC retreat word; separate lead
   * instead uses its post-path slot4 position and direction. */
  defeatPlan(grid:TileGrid):OrdinaryDefeatPlan{
    const settlement=this.result();
    if(settlement.outcome!==1||settlement.reward||settlement.enemyReset.some(e=>e.type3OnVictory))
      throw new Error('Original ordinary defeat result required');
    const p=this.postParty(settlement),anchor=this.encounter.rawHeader[4],
      geometry=this.snapshot.party.slice().sort((a,b)=>a.sourceSlot!-b.sourceSlot!).map(a=>({
        sourceSlot:a.sourceSlot!,entityId:a.entityId,entityType:a.entityType,flags:a.flags,
        positionOffset:a.positionOffset,direction:this.encounter.partyDirection}));
    if(geometry.some((a,i)=>a.sourceSlot!==i))throw new Error('Original inverse retreat slots mismatch');
    const replay=replayOriginalBattleRetreat(grid,geometry,anchor),actors=replay.actors;
    const lead=actors.find(a=>a.sourceSlot===4);
    if(!lead||actors.length!==p.count+1)throw new Error('Original retreat party geometry mismatch');
    const positions=Array<number>(5).fill(anchor);positions[4]=lead.target;
    const followerDirections=Array<number>(4).fill(this.encounter.partyDirection);
    for(const a of actors)if(a.sourceSlot<4)followerDirections[a.sourceSlot]=a.direction;
    return {sceneId:settlement.sceneId,encounterId:settlement.encounterId,party:p,settlement,positions,
      direction:lead.direction,followerDirections,capturedControl:this.capturedControl,
      retreat:{anchor,sweeps:replay.sweeps,actors}};
  }
}
