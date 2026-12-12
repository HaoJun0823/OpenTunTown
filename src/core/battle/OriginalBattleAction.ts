import {AnimationCatalog,battleAnimationGate,type AnimationCursor,type AnimationFrame,type AnimationSound,type BattleTintRegisters} from '../scene/Animation.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import type {TileGrid} from '../graphics/MapGraphics.js';
import {planOriginalMarkedPath} from '../scene/OriginalMarkedPath.js';
import {originalPoolFree,writeOriginalPathBuffer,freeOriginalPathBuffer,readOriginalPathStep,commitOriginalPathStep,type OriginalPathPool} from '../scene/OriginalPathPool.js';
import type {RetreatPlan} from './EnemyWithdrawal.js';
import type {ActionDefinition} from './BattleCatalog.js';
import {originalImpactEvent,firstOriginalImpactPoolSlot,type OriginalImpactSlot,type OriginalImpactAnchor,type OriginalImpactEvent,type OriginalImpactStep} from './OriginalImpact.js';
import type {OriginalHitBarInput} from './OriginalBattleHud.js';
import type {OriginalHitNumberInput} from './OriginalHitNumbers.js';
import type {OriginalHitPoseEvent} from './OriginalHitReaction.js';
import type {HitActor,HitCounters,HitResult,PhysicalPreparation} from './PhysicalHit.js';
import type {OriginalHitDisplayMode,HitDisplayFrame} from './OriginalHitDisplay.js';
import type {BattleStatusEffect,BattleStatusEvent,EffectStats,NativeEffectRegisters} from './BattleEffectPool.js';
import {combatSlotMatches,type OriginalCombatSlot} from './OriginalCombatSlots.js';
import type {ChnaPaletteState} from '../scene/ChnaPalette.js';
export const BATTLE_TARGET_PARTY=0x41424344,BATTLE_TARGET_ENEMIES=0x46414c4c;
export const BATTLE_TARGET_NONE=0x4e4f4154;
export interface BattleActionNumericState{
 profiles:{slot:number;actor:HitActor;formationBack?:boolean;gaugeRate?:number;effectBase?:EffectStats}[];
 /** Staged copy of the actual formal 20-slot numeric owner.
  * No countdown advancement at 2FC56/2FBC1 action frame callbacks. */
 effectPool?:{effects:BattleStatusEffect<number>[];events:BattleStatusEvent<number>[];tick:number};
 physical?:Pick<PhysicalPreparation,'power'|'doubled'>;
 rngCursor:number;counters:HitCounters;
 hits:{source:number;target:number;result:HitResult}[];
}
import {resolveScriptId,type ScriptAddress} from '../script/ChapterScripts.js';

/** Phase15 @335B6 invokes low word of ORC field06 via 1EF71.
 * Do not infer a CHNA action script from ordinary phase1/11 records. */
export function originalActionScript(action:ActionDefinition,sceneChapter:number,activeChapter?:number):ScriptAddress|undefined{
 return action.animation===15?resolveScriptId(action.field06&65535,sceneChapter,activeChapter):undefined;
}
export interface BattleActionActor{
 slot:number;id:number;type:number;position:number;target:number;home:number;
 direction:number;animation:number;variant:number;phaseWord:number;movementWord:number;flags:number;
 hp:number;maxHp:number;nativeHpReset?:true;frame:AnimationFrame;cursor?:AnimationCursor;
 /** 14BF9 and 17179 influence the phase1 arrival GF selector. */
 actionKind:number;actionBits:number;actionWord:number;
 /** Native target-lock reference count 10419. Absent means not seeded. */
 targetLocks?:number;
 /** 10A59 is zeroed for every actor at 2FA8A. */
 savedAnimation?:number;
 /** Actual shared F479 path descriptor. A hidden phase10 slot
  * may retain the descriptor/busy byte until the battle reset. */
 pathSlot?:number;
 /** Relative E4D9 writes made by 1DCF6 and 1D10F. */
 pathPcDelta?:number;
 renderFlags?:number;
 /** BF59/C279 screen bases, not BC39 map anchor. */
 screenX?:number;screenY?:number;targetActorSlot?:number;
}
export interface BattleDelayFrame{
 slot:number;before:number;after:number;
}
export type BattleIdlePostHook=(state:BattleActionState,slot:number)=>void;
export type BattleDelayReturnHook=(state:BattleActionState,slot:number)=>{state:BattleActionState;frames:AnimationFrame[];sounds:AnimationSound[]};
export interface BattleExitFrame{
 slot:number;from:number;to:number;done:boolean;
 pathSlot?:number;released:boolean;cells:number[];
}
/** Original 113B9 home, FAB9 approach/return, and 17179
 * bit26/27 lifecycle. Only the selected party consumable route
 * is seeded; enemy item name panels are a separate dependency. */
export interface OriginalPartyCarry{
 itemId:number;slot:number;origin:number;approach?:number;bodyPhase:11|15;
 stage:'approach'|'body'|'return'|'done';
 frames:{phase:19|20|21;from:number;to:number;nextPhase:number;draws:number}[];
}
export interface BattleActionState{
 /** Last actual nonzero callback in this bounded main scan. Never written by 2FC56. */
 mainDispatch?:import('./OriginalDispatchLatch.js').OriginalMainDispatch;
 /** Phase5 effect carriers of a timed nested script, separate from numeric action ownership. */
 interludeEffects?:BattleStatusEffect<string>[];
 partyCarry?:OriginalPartyCarry;
 actors:BattleActionActor[];currentSlot:number;targetSlot:number;
 /** Actual map + five swapped slots + reserved type7 identities.
  * Only the explicitly projected actors own GF and numeric state. */
 liveSlots?:OriginalCombatSlot[];
 typeEdits?:{slot:number;id:number;from:number;to:number}[];
 /** Anonymous appended type12 actor, never an invented live ID.
  * Numeric source projection retains only copied stock inputs. */
 transientEffect?:{slot:number;poolSlot:number;casterSlot:number};
 partyDirection:number;enemyDirection:number;partyAnchor:number;enemyAnchor:number;
 /** Actual ordered enemy slot list (8ABC). Required for FALL. */
 enemySlots?:number[];
 /** 8B2A is the outer executing actor, not a second target selector. */
 dispatchSlot?:number;
 tint?:BattleTintRegisters;
 numeric?:BattleActionNumericState;
 nativeEffectClock?:true;
 nativeHitDisplay?:OriginalHitDisplayMode;
 nativeHitReactions?:true;
 hitPoseEvents?:OriginalHitPoseEvent[];
 /** Read-only projection at the last actual HP display pass. */
 hitNumberInputs?:OriginalHitNumberInput[];
 hitBarInputs?:OriginalHitBarInput[];
 /** Anonymous CEF9=20 / D539.high=18 rows, separately from
  * combatant numeric profiles. A released row is not a fake ID. */
 impacts?:OriginalImpactSlot[];
 impactEvents?:OriginalImpactEvent[];
 cancelledDelaySlots?:number[];
 hitDisplayFrames?:HitDisplayFrame[];
 /** 1C96E fills the 64000-byte VGA aperture. Ordered presentation
  * requests; no fabricated image composition or frame time. */
 videoFills?:{slot:number;index:number;bytes:number}[];
 frameUpdates?:number;
 /** Per-main-scan phase16 countdown input/output. Other-actor
  * 2FC56 sweeps never own or advance these 11099 words. */
 delayFrames?:BattleDelayFrame[];
 /** Shared map draft pool during the main scan, never a new
  * allocation namespace for combat. */
 pathPool?:OriginalPathPool;
 exitFrames?:BattleExitFrame[];
 /** Bounded logical 2DB6A delay journal, not DOS wall-clock timing. */
 timerTicks?:number;
 /** AC79/AC7D camera tile origins for explicit screen-base placement. */
 screenOrigin?:{x:number;y:number};
 palette?:ChnaPaletteState;
}
export type BattleActionOpcode=0x5a|0x5b|0x5c|0x5d|0x62|0x63|0x6d;
export type BattleActionContinuation={opcode:BattleActionOpcode;stage:'after-hit'|'after-frame'|'after-cleanup'};
export type BattleActionStep=
 |{kind:'advanced';state:BattleActionState;sounds:AnimationSound[];frames:AnimationFrame[]}
 |{kind:'frame-required'|'hit-required'|'cleanup-required';state:BattleActionState;continuation:BattleActionContinuation;sounds:AnimationSound[];frames:AnimationFrame[]}
 |{kind:'blocked';state:BattleActionState;reason:string;sounds:[];frames:[]};
