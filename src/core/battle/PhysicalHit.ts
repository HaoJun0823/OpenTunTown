import {ORIGINAL_STANCE_MASK,applyOriginalStanceAmount} from './OriginalStance.js';
import {supportsStatusHit,supportsPhysicalStatusHit,dispatchStatusHit,type BattleStatusApplication} from './BattleStatus.js';
import type {ActionDefinition} from './BattleCatalog.js';
import {normalAttackPower,physicalDefenseStage,resistanceStage} from './BattleMath.js';
import {OriginalRandom,type RandomDraw} from './OriginalRandom.js';

/** Local isolated combatants, not the entire original entity array. */
export interface HitActor{
  name:string;hp:number;maxHp:number;shownHp:number;previousHp:number;
  attack:number;defense:number;actionId:number;actionParameter:number;
  effectMask:number;evadeWord:number;gauge:number;flags:number;effectMarker:number;
  /** Original 5EB19 status bits, distinct from actor flags. */
  statusBits?:number;
  /** Original 67499 bit15 status immunity, independent of equipment resistance. */
  statusGuard?:number;
  /** 33168/3319D overwrite current/max HP without touching either display column.
   * Only the battle-local native target reset may set this provenance. */
  nativeHpReset?:true;
  /** Native 13F79, present only with the continuous display owner. */
  hpDisplayWord?:number;
  /** 12679 magnitude before HP/MP cap, seeded only by native display. */
  hitDisplayAmount?:number;
  /** Actual party MP columns; absent on unprojected enemy rows. */
  mp?:number;maxMp?:number;
}
export interface HitFormation {sourceProtected:boolean;targetProtected:boolean}
export interface HitCounters{evadeCounter:number;criticalCounter:number;suppressRandom:boolean}
export interface HitResult{
  source:HitActor;target:HitActor;counters:HitCounters;
  random:RandomDraw[];nextCursor:number;power:number;afterDefense:number;
  afterResistance:number;amount:number;kind:'damage'|'heal'|'miss'|'noop';
  doubled:boolean;lethal:boolean;trace:string[];
  status?:BattleStatusApplication;
  /** @32152 clears an existing defeat bit during a revival HP callback. */
  revived?:true;
  resource?:'mp';
}
const uint=(n:number,label:string,max=0xffffffff)=>{
  if(!Number.isSafeInteger(n)||n<0||n>max)throw new Error('Invalid '+label);
  return n;
};
export function newHitActor(data:Omit<HitActor,'shownHp'|'previousHp'|'flags'|'effectMarker'>):HitActor{
  const actor={...data,shownHp:data.hp,previousHp:data.hp,flags:0x80000000,effectMarker:0};
  validate(actor);return actor;
}
function validate(a:HitActor){
  for(const n of ['hp','maxHp','shownHp','previousHp','attack','defense','actionId','actionParameter','effectMask','evadeWord','gauge','flags','effectMarker'] as const)uint(a[n],n);
  if(a.statusGuard!==undefined)uint(a.statusGuard,'status guard');
  if(a.hpDisplayWord!==undefined)uint(a.hpDisplayWord,'HP display word');
  if(a.hitDisplayAmount!==undefined)uint(a.hitDisplayAmount,'hit display amount');
  if(a.mp!==undefined||a.maxMp!==undefined){
    uint(a.mp!,'MP');uint(a.maxMp!,'maximum MP');
    if(a.mp!>a.maxMp!)throw new Error('Unsupported MP state');
  }
  if(a.maxHp===0||(!a.nativeHpReset&&(a.hp>a.maxHp||a.shownHp>a.maxHp||a.previousHp>a.maxHp)))throw new Error('Unsupported HP state');
  // Only clean, active ordinary actors and the flags produced by our subset.
  // Do not treat arbitrary DOS statuses as equivalent to the clean experiment.
  if((a.flags&(0x7fffffe3&~ORIGINAL_STANCE_MASK))!==0)throw new Error('Special actor status not migrated');
}
/** @32239: commit pending displayed HP before another hit. Does not
 * recreate animation/visual timers. The explicit finish step is a lab control. */
