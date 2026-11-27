import {BattleRuntime,alive,type BattlePartyInput} from '../battle/BattleRuntime.js';
import type {BattleCatalog,EncounterDefinition} from '../battle/BattleCatalog.js';
import type {BattleSettlement} from '../battle/BattleSettlement.js';
import {calculateEquipment,type ItemCatalog,type StatTriplet} from '../item/ItemCatalog.js';
import {insertSkillSlot} from '../battle/SkillSlots.js';
import {SM_BASE,SM_LENGTH} from '../save/DosSave.js';
import type {VMEvent,ScriptState} from '../script/ScriptVM.js';
import {validateChnaParty,type ChnaPartyState} from './ChnaParty.js';
import type {MapwWorldState} from './MapwWorldRuntime.js';

export type BattleRequest=Extract<VMEvent,{kind:'battle'}>;
export interface OrdinaryBattleRegisters {
  slots:{gaugeCap:number;evadeWord:number;runtimeFlags:number;persistentFlags:number}[];
  /** Current bounded engine only supports the observed 999 enemy cap. */
  enemyGaugeCap:number;
}
export function readOrdinaryBattleRegisters(sm:Uint8Array):OrdinaryBattleRegisters{
  if(sm.length!==SM_LENGTH)throw new Error('Invalid original SM battle register span');
  const v=new DataView(sm.buffer,sm.byteOffset,sm.byteLength),w=(a:number)=>v.getUint32(a-SM_BASE,true);
  if(w(0x6e141)!==0x24242424)throw new Error('Invalid original SM terminator');
  return {slots:Array.from({length:5},(_,i)=>({gaugeCap:w(0x63619+4*i),evadeWord:w(0x65879+4*i),
    runtimeFlags:w(0x5fdd9+4*i),persistentFlags:w(0x6d899+4*i)})),enemyGaugeCap:w(0x63619+5*4)};
}
export interface SharedBattleResources{catalog:BattleCatalog;items:ItemCatalog;registers:OrdinaryBattleRegisters}
export interface OrdinaryVictoryPlan{
  sceneId:number;encounterId:number;party:ChnaPartyState;settlement:BattleSettlement;
  positions:number[];direction:number;capturedControl:number;
}
/** One actual numeric battle owned by the current CHNA transaction.
 * No campaign IDs, no externally supplied outcome, no world mutation
 * before 46/48. Native choreography is not implied by numeric actions. */
export class ChnaBattleSession{
  private readonly engine:BattleRuntime;
  private readonly originalParty:ChnaPartyState;
  private readonly encounter:EncounterDefinition;
  private readonly capturedControl:number;
  private readonly items:ItemCatalog;
  private readonly actorIds:Set<number>;
  private readonly mapIds:Set<number>;
  private readonly explicitAnimations=new Map<number,{animation:number;advances:number}>();
  private readonly originalRequest:BattleRequest;
  get request(){return structuredClone(this.originalRequest);}

