import {supportsStatusClearHit,supportsPhysicalStatusHit} from './BattleStatus.js';
import {resolveStockHitSequence} from './StockHitSequence.js';
import {assertBattleEffectCapacity,planBattleEffectAllocation,type BattleStatusEffect,type BattleStatusEvent} from './BattleEffectPool.js';
import {prepareOriginalStockAction,originalStockSourceIds,originalStockGroupAnchor} from './OriginalStockPreparation.js';
import {originalStockConfirmReason,originalStockTargetEligible,type StockMenuEntry} from './OriginalStockMenu.js';
import {acquireOriginalTurns,cycleOriginalParty,initialOriginalTurnSelection,releaseOriginalTurn,NO_ORIGINAL_TURN,type OriginalTurnRow,type OriginalTurnSelection} from './OriginalTurnSelection.js';
import {ORIGINAL_STANCE_MASK,type OriginalStance} from './OriginalStance.js';
import {originalHitDisplayPending,type OriginalHitDisplayMode} from './OriginalHitDisplay.js';
import type {NativeEffectTickCommit} from './OriginalEffectClock.js';
import {iterateOriginalStock,drainOriginalAction,type OriginalActionBoundary,type OriginalStockResult,type Phase15EffectCommit,type Phase15StockContext,type Phase15StockExecution} from './Phase15Stock.js';
import {isReviewedFieldEncounter} from './FieldEncounterScope.js';
import {projectWithdrawal,type RetreatPlan,type WithdrawalTransition} from './EnemyWithdrawal.js';
import {exchangeInventory,validateInventory,type ItemStack} from '../item/InventoryExchange.js';
import {projectBattleSettlement,type BattleRewardPolicy,type BattleReplayCommand} from './BattleSettlement.js';
import {planEnemyAction,unpackEnemyStocks,consumeEnemyStock,type EnemyDecision,type EnemyStock} from './EnemyAI.js';
import type {ItemCatalog} from '../item/ItemCatalog.js';
import type {BattleCatalog,EncounterDefinition,ActionDefinition} from './BattleCatalog.js';
import {matchEncounter} from './BattleCatalog.js';
import {advanceGauge,initialGauge} from './BattleMath.js';
import {newHitActor,resolvePhysicalHit,resolveStockHit,supportsScriptedPhysicalAttack,supportsStockHit,supportsRevivalHit,supportsMpRecoveryHit,settleHit,type HitActor,type HitCounters,type HitResult} from './PhysicalHit.js';
import {OriginalRandom,type RandomDraw} from './OriginalRandom.js';
import type {SceneEntry} from '../scene/SceneCatalog.js';
import type {DosSave} from '../save/DosSave.js';

export const READY_GAUGE=999;
export interface RuntimeActor extends HitActor{
  key:string;side:'party'|'enemy';slot:number;sourceSlot?:number;
  entityId:number;entityType:number;gaugeRate:number;gaugeCap:number;
  active:boolean;positionOffset:number;sceneEntityIndex?:number;stocks?:EnemyStock[];
  mp?:number;maxMp?:number;skills?:number[];formationBack?:true;withdrawn?:true;rewardMoney?:number;withdrawalRate?:number;delayUpdates?:number;
  nativeExit?:'retreat';
}
/** Original 20 type7 slots. The remaining count belongs to the
 * effect actor, not the target. Continuous mode carries the native
 * phase/GF/lock projection in the same allocation record; the
 * compatibility mode retains the earlier collapsed countdown. */
export type RuntimeStatusEffect=BattleStatusEffect<string>;
export type StatusEvent=BattleStatusEvent<string>;
export interface InitializationDraw{
  key:string;entityId:number;gauge:number;draw?:RandomDraw;
}
export interface ReadyState{party?:string;enemy?:string}
export interface NativeDelayUpdate{
 key:string;before:number;after:number;gauge:number;flags:number;
}
export interface NativeExitUpdate{
 key:string;kind:'retreat';position:number;done:boolean;gauge:number;
}
export interface SharedTickProjection{
 cursor:number;delays:NativeDelayUpdate[];exits?:NativeExitUpdate[];effectCommit?:NativeEffectTickCommit;displayRoster?:RuntimeActor[];
}
export interface BattleAction{
  source:string;target:string;targetDraw?:RandomDraw;result:HitResult;
  withdrawal?:WithdrawalTransition;
  stance?:OriginalStance;
  nativeRetreat?:true;
  areaHits?:{target:string;result:HitResult}[];
  sharedSkillUse?:{skillId:number;name:string;actionId:number;mpBefore:number;mpAfter:number};
  partySkillUse?:{skillId:8|9|10|11;name:string;actionId:number;mpBefore:number;mpAfter:number};
  partyItemUse?:{itemId:number;name:string;actionId:number;before:number;after:number};
  phase15?:Phase15StockExecution;
  decision?:EnemyDecision;stockUse?:{itemId:number;name:string;actionId:number;before:number;after:number};
}
export interface BlockedEnemyTurn{actor:string;decision:EnemyDecision;reason:string}
export type EnemyTurn={kind:'action';action:BattleAction}|{kind:'blocked';blocked:BlockedEnemyTurn};
export type OutcomeCode=0|1|2;
/** Historical name; native battle eligibility is not a test of
 * positive HP. After 34898 a zero-HP member may be unflagged.
 * 3040D/303BF/304DF all test type and status bits. */
export const alive=(a:RuntimeActor)=>a.active&&a.entityType!==3&&!a.nativeExit&&!(a.flags&0x200004);
export const ready=(a:RuntimeActor)=>alive(a)&&!a.delayUpdates&&a.gauge>=READY_GAUGE;
/** @3040D followed by @303BF. Status/type predicates are kept separately
 * from the lab's active/HP guard; no story commit is implied. */
export function checkOutcome(party:readonly RuntimeActor[],enemies:readonly RuntimeActor[]):OutcomeCode{
  const remaining=(a:RuntimeActor)=>a.entityType!==3&&!a.nativeExit&&!(a.flags&0x200004);
  let outcome:OutcomeCode=party.some(remaining)?0:1;
  if(!enemies.some(remaining))outcome=2;
  return outcome;
}
/** @30417..3045E: the five physical party rows are scanned in order.
 * Defeat bit4 zeroes the actual HP register; a remaining row returns
 * early. Keep this side effect separate from the pure outcome probe.
 * The continuous result owner calls it only at a settled full defeat. */
export function applyOriginalPartyDefeatScan(party:readonly RuntimeActor[]){
  for(const a of party){
    if(a.flags&4){a.hp=0;continue;}
    if(a.entityType!==3&&!a.nativeExit&&!(a.flags&0x200000))return;
  }
}
/** @1FB3A..1FB4C reads the result word, skips its script call iff
 * byte_5898B==2. This only predicts the route, not DOS cleanup. */
export function outcomeRoute(code:1|2,returnScript:number){
  return code===2?{kind:'continue' as const}:{kind:'call' as const,scriptId:returnScript};
}
function initGauge(rng:OriginalRandom,cap:number,entityId:number){
  if(entityId===0x182)return {gauge:0};
  const draw=rng.draw(cap>>>1);
  return {gauge:initialGauge(cap,draw.remainder,entityId),draw};
}
/** Partial pre-battle projection of the five SM slots. @2FFC3 copies
 * the lead ID into slot4 and sets its type=0. @2F449 copies attributes,
 * @2F4D6 initializes *all five* gauges before swaps (2,4),(3,4).
 * No unconfirmed parallel arrays are synthesized as DOS memory.
 */