export function settleHit(actor:HitActor):HitActor{
  validate(actor);
  const a={...actor};
  if(a.flags&8){a.hp=a.shownHp;a.previousHp=a.shownHp;a.flags=(a.flags&~8)>>>0;}
  // 32262 resets 13F79 unconditionally, even if there was no bit3.
  if(a.hpDisplayWord!==undefined)a.hpDisplayWord=0;
  return a;
}

/**
 * One already-selected ordinary physical attack (action flags 84000000).
 * Transcribes @356AB or @31001 power preparation, @3238A physical
 * branch, @325C5 effects, and HP-related writes in @3200D/@322F3.
 * Caller supplies isolated actor profiles, phase eligibility and counters.
 * No movement, hit-animation timing, AI, outcome or special actions.
 * RNG and actors are copied; a rejected input consumes nothing.
 */
export interface PhysicalPreparation{
  power:number;doubled:boolean;source:HitActor;counters:HitCounters;
  random:RandomDraw[];nextCursor:number;trace:string[];
}
/** @31001/@356AB: normal power and critical choice precede movement.
 * This stage never touches the target or runs damage/evasion. */
/** 356AB -> 31133 -> 356C5: the enemy's normal attack can
 * select a CHNA body (phase15) with the serialized bit19 set.
 * It is still a single-target physical preparation. */
export function supportsScriptedPhysicalAttack(action:ActionDefinition):boolean{
 return action.id!==0&&action.animation===15&&action.flags===0x84080000;
}
export function preparePhysicalAttack(source:HitActor,action:ActionDefinition,rng:OriginalRandom,counters:HitCounters,
 mode:'direct'|'party'='direct',followers=0,sharedRules=false):PhysicalPreparation{
  validate(source);uint(followers,'follower count',5);
  uint(counters.evadeCounter,'evade counter',255);uint(counters.criticalCounter,'critical counter',255);
  if(source.flags&4||action.id!==source.actionId||action.id===0||
     action.flags!==0x84000000&&!(sharedRules&&(supportsPhysicalStatusHit(action)||supportsScriptedPhysicalAttack(action))))
    throw new Error('Original physical preparation not supported');
  const s={...source},c={...counters},random=rng.fork(),draws:RandomDraw[]=[],trace:string[]=[];
  const draw=(divisor:number)=>{const d=random.draw(divisor);draws.push(d);return d.remainder;};
  let doubled=false;
  if(mode==='party'){
    // @3104B always draws mod 10, even when the byte counter is below threshold.
    const roll=draw(10),threshold=(followers+1)*4;
    if(c.criticalCounter>=threshold&&(roll>7||c.criticalCounter>=threshold+5)){
      doubled=true;c.criticalCounter=0;s.effectMarker=(s.effectMarker|0x10000000)>>>0;
    }
    trace.push(`31001 counter branch: roll ${roll}, threshold ${threshold}, doubled ${doubled}`);
  }
  const power=normalAttackPower(action,s.attack,doubled);
  return {source:s,counters:c,power,doubled,random:draws,nextCursor:random.cursor,trace};
}
/** FA-time numerical branch. Power and critical choice have already
 * been prepared. The supplied RNG is the actual cursor at FA. */
export function resolvePreparedPhysicalHit(source:HitActor,target:HitActor,action:ActionDefinition,
 rng:OriginalRandom,counters:HitCounters,prepared:Pick<PhysicalPreparation,'power'|'doubled'>,formation?:HitFormation,sharedRules=false):HitResult{
 if(action.id!==source.actionId||action.id===0||
    action.flags!==0x84000000&&!(sharedRules&&(supportsPhysicalStatusHit(action)||supportsScriptedPhysicalAttack(action))))
   throw new Error('Original physical callback not supported');
 uint(prepared.power,'prepared physical power');
 return resolveHit(source,target,action,rng,counters,'direct',0,formation,sharedRules,prepared);
}

