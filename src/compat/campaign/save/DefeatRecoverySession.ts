import type {BattleSettlement} from '../../../core/battle/BattleSettlement.js';
import type {ProgressSlot} from '../../../core/battle/WebBattleProgress.js';
import {calculateEquipment,type ItemCatalog} from '../../../core/item/ItemCatalog.js';
import {exchangeInventory,validateInventory,type ItemStack} from '../../../core/item/InventoryExchange.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import type {ChapterScripts} from '../../../core/script/ChapterScripts.js';
import {rehearseDefeatSuffix} from './DefeatScriptRehearsal.js';
import {advanceToRecoveryPulse,tickWorldRecovery,projectHourAdvanceLoop,restoreBattleClockControl,type WorldRecoveryClock} from '../../../core/time/WorldRecoveryClock.js';
import type {planOrdinaryDefeat} from './DefeatRestorePlan.js';

export type DefeatRecoveryPlan=ReturnType<typeof planOrdinaryDefeat>;
const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const count=(bag:readonly ItemStack[],id:number)=>bag.filter(x=>x.id===id).reduce((n,x)=>n+x.count,0);
/** A native Web isolated draft, not DOS memory and not V3. It is
 * intentionally distinct from WebBattleProgress, whose committed
 * validator disallows active zero-HP members. No automatic healing. */