export type BattlePartyInput={
  party:Pick<DosSave['party'][number],'id'>[];
  followers:Pick<DosSave['followers'][number],'entityId'>[];
  entities:Pick<DosSave['entities'][number],'id'|'type'>[];
  combatProfiles:(DosSave['combatProfiles'][number]&{statusGuard?:number})[];equipmentSlots:DosSave['equipmentSlots'];rngCursor:number;
  inventory?:ItemStack[];
  skillSlots?:number[][];
};
export function projectSavedParty(save:BattlePartyInput,rng:OriginalRandom,encounter:EncounterDefinition,sharedRules=false){
  if(save.party.length!==1||save.party[0].id===0||save.entities.length<5||
    save.combatProfiles.length!==5||save.equipmentSlots.length!==5)
    throw new Error('Only one saved controllable lead and five original slots are supported');
  const actors:RuntimeActor[]=[],initialization:InitializationDraw[]=[];
  for(let slot=0;slot<5;slot++){
    const p=save.combatProfiles[slot],eq=save.equipmentSlots[slot],e=save.entities[slot];
    const entityId=slot===4?save.party[0].id:e.id,entityType=slot===4?0:e.type;
    const active=entityType!==3;
    if(p.gaugeCap!==READY_GAUGE)throw new Error('Special saved gauge cap not migrated');
    if(active&&(!entityId||p.runtimeFlags||p.persistentFlags||!sharedRules&&p.hp===0))throw new Error('Special saved party status not migrated');
    const g=initGauge(rng,p.gaugeCap,entityId);
    const actor=newHitActor({name:slot===4?`主角 ID ${entityId}`:active?`随行槽 ${slot} · ID ${entityId}`:`空槽 ${slot}`,
      hp:p.hp,maxHp:p.maxHp,attack:eq.calculated[0],defense:eq.calculated[1],actionId:eq.actionId,
      actionParameter:p.actionParameter,effectMask:eq.effectMask,evadeWord:p.evadeWord,gauge:g.gauge,...(sharedRules&&p.statusGuard?{statusGuard:p.statusGuard}:{})});
    const key=`P${slot}`;
    actors.push({...actor,key,side:'party',slot,sourceSlot:slot,entityId,entityType,active,
      flags:active?actor.flags:0,effectMarker:p.effectMarker,gaugeRate:eq.calculated[2],gaugeCap:p.gaugeCap,positionOffset:0});
    if(save.skillSlots){
      if(save.skillSlots.length!==5||!Array.isArray(save.skillSlots[slot])||save.skillSlots[slot].length>64||
         save.skillSlots[slot].some(id=>!Number.isSafeInteger(id)||id<0||id>65534)||
         p.mp===undefined||p.maxMp===undefined||!Number.isSafeInteger(p.mp)||!Number.isSafeInteger(p.maxMp)||p.mp<0||p.mp>p.maxMp||p.maxMp>65535)
        throw new Error('Invalid original MP/skill seed');
      Object.assign(actors[slot],{mp:p.mp,maxMp:p.maxMp,skills:save.skillSlots[slot].slice()});
    }
    initialization.push({key,entityId,...g});
  }
  [actors[2],actors[4]]=[actors[4],actors[2]];
  [actors[3],actors[4]]=[actors[4],actors[3]];
  return {actors:actors.map((actor,slot)=>({...actor,slot,key:`P${slot}`,positionOffset:encounter.partyPositions[slot]})),initialization};
}

/** Scene-bound, multi-actor ordinary-action laboratory.
 * Real enemy bindings and a saved roster projection; no world mutations.
 * Legacy forced normal attack and original decision subset are separate paths.
 * User-controlled timing collapses the animation callbacks to one
 * complete() step. Unmigrated flags/targets are rejected before setup.
 */