export type PhysicalFrameStep=
 |{kind:'advanced'|'cleanup-required';state:BattleActionState;sounds:AnimationSound[];frames:AnimationFrame[]}
 |{kind:'blocked';state:BattleActionState;reason:string;sounds:[];frames:[]};
const u32=(v:number)=>Number.isInteger(v)&&v>=0&&v<=0xffffffff;
const u16=(v:number)=>Number.isInteger(v)&&v>=0&&v<=65535;
const signed=(v:number)=>(v<<16)>>16;
const dir=(v:number)=>{if(![0,2,4,6].includes(v))throw new Error('Invalid original combat direction');return v;};
const phase=(a:BattleActionActor)=>a.phaseWord>>>16;
function setPhase(a:BattleActionActor,n:number){a.phaseWord=((a.phaseWord&65535)|(n<<16))>>>0;}
export function setOriginalBattleVariant(a:BattleActionActor,n:number){
 a.variant=n;a.phaseWord=(a.phaseWord&0xffff00ff)>>>0;delete a.cursor;
}
/** 33B5D ordinary cleanup write set; target release is separate. */
export function clearOrdinaryReturnRegisters(a:BattleActionActor){
 a.phaseWord&=65535;
 a.flags=(a.flags&0xd168001f)>>>0;
 a.actionBits=(a.actionBits&0xfdffffff)>>>0;
}
function relative(anchor:number,word:number,direction:number){
 if(!u16(word)||!u32(anchor))throw new Error('Invalid native relative target');
 return (anchor+(direction===4?-signed(word):signed(word)))>>>0;
}
/** One native command loop iteration. The caller owns actual combat
 * effects and 2FC56/2FBC1 frame processing. They are deliberately
 * exposed as requests rather than treated as successful no-ops.
 * A continuation is accepted only via the stateful session below.
 * Numeric-hit, full global callbacks, special target sentinels and
 * post-action cleanup are separate dependencies, not guessed. */