  constructor(request:BattleRequest,state:MapwWorldState,script:ScriptState,stream:Uint8Array,resources:SharedBattleResources){
    const p=state.chnaParty,c=state.chnaControls;
    if(request.special||request.sceneId!==state.entryId||!state.pendingScript||!p||!c||
       !state.chnaLead||!state.leader||state.chnaTemporaryLead||state.chnaLeadHidden||
       state.randomCursor===undefined)throw new Error('Ordinary battle requires original scene, bound party, RNG and control registers');
    validateChnaParty(p);
    const e=state.world.entry(state.entryId),r=resources.registers;
    if(r.slots.length!==5||r.enemyGaugeCap!==999||r.slots.some(s=>s.gaugeCap!==999||
      !Number.isSafeInteger(s.evadeWord)||s.evadeWord<0||s.evadeWord>0xffffffff||
      s.runtimeFlags!==0||s.persistentFlags!==0))
      throw new Error('Original special gauge/status registers not migrated');
    if(state.chnaLead.id!==p.slots[4].id||
      e.entities.records.slice(0,p.count).some((x,i)=>x.field00!==p.slots[i].id||x.field08!==17)||
      e.entities.records.slice(p.count,5).some(x=>x.field00))
      throw new Error('Ordinary battle roster/live-slot mismatch');
    if(p.slots.some((s,i)=>(i<p.count||i===4)&&(!s.hp||!s.level)))
      throw new Error('Original defeated or invalid entry roster not migrated');
    this.originalRequest=structuredClone(request);this.originalParty=structuredClone(p);this.capturedControl=c.control;
    this.items=resources.items;
    const enc=resources.catalog.encounter(request.encounterId);this.encounter=enc;
    const input:BattlePartyInput={
      party:[{id:p.slots[4].id}],followers:p.slots.slice(0,p.count).map(s=>({entityId:s.id})),
      entities:e.entities.records.map((x,i)=>i<5?{id:i<p.count?x.field00:0,type:i<p.count?17:3}:{id:x.field00,type:x.field08}),
      combatProfiles:p.slots.map((s,i)=>({slot:i,hp:s.hp,maxHp:s.maxHp,shownHp:s.hp,mp:s.mp,maxMp:s.maxMp,gauge:0,
        gaugeCap:r.slots[i].gaugeCap,actionParameter:s.level,evadeWord:r.slots[i].evadeWord,
        runtimeFlags:r.slots[i].runtimeFlags,persistentFlags:r.slots[i].persistentFlags,effectMarker:s.experience})),
      equipmentSlots:p.slots.map((s,i)=>({slot:i,equipment:s.equipment.slice(0,4),base:s.base.slice() as StatTriplet,
        calculated:s.calculated.slice() as StatTriplet,actionId:s.actionId,effectMask:s.effectMask})),
      rngCursor:state.randomCursor,inventory:script.inventory.map(x=>({...x})),skillSlots:p.slots.map(s=>s.skills.slice())
    };
    this.mapIds=new Set(e.entities.records.map(r=>r.field00));
    this.actorIds=new Set([...p.slots.slice(0,p.count).map(s=>s.id),p.slots[4].id,...enc.bindings.map(b=>b.entityId)]);
    this.engine=new BattleRuntime(resources.catalog,enc,e,input,stream,state.randomCursor,undefined,'shared-ordinary');
  }
  get snapshot(){return this.engine.snapshot;}
  get initialization(){return structuredClone(this.engine.initialization);}
  advance(limit=10000){return this.engine.advance(limit);}
  attack(target:string){return this.engine.attackParty(target);}
  enemy(){return this.engine.actEnemy(this.items);}
  item(id:number,target:string){return this.engine.useSharedStock(this.items,id,target,false);}
  skill(id:number,target:string){return this.engine.useSharedStock(this.items,id,target,true);}
  complete(){return this.engine.complete();}
  result(){return this.engine.settlement();}
  /** @1F9B1 / @20F5A use original live lookup after inverse
   * battle slot swaps. Preserve explicit GF requests separately from
   * the battle-entry world. No DOS combat animation is claimed. */
  presentation(op:0x1c|0x56,args:number[]){
    const id=args[0];
    if(id===65535)throw new Error('Original current-slot battle presentation not migrated');
    if(!this.actorIds.has(id)){
      if(this.mapIds.has(id))throw new Error('Original noncombat actor battle presentation not migrated');
      return undefined; // native lookup miss returns
    }
    if(op===0x1c){
      if(!Number.isInteger(args[1])||args[1]<1||args[1]>65535)throw new Error('Invalid original GF word');
      this.explicitAnimations.set(id,{animation:args[1],advances:0});
    }else{
      const a=this.explicitAnimations.get(id);
      if(!a)throw new Error('Original battle GF cursor not explicitly initialized');
      a.advances++;
    }
    return {id,...this.explicitAnimations.get(id)!};
  }
  /** @33F74, @341D4..34448, @34884..348F1 numeric writes.
   * Only all-active-survive ordinary restoration is supported.
   * All growth and learning are checked before any world write. */
  victoryPlan():OrdinaryVictoryPlan{
    const settlement=this.result(),r=settlement.reward,snap=this.snapshot;
    if(settlement.outcome!==2||!r)throw new Error('Original victory result required');
    const p=structuredClone(this.originalParty);
    const active=(i:number)=>i<p.count||i===4;
    if(r.survivors!==p.count+1||settlement.enemyReset.some(e=>!e.type3OnVictory||e.withdrawn))
      throw new Error('Original mixed survivors or special enemy cleanup not migrated');
    for(let i=0;i<5;i++){
      const s=p.slots[i],q=settlement.party[i],a=snap.party.find(x=>x.sourceSlot===i);
      if(!a||q.sourceSlot!==i||q.eligible!==active(i)||a.maxHp!==s.maxHp||a.maxMp!==s.maxMp||
        active(i)&&(a.entityId!==s.id||!alive(a)||a.mp===undefined))
        throw new Error('Original victory slot identity mismatch');
      if(!active(i))continue;
      const g=q.growth;
      if(!g?.complete||g.levelBefore!==s.level||g.experienceBefore!==s.experience)
        throw new Error('Original growth row unavailable');
      s.hp=q.hp;s.mp=a.mp!;
      s.experience=g.experienceAfter&65535;s.level=g.levelAfter;
      if(g.levelAfter>g.levelBefore){
        s.maxHp+=g.hpIncrease;s.maxMp+=g.mpIncrease;s.hp=s.maxHp;s.mp=s.maxMp;
        s.base=[s.base[0]+g.attackIncrease,s.base[1]+g.defenseIncrease,s.base[2]+g.rateIncrease];
        for(const skill of g.learning)s.skills=insertSkillSlot(s.skills,skill.itemId);
      }
      const calc=calculateEquipment(this.items,s.base as StatTriplet,s.equipment.slice(0,4));
      s.calculated=calc.stats;s.actionId=calc.actionId;s.effectMask=calc.effectMask;
    }
    p.creativePoints=(p.creativePoints+r.creativePoints)>>>0;validateChnaParty(p);
    // @2FA10 inverse permutation, @347C7..347EA anchors 0/1/3/4;
    // @34141 uses 589E4 (battle position 2) for independent lead.
    const f=this.encounter.partyPositions;
    return {sceneId:settlement.sceneId,encounterId:settlement.encounterId,party:p,settlement,
      positions:[f[0],f[1],f[3],f[4],f[2]],direction:this.encounter.partyDirection,capturedControl:this.capturedControl};
  }
}