export class BattleRuntime{
  private readonly ordinaryContact:boolean;
  private readonly sharedOrdinary:boolean;
  private party:RuntimeActor[];
  private inventory?:ItemStack[];
  private enemies:RuntimeActor[];
  private rng:OriginalRandom;
  private counters:HitCounters={evadeCounter:0,criticalCounter:0,suppressRandom:false};
  private partyCursor=0;
  private fallbackCursor=0; // experiment seed; original 5900E initial state not established.
  private pending?:BattleAction;
  private blocked?:BlockedEnemyTurn;
  private elapsed=0;
  private count=0;
  private readonly baseRates=new Map<string,number>();
  private readonly baseAttacks=new Map<string,number>();
  private readonly baseEvades=new Map<string,number>();
  private statusEffects:RuntimeStatusEffect[]=[];
  private statusEvents:StatusEvent[]=[];
  private replayCommands:BattleReplayCommand[]=[];
  private replayable=true;
  private code:OutcomeCode=0;
  private nativeHpDisplay?:OriginalHitDisplayMode;
  private nativeCanAct?:(a:RuntimeActor)=>boolean;
  private nativeSelection?:OriginalTurnSelection;
  readonly initialization:InitializationDraw[];
  readonly sceneId:number;
  readonly encounterId:number;
  readonly initialCursor:number;
  private readonly followers:number;
  constructor(private readonly catalog:BattleCatalog,encounter:EncounterDefinition,scene:SceneEntry,
    save:BattlePartyInput,stream:Uint8Array,cursor=save.rngCursor,private readonly retreatPlan?:(actor:RuntimeActor)=>RetreatPlan,
    mode:'legacy'|'shared-ordinary'='legacy',private readonly beforeSharedTick?:(cursor:number)=>number|SharedTickProjection,
     private readonly afterSharedTick?:()=>boolean){
    // Shared mode is selected by the generic CHNA session, then
    // constrained by original record/action/status shapes, not IDs.
    this.sharedOrdinary=mode==='shared-ordinary';
    if(beforeSharedTick&&!this.sharedOrdinary)throw new Error('Original battle MAPW callback requires shared mode');
    this.ordinaryContact=this.sharedOrdinary||isReviewedFieldEncounter(scene.id,encounter,scene.headerOffset);
    if(save.inventory!==undefined){
      if(!(scene.id===202&&encounter.id===2||(scene.id===222&&encounter.id===4||this.ordinaryContact)&&save.skillSlots))throw new Error('Carried items require an approved battle scope');
      validateInventory(save.inventory);this.inventory=save.inventory.map(x=>({...x}));
    }
    if(save.skillSlots&&!this.ordinaryContact&&(scene.id!==222||encounter.id!==4))throw new Error('Learned skill actions require original duel scope');
    this.sceneId=scene.id;this.encounterId=encounter.id;this.initialCursor=cursor;this.followers=save.followers.length;
    const matches=matchEncounter(encounter,scene);
    if(!matches.length||matches.some(m=>m.index<5)||new Set(matches.map(m=>m.index)).size!==matches.length)
      throw new Error('Encounter requires distinct existing scene enemies');
    if(this.sharedOrdinary&&matches.some(m=>![0,0x01000000].includes(m.binding.flags)))
      throw new Error('Original special battle binding flags not migrated');
    // 2F823..2F833 sets defeat bit2 after the enemy reaches its
    // formation anchor. This runtime starts at projected arrival,
    // not the preceding path walk. Preserve the ORC HP/gauge columns.
    // Bit12 is a separate result-phase visibility policy (30EED).
    if(matches.some(m=>m.binding.flags!==0)&&!this.ordinaryContact)throw new Error('Special encounter status flags not migrated');
    this.rng=new OriginalRandom(stream,cursor);
    const projected=projectSavedParty(save,this.rng,encounter,this.sharedOrdinary);
    this.party=projected.actors;this.initialization=projected.initialization;
    this.enemies=matches.map(({binding,index},slot)=>{
      const d=binding.definition,g=initGauge(this.rng,READY_GAUGE,binding.entityId),key=`E${slot}`;
      this.initialization.push({key,entityId:binding.entityId,...g});
      return {...newHitActor({name:d.name,hp:d.hp,maxHp:d.maxHp,attack:d.attack,defense:d.defense,
        actionId:d.normalAction,actionParameter:d.actionParameter,effectMask:d.effectMask,
        evadeWord:d.rawDwords[0],gauge:g.gauge}),key,side:'enemy' as const,slot,
        entityId:binding.entityId,entityType:0,active:true,sceneEntityIndex:index,
        gaugeRate:d.gaugeRate,gaugeCap:READY_GAUGE,positionOffset:binding.targetOffset,effectMarker:d.field36,...(d.field38&0x8000?{statusGuard:d.field38&0x8000}:{}),stocks:unpackEnemyStocks(d.rawDwords),...(binding.flags===0x01000000?{formationBack:true as const}:{}),
        ...(this.sharedOrdinary&&(d.field38&0x2000)?{flags:0x80000004}:{})};
    });
    for(const actor of [...this.party,...this.enemies].filter(a=>a.active)){
      this.baseRates.set(actor.key,actor.gaugeRate);this.baseAttacks.set(actor.key,actor.attack);this.baseEvades.set(actor.key,actor.evadeWord);
      if((!actor.hp&&(!this.sharedOrdinary||actor.side==='enemy'))||(this.catalog.action(actor.actionId).flags!==0x84000000&&!(this.sharedOrdinary&&(supportsPhysicalStatusHit(this.catalog.action(actor.actionId))||actor.side==='enemy'&&supportsScriptedPhysicalAttack(this.catalog.action(actor.actionId)))))||actor.actionId===0)
        throw new Error('Nonordinary action or HP in roster');
    }
  }
  settlement(policy?:BattleRewardPolicy){
    const r=projectBattleSettlement(this.snapshot,this.catalog.encounter(this.encounterId),this.catalog.growth(),this.sharedOrdinary?'shared-ordinary':'legacy',policy);
    if(!this.sharedOrdinary&&(this.sceneId===202&&this.encounterId===2||this.sceneId===222&&this.encounterId===4||this.ordinaryContact)&&this.replayable&&this.replayCommands.length===this.count)
      r.replayCommands=structuredClone(this.replayCommands);
    return r;
  }
  get snapshot(){
    return {sceneId:this.sceneId,encounterId:this.encounterId,initialCursor:this.initialCursor,party:this.party.map(a=>({...a,...(a.skills?{skills:a.skills.slice()}: {})})),enemies:this.enemies.map(a=>({...a,stocks:a.stocks?.map(s=>({...s}))})),
      ...(this.inventory?{inventory:this.inventory.map(x=>({...x}))}:{}),rngCursor:this.rng.cursor,counters:{...this.counters},ticks:this.elapsed,actions:this.count,outcome:this.code,
      ...(this.sharedOrdinary?{statusEffects:structuredClone(this.statusEffects),statusEvents:structuredClone(this.statusEvents)}:{}),
      pending:this.pending?structuredClone(this.pending):undefined,blocked:this.blocked?structuredClone(this.blocked):undefined,ready:this.readyActors(),
      ...(this.nativeSelection?{selection:{...this.nativeSelection}}:{})};
  }
  enableNativeHitDisplay(mode:OriginalHitDisplayMode,canAct?:(a:RuntimeActor)=>boolean){
    if(!this.sharedOrdinary||this.elapsed||this.count||this.pending||!this.beforeSharedTick)
      throw new Error('Original HP display requires fresh continuous battle');
    this.nativeHpDisplay=mode;this.nativeCanAct=canAct;
    for(const a of [...this.party,...this.enemies])if(a.active)a.hpDisplayWord=0;
    this.nativeSelection=initialOriginalTurnSelection();this.acquireNativeSelection();
  }
  private selectionRows(rows:readonly RuntimeActor[]):OriginalTurnRow[]{
    return rows.map(a=>({key:a.key,offset:4*(a.side==='party'?a.slot:a.sceneEntityIndex!),type:a.entityType,
      flags:a.flags>>>0,gauge:a.gauge,bound:a.active&&!a.nativeExit}));
  }
  private acquireNativeSelection(){
    if(!this.nativeSelection)return;
    if(this.code){this.nativeSelection={...this.nativeSelection,party:NO_ORIGINAL_TURN,enemy:NO_ORIGINAL_TURN};return;}
    this.nativeSelection=acquireOriginalTurns(this.nativeSelection,this.selectionRows(this.party),this.selectionRows(this.enemies));
  }
  /** A different ready party slot, without gauge/RNG/time writes.
   * A busy GF slot is not exposed as a usable menu choice. */
  private nextNativeParty(){
    if(!this.nativeSelection||!this.readyActors().party)return undefined;
    const rows=this.selectionRows(this.party.filter(a=>ready(a)&&(!this.nativeCanAct||this.nativeCanAct(a))));
    return cycleOriginalParty(this.nativeSelection,rows);
  }
  get canCycleNativeParty(){
    const next=this.nextNativeParty();return !!next&&next.party!==this.nativeSelection!.party;
  }
  cycleNativeParty(){
    const next=this.nextNativeParty();
    if(!next)throw new Error('Original party cycling requires ready selected party');
    this.nativeSelection=next;
    return this.readyActors().party!;
  }
  private terminalDrainRequired(){
    return !!checkOutcome(this.party,this.enemies)&&(this.enemies.some(a=>a.nativeExit)||
      !!this.nativeHpDisplay&&[...this.party,...this.enemies].some(a=>a.active&&originalHitDisplayPending(a)));
  }
  readyActors():ReadyState{
    if(this.pending||this.code||this.blocked||this.terminalDrainRequired())return {};
    if(this.nativeSelection){
      const canAct=(a:RuntimeActor|undefined)=>a&&ready(a)&&(!this.nativeCanAct||this.nativeCanAct(a))?a.key:undefined;
      const party=this.party.find(a=>a.slot*4===this.nativeSelection!.party),
        enemy=this.enemies.find(a=>a.sceneEntityIndex!*4===this.nativeSelection!.enemy);
      return {party:canAct(party),enemy:canAct(enemy)};
    }
    let party:RuntimeActor|undefined;
    for(let j=0;j<5;j++){const a=this.party[(this.partyCursor+j)%5];if(ready(a)&&(!this.nativeCanAct||this.nativeCanAct(a))){party=a;break;}}
    const enemy=this.enemies.find(a=>ready(a)&&(!this.nativeCanAct||this.nativeCanAct(a)));
    return {party:party?.key,enemy:enemy?.key};
  }
  private assertStatusCapacity(hits:readonly {target:string;result:HitResult}[]){
    assertBattleEffectCapacity(this.statusEffects,hits);
  }
  private baseEffectStats(key:string){
    const gaugeRate=this.baseRates.get(key),attack=this.baseAttacks.get(key),evadeWord=this.baseEvades.get(key);
    if(gaugeRate===undefined||attack===undefined||evadeWord===undefined)throw new Error('Original effect base registers not seeded');
    return {gaugeRate,attack,evadeWord};
  }
  private installStatuses(hits:readonly {target:string;result:HitResult}[]){
    const q=planBattleEffectAllocation(this.statusEffects,hits,key=>{
      const a=[...this.party,...this.enemies].find(t=>t.key===key)!;
      return {current:{gaugeRate:a.gaugeRate,attack:a.attack,evadeWord:a.evadeWord},base:this.baseEffectStats(key)};
    },this.elapsed);
    for(const u of q.updates)Object.assign([...this.party,...this.enemies].find(a=>a.key===u.target)!,u.stats);
    this.statusEffects=q.effects;this.statusEvents.push(...q.events);
  }
  /** @32C74 phase5 accumulates elapsed updates. @3397E phase22
   * decrements and calls 32064; @33B03 phase26 decrements only.
   * This is the same bounded serial host timing as action completion:
   * execute the known numeric callback at the timer boundary, not
   * the unimplemented intervening GF animation frames. */
  private refreshOutcome(){
    this.code=this.enemies.some(a=>a.nativeExit)||this.terminalDrainRequired()?0:checkOutcome(this.party,this.enemies);
    // At a published full defeat the native 3040D scan has visited
    // every party row. A non-revival group heal may have left numeric
    // HP on a bit4 row; 30454 clears it before the 47/25 restore.
    if(this.nativeHpDisplay&&this.code===1)applyOriginalPartyDefeatScan(this.party);
  }
  private advanceStatusEffects(){
    if(!this.statusEffects.length)return;
    for(const e of this.statusEffects.slice().sort((a,b)=>a.poolSlot-b.poolSlot)){
      const target=[...this.party,...this.enemies].find(a=>a.key===e.target)!;
      if(++e.elapsed<Math.max(1,e.interval))continue;
      const reason=!alive(target)?'target-dead':e.remaining===0?'finished':
        e.kind==='periodic-hit'&&!((target.statusBits??0)&0x381)?'status-cleared':undefined;
      if(reason){
        target.statusBits=((target.statusBits??0)&0xffff0000)>>>0;
        target.gaugeRate=this.baseRates.get(target.key)!;
        target.attack=this.baseAttacks.get(target.key)!;
        target.evadeWord=this.baseEvades.get(target.key)!;
        this.statusEffects=this.statusEffects.filter(x=>x.poolSlot!==e.poolSlot);
        this.statusEvents.push({kind:'expired',tick:this.elapsed,poolSlot:e.poolSlot,target:e.target,effectKind:e.kind,reason});
        continue;
      }
      e.remaining--;e.elapsed=0;
      // 33A5A clears gauge every active phase23 callback. It does
      // not inspect 5EB19. Clearing bit1 via a cure does not shorten
      // this known countdown. No synthetic immediate reset on hit.
      if(e.kind==='gauge-lock')target.gauge=0;
      if(e.kind==='periodic-hit'){
        // 35CBE copies power and level into the effect actor and
        // zeros 65239; its own HP is irrelevant to 32064. Use an
        // isolated numeric callback source rather than a live caster.
        const source=newHitActor({name:'original effect slot',hp:1,maxHp:1,attack:0,defense:0,
          actionId:0,actionParameter:e.actionParameter,effectMask:0,evadeWord:0,gauge:0});
        const action:ActionDefinition={id:1,offset:0,animation:0,basePower:e.power,field04:0,field06:0,
          flags:0x80000000,field0e:0,field10:0,field14:0};
        const random=this.rng.fork(),formation={sourceProtected:false,targetProtected:!!target.formationBack&&
          (target.side==='party'?this.party:this.enemies).some(a=>alive(a)&&!a.formationBack)};
        const result=resolveStockHit(source,target,action,random,this.counters,formation);
        for(const d of result.random)this.rngAdvance(random,d);
        Object.assign(target,settleHit(result.target));target.flags=(target.flags&~0x10)>>>0;
        this.rng=random;this.counters={...result.counters};
        this.statusEvents.push({kind:'pulse',tick:this.elapsed,poolSlot:e.poolSlot,target:e.target,
          effectKind:e.kind,remaining:e.remaining,result});
        this.refreshOutcome();
        if(this.code)return;
      }
    }
  }
  /** Draft the ordinary roster portion of the native main scan.
   * The appended type7 rows are scanned after these slots. Same
   * numeric owner and patch path as the committed tick. */
  projectNativeTickRoster(delays:readonly NativeDelayUpdate[],exits:readonly NativeExitUpdate[],advanceGauges=true):{roster:RuntimeActor[];terminalDrain:boolean}{
    const roster=structuredClone([...this.party,...this.enemies]);
    const terminalDrain=this.terminalDrainRequired();
    for(const d of delays){
      const a=roster.find(a=>a.key===d.key)!;
      a.gauge=d.gauge;a.flags=d.flags;
      if(d.after)a.delayUpdates=d.after;else delete a.delayUpdates;
    }
    for(const x of exits){
      const a=roster.find(a=>a.key===x.key&&a.side==='enemy')!;
      a.positionOffset=x.position;a.gauge=x.gauge;
      if(x.done){a.entityType=3;a.withdrawn=true;delete a.nativeExit;}
      else a.nativeExit=x.kind;
    }
    for(const a of roster)if(advanceGauges&&!terminalDrain&&alive(a)&&!a.delayUpdates)
      a.gauge=advanceGauge(a.gauge,a.gaugeCap,a.gaugeRate);
    return {roster,terminalDrain};
  }
  nativeEffectBase(key:string){return this.baseEffectStats(key);}
  /** Advance only until a ready actor appears, so UI cannot skip turns.
   * @31C75 idle gauge arithmetic; scheduling is explicit in this host. */
  advance(limit=1,whilePartySelecting=false):number{
    if(!Number.isSafeInteger(limit)||limit<1||limit>10000)throw new Error('Invalid tick budget');
    if(whilePartySelecting&&!this.nativeSelection)throw new Error('Original active selection requires native clock');
    if(this.code||this.pending||this.blocked)return 0;
    let n=0;
    while(n<limit){
      const r=this.readyActors();if(r.enemy||r.party&&!whilePartySelecting)break;
      // 2FC27 calls 2FBCC before the next numeric combat update.
      // The owned isolated map service returns its actual RNG cursor.
      // A failed sweep leaves this tick's gauges/effects untouched.
      const terminalDrain=this.terminalDrainRequired();
      let projection:SharedTickProjection|undefined;
      if(this.beforeSharedTick){
        const q=this.beforeSharedTick(this.rng.cursor);
        if(typeof q==='number')this.rng=this.rng.fork(q);
        else{this.rng=this.rng.fork(q.cursor);projection=q;}
      }
      const commit=projection?.effectCommit;
      if(projection){
        const roster=commit?.roster??projection.displayRoster??this.projectNativeTickRoster(projection.delays,projection.exits??[]).roster;
        for(const a of roster){
          const dest=[...this.party,...this.enemies].find(x=>x.key===a.key)!;
          // structuredClone of the full draft is authoritative,
          // including deletion of finished delay/exit registers.
          if(a.delayUpdates===undefined)delete dest.delayUpdates;
          if(a.nativeExit===undefined)delete dest.nativeExit;
          Object.assign(dest,a);
        }
        if(commit){this.statusEffects=structuredClone(commit.effects);this.statusEvents.push(...commit.events);
          this.counters={...commit.counters};}
      }else{
        for(const a of [...this.party,...this.enemies])if(!terminalDrain&&alive(a)){
          if(a.delayUpdates){if(--a.delayUpdates)continue;delete a.delayUpdates;}
          a.gauge=advanceGauge(a.gauge,a.gaugeCap,a.gaugeRate);
        }
      }
      this.elapsed++;n++;
      if(this.sharedOrdinary&&!terminalDrain&&!commit)this.advanceStatusEffects();
      this.refreshOutcome();this.acquireNativeSelection();
      // A nested outer-tail callback can suspend AFTER this committed
      // scan. It must not receive the preceding partial roster or run
      // inside a serial action's global-frame continuation.
      if(this.afterSharedTick?.()||this.code)break;
    }
    return n;
  }
  /** Bounded timed callback publication. HP, gauge, stock, rewards and
   * effect counters remain owned by this numeric battle. CHNA may hide
   * an enemy and move its live anchor; this is NOT a withdrawal or hit.
   * No changed live home/party position, active effects, or phase
   * transactions are admitted by this diagnostic carrier. */
  commitNativeInterlude(rows:readonly {slot:number;id:number;type:number;position:number;hp:number;maxHp:number}[],
    inventory:readonly ItemStack[],cursor:number,effects:readonly RuntimeStatusEffect[]=[]){
    if(!this.sharedOrdinary||!this.nativeSelection||this.pending||this.blocked||this.code||
       !this.inventory||this.terminalDrainRequired())
      throw new Error('Original timed callback numeric owner not idle');
    validateInventory(inventory);const random=this.rng.fork(cursor);
    const roster=[...this.party,...this.enemies],active=roster.filter(a=>a.active&&a.entityType!==3);
    if(rows.length!==active.length||new Set(rows.map(r=>r.slot)).size!==rows.length)
      throw new Error('Original timed callback numeric roster mismatch');
    const updates=active.map(a=>{
      const slot=a.side==='party'?a.slot:a.sceneEntityIndex!,r=rows.find(x=>x.slot===slot);
      if(!r||r.id!==a.entityId||r.hp!==a.hp||r.maxHp!==a.maxHp||a.delayUpdates||a.nativeExit||
         (r.type!==a.entityType&&!(a.side==='enemy'&&r.type===3))||
         (r.position!==a.positionOffset&&!(a.side==='enemy'&&r.type===3))||
         !Number.isInteger(r.position)||r.position<0||r.position>0xffffffff)
        throw new Error('Original timed callback changed unowned numeric actor columns');
      return {actor:a,type:r.type,position:r.position};
    });
    // Only GF carrier columns of unlocked phase5 effects may change.
    // No new allocation, countdown, target, numeric effect or phase
    // transition is owned by this nested callback.
    if(effects.length!==this.statusEffects.length||
       new Set(effects.map(e=>e.poolSlot)).size!==effects.length)
      throw new Error('Original timed callback effect bank mismatch');
    const effectDraft=structuredClone([...effects]);
    for(const e of effectDraft){
      const prior=this.statusEffects.find(x=>x.poolSlot===e.poolSlot),a=prior?.native,b=e.native;
      if(!prior||!a||!b||a.phaseWord>>>16!==5||b.phaseWord>>>16!==5||a.locked||b.locked||
         JSON.stringify({...prior,native:undefined})!==JSON.stringify({...e,native:undefined})||
         a.scans!==b.scans||a.position!==b.position||a.home!==b.home||a.targetPosition!==b.targetPosition||
         ((a.flags^b.flags)&~0x44000000)!==0||b.flags&0x04000000||
         !Number.isSafeInteger(b.draws)||b.draws<a.draws||b.draws-a.draws>10000)
        throw new Error('Original timed callback changed unowned passive effect columns');
    }
    // Prepare the complete replacement before publishing any column.
    const bag=inventory.map(x=>({...x}));
    for(const u of updates){u.actor.entityType=u.type;u.actor.positionOffset=u.position;}
    this.inventory=bag;this.statusEffects=effectDraft;this.rng=random;this.refreshOutcome();this.acquireNativeSelection();
  }
  /** @356DA..35790: random among five slots, then persistent fallback
   * cursor for inactive or defeated slots. Escape statuses are excluded
   * by this lab's initialization; no arbitrary target is fabricated. */
  private selectEnemyTarget(rng:OriginalRandom){
    const draw=rng.draw(5);
    let index=draw.remainder,fall=this.fallbackCursor;
    for(let i=0;i<=5;i++){
      if(alive(this.party[index]))return {target:this.party[index],draw,fallback:fall};
      fall=(fall+1)%5;index=fall;
    }
    throw new Error('No eligible party target');
  }
  /** Phase17 confirmation: shared numerical commit of the
   * validated GF transition, without an artificial hit or RNG draw. */
  chooseNativeStance(stance:OriginalStance,prepare:(source:RuntimeActor)=>HitActor):BattleAction{
    const ready=this.readyActors(),source=this.party.find(a=>a.key===ready.party);
    if(!this.nativeHpDisplay||!source||source.flags&ORIGINAL_STANCE_MASK)
      throw new Error('Original stance requires ready native party actor');
    const actor=prepare(structuredClone(source));
    const bit=stance==='defend'?0x40000:stance==='rest'?0x20000:0;
    if(!bit||JSON.stringify(actor)!==JSON.stringify({...source,gauge:0,flags:(source.flags|bit)>>>0}))
      throw new Error('Original stance changed unowned numeric registers');
    Object.assign(source,actor);
    const result:HitResult={source:{...source},target:{...source},counters:{...this.counters},random:[],
      nextCursor:this.rng.cursor,power:0,afterDefense:0,afterResistance:0,amount:0,kind:'noop',doubled:false,lethal:false,
      trace:['337BA phase17 stance confirmation, no hit or RNG']};
    this.pending={source:source.key,target:source.key,result,stance};this.count++;
    return structuredClone(this.pending);
  }
  attackParty(targetKey:string,context?:Phase15StockContext):BattleAction{
    return drainOriginalAction(this.attackPartySteps(targetKey,context));
  }
  /** Internal continuation owned by ChnaBattleSession. */
  *attackPartySteps(targetKey:string,context?:Phase15StockContext):Generator<OriginalActionBoundary,BattleAction,void>{
    const r=this.readyActors();
    if(!r.party)throw new Error('No ready party actor');
    const source=this.party.find(a=>a.key===r.party)!,target=this.enemies.find(a=>a.key===targetKey);
    if(!target||!alive(target))throw new Error('Invalid enemy target');
    return yield* this.attackSteps(source,target,this.rng.fork(),undefined,context);
  }
  private prepareSharedStock(items:ItemCatalog,id:number,targetKey:string,skill:boolean,includePhase11=false){
    if(!this.sharedOrdinary)throw new Error('Shared stock action needs shared battle mode');
    const r=this.readyActors(),source=this.party.find(a=>a.key===r.party);
    if(!source)throw new Error('No ready original party actor');
    const item=items.definition(id),rawAction=this.catalog.action(item.fields[4]),native=!!this.nativeHpDisplay;
    const count=this.inventory?.find(x=>x.id===id)?.count??0,mp=source.mp;
    const prepared=native?prepareOriginalStockAction(item.fields[3],rawAction,skill,mp):undefined;
    const action=prepared?.action??rawAction,
      area=!!(action.flags&0x10000000),normalized=area?{...action,flags:(action.flags&0xefffffff)>>>0}:action;
    if(item.kind!=='definition'||!native&&item.fields[3]!== (skill?64:128)||!supportsStockHit(normalized,true))
      throw new Error('Original numeric stock action shape not migrated');
    const revival=supportsRevivalHit(normalized),mpRecovery=supportsMpRecoveryHit(normalized),
      healing=!!(normalized.flags&0x02000000)||revival||supportsStatusClearHit(normalized)||mpRecovery;
    const areaRecovery=area&&healing&&includePhase11&&action.animation===11&&!!(action.flags&0x02000000)&&!revival;
    const roster=[...this.party,...this.enemies];
    if(area){
      if(native){
        if(!(targetKey==='ABCD'||targetKey==='FALL')||
          !originalStockGroupAnchor(source.key,roster,targetKey,(key,a)=>originalStockTargetEligible(key,a,action.flags))||
          revival||mpRecovery)
          throw new Error('Original shared area action needs eligible selected binding list');
      }else if(areaRecovery?targetKey!=='ABCD':healing||targetKey!=='FALL')
        throw new Error('Original shared area action needs selected binding list');
    }
    // Original 32BEF does not restrict the selected side by
    // damage/heal flags. Native ordinary direct hits retain the
    // existing shape, active/exit and MP-column safety guards.
    const statusTarget=normalized.field10===2||normalized.field10===4||normalized.field10===11;
    const target=(native||statusTarget?roster:healing?this.party:this.enemies).find(a=>a.key===targetKey);
    if(statusTarget&&target===source&&!(normalized.flags&0x20000000))throw new Error('Original action cannot target its source');
    if(!area&&(!target||!(revival?target.active&&target.entityType!==3&&!(target.flags&0x280000):alive(target))||
      mpRecovery&&(target.mp===undefined||target.maxMp===undefined)))
      throw new Error('Invalid original stock target');
    const cost=prepared?.debitMp??(action.flags&65535),debitItem=prepared?.debitItem??(skill?0:1);
    if(native&&!area&&!originalStockTargetEligible(source.key,target!,action.flags))throw new Error('Original 32BEF target rejected action');
    const learned=native?originalStockSourceIds(source.skills??[]):source.skills??[];
    if(skill?(!learned.includes(id)||mp===undefined||mp<cost):(!this.inventory||!count))
      throw new Error('Original skill or carried item unavailable');
    const bag=skill?undefined:debitItem?exchangeInventory(this.inventory!,id,0):this.inventory!.map(x=>({...x}));
    if(!skill&&!bag)throw new Error('Original carried item missing');
    return {source,item,action,area,normalized,revival,target,count,mp,cost,bag,debitItem,native};
  }
  /** Discover only original stock selections that pass the same
   * numerical/roster/MP checks as the executor. Geometry and GF
   * dependencies can still stop the explicit experimental action. */
  phase15StockChoices(items:ItemCatalog,includePhase11=false){
    const source=this.party.find(a=>a.key===this.readyActors().party);
    if(!source)return [];
    const choices:{id:number;name:string;skill:boolean;target:string;actionId:number;mpCost:number}[]=[];
    for(const [skill,ids] of [[true,this.nativeHpDisplay?originalStockSourceIds(source.skills??[]):source.skills??[]],[false,(this.inventory??[]).map(x=>x.id)]] as const){
      for(const id of new Set(ids)){
        if(!id||id===6)continue;
        let item,action;
        try{item=items.definition(id);action=this.catalog.action(item.fields[4]);}catch{continue;}
        if(!(action.animation===15||action.animation===11&&includePhase11)||!action.basePower)continue;
        const keys=action.flags&0x10000000?(this.nativeHpDisplay?['FALL','ABCD']:[includePhase11&&action.animation===11&&action.flags&0x02000000?'ABCD':'FALL']):[...this.party,...this.enemies].filter(a=>this.nativeHpDisplay?a.active&&a.entityType!==3:alive(a)).map(a=>a.key);
        for(const target of keys){
          try{this.prepareSharedStock(items,id,target,skill,includePhase11);}
          catch{continue;}
          choices.push({id,name:item.name,skill,target,actionId:action.id,mpCost:skill?action.flags&65535:0});
        }
      }
    }
    return choices;
  }
  /** Project the actual learned/owned row, including entries
   * which the current bounded action owner cannot execute.
   * No extra inventory, action or resource arithmetic owner. */
  originalStockMenuEntries(items:ItemCatalog,skill:boolean):StockMenuEntry[]{
    const source=this.party.find(a=>a.key===this.readyActors().party);
    if(!source||!this.nativeHpDisplay)return [];
    const ids=skill?source.skills??[]:(this.inventory??[]).map(x=>x.id);
    const choices=this.phase15StockChoices(items,true).filter(c=>c.skill===skill);
    const rows:StockMenuEntry[]=[];
    for(const id of ids){
      if(id===0)break;if(id===6)continue;
      const item=items.definition(id),action=this.catalog.action(item.fields[4]),
        count=skill?undefined:this.inventory?.find(x=>x.id===id)?.count??0;
      const targets=choices.filter(c=>c.id===id).map(c=>c.target);
      const reason=originalStockConfirmReason(action.flags,source.mp)??(!targets.length?'unsupported-or-no-target':undefined);
      rows.push({id,name:item.name,rawName:item.rawName,description:item.description,itemFlags:item.fields[3],
        actionId:action.id,actionFlags:action.flags,count,mpCost:skill?action.flags&65535:0,requiredMp:action.flags&65535,
        ...(!skill?{itemDebit:item.fields[3]&0x4000?0 as const:1 as const}:{}),targets,reason});
    }
    return rows;
  }
  /** Shared atomic numeric/effect commit for both player and enemy
   * phase15 transactions. Validate all bindings before writing. */
  private commitPhase15Effects(c:Phase15EffectCommit){
    const actors=[...this.party,...this.enemies];
    if(c.profiles.some(p=>!actors.some(a=>a.key===p.key))||
       c.effects.some(e=>!actors.some(a=>a.key===e.target))||
       c.profiles.some(p=>p.clearStockIndex3&&!actors.some(a=>a.key===p.key&&a.side==='enemy'&&a.stocks?.length===7)))
      throw new Error('Original phase15 effect commit identity mismatch');
    for(const p of c.profiles){
      const a=actors.find(a=>a.key===p.key)!;
      Object.assign(a,p.actor,{gaugeRate:p.gaugeRate},p.entityType===undefined?{}:{entityType:p.entityType});
      if(p.clearStockIndex3)a.stocks=a.stocks!.map((x,i)=>i===3?{itemId:0,count:0}:x);
      if(p.cancelDelay)delete a.delayUpdates;
    }
    this.statusEffects=c.effects.map(e=>({...e}));this.statusEvents.push(...c.events);
  }
  useSharedStock(items:ItemCatalog,id:number,targetKey:string,skill:boolean,phase15?:Phase15StockContext):BattleAction{
    return drainOriginalAction(this.useSharedStockSteps(items,id,targetKey,skill,phase15));
  }
  *useSharedStockSteps(items:ItemCatalog,id:number,targetKey:string,skill:boolean,phase15?:Phase15StockContext):Generator<OriginalActionBoundary,BattleAction,void>{
    const {source,item,action,area,normalized,revival,target,count,mp,cost,bag,debitItem,native}=this.prepareSharedStock(items,id,targetKey,skill,!!phase15?.includePhase11);
    // A selected original phase15 action executes INSTEAD OF the
    // ordinary numerical shortcut. Only one source of HP/RNG writes.
    // 32ED6 spends learned-skill MP before the first FA hit.
    // Stage that write inside the same isolated action transaction.
    // Never overwrite a later self-recovery with the old MP value.
    const roster=[...this.party,...this.enemies];
    if(native&&!phase15)throw new Error('Native stock action requires original phase owner');
    const stagedSource=native&&skill?{...source,mp:mp!-cost}:source;
    const stagedRoster=roster.map(a=>a===source?stagedSource:a);
    const stagedTarget=target===source?stagedSource:target;
    const q=phase15?(yield* iterateOriginalStock(phase15,action,stagedSource,stagedTarget,stagedRoster,this.rng,this.counters,area,
      {effects:this.statusEffects,tick:this.elapsed,base:key=>this.baseEffectStats(key)},targetKey==='ABCD'?'party':undefined,native&&debitItem===1?id:undefined)):
      (()=>{
        const sequence=resolveStockHitSequence(source,area?this.enemies:[target!],normalized,this.rng,this.counters,
          t=>!area||alive(t)&&!(t.flags&0x80000),
          (caster,t,draft)=>area?{sourceProtected:!!caster.formationBack&&this.party.some(a=>alive(a)&&!a.formationBack),
            targetProtected:!!t.formationBack&&draft.some(a=>alive(a)&&!a.formationBack)}:this.formation(caster,t));
        return {...sequence,hits:sequence.hits.map(h=>({target:sequence.targets[h.index].key,result:h.result})),execution:undefined,effectCommit:undefined};
      })();
    const {random:rng,counters,source:caster,hits}=q;
    if(!hits.length)throw new Error('No eligible original stock targets');
    // The script's FA callback has already allocated effects on
    // the staged bank. Import its final numeric profiles and pool
    // once, NOT the intermediate hit journal followed by another
    // installStatuses. The ordinary branch uses the same allocator.
    const actors=[...this.party,...this.enemies];
    if(q.effectCommit){
      this.commitPhase15Effects(q.effectCommit);
    }else{
      this.assertStatusCapacity(hits);Object.assign(source,caster);
      for(const hit of hits)Object.assign(actors.find(a=>a.key===hit.target)!,hit.result.target);
      this.installStatuses(hits);
    }
    if(revival)for(const hit of hits)if(hit.result.kind==='heal')delete actors.find(a=>a.key===hit.target)!.delayUpdates;
    source.gauge=0;
    if(skill){if(!native)source.mp=mp!-cost;}else this.inventory=bag!;
    this.rng=rng;this.counters=counters;
    this.pending={source:source.key,target:targetKey,result:hits[0].result,...(area?{areaHits:hits}:{}),
      ...(q.execution?{phase15:q.execution}:{}),
      ...(skill?{sharedSkillUse:{skillId:id,name:item.name,actionId:action.id,mpBefore:mp!,mpAfter:source.mp!}}:
      {partyItemUse:{itemId:id,name:item.name,actionId:action.id,before:count,after:count-debitItem}})};
    this.count++;return structuredClone(this.pending);
  }
  /** Original 334D6..33594 selects MAPZ carried items and their ORC
   * action, with consumable marker; 32846 removes one carried item.
   * Scope: single-target bandage (331/21), living ally only.
   * Host completes the animation callback as one explicit action.
   * No enemy target RNG or physical critical draw is inserted. */
  usePartyItem(items:ItemCatalog,id:number,targetKey:string):BattleAction{
    const ready=this.readyActors(),source=this.party.find(a=>a.key===ready.party),target=this.party.find(a=>a.key===targetKey);
    const count=this.inventory?.find(x=>x.id===id)?.count??0;
    if(!this.inventory||!source||!target||!alive(target)||id!==331||!count)throw new Error('No eligible carried bandage action');
    const item=items.definition(id),action=this.catalog.action(item.fields[4]);
    if(item.name!=='繃帶'||item.fields[3]!==0x80||action.id!==21||action.flags!==0xe2000000||!supportsStockHit(action))
      throw new Error('Original bandage signature mismatch');
    const bag=exchangeInventory(this.inventory,id,0);if(!bag)throw new Error('Missing carried item');
    const random=this.rng.fork(),result=resolveStockHit(source,target,action,random,this.counters,this.formation(source,target));
    for(const d of result.random)this.rngAdvance(random,d);
    Object.assign(source,result.source);Object.assign(target,result.target);source.gauge=0;
    this.inventory=bag;this.rng=random;this.counters={...result.counters};
    this.pending={source:source.key,target:target.key,result,partyItemUse:{itemId:id,name:item.name,actionId:action.id,before:count,after:count-1}};
    this.count++;return structuredClone(this.pending);
  }
  /** Original 333D4 selects learned MAPZ skill, 31133 loads ORC,
   * 32EAB..32ED6 checks/subtracts low word of action flags, 3238A..
   * 325C4 uses base power without the ordinary attack addition.
   * Restrict to original Rice roll / one living target, no DOS timing. */
  useRiceRoll(items:ItemCatalog,targetKey:string):BattleAction{return this.useDuelSkill(items,8,targetKey);}
  /** Numeric single-hit projection only. The original animation/summon
   * choreography is deliberately not represented by the HP callback. */
  useDuelSkill(items:ItemCatalog,id:8|9|10|11,targetKey:string):BattleAction{
    if(id===10)return this.useBalloonSkill(items,targetKey);
    const specs={8:{actor:435,slot:0,name:'大米滾蛋',action:5,flags:0xa008000a,power:15,animation:15},
      9:{actor:1,slot:4,name:'呼叫灰灰',action:7,flags:0x80000005,power:8,animation:11},
      11:{actor:435,slot:0,name:'大米罵人',action:9,flags:0x80080005,power:8,animation:15}} as const;
    const spec=specs[id],r=this.readyActors(),source=this.party.find(a=>a.key===r.party),target=this.enemies.find(a=>a.key===targetKey);
    if(!this.ordinaryContact&&(this.sceneId!==222||this.encounterId!==4)||!Object.hasOwn(specs,id)||!spec||!source||
       source.entityId!==spec.actor||source.sourceSlot!==spec.slot||!source.skills?.includes(id)||
       source.mp===undefined||!target||!alive(target))throw new Error('No eligible original duel skill action');
    const item=items.definition(id),action=this.catalog.action(item.fields[4]);
    if(item.name!==spec.name||item.fields[3]!==64||action.id!==spec.action||action.flags!==spec.flags||
       action.basePower!==spec.power||action.animation!==spec.animation||!supportsStockHit(action))throw new Error('Original duel skill signature mismatch');
    const cost=action.flags&65535,mp=source.mp;
    if(mp<cost)throw new Error(`MP不足：需要${cost}，目前${mp}`);
    const random=this.rng.fork(),result=resolveStockHit(source,target,action,random,this.counters,this.formation(source,target));
    for(const d of result.random)this.rngAdvance(random,d);
    Object.assign(source,result.source,{gauge:0,mp:mp-cost});Object.assign(target,result.target);
    this.rng=random;this.counters={...result.counters};
    this.pending={source:source.key,target:target.key,result,partySkillUse:{skillId:id,name:item.name,actionId:action.id,mpBefore:mp,mpAfter:mp-cost}};
    this.count++;return structuredClone(this.pending);
  }
  /** Original @32B19..32B39 selects FALL; @33348..333C9
   * traverses the ORC enemy binding list. One MP debit and one action,
   * each eligible target gets its own ordinary HP callback and RNG.
   * Recompute row protection against the successive draft, because
   * the original defeat bit is set before the next callback. */
  private useBalloonSkill(items:ItemCatalog,targetKey:string):BattleAction{
    const ready=this.readyActors(),source=this.party.find(a=>a.key===ready.party);
    if(!this.ordinaryContact||targetKey!=='FALL'||!source||source.entityId!==1||source.sourceSlot!==4||
       !source.skills?.includes(10)||source.mp===undefined||source.mp<12)
      throw new Error('No eligible learned original all-enemy balloon skill');
    const item=items.definition(10),action=this.catalog.action(item.fields[4]);
    if(item.name!=='炸氣球'||item.fields[3]!==64||action.id!==8||action.flags!==0xb008000c||
       action.basePower!==7||action.animation!==15)
      throw new Error('Original balloon action signature mismatch');
    const normalized={...action,flags:(action.flags&0xefffffff)>>>0};
    if(!supportsStockHit(normalized))throw new Error('Unreviewed all-enemy damage callback');
    const random=this.rng.fork(),enemies=this.enemies.map(a=>({...a})),hits:{target:string;result:HitResult}[]=[];
    let counters={...this.counters},caster={...source};
    for(const target of enemies){
      if(!alive(target)||target.flags&0x80000)continue;
      const formation={sourceProtected:!!caster.formationBack&&this.party.some(a=>alive(a)&&!a.formationBack),
        targetProtected:!!target.formationBack&&enemies.some(a=>alive(a)&&!a.formationBack)};
      const result=resolveStockHit(caster,target,normalized,random,counters,formation);
      for(const draw of result.random)this.rngAdvance(random,draw);
      counters={...result.counters};Object.assign(caster,result.source);Object.assign(target,result.target);
      hits.push({target:target.key,result});
    }
    if(!hits.length)throw new Error('No eligible original FALL target');
    const mp=source.mp;
    Object.assign(source,caster,{mp:mp-12,gauge:0});
    for(const hit of hits)Object.assign(this.enemies.find(a=>a.key===hit.target)!,hit.result.target);
    this.rng=random;this.counters=counters;
    this.pending={source:source.key,target:'FALL',result:hits[0].result,areaHits:hits,
      partySkillUse:{skillId:10,name:item.name,actionId:8,mpBefore:mp,mpAfter:mp-12}};
    this.count++;
    return structuredClone(this.pending);
  }
  attackEnemy():BattleAction{
    const r=this.readyActors();
    if(r.party)throw new Error('Finish the ready party action first (lab scheduling policy)');
    if(!r.enemy)throw new Error('No ready enemy');
    const source=this.enemies.find(a=>a.key===r.enemy)!,random=this.rng.fork(),selection=this.selectEnemyTarget(random);
    const action=this.attack(source,selection.target,random,selection.draw);
    this.fallbackCursor=selection.fallback;
    return action;
  }