export function resolvePhysicalHit(source:HitActor,target:HitActor,action:ActionDefinition,
  rng:OriginalRandom,counters:HitCounters,mode:'direct'|'party'='direct',followers=0,formation?:HitFormation,sharedRules=false):HitResult{
  if(action.id!==source.actionId||action.flags!==0x84000000&&!(sharedRules&&supportsPhysicalStatusHit(action))||action.id===0)throw new Error('Only ordinary physical action flags 84000000 are supported');
  return resolveHit(source,target,action,rng,counters,mode,followers,formation,sharedRules);
}

/** Narrow subset of original item/skill HP effects. @35592 loads action
 * power directly, strips low flags, sets 80000h. No normal attack addition.
 * Area, status and MP flags are rejected. The host has already chosen target.
 */
/** Original 32C32 / 32142: this bit admits a defeated target and
 * clears the defeat flag on HP recovery. Restrict the supported
 * callback to the observed single-target HP-recovery action shape. */
export function supportsRevivalHit(action:ActionDefinition):boolean{
  return action.id!==0&&action.basePower>0&&((action.flags&0xfff70000)>>>0)===0xe2100000;
}
export function supportsMpRecoveryHit(action:ActionDefinition):boolean{
 return action.id!==0&&action.basePower>0&&((action.flags&0xfff70000)>>>0)===0xe0010000;
}
export function supportsStockHit(action:ActionDefinition,sharedStatus=false):boolean{
  // @355CA/@355D4 strip low 16 bits and set the 80000h scheduling bit.
  // @32E3A uses it to serialize actions; @3238A..325C4 does not use
  // it as a damage/status effect. Normalize only that bit for this subset.
  const flags=(action.flags&0xfff70000)>>>0;
  if(action.id===0)return false;
  if(sharedStatus){
    // 31162 loads stock power, and 3239A selects physical defense/evasion
    // by bit26 independently of the phase. Admit the phase11 physical
    // stock shape (including optional self-target permission); mixed
    // element, status and healing combinations remain bounded.
    if(action.animation===11&&action.basePower>0&&(flags&0x84000000)>>>0===0x84000000&&!(flags&~0xa4000000))return true;
    if(supportsStatusHit(action)&&!supportsPhysicalStatusHit(action)||supportsRevivalHit(action)||supportsMpRecoveryHit(action))return true;
    // 3238A..325C4 tests individual bits rather than a switch on
    // observed ORC flag words. bit27 bypasses formation. bit22 has
    // no numeric branch; its presentation/selector meaning is
    // not implied. bit29 admits self, bit30 belongs to recovery.
    // Caller still owns the normalized area bit. MP (bit16),
    // physical (bit26), revival (bit20) and unknown flags cannot
    // slip through this ordinary stock domain.
    const allowed=0xebe00000;
    if((flags&0x80000000)&&!(flags&~allowed)&&
       (!(flags&0x40000000)||!!(flags&0x02000000)))return true;
  }
  return [0x80000000,0xa0000000,0xa1000000,0xa0800000,0xa0200000,0xe2000000].includes(flags);
}
export function resolveStockHit(source:HitActor,target:HitActor,action:ActionDefinition,
  rng:OriginalRandom,counters:HitCounters,formation?:HitFormation,sharedStatus=false):HitResult{
  if(!supportsStockHit(action,sharedStatus))throw new Error('Unsupported stock action flags');
  return resolveHit(source,target,action,rng,counters,'stock',0,formation,sharedStatus);
}
function resolveHit(source:HitActor,target:HitActor,action:ActionDefinition,
  rng:OriginalRandom,counters:HitCounters,mode:'direct'|'party'|'stock',followers:number,formation?:HitFormation,sharedStatus=false,prepared?:Pick<PhysicalPreparation,'power'|'doubled'>):HitResult{
  validate(source);validate(target);
  uint(counters.evadeCounter,'evade counter',255);uint(counters.criticalCounter,'critical counter',255);
  uint(followers,'follower count',5);
  const revival=sharedStatus&&mode==='stock'&&supportsRevivalHit(action);
  const mpRecovery=sharedStatus&&mode==='stock'&&supportsMpRecoveryHit(action);
  if(mpRecovery&&(target.mp===undefined||target.maxMp===undefined))
    throw new Error('Original MP recovery requires bound target MP columns');
  // 304DF / 32BEF / 31C75 use flags/type, not HP. The caller
  // owns the active/type gates. A clean zero-HP actor remains
  // eligible after 34898 clears temporary battle flags.
  if(source.flags&4||(target.flags&4)&&!revival||
     !sharedStatus&&(source.hp===0||target.hp===0))
    throw new Error('Cannot attack with or target a defeated actor');
  const s={...source},t={...target},c={...counters},random=rng.fork(),draws:RandomDraw[]=[],trace:string[]=[];
  const draw=(divisor:number)=>{const d=random.draw(divisor);draws.push(d);return d.remainder;};
  let doubled=false,status:BattleStatusApplication|undefined,skipHp=false;
  let power=action.basePower;
  if(mode!=='stock'){
    if(prepared){power=prepared.power;doubled=prepared.doubled;}
    else{
      const prep=preparePhysicalAttack(s,action,random,c,mode,followers,sharedStatus);
      for(const d of prep.random){
        const actual=random.draw(d.divisor);
        if(actual.cursor!==d.cursor||actual.word!==d.word||actual.remainder!==d.remainder)
          throw new Error('Original physical preparation RNG mismatch');
        draws.push(actual);
      }
      Object.assign(s,prep.source);Object.assign(c,prep.counters);trace.push(...prep.trace);
      power=prep.power;doubled=prep.doubled;
    }
  }
  let amount=0,afterDefense=0,afterResistance=0,kind:HitResult['kind']='noop',lethal=false,revived=false;
  if(power!==0){
    t.effectMarker=(t.effectMarker&0x1fffffff)>>>0;
    let heal=false,miss=false;
    if(mode==='stock'&&!(action.flags&0x04000000)){
      // @32432..324A6: stock without bit26 skips physical defense
      // subtraction and the physical evasion draw.
      afterDefense=power;amount=power;
      const groups=[[0x02000000,0x02000000],[0x01000000,0x80000],[0x00800000,0x2000],[0x00200000,0x80]];
      for(const [flag,bit] of groups)if(action.flags&flag){
        const effect=resistanceStage(amount,t.effectMask,bit);
        amount=effect.amount;if(effect.suppressRandom)c.suppressRandom=true;
        if(flag===0x02000000)heal=!effect.heal; // original XOR 1, then skip to random stage
        else if(effect.heal)heal=true;
        trace.push(`32432 effect group 0x${bit.toString(16)} -> ${amount}, recovery ${heal}`);
        if(flag===0x02000000)break;
      }
      afterResistance=amount;
    }else{
      afterDefense=physicalDefenseStage(power,t.defense);
      const effect=resistanceStage(afterDefense,t.effectMask,0x80000000);
      afterResistance=effect.amount;amount=effect.amount;heal=effect.heal;
      if(effect.suppressRandom)c.suppressRandom=true;
      const roll=draw(10),evade=t.evadeWord>>>24;
      miss=evade>=10||(roll<evade&&!(c.evadeCounter&1));
      trace.push(`3238A defense ${power} -> ${afterDefense}, effect -> ${afterResistance}, evasion ${roll}/${evade}`);
      if(miss){
        c.evadeCounter=(c.evadeCounter+1)&255;t.effectMarker=(t.effectMarker|0x20000000)>>>0;
        amount=0;kind='miss'; // early RET leaves 5901A untouched.
      }else if(roll<evade&&(c.evadeCounter&1))c.evadeCounter=0;
    }
    if(!miss){
      // @324CF..32533: back-row source/target is halved independently
      // if that side still has a front-row survivor, unless action bit
      // 08000000 bypasses protection. Before @3258B random bonus.
      if(formation&&!mpRecovery&&!(action.flags&0x08000000)){
        if(formation.sourceProtected){amount=amount>>>1;trace.push('324CF protected source: halve');}
        if(formation.targetProtected){amount=amount>>>1;trace.push('32511 protected target: halve');}
      }
      if(!mpRecovery&&t.flags&ORIGINAL_STANCE_MASK){
        const stance=applyOriginalStanceAmount(amount,t.flags);
        amount=stance.amount;t.flags=stance.flags;trace.push('32533 original stance modifier');
      }
      if(!c.suppressRandom){
        const divisor=((s.actionParameter&65535)>>>1)+2,bonus=draw(divisor)+1;
        amount=(amount+bonus)>>>0;trace.push(`3258B random bonus ${bonus} (divisor ${divisor})`);
        if(sharedStatus&&supportsStatusHit(action)){
          const q=dispatchStatusHit(action,s,t,draw);
          status=q.status;skipHp=q.skipHp;t.gauge=q.gauge;
          if(q.statusBits!==undefined)t.statusBits=q.statusBits;
          if(q.evadeWord!==undefined)t.evadeWord=q.evadeWord;
          trace.push('35929 '+q.status.kind);
        }
      }else trace.push('3257B random bonus suppressed');
      c.suppressRandom=false;kind=heal?'heal':'damage';
    }
    // @3200D calls @32239 before applying either an HP recovery or damage.
    if(!skipHp&&t.hpDisplayWord!==undefined)t.hitDisplayAmount=amount;
    if(skipHp){kind='noop';amount=0;trace.push('321BC status-only: no HP subtraction');}
    else if(mpRecovery){
      // 324B1 sets recovery latch2 and skips formation. 3209F
      // settles prior HP, sets the MP display marker, then adds
      // and caps the actual 12CB9 register against 12FD9.
      Object.assign(t,settleHit(t));t.flags=(t.flags|0x18)>>>0;
      t.effectMarker=(t.effectMarker|0x40000000)>>>0;
      t.mp=Math.min(t.maxMp!,t.mp!+amount);kind='heal';
      trace.push(`3209F MP recovery: ${t.mp}/${t.maxMp}`);
    }else{
    const settled=settleHit(t);Object.assign(t,settled);
    if(kind==='heal'||kind==='miss'){
      t.flags=(t.flags|0x18)>>>0;t.effectMarker=(t.effectMarker|0x80000000)>>>0;
      // @3213C adds the numeric HP first. @32142 tests the
      // actual action bit20 before the cap and displayed HP writes.
      t.hp=(t.hp+amount)>>>0;
      if(revival){
        revived=!!(t.flags&4);t.flags=(t.flags&~4)>>>0;
        trace.push('32152 revival: clear defeat bit and reset phase2');
      }
      t.hp=Math.min(t.maxHp,t.hp);t.shownHp=t.hp;t.previousHp=t.hp;
      trace.push(`3213C recovery path: HP ${t.hp}`);
    }else{
      t.flags=(t.flags|8)>>>0;
      if(t.hp<=amount){
        t.shownHp=0;t.gauge=0;t.flags=((t.flags|4)&~ORIGINAL_STANCE_MASK)>>>0;lethal=true;
        if(t.statusBits!==undefined)t.statusBits=0;
      }else{
        t.previousHp=t.hp;t.shownHp=t.hp-amount;
      }
      trace.push(`322F3 pending HP ${t.hp} -> ${t.shownHp}${lethal?' (defeat bit set)':''}`);
    }
  }
    }
  return {source:s,target:t,counters:c,random:draws,nextCursor:random.cursor,power,afterDefense,
    afterResistance,amount,kind,doubled,lethal,trace,...(status?{status}:{}),...(revived?{revived:true as const}:{}),...(mpRecovery?{resource:'mp' as const}:{})};
}