export class DefeatRecoverySession{
 private readonly initialSlots:ProgressSlot[];
 private slots:ProgressSlot[];
 private readonly bag:ItemStack[];
 private readonly consumed:number;
 private readonly equipment:ReturnType<typeof calculateEquipment>[];
 private readonly seed:ScriptState;
 private suffix?:ReturnType<typeof rehearseDefeatSuffix>;
 private worldClock?:WorldRecoveryClock;
 private updates=0;
 private pulse?:ReturnType<typeof advanceToRecoveryPulse>['pulse'];
 private clockLabel?:string;
 constructor(before:ScriptState,result:BattleSettlement,private readonly plan:DefeatRecoveryPlan,
   items:ItemCatalog,equipmentIds:readonly (readonly number[])[],private readonly chapters:ReadonlyMap<number,ChapterScripts>){
   const b=cloneScriptState(before),p=b.battle;
   if(!p||p.source!=='continuous-campaign-v30'||p.completed.join(',')!=='202/1'||!b.flags.includes(504)||
     [506,507,525,315].some(f=>b.flags.includes(f))||b.recordIds.join(',')!=='63'||
     result.sceneId!==202||result.encounterId!==2||result.outcome!==1||result.reward||result.initialCursor!==p.rngCursor||
     result.party.length!==5||result.rngCursor!==plan.rngCursor||plan.sceneId!==202||plan.encounterId!==2||
     !plan.retreatReplay||!plan.geometry||plan.complete!==false||!eq(plan.enemyReset,result.enemyReset)||
     !eq(plan.retainedParty,result.party.map(q=>({sourceSlot:q.sourceSlot,entityId:q.entityId,hp:q.hp,maxHp:q.maxHp})))||
     result.enemyReset.length!==2||result.enemyReset.some((e,i)=>e.entityId!==[562,545][i]||
       e.sceneEntityIndex!==[52,53][i]||e.hpAfter!==[45,40][i]||e.type3OnVictory)||
     equipmentIds.length!==5)throw new Error('Unsupported actual defeat recovery scope');
   this.plan=structuredClone(plan);
   this.slots=p.slots.map((s,i)=>{
     const q=result.party[i];
     if(q.sourceSlot!==i||q.entityId!==s.entityId||q.maxHp!==s.maxHp||q.eligible||q.growth||
       !Number.isSafeInteger(q.hp)||q.hp<0||q.hp>s.maxHp||s.active&&q.hp!==0||!s.active&&q.hp!==s.hp)
       throw new Error('Unsupported defeat party health or roster');
     // Ordinary physical/bandage subset uses no MP. Preserve the actual
     // entering MP, levels, experience and base attributes.
     return {...s,hp:q.hp,base:[...s.base]};
   });
   this.initialSlots=structuredClone(this.slots);
   const bag=result.inventoryAfter??b.inventory;
   validateInventory(bag);
   const used=count(b.inventory,331)-count(bag,331);
   if(!Number.isSafeInteger(used)||used<0||used>result.actions)throw new Error('Invalid battle consumable delta');
   let projected=b.inventory.map(x=>({...x}));
   for(let i=0;i<used;i++){
     const next=exchangeInventory(projected,331,0);
     if(!next)throw new Error('Missing battle consumable');projected=next;
   }
   if(!eq(projected,bag))throw new Error('Unexpected carried inventory delta');
   this.bag=projected;this.consumed=used;
   this.equipment=this.slots.map((s,i)=>calculateEquipment(items,s.base,equipmentIds[i]));
   // ScriptVM is intentionally seeded with the prebattle valid roster.
   // Only audio/flags from the verified suffix are imported. It cannot
   // serialize the defeated party or write back the campaign.
   this.seed={...b,inventory:this.bag.map(x=>({...x}))};
 }
 get snapshot(){
   const script=this.suffix?.state??this.seed;
   return structuredClone({kind:'defeat-recovery-rehearsal' as const,complete:false as const,commitAllowed:false as const,
     phase:this.suffix?(this.worldClock?'clock-experiment':'suffix-completed'):'restored-numeric-draft',
     money:script.money,inventory:this.bag,consumedBandages:this.consumed,creativePoints:this.seed.battle!.creativePoints,
     completed:this.seed.battle!.completed,rngCursor:this.plan.rngCursor,flags:script.flags,audio:script.audio,
     slots:this.slots.map((s,i)=>({...s,calculated:this.equipment[i].stats,actionId:this.equipment[i].actionId,effectMask:this.equipment[i].effectMask})),
     enemyReset:this.plan.enemyReset,leadCandidate:this.plan.geometry!.leadCandidate,followerAnchor:this.plan.retreatTile,
     pathSweeps:this.plan.retreatReplay!.sweeps,trace:this.suffix?.trace,
     clock:this.worldClock,clockLabel:this.clockLabel,clockCalls:this.updates,lastPulse:this.pulse});
 }
 /** A positive-HP roster for the ordinary numeric retry runtime only.
  * It is never accepted as a committed V3 checkpoint. */
 retryState():ScriptState{
   if(!this.suffix||!this.worldClock||this.slots.some(s=>s.active&&!s.hp))
     throw new Error('Recover both active members through an explicit clock experiment before walking/retrying');
   const state=structuredClone(this.suffix.state);
   state.battle={...state.battle!,rngCursor:this.plan.rngCursor,slots:structuredClone(this.slots)};
   return cloneScriptState(state);
 }
 finishSuffix(){
   if(this.suffix)throw new Error('Defeat suffix already rehearsed');
   this.suffix=rehearseDefeatSuffix(this.chapters,this.seed);
   return this.snapshot;
 }
 /** Explicit scenario after a hypothetical restoration. There is no
  * world-clock seed in V3: never read a different scene's SM0 time. */
 startClockExperiment(clock:WorldRecoveryClock,label:string,capturedControl:number){
   if(!this.suffix||this.worldClock||!label||label.length>120)throw new Error('Start a fresh explicit clock experiment after the suffix');
   if(!Number.isSafeInteger(clock.hour)||clock.hour<0||clock.hour>24)throw new Error('Invalid recovery scenario hour');
   const c={...clock,control:restoreBattleClockControl(clock.control,capturedControl)};
   tickWorldRecovery(c,this.slots,this.slots[4].level); // validation only
   this.worldClock=c;this.clockLabel=label;return this.snapshot;
 }
 stepClock(){
   if(!this.worldClock)throw new Error('No explicit world clock experiment');
   const r=advanceToRecoveryPulse(this.worldClock,this.slots,this.slots[4].level);
   this.worldClock=r.clock;this.slots=this.slots.map((s,i)=>({...s,hp:r.party[i].hp,mp:r.party[i].mp}));
   this.updates+=r.calls;this.pulse=r.pulse;return this.snapshot;
 }
 forceHourLoop(){
   if(!this.worldClock)throw new Error('No explicit world clock experiment');
   const r=projectHourAdvanceLoop(this.worldClock,this.slots,this.slots[4].level);
   this.worldClock=r.clock;this.slots=this.slots.map((s,i)=>({...s,hp:r.party[i].hp,mp:r.party[i].mp}));
   this.updates+=r.hours.length;this.pulse=undefined;return {snapshot:this.snapshot,hours:r.hours};
 }
 resetClock(){
   if(!this.suffix)throw new Error('No completed suffix rehearsal');
   this.worldClock=undefined;this.clockLabel=undefined;this.pulse=undefined;this.updates=0;
   this.slots=structuredClone(this.initialSlots);return this.snapshot;
 }
}