  /** Original enemy decision branch. A selected unmigrated effect is retained
   * as a blocked decision; no stock or RNG is committed and no forced attack
   * may bypass the stop. Only resetting the experiment clears it. */
  actEnemy(items:ItemCatalog,phase15?:Phase15StockContext):EnemyTurn{
    return drainOriginalAction(this.actEnemySteps(items,phase15));
  }
  *actEnemySteps(items:ItemCatalog,phase15?:Phase15StockContext,whilePartySelecting=false):Generator<OriginalActionBoundary,EnemyTurn,void>{
    const r=this.readyActors();
    if(r.party&&!(whilePartySelecting&&this.nativeSelection&&phase15?.continuousFrames))throw new Error('Finish the ready party action first (lab scheduling policy)');
    if(!r.enemy)throw new Error('No ready enemy');
    const source=this.enemies.find(a=>a.key===r.enemy)!;
    const random=this.rng.fork(),decision=planEnemyAction({hp:source.hp,maxHp:source.maxHp,
      nativeHpReset:source.nativeHpReset,behaviorWord:source.evadeWord,normalAction:source.actionId,stocks:source.stocks!},random);
    const block=(reason:string):EnemyTurn=>{
      this.blocked={actor:source.key,decision,reason};return {kind:'blocked',blocked:structuredClone(this.blocked)};
    };
    if(decision.kind==='delay'||decision.kind==='retreat'){
      if(phase15?.continuousFrames&&(decision.kind==='retreat'?!phase15.prepareRetreat:!phase15.prepareDelay))
        return block('Original continuous exit phase owner not seeded');
      if(!this.ordinaryContact||decision.kind==='retreat'&&!this.retreatPlan||!this.sharedOrdinary&&!this.retreatPlan)return block('Original retreat/delay animation and state transitions not migrated');
      const b=this.catalog.encounter(this.encounterId).bindings[source.slot];
      let transition:WithdrawalTransition,nextRandom=random,nativeRetreat=false;
      try{
        for(const d of decision.draws)this.rngAdvance(random,d);
        let plan:RetreatPlan|undefined;
        if(decision.kind==='retreat'){
          if(phase15?.continuousFrames){
            const q=phase15.prepareRetreat!(source,random.cursor);plan=q.plan;nextRandom=random.fork(q.nextCursor);nativeRetreat=true;
          }else plan=this.retreatPlan!(source);
        }else if(phase15?.continuousFrames)phase15.prepareDelay!(source);
        transition=projectWithdrawal(decision,source.gauge,source.effectMarker&65535,b.definition.field38&4095,source.evadeWord,plan);
      }catch(e){return block(String(e));}
      // A non-hit command: self key is the journal actor, never an
      // attack target. No target draw, HP/critical/evasion callback.
      const projected={...source,gauge:transition.gaugeAfter};
      const result:HitResult={source:{...projected},target:{...projected},counters:{...this.counters},
        random:[],nextCursor:nextRandom.cursor,power:0,afterDefense:0,afterResistance:0,amount:0,kind:'noop',
        doubled:false,lethal:false,trace:[transition.kind==='retreat'?'35468 -> 33091 retreat (no HP callback)':'35449 -> 3362A delay (no HP callback)']};
      this.rng=nextRandom;source.gauge=transition.gaugeAfter;
      this.pending={source:source.key,target:source.key,result,decision,withdrawal:transition,...(nativeRetreat?{nativeRetreat:true as const}:{})};this.count++;
      return {kind:'action',action:structuredClone(this.pending)};
    }
    if(decision.kind==='idle')return block('Original zero-action wait not migrated');
    for(const d of decision.draws)this.rngAdvance(random,d);
    if(decision.kind==='normal'){
      const selection=this.selectEnemyTarget(random);
      try{yield* this.attackSteps(source,selection.target,random,selection.draw,phase15?.includePhysical?phase15:undefined);}
      catch(error){return block(String(error));}
      this.fallbackCursor=selection.fallback;
      this.pending!.decision=decision;
      return {kind:'action',action:structuredClone(this.pending!)};
    }
    if(decision.kind!=='stock')return block('Unknown enemy decision');
    let item,action;
    try{item=items.definition(decision.itemId);action=this.catalog.action(item.fields[4]);}
    catch(e){return block(String(e));}
    if(supportsMpRecoveryHit(action))return block('Original enemy MP columns not migrated');
    const normalizedArea={...action,flags:(action.flags&0xefffffff)>>>0};
    const numericArea=!!(action.flags&0x10000000)&&supportsStockHit(normalizedArea,this.sharedOrdinary)&&
      !(normalizedArea.flags&0x02000000)&&decision.group!=='recovery';
    if(phase15&&(action.animation===15||action.animation===11&&phase15.includePhase11)){
      // Explicit original phase15 route. All AI selection work above
      // is still on the fork, including the stock-group random draws.
      // Never fall back to a numerical hit if the script is blocked.
      const scriptOnly=action.animation===15&&action.basePower===0&&!!phase15.continuousFrames&&!(action.flags&0x10000000);
      if(!this.sharedOrdinary||(!action.basePower&&!scriptOnly)||!supportsStockHit(normalizedArea,true)||
         supportsRevivalHit(action)||supportsStatusClearHit(action))
        return block('Original enemy phase15 numeric shape not migrated');
      const area=!!(action.flags&0x10000000),healing=!!(action.flags&0x02000000);
      const selfBuff=action.animation===11&&decision.group==='recovery'&&[4,11].includes(action.field10);
      // 355E8 -> 356DA initially selects ABCD for an area stock
      // without consuming a mod5 draw. 353BB then overrides a
      // successful low-HP recovery to self, or FALL at 353D1.
      const areaRecovery=area&&healing&&decision.group==='recovery'&&
        action.animation===11&&!!phase15.continuousFrames;
      if(area?!(numericArea||areaRecovery):!selfBuff&&healing!==(decision.group==='recovery'))
        return block('Original enemy phase15 target group not migrated');
      const selection=area?undefined:this.selectEnemyTarget(random);
      const target=area?undefined:healing||selfBuff?source:selection!.target;
      const remaining=consumeEnemyStock(source.stocks!,decision);
      const selectedAction={...action,flags:((action.flags&0xffff0000)|0x80000)>>>0};
      let q:OriginalStockResult;
      try{
        q=yield* iterateOriginalStock(phase15,selectedAction,source,target,[...this.party,...this.enemies],random,this.counters,area,
          {effects:this.statusEffects,tick:this.elapsed,base:key=>this.baseEffectStats(key)},areaRecovery?'enemy':undefined);
        this.commitPhase15Effects(q.effectCommit!);
      }catch(error){return block(String(error));}
      source.gauge=0;source.stocks=q.effectCommit!.profiles.some(p=>p.key===source.key&&p.clearStockIndex3)?remaining.map((x,i)=>i===3?{itemId:0,count:0}:x):remaining;
      source.effectMarker=decision.group==='second'?(source.effectMarker&0xfbffffff)>>>0:(source.effectMarker|0x04000000)>>>0;
      this.rng=q.random;this.counters=q.counters;
      if(selection)this.fallbackCursor=selection.fallback;
      // A completed zero-power script has a non-hit action summary,
      // not a fabricated FA callback or a second HP mutation.
      const result:HitResult=q.hits[0]?.result??{
         source:{...source},target:{...target!},counters:{...q.counters},
         random:[],nextCursor:q.random.cursor,power:0,afterDefense:0,afterResistance:0,
         amount:0,kind:'noop',doubled:false,lethal:false,trace:['3200D zero-power return; phase15 body completed']};
      this.pending={source:source.key,target:area?(areaRecovery?'FALL':'ABCD'):target!.key,result,
        ...(area?{areaHits:q.hits}:{}),...(selection?.draw?{targetDraw:selection.draw}:{}),
        phase15:q.execution,decision,stockUse:{itemId:item.id,name:item.name,actionId:action.id,before:decision.before,after:decision.after}};
      this.count++;
      return {kind:'action',action:structuredClone(this.pending)};
    }
    if(phase15?.continuousFrames)return block('Original continuous stock phase not migrated');
    if(this.sharedOrdinary&&numericArea||!this.sharedOrdinary&&this.sceneId===222&&this.encounterId===4&&source.entityId===558&&decision.group==='second'&&
      item.id===23&&item.name==='流星雨'&&action.id===31&&action.flags===0xb0080008&&action.basePower===6&&action.animation===15){
      // @355CA strips the low word; @356DA sets ABCD without a mod5
      // draw; @332B8..33343 walks the five party slots in order.
      const targets=this.party.filter(a=>alive(a)&&!(a.flags&0x80000)),remaining=consumeEnemyStock(source.stocks!,decision);
      const normalized={...action,flags:(action.flags&0xefffffff)>>>0};
      const hits:{target:string;result:HitResult}[]=[];
      let counters={...this.counters};
      const draft=this.party.map(a=>({...a}));
      let caster={...source};
      for(const target of targets){
        const t=this.sharedOrdinary?draft.find(a=>a.key===target.key)!:target;
        const formation=this.sharedOrdinary?{sourceProtected:!!caster.formationBack&&this.enemies.some(a=>alive(a)&&!a.formationBack),
          targetProtected:!!t.formationBack&&draft.some(a=>alive(a)&&!a.formationBack)}:this.formation(source,target);
        const result=resolveStockHit(this.sharedOrdinary?caster:source,t,normalized,random,counters,formation,this.sharedOrdinary);
        for(const d of result.random)this.rngAdvance(random,d);
        counters={...result.counters};if(this.sharedOrdinary){Object.assign(caster,result.source);Object.assign(t,result.target);}hits.push({target:target.key,result});
      }
      if(!hits.length)throw new Error('No eligible original all-party targets');
      try{this.assertStatusCapacity(hits);}catch(e){return block(String(e));}
      if(this.sharedOrdinary)Object.assign(source,caster);
      for(const hit of hits)Object.assign(this.party.find(p=>p.key===hit.target)!,hit.result.target);
      if(this.sharedOrdinary)this.installStatuses(hits);
      source.gauge=0;source.stocks=remaining;source.effectMarker=decision.group==='second'?(source.effectMarker&0xfbffffff)>>>0:(source.effectMarker|0x04000000)>>>0;
      this.rng=random;this.counters=counters;
      this.pending={source:source.key,target:'ABCD',result:hits[0].result,areaHits:hits,decision,
        stockUse:{itemId:item.id,name:item.name,actionId:action.id,before:decision.before,after:decision.after}};
      this.count++;
      return {kind:'action',action:structuredClone(this.pending)};
    }
    if(supportsRevivalHit(action))return block('Original enemy revival selection not migrated');
    if(supportsStatusClearHit(action))return block('Original enemy status-clear selection not migrated');
    if(!supportsStockHit(action,this.sharedOrdinary))return block(`Selected item ${item.id} (${item.name}), action ${action.id}, flags 0x${action.flags.toString(16)} not migrated`);
    const healing=this.sharedOrdinary?!!(action.flags&0x02000000):((action.flags&0xffff0000)>>>0)===0xe2000000;
    const selfBuff=this.sharedOrdinary&&decision.group==='recovery'&&[4,11].includes(action.field10);
    if(!selfBuff&&healing!==(decision.group==='recovery'))return block('Unsupported recovery/target group combination');
    // @35592 first calls @356DA even for a low-HP recovery choice; @353BB
    // overwrites its target with the actor itself. Preserve the first draw.
    const selection=this.selectEnemyTarget(random);
    const target=healing||selfBuff?source:selection.target;
    const remaining=consumeEnemyStock(source.stocks!,decision);
    const result=resolveStockHit(source,target,action,random,this.counters,this.formation(source,target),this.sharedOrdinary);
    try{this.assertStatusCapacity([{target:target.key,result}]);}catch(e){return block(String(e));}
    // Replay/validate draws before committing the isolated battle state.
    for(const d of result.random)this.rngAdvance(random,d);
    Object.assign(source,result.source);
    Object.assign(target,result.target);
    if(this.sharedOrdinary)this.installStatuses([{target:target.key,result}]);
    source.gauge=0;source.stocks=remaining;
    source.effectMarker=decision.group==='second'?(source.effectMarker&0xfbffffff)>>>0:(source.effectMarker|0x04000000)>>>0;
    this.rng=random;this.counters={...result.counters};this.fallbackCursor=selection.fallback;
    this.pending={source:source.key,target:target.key,targetDraw:selection.draw,result,decision,
      stockUse:{itemId:item.id,name:item.name,actionId:action.id,before:decision.before,after:decision.after}};
    this.count++;
    return {kind:'action',action:structuredClone(this.pending)};
  }
  private formation(source:RuntimeActor,target:RuntimeActor){
    const protectedByFront=(a:RuntimeActor)=>!!a.formationBack&&(a.side==='party'?this.party:this.enemies).some(b=>alive(b)&&!b.formationBack);
    return this.ordinaryContact?{sourceProtected:protectedByFront(source),targetProtected:protectedByFront(target)}:undefined;
  }
  private attack(source:RuntimeActor,target:RuntimeActor,random:OriginalRandom,targetDraw?:RandomDraw,context?:Phase15StockContext):BattleAction{
    return drainOriginalAction(this.attackSteps(source,target,random,targetDraw,context));
  }
  private *attackSteps(source:RuntimeActor,target:RuntimeActor,random:OriginalRandom,targetDraw?:RandomDraw,context?:Phase15StockContext):Generator<OriginalActionBoundary,BattleAction,void>{
    if(context){
      const action=this.catalog.action(source.actionId);
      const scripted=source.side==='enemy'&&supportsScriptedPhysicalAttack(action);
      if(!this.sharedOrdinary||action.animation!==1&&!scripted||!context.includePhysical||scripted&&!context.continuousFrames)
        throw new Error('Original ordinary attack phase not migrated');
      const q=yield* iterateOriginalStock({...context,followers:this.followers,...(scripted?{scriptedNormalAttack:true as const}:{})},action,source,target,[...this.party,...this.enemies],random,this.counters,false,
        {effects:this.statusEffects,tick:this.elapsed,base:key=>this.baseEffectStats(key)});
      this.commitPhase15Effects(q.effectCommit!);source.gauge=0;
      this.rng=q.random;this.counters=q.counters;
      this.pending={source:source.key,target:target.key,targetDraw,result:q.hits[0].result,phase15:q.execution};
      this.count++;return structuredClone(this.pending);
    }
    const result=resolvePhysicalHit(source,target,this.catalog.action(source.actionId),random,this.counters,
      source.side==='party'?'party':'direct',this.followers,this.formation(source,target),this.sharedOrdinary);
    // Normal equipment attacks may also allocate a phase23 actor.
    if(this.sharedOrdinary)this.assertStatusCapacity([{target:target.key,result}]);
    // Update the shared RNG only after the whole action succeeds.
    for(const d of result.random)this.rngAdvance(random,d);
    Object.assign(source,result.source,{gauge:0});Object.assign(target,result.target);
    if(this.sharedOrdinary)this.installStatuses([{target:target.key,result}]);
    this.rng=random;this.counters={...result.counters};
    this.pending={source:source.key,target:target.key,targetDraw,result};
    this.count++;
    return structuredClone(this.pending);
  }
  private rngAdvance(random:OriginalRandom,expected:RandomDraw){
    const actual=random.draw(expected.divisor);
    if(actual.cursor!==expected.cursor||actual.word!==expected.word)throw new Error('Random trace mismatch');
  }
  /** Explicit host boundary replacing the original animation callbacks.
   * Compatibility settles HP here; continuous mode uses 12F27.
   * @32F10 increments party critical byte;
   * @32B9F/32BBF consumes gauge and advances the party scan cursor.
   * @3040D/@303BF evaluate the projected roster after settlement.
   */
  complete():OutcomeCode{
    if(!this.pending)throw new Error('No pending action');
    const source=this.party.find(a=>a.key===this.pending!.source);
    for(const actor of [...this.party,...this.enemies].filter(a=>a.active)){
      if(!this.nativeHpDisplay){
        Object.assign(actor,settleHit(actor));
        actor.flags=(actor.flags&~0x10)>>>0; // compatibility boundary only
      }
    }
    const withdrawal=this.pending.withdrawal;
    if(withdrawal){
      const a=this.enemies.find(a=>a.key===this.pending!.source)!;
      if(withdrawal.kind==='delay')a.delayUpdates=withdrawal.remainingUpdates;
      else{
        // Original phase10: path completed OR no path slot -> type3,
        // clear 200000h. Keep HP distinct from a killed enemy.
        if(this.pending.nativeRetreat)a.nativeExit='retreat';
        else{a.positionOffset=withdrawal.plan.finalOffset;a.entityType=3;a.withdrawn=true;}
        a.effectMarker=((a.effectMarker&0xffff0000)|withdrawal.experienceAfter)>>>0;
        a.rewardMoney=withdrawal.moneyAfter;a.gauge=0;
        if(this.sharedOrdinary)a.withdrawalRate=(a.evadeWord>>>16)&255;
        delete a.delayUpdates;
      }
    }
    if(source){if(!this.pending.stance)this.counters.criticalCounter=(this.counters.criticalCounter+1)&255;this.partyCursor=(source.slot+1)%5;}
    if(!this.sharedOrdinary&&(this.sceneId===202&&this.encounterId===2||this.sceneId===222&&this.encounterId===4||this.ordinaryContact)){
      if(!source&&!this.pending.decision)this.replayable=false; // forced enemy attack is not original AI
      if(this.replayable){
        const {source:actor,target,partySkillUse}=this.pending;
        this.replayCommands.push(partySkillUse?{kind:'skill',source:actor,target,skillId:partySkillUse.skillId}:
          {kind:source?(this.pending.partyItemUse?'bandage':'party'):'enemy',source:actor,target});
      }
    }
    if(this.nativeSelection)this.nativeSelection=releaseOriginalTurn(this.nativeSelection,source?'party':'enemy');
    this.pending=undefined;this.refreshOutcome();this.acquireNativeSelection();
    return this.code;
  }
}