export class OriginalBattleActionRuntime{
 constructor(private readonly animations:AnimationCatalog,private readonly grid:TileGrid,
   private readonly validateFrame:(f:AnimationFrame)=>void){}
 private actor(s:BattleActionState,slot=s.currentSlot){
  const a=s.actors.find(x=>x.slot===slot);
  if(!a||!a.id||a.type===3)throw new Error('Native combat slot is not bound');
  if(![a.position,a.target,a.home,a.phaseWord,a.movementWord,a.flags,a.hp,a.maxHp,a.actionKind,a.actionBits,a.actionWord].every(u32)||!a.maxHp||!a.nativeHpReset&&a.hp>a.maxHp)
    throw new Error('Invalid original combat actor registers');
  dir(a.direction);offsetToTile(this.grid,a.position);return a;
 }
 private formationDirection(s:BattleActionState,a:BattleActionActor){return dir(a.slot<5?s.partyDirection:s.enemyDirection);}
 private targetDirection(s:BattleActionState){
  if(s.targetSlot===BATTLE_TARGET_PARTY)return dir(s.enemyDirection);
  if(s.targetSlot===BATTLE_TARGET_ENEMIES)return dir(s.partyDirection);
  if(!Number.isInteger(s.targetSlot)||s.targetSlot<0||s.targetSlot>=200)
    throw new Error('Original combat target direction not migrated');
  this.actor(s,s.targetSlot);
  return dir(s.targetSlot<5?s.enemyDirection:s.partyDirection);
 }
 private draw(s:BattleActionState,a:BattleActionActor,frames:AnimationFrame[],sounds:AnimationSound[]){
  // 1CBD9 resolves variant2/7 using current HP, even when the
  // caller wrote variant2. Preserve this native highword update.
  if((a.variant===2||a.variant===7)&&this.animations.isBattleRemap(a.animation)){
    const variant=a.hp<=(a.maxHp>>>2)?7:2;
    if(variant!==a.variant){
      // 1CC4B clears EE39 when HP chooses a different GF remap.
      // Unlike 31E85 this branch does not reset AH.
      a.variant=variant;delete a.cursor;
    }
  }
  const q=this.animations.battleStep(a.animation,a.variant,a.direction,a.frame,
    {phaseWord:a.phaseWord,movementWord:a.movementWord,tint:s.tint,
      ...(a.savedAnimation?{savedAnimation:a.savedAnimation}:{})},a.cursor,(id,variant)=>
        (variant===2||variant===7)&&this.animations.isBattleRemap(id)?a.hp<=(a.maxHp>>>2)?7:2:variant);
  const f=q.cursor.frame;
  this.validateFrame(f);
  // 1CA79 replaces the old GF tile displacement, not accumulates
  // the same displacement on repeated image records.
  const p=offsetToTile(this.grid,a.position);
  const x=p.x-a.frame.tileOffsetX+f.tileOffsetX,y=p.y-a.frame.tileOffsetY+f.tileOffsetY;
  if(x<0||x>=this.grid.width||y<0||y>=this.grid.height)throw new Error('Native GF displacement outside decoded combat map');
  a.position=this.grid.dataOffset+4*(y*this.grid.width+x);
  a.frame={...f};a.cursor=q.cursor;a.phaseWord=q.battleRegisters!.phaseWord;a.movementWord=q.battleRegisters!.movementWord;
  if(q.battleRegisters!.tint)s.tint=q.battleRegisters!.tint.slice() as BattleTintRegisters;
  const restored=q.battleRegisters!.restoredAnimation;
  if(restored!==undefined){
    const prior=(a.animation|(a.variant<<16))>>>0,savedBefore=a.savedAnimation!;
    a.animation=restored&65535;a.variant=restored>>>16;
    a.savedAnimation=0;a.flags=(a.flags&~0x08000000)>>>0;
    (s.hitPoseEvents??=[]).push({kind:'restore',slot:a.slot,before:prior,after:restored,saved:0,savedBefore,flags:a.flags});
  }
  a.renderFlags=q.battleRegisters!.renderFlags??0;
  for(const index of q.battleRegisters!.videoFills??[]){
    if((s.videoFills?.length??0)>=10000)throw new Error('Original VGA fill journal budget exceeded');
    (s.videoFills??=[]).push({slot:a.slot,index,bytes:64000});
  }
  for(const link of q.battleRegisters!.linkedScreen??[]){
    const key=link.axis==='x'?'screenX':'screenY';
    if(!link.copyTarget){a[key]=0;continue;}
    const slot=a.slot===s.currentSlot?s.targetSlot:a.targetActorSlot;
    if(slot===undefined)throw new Error('Original linked-screen target selector not seeded');
    // Native EBP is a byte offset; >0x320 skips the copy.
    // The projection uses slot indices and the original raw sentinels.
    if(slot>200)continue;
    const target=s.actors.find(t=>t.slot===slot),value=target?.[key];
    if(value===undefined||!Number.isInteger(value)||value< -0x80000000||value>0xffffffff)
      throw new Error('Original linked-screen target register not seeded');
    a[key]=value;
  }
  a.flags=((a.flags&0xbfffffff)|q.cursor.flags|(q.cursor.cycleEnd?0x40000000:0))>>>0;
  frames.push({...f});sounds.push(...q.sounds);
 }
 private movement(s:BattleActionState,a:BattleActionActor,frames:AnimationFrame[],sounds:AnimationSound[]){
  // 31F6C calls the alternate direct-movement entry 1D9C8
  // movementWord.low16 times, retaining the old relative GF PC.
  // Combat mode bypasses occupancy (1DBD1). No map pointer wrap.
  const count=a.movementWord&65535;
  if(count<1||count>64)throw new Error('Original battle movement word outside bounded native loop');
  const prior=a.cursor?structuredClone(a.cursor):undefined;
  for(let n=0;n<count;n++){
    const p=offsetToTile(this.grid,a.position),t=offsetToTile(this.grid,a.target);
    if(p.y!==t.y){const dy=Math.sign(t.y-p.y);p.y+=dy;a.direction=dy<0?0:2;if(a.screenY!==undefined)a.screenY=(a.screenY+dy*8)|0;}
    if(p.x!==t.x){const dx=Math.sign(t.x-p.x);p.x+=dx;a.direction=dx<0?4:6;if(a.screenX!==undefined)a.screenX=(a.screenX+dx*8)|0;}
    a.position=this.grid.dataOffset+4*(p.y*this.grid.width+p.x);
    this.draw(s,a,frames,sounds);
  }
  // Restore only the original relative cursor. The visible frame,
  // delay/movement/flags and direction side effects are retained.
  if(prior)a.cursor={...prior,direction:a.direction,frame:{...a.frame}};
  else delete a.cursor;
  this.draw(s,a,frames,sounds);
 }
 /** 32E7A..32F02: marked party consumable enters phase19,
  * retains original home 113B9, and resets to movement variant4.
  * The actual item is debited by the enclosing atomic owner;
  * 93AA is already cleared for the native party branch. */
 beginPartyCarry(source:BattleActionState,itemId:number,bodyPhase:11|15):BattleActionState{
   const s=structuredClone(source),a=this.actor(s);
   if(s.partyCarry||a.slot>=5||phase(a)!==bodyPhase||!(a.flags&0x10000000)||
      a.actionBits&0x0c000000||!u16(itemId)||!itemId||itemId===6)
     throw new Error('Invalid original party consumable preparation');
   s.partyCarry={itemId,slot:a.slot,origin:a.position,bodyPhase,stage:'approach',frames:[]};
   a.actionBits=(a.actionBits|0x04000000)>>>0;
   setPhase(a,19);setOriginalBattleVariant(a,4);
   return s;
 }
 /** One invocation of 33896, 338CE or 33941. Unlike phase1,
  * these native handlers do not call the 31E42 animation gate.
  * Reuse 31F61's movement + GF writes rather than teleporting. */
 partyCarryFrame(source:BattleActionState):PhysicalFrameStep{
   try{
     const s=structuredClone(source),a=this.actor(s),c=s.partyCarry;
     if(!c||c.slot!==a.slot||!(a.actionBits&0x04000000)||
       !(c.stage==='approach'||c.stage==='return'))
       throw new Error('Original party consumable carrier not owned');
     const from=a.position,entry=phase(a),frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
     let cleanup=false;
     if(entry===19&&c.stage==='approach'){
       // 338AB uses BC39 +/- 0x14 (five tile columns).
       const x=offsetToTile(this.grid,a.position).x+(a.direction===4?-5:5);
       if(x<0||x>=this.grid.width)throw new Error('Original consumable approach crosses map row');
       a.target=relative(a.position,20,a.direction);offsetToTile(this.grid,a.target);
       c.approach=a.target;setPhase(a,20);
     }else if(entry===20&&c.stage==='approach'){
       if(c.approach!==a.target)throw new Error('Original consumable approach target lost');
       if(a.position!==a.target)this.movement(s,a,frames,sounds);
       else{
         // 338E6 draws the idle pose once before the real action.
         // Player slots skip the enemy 12-frame item name panel.
         setOriginalBattleVariant(a,2);this.draw(s,a,frames,sounds);
         setPhase(a,c.bodyPhase);
         a.actionBits=(a.actionBits|0x08000000)>>>0;c.stage='body';
       }
     }else if(entry===21&&c.stage==='return'){
       a.target=c.origin;
       if(a.position!==a.target)this.movement(s,a,frames,sounds);
       else{
         // 3395F clears special return and consumable bits, writes
         // ordinary type0, restores formation facing, then 33B3F.
         a.actionBits=(a.actionBits&0xf3fffffe)>>>0;a.type=0;
         const row=s.liveSlots?.find(t=>t.slot===a.slot);if(row)row.type=0;
         a.direction=this.formationDirection(s,a);c.stage='done';cleanup=true;
       }
     }else throw new Error('Original party consumable phase mismatch');
     if(c.frames.length>=4096)throw new Error('Original consumable callback budget exceeded');
     c.frames.push({phase:entry as 19|20|21,from,to:a.position,nextPhase:cleanup?0:phase(a),draws:frames.length});
     return {kind:cleanup?'cleanup-required':'advanced',state:s,frames,sounds};
   }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** CHNA09 @1F343: the high bit introduces a physical slot,
  * not an ID lookup. @2818A extends only the low byte of each word.
  * This writes the independent screen bases, not BC39/map position. */
 screenPosition(source:BattleActionState,args:readonly number[]):BattleActionStep{
  try{
    if(!args.length||!args.every(u16))throw new Error('Invalid original screen position words');
    const explicit=!!(args[0]&0x8000);
    if(args.length!==(explicit?3:2))throw new Error('Invalid original screen position layout');
    const slot=explicit?args[0]&0x7fff:source.currentSlot;
    const s=structuredClone(source),a=s.actors.find(a=>a.slot===slot);
    if(!a)throw new Error('Original screen position requires bound physical battle slot');
    const signed=(n:number)=>(n<<24)>>24;
    a.screenX=signed(args[explicit?1:0]);a.screenY=signed(args[explicit?2:1]);
    return {kind:'advanced',state:s,frames:[],sounds:[]};
  }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** The two simple CHNA GF instructions used by action scripts.
  * Selector FFFF is current slot only for 1C; other selectors are
  * first matching map IDs. Unbound row returns the native skip. */
 animation(source:BattleActionState,id:number,animation?:number):BattleActionStep{
  try{
    const s=structuredClone(source),slot=id===65535&&animation!==undefined?s.currentSlot:combatSlotMatches(s.actors,s.liveSlots,id)[0],
      a=s.actors.find(x=>x.slot===slot);
    const sounds:AnimationSound[]=[],frames:AnimationFrame[]=[];
    if(a){
      if(animation!==undefined){
        if(!u16(animation)||!(animation&0x7fff))throw new Error('Unsupported native battle animation word');
        a.animation=animation;a.variant=0;delete a.cursor;
      }
      this.draw(s,a,frames,sounds);
    }
    return {kind:'advanced',state:s,sounds,frames};
  }catch(error){return {kind:'blocked',state:source,reason:String(error),sounds:[],frames:[]};}
 }
 /** CHNA15 live field10: 1F86F writes B5F9 and calls 1C756.
  * GF progression resets its cursor on a direction change, even
  * with the same animation; no numeric hit or main scan occurs. */
 face(source:BattleActionState,slot:number,id:number,direction:number):BattleActionStep{
   try{
     if(![0,2,4,6].includes(direction))throw new Error('Invalid original result direction');
     const s=structuredClone(source),a=s.actors.find(x=>x.slot===slot&&x.id===id);
     if(!a||a.type===3||phase(a)!==0)throw new Error('Original result direction requires a resident idle battle actor');
     const frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
     a.direction=direction;this.draw(s,a,frames,sounds);
     if(phase(a)!==0)throw new Error('Original result direction changed unsupported phase');
     return {kind:'advanced',state:s,frames,sounds};
   }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** Shared 31EC3 arrival and 31FBD return preparation. */
 private arriveAttack(s:BattleActionState,a:BattleActionActor,frames:AnimationFrame[],sounds:AnimationSound[]){
   a.direction=this.targetDirection(s);
   const alt=!!(a.actionBits&0x10000000);
   // Unseeded actionKind0 is retained only for the historical
   // bounded script carrier; actual equipped action1 uses 3/9.
   const variant=a.actionKind===0||a.actionKind===1?(alt?9:3):(alt?(a.actionWord>>>8)&255:a.actionWord&255);
   setOriginalBattleVariant(a,variant);setPhase(a,2);a.type=20;this.draw(s,a,frames,sounds);
 }
 private beginReturn(s:BattleActionState,a:BattleActionActor,mirrorType=false){
   setOriginalBattleVariant(a,4);setPhase(a,3);a.target=a.home;a.type=0;
   const slot=mirrorType?s.liveSlots?.find(t=>t.slot===a.slot):undefined;if(slot)slot.type=0;
 }
 /** 310CB..31132: target-facing approach, measured in native
  * byte offsets. Action word 100F adds the second displacement.
  * No content-specific actor or encounter IDs. */
 preparePhysical(source:BattleActionState):BattleActionState{
   const s=structuredClone(source),a=this.actor(s),t=this.actor(s,s.targetSlot);
   if(!s.numeric?.physical||phase(a)!==1)throw new Error('Original physical power/phase not seeded');
   const right=this.formationDirection(s,t)===4;
   const width=t.frame.footprintWidth;
   if(!Number.isInteger(width)||width<0||width>255)throw new Error('Original target footprint not seeded');
   let offset=right?-16:width*4;
   if((a.actionWord&65535)===0x100f)offset+=right?-16:24;
   // 31117/31125 and 310E0 add/subtract bytes, without a
   // same-row check. Re-decode the final anchor when moving.
   // The true allocation boundary still rejects under/overflow.
   a.target=(t.position+offset)>>>0;offsetToTile(this.grid,a.target);
   a.home=a.position;setOriginalBattleVariant(a,4);
   if(s.numeric.physical.doubled)a.actionBits=(a.actionBits|0x10000000)>>>0;
   return s;
 }
 /** Shared 31EC3/31FBD/326E9 phase iteration. The caller owns
  * the actual hit and cleanup, and the global frame service.
  * This does not execute any synthetic CHNA opcodes. */
 physicalFrame(source:BattleActionState):PhysicalFrameStep{
   try{
     const s=structuredClone(source),a=this.actor(s),frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
     const out=():PhysicalFrameStep=>({kind:'advanced',state:s,frames,sounds});
     const gate=()=>{const q=battleAnimationGate(a.phaseWord);a.phaseWord=q.word;return q.ready;};
     switch(phase(a)){
       case 1:
         if(gate()){
           if(a.position!==a.target)this.movement(s,a,frames,sounds);
           else{
             this.arriveAttack(s,a,frames,sounds);
           }
         }
         return out();
       case 2:
         a.flags=(a.flags&0xbfffffff)>>>0;
         if(gate())this.draw(s,a,frames,sounds);
         return out();
       case 3:
         if(!gate())return out();
         if(a.position!==a.target){this.movement(s,a,frames,sounds);return out();}
         // 326E9 calls cleanup before the last formation-facing draw.
         setOriginalBattleVariant(a,2);return {kind:'cleanup-required',state:s,frames,sounds};
       default:throw new Error('Original physical phase not migrated');
     }
   }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 physicalAfterHit(source:BattleActionState):BattleActionState{
   const s=structuredClone(source),a=this.actor(s);
   if(phase(a)!==2||a.flags&0x20000000)throw new Error('Original physical hit continuation invalid');
   if(a.flags&0x40000000)this.beginReturn(s,a,true);
   return s;
 }
 physicalAfterCleanup(source:BattleActionState):BattleActionStep{
   try{
     const s=structuredClone(source),a=this.actor(s),frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
     if(phase(a)!==0)throw new Error('Original physical cleanup did not return idle phase');
     a.direction=this.formationDirection(s,a);this.draw(s,a,frames,sounds);
     return {kind:'advanced',state:s,frames,sounds};
   }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** 33221..3323C: clear FA/cycle, perform gated GF draw of
  * the transient type12 actor, then let 3200D consume FA.
  * No full 31C75 scheduler or extra independent effect animation. */
 phase11Frame(source:BattleActionState):BattleActionStep{
  try{
    const s=structuredClone(source),e=s.transientEffect;
    const a=s.actors.find(a=>a.slot===e?.slot);
    if(!e||!a||a.type!==12||a.id!==0||s.currentSlot!==a.slot||
       !s.liveSlots?.some(x=>x.slot===a.slot&&x.owner==='effect'&&x.type===12))
      throw new Error('Original phase11 temporary slot not allocated');
    a.flags=(a.flags&0x9fffffff)>>>0;
    const frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
    const gate=battleAnimationGate(a.phaseWord);a.phaseWord=gate.word;
    if(gate.ready){
      this.draw(s,a,frames,sounds);
      const f=a.frame;
      if(!Number.isInteger(f.offsetX)||f.offsetX< -128||f.offsetX>127||
         !Number.isInteger(f.offsetY)||f.offsetY< -128||f.offsetY>127||
         f.footprintWidth<0||f.footprintWidth>255||f.footprintHeight<0||f.footprintHeight>255)
        throw new Error('Original temporary GF requires explicit initial geometry');
    }
    return {kind:'advanced',state:s,frames,sounds};
  }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** 1F814 -> 1CBC9: type write followed by one GF draw.
  * The combat occupancy grid remains the bounded projection;
  * noncombat and effect actors require their real service owner. */
 typeEdit(source:BattleActionState,selector:number,type:number):BattleActionStep{
  try{
    if(!u16(selector)||!u16(type))throw new Error('Invalid original combat type edit');
    const s=structuredClone(source),matches=combatSlotMatches(s.actors,s.liveSlots,selector&0x7fff,!!(selector&0x8000));
    if(!matches.length)throw new Error('Native battle type edit requires bound live slot');
    const frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
    for(const slot of matches){
      const a=s.actors.find(a=>a.slot===slot)!;
      if((s.typeEdits?.length??0)>=10000)throw new Error('Original combat type edit journal budget exceeded');
      (s.typeEdits??=[]).push({slot,id:a.id,from:a.type,to:type});
      a.type=type;
      const live=s.liveSlots?.find(a=>a.slot===slot);if(live)live.type=type;
      if(a.animation&0x7fff)this.draw(s,a,frames,sounds);
      else a.flags=(a.flags&0xbfffffff)>>>0;
    }
    return {kind:'advanced',state:s,frames,sounds};
  }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** 30EED..30F27: a defeated active ORC bit12 actor is hidden
  * in the result bank, then its variant2 GF is refreshed. The
  * numeric bank, original field restore and reward are separate.
  * This is the final pose projection, not the preceding 50 scans. */
 resultDefeatedVisibility(source:BattleActionState,slots:readonly number[]):BattleActionStep{
   try{
     if(new Set(slots).size!==slots.length)throw new Error('Duplicate original result visibility slot');
     const s=structuredClone(source),frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
     for(const slot of [...slots].sort((a,b)=>a-b)){
       const a=s.actors.find(a=>a.slot===slot);
       if(!a||slot<5||!(a.flags&0x80000000)||!(a.flags&4)||phase(a)!==0)
         throw new Error('Original result visibility requires defeated idle enemy');
       a.type=3;const live=s.liveSlots?.find(x=>x.slot===slot);if(live)live.type=3;
       setOriginalBattleVariant(a,2);
       this.draw(s,a,frames,sounds);
       if(phase(a)!==0)throw new Error('Original result visibility changed unsupported phase');
     }
     return {kind:'advanced',state:s,frames,sounds};
   }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** Read-only projection of 33C51/33D6F/33D81 on the
  * already validated numeric retreat samples. Restrict to ordinary
  * party GF rows at undisplaced anchors. No main scan, path pool,
  * damage, RNG, or CHNA writes. Unsupported GF displacement or
  * audio/linked screen effects remain explicit preview limitations. */
 projectPartyRetreatPose(source:BattleActionState,rows:readonly {
   slot:number;id:number;position:number;direction:number;moving:boolean;released:boolean
 }[],phase:'prepared'|'sweep'|'final'):BattleActionStep{
  try{
   const s=structuredClone(source),frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
   if(!s.screenOrigin||new Set(rows.map(r=>r.slot)).size!==rows.length)
     throw Error('Invalid original retreat projection');
   for(const row of rows){
     const a=this.actor(s,row.slot);
     if(a.slot>=5||a.id!==row.id||a.frame.tileOffsetX||a.frame.tileOffsetY)
       throw Error('Original party retreat pose binding/displacement unsupported');
     if(phase==='final'){a.type=3;continue;}
     if(phase==='prepared'){
       if(a.position!==row.position)throw Error('Original retreat numeric/GF anchor mismatch');
       setOriginalBattleVariant(a,4);
     }else if(row.released)setOriginalBattleVariant(a,2);
     if(phase==='prepared'||row.moving||row.released){
       // During movement retain the same eight-pixel path delta
       // from the actual screen anchor, not a host interpolation.
       if(a.screenX===undefined||a.screenY===undefined)throw Error('Original retreat screen anchor missing');
       const from=offsetToTile(this.grid,a.position),to=offsetToTile(this.grid,row.position);
       a.screenX+=(to.x-from.x)*8;a.screenY+=(to.y-from.y)*8;
       a.position=row.position;
       if(row.moving)a.direction=dir(row.direction);
       const x=a.screenX,y=a.screenY;
       this.draw(s,a,frames,sounds);
       if(a.position!==row.position||a.frame.tileOffsetX||a.frame.tileOffsetY||a.screenX!==x||a.screenY!==y)
         throw Error('Original retreat GF displacement unsupported');
     }
   }
   if(sounds.length||s.videoFills?.length)throw Error('Original retreat GF side effect not migrated');
   return {kind:'advanced',state:s,frames,sounds};
  }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** Check the original stance GF descriptor before choice commit.
  * Evaluate a copy; first real draw still belongs to main scan. */
 validateIdleVariant(source:BattleActionActor){
   const a=structuredClone(source);
   const q=this.animations.battleStep(a.animation,a.variant,a.direction,a.frame,
     {phaseWord:a.phaseWord,movementWord:a.movementWord},a.cursor);
   this.validateFrame(q.cursor.frame);
 }
 /** 2FC56: ordered live-slot sweep. It does NOT advance gauges
  * or invoke the full 31C75 phase dispatcher, and must not step the
  * currently executing actor recursively. Phase18 uses 33861.
  * Global draw/update and MAPW are owned separately. */
 sweepOtherActors(source:BattleActionState):BattleActionStep{
  const excluded=source.dispatchSlot??source.currentSlot;
  // 2FC7E compares a physical offset even after the row is released.
  const row=source.liveSlots?.find(r=>r.slot===excluded);
  const inactive=source.dispatchSlot!==undefined&&row&&
    (row.type===3||row.entryFlags!==undefined&&!(row.entryFlags&0x80000000)||
      row.owner==='effect'&&row.type===7&&source.interludeEffects?.some(e=>e.poolSlot===row.effectPoolSlot));
  if(!source.actors.some(a=>a.slot===excluded)&&!inactive)
    return {kind:'blocked',state:source,reason:'Native 8B2A dispatch slot not bound',frames:[],sounds:[]};
  return this.sweepAnimationBank(source,excluded,false);
 }
 /** 31E71 for anonymous reserved type7 slots. 35CBE writes
  * GF404, PC0 and phase5, but not an entity ID or B5F9.
  * The original GF404 stream is identical for every direction;
  * validate that independence instead of inventing direction data.
  * Neither this callback nor 2FC56 advances the effect timer. */
 advanceEffectGF(source:NativeEffectRegisters):{registers:NativeEffectRegisters;frames:AnimationFrame[];sounds:AnimationSound[]}{
  const a=structuredClone(source);
  offsetToTile(this.grid,a.position);
  const gate=battleAnimationGate(a.phaseWord);a.phaseWord=gate.word;
  if(!gate.ready)return {registers:a,frames:[],sounds:[]};
  const initial=a.frame??{spriteId:0,frameWord:0,frameIndex:0,flipX:false,offsetX:-999,offsetY:-999,
    footprintWidth:999,footprintHeight:999,tileOffsetX:0,tileOffsetY:0};
  const evaluate=(direction:number)=>this.animations.battleStep(404,a.variant,direction,initial,
    {phaseWord:a.phaseWord,movementWord:a.movementWord},a.cursor?{...a.cursor,direction}:undefined);
  const q=evaluate(0),signature=(x:ReturnType<typeof evaluate>)=>JSON.stringify({...x,cursor:{...x.cursor,direction:0}});
  if([2,4,6].some(d=>signature(evaluate(d))!==signature(q)))
    throw new Error('Original GF404 requires unseeded effect direction');
  const f=q.cursor.frame,r=q.battleRegisters!;
  this.validateFrame(f);
  if(f.spriteId===0||f.offsetX===-999||f.offsetY===-999||f.footprintWidth===999||f.footprintHeight===999||
     f.tileOffsetX||f.tileOffsetY||r.tint||r.linkedScreen?.length||r.videoFills?.length)
    throw new Error('Original GF404 unowned inherited geometry');
  a.frame={...f};a.cursor=q.cursor;a.phaseWord=r.phaseWord;a.movementWord=r.movementWord;
  a.flags=((a.flags&0xbfffffff)|q.cursor.flags|(q.cursor.cycleEnd?0x40000000:0))>>>0;a.draws++;
  return {registers:a,frames:[{...f}],sounds:q.sounds};
 }
 /** 3226D copies target B5F9/BC39/BF59/C279, writes GF word,
  * relative PC0 and phase18, then directly calls 1C756 (no gate).
  * Only the verified full initial geometry / zero tile-displacement
  * subset can use the bounded anonymous register carrier. */
 screenBase(position:number,camera:{x:number;y:number}){
  const p=offsetToTile(this.grid,position);
  return {x:(p.x-camera.x)*8,y:(p.y-camera.y)*8};
 }
 seedImpact(poolBase:number,poolSlot:number,animation:number,target:OriginalImpactAnchor,tint?:BattleTintRegisters):OriginalImpactStep{
  if(!Number.isInteger(poolBase)||poolBase<5||poolBase+20>200||!Number.isInteger(poolSlot)||poolSlot<0||poolSlot>=20||
     !u16(animation)||!animation||target.screenX===undefined||target.screenY===undefined||
     ![target.screenX,target.screenY].every(n=>Number.isInteger(n)&&n>= -0x80000000&&n<=0xffffffff))
    throw new Error('Invalid original phase18 seed registers');
  dir(target.direction);offsetToTile(this.grid,target.position);
  const initial:AnimationFrame={spriteId:0,frameWord:0,frameIndex:0,flipX:false,offsetX:-999,offsetY:-999,
    footprintWidth:999,footprintHeight:999,tileOffsetX:0,tileOffsetY:0};
  const q=this.animations.battleStep(animation,0,target.direction,initial,{phaseWord:18<<16,movementWord:0,tint});
  const f=q.cursor.frame,r=q.battleRegisters!;this.validateImpactFrame(f,r,q.commands);
  const a:OriginalImpactSlot={poolSlot,slot:poolBase+poolSlot,type:20,animation,direction:target.direction,
    position:target.position,screenX:target.screenX,screenY:target.screenY,phaseWord:r.phaseWord,
    flags:(0x80080004|q.cursor.flags|(q.cursor.cycleEnd?0x40000000:0))>>>0,
    movementWord:r.movementWord,renderFlags:r.renderFlags??0,cursor:q.cursor,frame:{...f},draws:1,updates:0};
  return {impact:a,tint:r.tint,frames:[{...f}],sounds:q.sounds,events:[originalImpactEvent('allocate',a)],
    fills:(r.videoFills??[]).map(index=>({slot:a.slot,index,bytes:64000}))};
 }
 private validateImpactFrame(f:AnimationFrame,r:import('../scene/Animation.js').BattleAnimationRegisters,commands:number[]){
  this.validateFrame(f);
  if(!f.spriteId||f.offsetX< -128||f.offsetX>127||f.offsetY< -128||f.offsetY>127||
     f.footprintWidth<0||f.footprintWidth>255||f.footprintHeight<0||f.footprintHeight>255||
     f.tileOffsetX||f.tileOffsetY||r.linkedScreen?.length||r.restoredAnimation!==undefined||commands.includes(0xfb))
    throw new Error('Original phase18 requires unprojected inherited geometry/registers');
 }
 /** 33861 clears cycleEnd BEFORE the gate. Even an initial
  * single-image cycle does not release until a later draw sets bit30.
  * At release CEF9=3 and the entire D539 word is zero. */
 advanceImpact(source:OriginalImpactSlot,tint?:BattleTintRegisters):OriginalImpactStep{
  const a=structuredClone(source);
  if(a.type!==20||(a.phaseWord>>>16)!==18||!(a.flags&0x80000000)||
     a.updates>=4096||a.draws>=4096)throw new Error('Invalid original phase18 live row');
  a.flags=(a.flags&0xbfffffff)>>>0;a.updates++;
  const g=battleAnimationGate(a.phaseWord);a.phaseWord=g.word;
  if(!g.ready)return {impact:a,tint,events:[],frames:[],sounds:[],fills:[]};
  const q=this.animations.battleStep(a.animation,0,a.direction,a.frame,
    {phaseWord:a.phaseWord,movementWord:a.movementWord,tint},a.cursor);
  const r=q.battleRegisters!,f=q.cursor.frame;this.validateImpactFrame(f,r,q.commands);
  a.cursor=q.cursor;a.frame={...f};a.phaseWord=r.phaseWord;a.movementWord=r.movementWord;
  a.flags=(a.flags|q.cursor.flags|(q.cursor.cycleEnd?0x40000000:0))>>>0;
  a.renderFlags=r.renderFlags??0;a.draws++;
  const events=[originalImpactEvent('draw',a)],finished=!!(a.flags&0x40000000);
  if(finished){a.phaseWord=0;events.push(originalImpactEvent('release',a));}
  return {impact:finished?undefined:a,tint:r.tint,events,frames:[{...f}],sounds:q.sounds,
    fills:(r.videoFills??[]).map(index=>({slot:a.slot,index,bytes:64000}))};
 }
 /** Mutates only an already cloned action/idle draft. Allocate
  * against the same pool as type7 and the phase11 type12 row. */
 allocateImpact(s:BattleActionState,animation:number,sourceSlot:number,target:OriginalImpactAnchor,poolBase:number,reserved:readonly number[],
   frames:AnimationFrame[],sounds:AnimationSound[]){
  if(!animation)return;
  const impacts=s.impacts??(s.impacts=[]),used=[...reserved,...impacts.map(a=>a.poolSlot)];
  const poolSlot=firstOriginalImpactPoolSlot(used);
  const q=this.seedImpact(poolBase,poolSlot,animation,target,s.tint);
  impacts.push(q.impact!);impacts.sort((a,b)=>a.poolSlot-b.poolSlot);
  const row=s.liveSlots?.find(a=>a.slot===poolBase+poolSlot);
  if(row){if(row.type!==3||row.owner!=='effect')throw new Error('Original phase18 pool identity mismatch');row.type=20;}
  q.events[0].sourceSlot=sourceSlot;q.events[0].targetSlot=target.slot;
  this.acceptImpactStep(s,q,frames,sounds);
 }
 private acceptImpactStep(s:BattleActionState,q:OriginalImpactStep,frames:AnimationFrame[],sounds:AnimationSound[]){
  if(q.tint)s.tint=q.tint;
  (s.impactEvents??=[]).push(...q.events);
  (s.videoFills??=[]).push(...q.fills);
  if(s.impactEvents.length>10000||s.videoFills.length>10000)throw new Error('Original phase18 journal budget exceeded');
  frames.push(...q.frames);sounds.push(...q.sounds);
 }
 /** One actual appended-slot dispatch, allowing interleaved
  * type7 and phase18 in ascending shared pool order. */
 sweepImpact(s:BattleActionState,poolSlot:number,frames:AnimationFrame[],sounds:AnimationSound[]){
  const a=s.impacts?.find(a=>a.poolSlot===poolSlot);if(!a)return;
  const q=this.advanceImpact(a,s.tint);
  s.impacts=s.impacts!.filter(x=>x.poolSlot!==poolSlot);
  if(q.impact){s.impacts.push(q.impact);s.impacts.sort((a,b)=>a.poolSlot-b.poolSlot);}
  else{
    const row=s.liveSlots?.find(x=>x.slot===a.slot);
    if(row){if(row.type!==20)throw new Error('Original phase18 release slot mismatch');row.type=3;}
  }
  this.acceptImpactStep(s,q,frames,sounds);
 }
 /** 35468 / 30DDA: mark exit, save the current map anchor,
  * reset the running GF variant before updating the saved word. */
 prepareExitActor(source:BattleActionActor):BattleActionActor{
  const a=structuredClone(source);
  if(phase(a)!==0||a.targetLocks||a.flags&0x10000000||a.actionBits&0x08000000||a.slot<5||a.type===3||
     a.frame.tileOffsetX||a.frame.tileOffsetY)
    throw new Error('Original exit entry requires unowned enemy at an ordinary anchor');
  a.flags=(a.flags|0x200000)>>>0;a.home=a.position;setOriginalBattleVariant(a,4);return a;
 }
 /** 1C756 then 33D0B/1DCF6/1DCCC/1CD03, using the raw
  * byte-row remainder of the selected ORC anchor. Repeated explicit path installs overwrite F479, not old busy bytes. */
 installExitPath(source:BattleActionState,slot:number,anchor:number):{state:BattleActionState;plan:RetreatPlan;frames:AnimationFrame[];sounds:AnimationSound[]}{
  const s=structuredClone(source),a=this.actor(s,slot),frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
  if(!s.pathPool||!(a.flags&0x200000)||a.slot<5||![0,10].includes(phase(a)))
    throw new Error('Original exit path requires shared pool and prepared actor');
  if(!u32(anchor))throw new Error('Invalid original exit anchor');
  this.draw(s,a,frames,sounds);
  if(a.frame.tileOffsetX||a.frame.tileOffsetY)throw new Error('Original exit tile displacement needs live occupancy owner');
  const stride=this.grid.width*4,from=a.position,target=from-from%stride+anchor%stride;
  offsetToTile(this.grid,target);a.target=target;
  const index=originalPoolFree(s.pathPool);delete a.pathSlot;
  a.pathPcDelta=(a.pathPcDelta??0)+4;
  const q=index===undefined?undefined:planOriginalMarkedPath(this.grid,from,target,0,0,true,{zeroFootprintPass:true});
  if(index===undefined)a.pathPcDelta-=6;
  else{
    writeOriginalPathBuffer(s.pathPool,index,q!.rawBytes);
    if(q!.path)a.pathSlot=index;
  }
  setPhase(a,10);
  return {state:s,frames,sounds,plan:{sourceOffset:from,targetOffset:target,
    finalOffset:q?.path?target:from,width:0,height:0,pathOffsets:q?.path?.steps.map(x=>x.offset)??[],
    pathFound:!!q?.path,targetBlocked:false,disconnected:false,attempts:q?.attempts??0,backtracks:q?.backtracks??0}};
 }
 /** 33091 calls 1D10F directly, not the idle AH gate.
  * A successful movement draws once; FF releases without a draw.
  * Arrival may hide the actor with the FF still unconsumed. */
 private stepExitPath(s:BattleActionState,a:BattleActionActor,frames:AnimationFrame[],sounds:AnimationSound[]):BattleExitFrame{
  if(!s.pathPool||!(a.flags&0x200000)||a.slot<5||a.targetLocks||a.flags&0x10000000||a.actionBits&0x08000000)
    throw new Error('Original phase10 path/lock owner missing');
  const from=a.position,pathSlot=a.pathSlot,cells:number[]=[];let released=false;
  if(pathSlot!==undefined){
    const q=readOriginalPathStep(s.pathPool,pathSlot,this.grid,a.position);
    if(q.kind==='end'){freeOriginalPathBuffer(s.pathPool,pathSlot);delete a.pathSlot;released=true;}
    else{
      const p=offsetToTile(this.grid,a.position),t=offsetToTile(this.grid,q.offset);
      a.position=q.offset;a.direction=q.direction;
      if(a.screenX!==undefined)a.screenX=(a.screenX+(t.x-p.x)*8)|0;
      if(a.screenY!==undefined)a.screenY=(a.screenY+(t.y-p.y)*8)|0;
      a.pathPcDelta=(a.pathPcDelta??0)-2;
      commitOriginalPathStep(s.pathPool,pathSlot,q);cells.push(...q.cells);
      this.draw(s,a,frames,sounds);
      if(a.frame.tileOffsetX||a.frame.tileOffsetY)throw new Error('Original exit GF displaced the path anchor');
    }
  }
  const done=a.pathSlot===undefined||a.position===a.target;
  if(done){a.type=3;a.flags=(a.flags&~0x200000)>>>0;clearOrdinaryReturnRegisters(a);}
  return {slot:a.slot,from,to:a.position,done,pathSlot,released,cells};
 }
 /** 35449..35467: enemy delay selects variant4 and phase16.
  * 31E85 resets AH and the relative GF PC, not AL. */
 beginDelay(source:BattleActionActor):BattleActionActor{
  const a=structuredClone(source);
  if(phase(a)!==0||a.flags&0x10000000||a.targetLocks||a.actionBits&0x08000000)
    throw new Error('Original delay entry requires unowned idle actor');
  setOriginalBattleVariant(a,4);setPhase(a,16);return a;
 }
 /** 3362A calls 33B3F then 31E85 after the final draw. The
  * numeric owner handles the 30D6F return at the same scan. */
 finishDelay(source:BattleActionActor,enemyDirection:number):BattleActionActor{
  const a=structuredClone(source);
  if(phase(a)!==16||a.flags&0x10000000||a.targetLocks||a.actionBits&0x08000000)
    throw new Error('Original delay cleanup requires unowned phase16 actor');
  clearOrdinaryReturnRegisters(a);
  a.direction=dir(enemyDirection);setOriginalBattleVariant(a,2);return a;
 }
  /** 20C7F/20CF2 for a frozen ordinary combat row. This owner
   * handles only a fresh absolute path (no pre-existing F479 alias),
   * zero GF tile displacement, and the already decoded battle grid.
   * Direct fallback is a native placement, not a walked route.
   */
  interludePath(source:BattleActionState,slot:number,operation:'search'|'step',target?:number):BattleActionStep{
    return this.explicitBattlePath(source,slot,operation,target,'frozen');
  }
  /** Result CHNA runs after 2FA10 (cleared saved GF/target locks)
   * but before 2FAE9/34587 restore. It still owns the live enemy
   * geometry; unlike a timed callback it has no freeze-bit requirement.
   * The settled battle session is the authority for this entry. */
  resultPath(source:BattleActionState,slot:number,operation:'search'|'step',target?:number):BattleActionStep{
    return this.explicitBattlePath(source,slot,operation,target,'result');
  }
  private explicitBattlePath(source:BattleActionState,slot:number,operation:'search'|'step',target:number|undefined,owner:'frozen'|'result'):BattleActionStep{
    try{
      const s=structuredClone(source),a=this.actor(s,slot),frames:AnimationFrame[]=[],sounds:AnimationSound[]=[];
      if(!s.pathPool||!s.screenOrigin||a.slot<5||phase(a)!==0||owner==='frozen'&&!(a.flags&0x04000000)||
         a.targetLocks||a.flags&0x10200000||a.frame.tileOffsetX||a.frame.tileOffsetY||
         a.screenX===undefined||a.screenY===undefined)
        throw new Error('Original '+owner+' path requires an unlocked ordinary enemy and shared path bank');
      const draw=()=>{
        this.draw(s,a,frames,sounds);
        if(a.frame.tileOffsetX||a.frame.tileOffsetY||phase(a)!==0)
          throw new Error('Original interlude GF path displacement or phase not owned');
      };
      const place=(offset:number)=>{
        const screen=this.screenBase(offset,s.screenOrigin!);
        a.position=offset;a.screenX=screen.x;a.screenY=screen.y;draw();
      };
      const arrive=()=>{
        place(a.target);delete a.cursor;draw();
      };
      if(operation==='search'){
        if(target===undefined||!u32(target)||a.pathSlot!==undefined)
          throw new Error('Original interlude path needs fresh absolute target');
        offsetToTile(this.grid,target);
        // 1F833 clears target/behavior PC before the free-slot prescan.
        a.target=0;a.pathPcDelta=0;
        const index=originalPoolFree(s.pathPool);
        if(index===undefined)place(target);
        else{
          a.target=target;a.pathPcDelta=4;
          const path=planOriginalMarkedPath(this.grid,a.position,target,0,0,true,{zeroFootprintPass:true});
          writeOriginalPathBuffer(s.pathPool,index,path.rawBytes);
          if(path.path)a.pathSlot=index;else place(target);
        }
      }else{
        if(target!==undefined)throw new Error('Original interlude path step has no operand target');
        if(a.position===a.target||a.pathSlot===undefined)arrive();
        else for(let i=0;i<500;i++){
          const step=readOriginalPathStep(s.pathPool,a.pathSlot,this.grid,a.position);
          if(step.kind==='end'){
            freeOriginalPathBuffer(s.pathPool,a.pathSlot);delete a.pathSlot;arrive();break;
          }
          const from=offsetToTile(this.grid,a.position),to=offsetToTile(this.grid,step.offset);
          a.position=step.offset;a.direction=step.direction;
          a.screenX=(a.screenX+(to.x-from.x)*8)|0;a.screenY=(a.screenY+(to.y-from.y)*8)|0;
          a.pathPcDelta=((a.pathPcDelta??0)-2)>>>0;
          commitOriginalPathStep(s.pathPool,a.pathSlot,step);draw();
          const x=a.screenX>>>0;
          if(x>0xffffffb0||x<=400)break;
          if(i===499)throw new Error('Original interlude offscreen path budget exceeded');
        }
      }
      return {kind:'advanced',state:s,frames,sounds};
    }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
  }
 /** 31C75 phase-zero branch calls 31E71 before the global frame
  * pair. Share the gated GF interpreter with 2FC56, but do not
  * mistake an unimplemented nonzero phase for idle. */
 idleFrame(source:BattleActionState,delays:readonly {slot:number;remaining:number}[]=[],
   onDelayReturn?:BattleDelayReturnHook,afterSlot?:BattleIdlePostHook):BattleActionStep{
  if(new Set(delays.map(d=>d.slot)).size!==delays.length||
     delays.some(d=>!Number.isInteger(d.remaining)||d.remaining<1||d.remaining>50||
       !source.actors.some(a=>a.slot===d.slot&&phase(a)===16&&a.type!==3&&(a.flags&0x80000000))))
    return {kind:'blocked',state:source,reason:'Invalid original phase16 countdown bank',frames:[],sounds:[]};
  return this.sweepAnimationBank(source,undefined,true,delays,onDelayReturn,afterSlot);
 }
 private sweepAnimationBank(source:BattleActionState,excluded:number|undefined,idleOnly:boolean,
   delays:readonly {slot:number;remaining:number}[]=[],onDelayReturn?:BattleDelayReturnHook,afterSlot?:BattleIdlePostHook):BattleActionStep{
  try{
    let s=structuredClone(source);
    const frames:AnimationFrame[]=[],sounds:AnimationSound[]=[],slots=s.actors.map(a=>a.slot).sort((a,b)=>a-b);
    if(idleOnly){delete s.delayFrames;delete s.exitFrames;delete s.mainDispatch;}
    if(new Set(slots).size!==slots.length)throw new Error('Duplicate native battle slots');
    for(const slot of slots){
      const a=s.actors.find(a=>a.slot===slot)!;
      if(a.slot===excluded||!(a.flags&0x80000000)||a.type===3)continue;
      this.actor(s,a.slot);
       if(idleOnly&&phase(a)===10){
         s.mainDispatch={slot,phase:10};
         (s.exitFrames??=[]).push(this.stepExitPath(s,a,frames,sounds));
        afterSlot?.(s,slot);continue;
      }
      const delayed=idleOnly&&phase(a)===16?delays.find(d=>d.slot===a.slot):undefined;
      if(idleOnly&&phase(a)!==0&&!delayed)throw new Error('Original nonzero phase requires full dispatcher');
      if(delayed){s.mainDispatch={slot,phase:16};a.direction=dir(s.partyDirection);}
      if(phase(a)===18)a.flags=(a.flags&0xbfffffff)>>>0;
      const q=battleAnimationGate(a.phaseWord);a.phaseWord=q.word;
      if(q.ready){
        try{this.draw(s,a,frames,sounds);}
        catch(error){throw new Error(`Original GF slot ${a.slot} GF ${a.animation} variant ${a.variant}: ${String(error)}`);}
      }
      if(delayed){
        const after=delayed.remaining-1;
        (s.delayFrames??=[]).push({slot:a.slot,before:delayed.remaining,after});
        if(!after){
          const finished=this.finishDelay(a,s.enemyDirection);
          delete a.cursor;Object.assign(a,finished);
          if(onDelayReturn){
            const q=onDelayReturn(s,a.slot);s=q.state;
            frames.push(...q.frames);sounds.push(...q.sounds);
          }
        }
      }
      if(phase(a)===18&&a.flags&0x40000000){a.type=3;a.phaseWord=0;}
      if(idleOnly)afterSlot?.(s,slot);
    }
    return {kind:'advanced',state:s,frames,sounds};
  }catch(error){return {kind:'blocked',state:source,reason:String(error),frames:[],sounds:[]};}
 }
 /** Start a new opcode or resume after a completed real dependency.
  * Direct use is for deterministic core diagnostics; the owner
  * must not claim a requested hit/frame has completed by itself. */
 step(source:BattleActionState,op:BattleActionOpcode,args:readonly number[],continuation?:BattleActionContinuation):BattleActionStep{
  try{
    if(![0x5a,0x5b,0x5c,0x5d,0x62,0x63,0x6d].includes(op)||args.length!==([0x5a,0x62].includes(op)?1:op===0x63?2:0)||args.some(n=>!u16(n)))
      throw new Error('Invalid native battle action operands');
    if(continuation&&continuation.opcode!==op)throw new Error('Native battle continuation mismatch');
    const s=structuredClone(source),a=this.actor(s),sounds:AnimationSound[]=[],frames:AnimationFrame[]=[];
    const done=():BattleActionStep=>({kind:'advanced',state:s,sounds,frames});
    const request=(kind:'frame-required'|'hit-required'|'cleanup-required',stage:BattleActionContinuation['stage']):BattleActionStep=>
      ({kind,state:s,continuation:{opcode:op,stage},sounds,frames});
    const gate=()=>{const q=battleAnimationGate(a.phaseWord);a.phaseWord=q.word;return q.ready;};
    if(op===0x6d){a.flags=(a.flags|0x20000000)>>>0;return done();}
    if(op===0x63){
      const target=this.actor(s,s.targetSlot),anchor=args[0]===1?s.enemyAnchor:args[0]===2?s.partyAnchor:target.position;
      a.target=relative(anchor,args[1],a.direction);offsetToTile(this.grid,a.target);
      a.position=a.target;
      if(s.screenOrigin){
        const p=offsetToTile(this.grid,a.position);
        a.screenX=((p.x-s.screenOrigin.x)*8)|0;a.screenY=((p.y-s.screenOrigin.y)*8)|0;
      }else if(a.screenX!==undefined||a.screenY!==undefined)throw new Error('Original placement screen origin not seeded');
      this.draw(s,a,frames,sounds);
      a.target=target.position;return done();
    }
    if(op===0x5c)return continuation?done():request('frame-required','after-frame');
    if(continuation?.stage==='after-cleanup'){
      if(op!==0x5d||phase(a)!==0)throw new Error('Original cleanup must return phase zero');
      a.direction=this.formationDirection(s,a);this.draw(s,a,frames,sounds);
      return request('frame-required','after-frame');
    }
    if(op===0x5a&&!continuation){a.target=relative(a.target,args[0],a.direction);offsetToTile(this.grid,a.target);}
    if(op===0x62&&!continuation){
      a.direction=this.formationDirection(s,a);a.target=relative(a.position,args[0],a.direction);offsetToTile(this.grid,a.target);
      setOriginalBattleVariant(a,1);
    }
    if(op===0x5b){
      if(continuation?.stage!=='after-hit'){
        a.direction=this.targetDirection(s);a.flags=(a.flags&0xbfffffff)>>>0;
        if(gate())this.draw(s,a,frames,sounds);
        // 332B8 propagates the FA hit marker into the original
        // hit callback; without an owner the request stays pending.
        if(a.flags&0x20000000)return request('hit-required','after-hit');
      }else if(a.flags&0x20000000)throw new Error('Original hit callback has not consumed FA marker');
      if(a.flags&0x40000000){
        this.beginReturn(s,a);return done();
      }
      return request('frame-required','after-frame');
    }
    if(op===0x62){
      if(a.position===a.target){a.direction=this.formationDirection(s,a);return done();}
      this.movement(s,a,frames,sounds);return request('frame-required','after-frame');
    }
    // 5A/5D test completion *after* both global frame callbacks,
    // whereas 62 checks equality before the next movement.
    if(continuation?.stage==='after-frame'&&(op===0x5a?phase(a)===2:phase(a)===0))return done();
    if(gate()){
      if(a.position===a.target){
        if(op===0x5a){
          this.arriveAttack(s,a,frames,sounds);
        }else{
          // 326E9 -> 33B3F: ordinary cleanup only. The native
          // special marker selects phase21 and other side effects.
          setOriginalBattleVariant(a,2);
          if(a.actionBits&0x08000000||a.flags&0x10000000)
            return request('cleanup-required','after-cleanup');
          // The no-target-lock/no-special branch exits 33B3F
          // after these three writes. Other target lock effects
          // require their actual owner before the draw can occur.
          setPhase(a,0);a.flags=(a.flags&0xd168001f)>>>0;a.actionBits=(a.actionBits&0xfdffffff)>>>0;
          a.direction=this.formationDirection(s,a);this.draw(s,a,frames,sounds);
        }
      }else this.movement(s,a,frames,sounds);
    }
    return request('frame-required','after-frame');
  }catch(error){return {kind:'blocked',state:source,reason:String(error),sounds:[],frames:[]};}
 }
}
