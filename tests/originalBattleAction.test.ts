import {describe,it,expect} from 'vitest';
import {AnimationCatalog,battleAnimationGate,type AnimationFrame} from '../src/core/scene/Animation.js';
import {OriginalBattleActionRuntime,originalActionScript,type BattleActionActor,type BattleActionState,type BattleActionOpcode} from '../src/core/battle/OriginalBattleAction.js';
import {BattleActionScriptSession} from '../src/core/battle/BattleActionScriptSession.js';
import {ChapterScripts} from '../src/core/script/ChapterScripts.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import type {ActionDefinition} from '../src/core/battle/BattleCatalog.js';
import {OriginalBattleActionOwner,originalBattleHitTargets,originalBattleReturnCleanup} from '../src/core/battle/OriginalBattleActionOwner.js';
import {BATTLE_TARGET_PARTY,BATTLE_TARGET_ENEMIES,BATTLE_TARGET_NONE} from '../src/core/battle/OriginalBattleAction.js';
import {newHitActor,resolveStockHit,supportsStockHit,preparePhysicalAttack,resolvePreparedPhysicalHit,resolvePhysicalHit,type HitResult} from '../src/core/battle/PhysicalHit.js';
import {planBattleEffectAllocation,type BattleStatusEffect} from '../src/core/battle/BattleEffectPool.js';
import {OriginalRandom} from '../src/core/battle/OriginalRandom.js';
import {originalImpactAnimation,firstOriginalImpactPoolSlot} from '../src/core/battle/OriginalImpact.js';
import {applyOriginalHitReaction,originalAnimationWord} from '../src/core/battle/OriginalHitReaction.js';
import {planOriginalBattleReturn,planOriginalPartyReaction} from '../src/core/battle/OriginalBattleReturn.js';
import {writeOriginalPathBuffer,originalPoolBusy} from '../src/core/scene/OriginalPathPool.js';
import {resolveStockHitSequence} from '../src/core/battle/StockHitSequence.js';
import {iterateOriginalStock,executeOriginalStock,executePhase15Stock,originalPhase11TargetReset,nativeCombatSlot,numericHitProfile,rebindOriginalIdleActor,type Phase15StockContext} from '../src/core/battle/Phase15Stock.js';
import type {RuntimeActor} from '../src/core/battle/BattleRuntime.js';
import {originalCombatSlots,combatSlotMatches,syncOriginalEffectSlots} from '../src/core/battle/OriginalCombatSlots.js';
const frame:AnimationFrame={spriteId:1,frameIndex:0,frameWord:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1};
const grid={width:24,height:12,dataOffset:20,cells:new Uint32Array(288)};
const at=(x:number,y:number)=>20+4*(y*24+x);
function catalog(body:number[],prefix=false){
 const b=new Uint8Array(512),v=new DataView(b.buffer);
 v.setUint32(0,8,true);b.set([68,79,77,79],4);
 v.setUint32(8,32,true);v.setUint32(12,64,true);
 if(prefix){
   v.setUint16(32,0x4647,true);
   for(let i=0;i<11;i++)v.setUint16(34+2*i,2,true);
   [0xfc,3,0xfb,2].forEach((n,i)=>v.setUint16(64+2*i,n,true));
 }else for(let i=0;i<4;i++)v.setUint32(32+4*i,128,true);
 for(let i=0;i<4;i++)v.setUint32((prefix?72:64)+4*i,128,true);
 body.forEach((n,i)=>v.setUint16(128+2*i,n,true));
 return new AnimationCatalog(b);
}
const actor=(slot:number,id:number,x:number):BattleActionActor=>({slot,id,type:0,position:at(x,4),target:at(x,4),home:at(x,4),direction:slot<5?6:4,
 animation:1,variant:0,phaseWord:15<<16,movementWord:1,flags:0x80000000,hp:20,maxHp:20,
 frame:{...frame},actionKind:0,actionBits:0,actionWord:0});
const seed=():BattleActionState=>({actors:[actor(2,1,5),actor(6,7,15)],currentSlot:2,targetSlot:6,
 partyDirection:6,enemyDirection:4,partyAnchor:at(3,4),enemyAnchor:at(20,4)});
const action=(reference=1000):ActionDefinition=>({id:4,offset:0,animation:15,basePower:1,field04:0,field06:0x20000|reference,flags:0,field0e:0,field10:0,field14:4});
function chapters(words:number[]){
 const b=new Uint8Array(512+3400+words.length*2+2),v=new DataView(b.buffer);
 b[0]=77;b[1]=90;for(let i=0;i<1700;i++)v.setUint16(512+2*i,3400,true);
 words.forEach((n,i)=>v.setUint16(3912+2*i,n,true));v.setUint16(b.length-2,65535,true);
 return new Map([[10,new ChapterScripts(b)]]);
}
const end=0x4040;
describe('Original native phase15 action/GF interpreter',()=>{
 it('writes result actor facing and refreshes GF without mutating the numeric source',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,2,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors[1].phaseWord=0;
   const prior=structuredClone(s);
   const q=rt.face(s,6,7,6);
   expect(q.kind).toBe('advanced');expect(q.frames.length).toBe(1);
   expect(q.state.actors[1].direction).toBe(6);
   expect(q.state.actors[1].hp).toBe(prior.actors[1].hp);
   expect(q.state.actors[0]).toEqual(prior.actors[0]);expect(s).toEqual(prior);
   const again=rt.face(q.state,6,7,6);expect(again.kind).toBe('advanced');
   expect(again.frames[0].frameIndex).toBe(2);
   const back=rt.face(again.state,6,7,4);expect(back.kind).toBe('advanced');
   expect(back.frames[0].frameIndex).toBe(1);
 });
 it('rejects missing, hidden, active-phase and invalid-direction result targets transactionally',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors[1].phaseWord=0;
   const prior=structuredClone(s);
   for(const q of [rt.face(s,6,99,4),rt.face(s,6,7,3),rt.face(s,2,1,4),
      rt.face({...s,actors:s.actors.map(a=>a.slot===6?{...a,type:3}:a)},6,7,4)])
      expect(q.kind).toBe('blocked');
   expect(s).toEqual(prior);
 });
 it('reloads AL into AH only at the original gate and preserves the upper phase',()=>{
   expect(battleAnimationGate(0x000f0002)).toEqual({word:0x000f0202,ready:true});
   expect(battleAnimationGate(0x000f0202)).toEqual({word:0x000f0102,ready:false});
   expect(battleAnimationGate(0x000f0102)).toEqual({word:0x000f0002,ready:false});
 });
 it('consumes remap descriptor FC/FB and distinguishes stream FC change from same byte',()=>{
   const c=catalog([0xfd,2,0xfc,3,0xfb,5,1,0x444f,0xfc,7,0xfa,2,0x444f,0xffff],true);
   const a=c.battleStep(1,3,6,frame,{phaseWord:0x000f0901,movementWord:0x12340001});
   expect(a.battleRegisters).toEqual({phaseWord:0x000f0903,movementWord:0x12340005});
   expect(a.skippedBattleWords).toEqual([]);
   expect(a.cursor.frame.frameIndex).toBe(1);
   const b=c.battleStep(1,3,6,a.cursor.frame,a.battleRegisters!,a.cursor);
   expect(b.battleRegisters).toEqual({phaseWord:0x000f0007,movementWord:0x12340002});
   expect(b.cursor.flags).toBe(0x20000000);expect(b.cursor.cycleEnd).toBe(true);
   expect(a.cursor.frame.frameIndex).toBe(1);expect(frame.spriteId).toBe(1);
 });
 it('uses real ORC phase15 lowword references, not every action record as a script',()=>{
   expect(originalActionScript(action(1041),2,2)).toEqual({chapter:10,kind:'index',value:41});
   expect(originalActionScript({...action(),animation:11},2,2)).toBe(undefined);
   expect(originalActionScript(action(4000),2,10)).toEqual({chapter:10,kind:'offset',value:4000});
 });
 it('writes native 6D hit marker and 63 position relative to selected anchor, leaving source untouched',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed(),marked=rt.step(s,0x6d,[]);expect(marked.kind).toBe('advanced');
   expect(marked.state.actors[0].flags).toBe(0xa0000000);
   const q=rt.step(s,0x63,[1,65532]);expect(q.kind).toBe('advanced');
   expect(q.state.actors[0].position).toBe(at(19,4));expect(q.state.actors[0].target).toBe(at(15,4));
   expect(s.actors[0].position).toBe(at(5,4));expect(s.actors[0].flags).toBe(0x80000000);
 });
 it('preserves signed displacement and requests each native global frame until phase2 or return phase0',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors[0].target=at(10,4);
   let q=rt.step(s,0x5a,[65532]),n=0;
   while(q.kind==='frame-required'&&n++<20)q=rt.step(q.state,0x5a,[65532],q.continuation);
   expect(q.kind).toBe('advanced');expect(q.state.actors[0].position).toBe(at(9,4));expect(q.state.actors[0].phaseWord>>>16).toBe(2);
   const returned=structuredClone(q.state);returned.actors[0].target=returned.actors[0].home;returned.actors[0].phaseWord=3<<16;
   q=rt.step(returned,0x5d,[]);n=0;
   while(q.kind==='frame-required'&&n++<20)q=rt.step(q.state,0x5d,[],q.continuation);
   expect(q.kind).toBe('advanced');expect(q.state.actors[0].position).toBe(at(5,4));expect(q.state.actors[0].phaseWord>>>16).toBe(0);
   expect(s.actors[0].position).toBe(at(5,4));
 });
 it('62 resets formation direction and runs relative steps with explicit frame boundaries',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors[0].direction=4;let q=rt.step(s,0x62,[8]),n=0;
   while(q.kind==='frame-required'&&n++<20)q=rt.step(q.state,0x62,[8],q.continuation);
   expect(q.kind).toBe('advanced');expect(q.state.actors[0].position).toBe(at(7,4));expect(q.state.actors[0].direction).toBe(6);
 });
 it('5B pauses at actual FA marker; consumes no second hit and installs return phase only after owner',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([0xfa,1,0x444f,0xffff]),grid,()=>{});
   const m=new BattleActionScriptSession(rt,action(),chapters([0x5b,0x5c,end]),seed(),createScriptState(),4,2,10);
   const e=m.run();expect(e.kind).toBe('battle-action');if(e.kind!=='battle-action')throw Error();
   expect(e.request).toBe('hit-required');expect(m.snapshot.actors[0].flags).toBe(0xe0000000);
   const before=m.snapshot;expect(()=>m.advance()).toThrow();expect(m.snapshot).toEqual(before);expect(m.run()).toBe(e);
   let hits=0,frames=0;
   const owned=new BattleActionScriptSession(rt,action(),chapters([0x5b,0x5c,end]),seed(),createScriptState(),4,2,10,
     {hit:s=>{hits++;s.actors[0].flags=(s.actors[0].flags&0xdfffffff)>>>0;return s;},frame:s=>{frames++;return s;}});
   expect(owned.run().kind).toBe('battle-action');const next=owned.advance();
   expect(next.kind).toBe('battle-action');if(next.kind!=='battle-action')throw Error();
   expect(next.request).toBe('frame-required');expect(owned.snapshot.actors[0].phaseWord>>>16).toBe(3);
   expect(owned.advance().kind).toBe('end');expect(hits).toBe(1);expect(frames).toBe(1);
 });
 it('publishes MAPW register writes to the next CHNA instruction without touching numeric RNG',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed(),initial=createScriptState(),seen:number[]=[];
   const m=new BattleActionScriptSession(rt,action(),chapters([0x1a,0,7,0x5c,0x18,0,0x5c,end]),s,initial,4,2,10,
     {frame:(state,script)=>{
       seen.push(script.variables[0]);
       const variables=script.variables.slice();variables[0]+=2;
       return {state,frames:[],sounds:[],registers:{flags:[42],variables}};
     }});
   expect(m.run().kind).toBe('battle-action');expect(m.advance().kind).toBe('battle-action');
   expect(m.scriptSnapshot.variables[0]).toBe(10);
   expect(m.advance().kind).toBe('end');expect(seen).toEqual([7,10]);
   expect(m.scriptSnapshot.variables[0]).toBe(12);expect(m.scriptSnapshot.flags).toEqual([42]);
   expect(initial.flags).toEqual([]);expect(initial.variables[0]).toBe(0);
 });
 it('keeps synchronized registers across repeated boundaries of one suspended action instruction',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed(),initial=createScriptState(),seen:number[]=[];
   const m=new BattleActionScriptSession(rt,action(),chapters([0x62,16,0x18,0,end]),s,initial,4,2,10,
     {frame:(state,script)=>{
       seen.push(script.variables[0]);const variables=script.variables.slice();variables[0]++;
       return {state,frames:[],sounds:[],registers:{flags:[17],variables}};
     }});
   let e=m.run();for(let i=0;e.kind==='battle-action'&&i<30;i++)e=m.advance();
   expect(e.kind).toBe('end');expect(seen.length>1).toBe(true);
   expect(seen).toEqual(seen.map((_,i)=>i));expect(m.scriptSnapshot.variables[0]).toBe(seen.length+1);
   expect(m.scriptSnapshot.flags).toEqual([17]);expect(s.actors[0].position).toBe(at(5,4));
 });
 it('rejects malformed register publication before accepting the action cursor',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const m=new BattleActionScriptSession(rt,action(),chapters([0x5c,end]),seed(),createScriptState(),4,2,10,
     {frame:(state,script)=>({state,frames:[],sounds:[],registers:{flags:[1600],variables:script.variables}})});
   const e=m.run(),before=m.snapshot;expect(()=>m.advance()).toThrow();
   expect(m.event).toBe(e);expect(m.snapshot).toEqual(before);expect(m.scriptSnapshot.flags).toEqual([]);
 });
 it('requires the special/target-lock cleanup owner rather than fabricating phase0',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors[0].flags|=0x10000000;s.actors[0].flags>>>=0;
   const q=rt.step(s,0x5d,[]);expect(q.kind).toBe('cleanup-required');expect(q.state.actors[0].phaseWord>>>16).toBe(15);
   expect(s.actors[0].variant).toBe(0);
 });
 it('rejects out-of-grid, unbound and wrong callback state without mutating source',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed();expect(rt.step(s,0x62,[32767]).kind).toBe('blocked');
   const m=new BattleActionScriptSession(rt,action(),chapters([0x5c,end]),s,createScriptState(),4,2,10,
     {frame:x=>{x.actors[0].id=42;return x;}});
   const e=m.run(),before=m.snapshot;expect(()=>m.advance()).toThrow();expect(m.run()).toBe(e);expect(m.snapshot).toEqual(before);
 });
});

const stream=new Uint8Array(8192);
function stockAction(area=false):ActionDefinition{return {...action(),basePower:5,flags:(area?0x90080000:0x80080000)>>>0};}
function numericSeed(){
 const s=seed();s.enemySlots=[6];s.actors[1].phaseWord=0;s.actors[1].targetLocks=1;
 s.numeric={rngCursor:0,counters:{evadeCounter:0,criticalCounter:0,suppressRandom:false},hits:[],
   profiles:s.actors.map(a=>({slot:a.slot,actor:newHitActor({name:'slot '+a.slot,hp:a.hp,maxHp:a.maxHp,attack:8,defense:2,
      actionId:4,actionParameter:2,effectMask:0,evadeWord:0,gauge:0})}))};
 return s;
}
describe('Native phase15 callback consumers',()=>{
 it('GF F4 emits a full VGA fill in the native presentation owner and advances the same cursor',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([0xf4,0xf4,1,0x444f,0xffff]),grid,()=>{});
   const s=seed(),q=rt.animation(s,s.actors[0].id);
   expect(q.kind).toBe('advanced');
   expect(q.state.videoFills).toEqual([{slot:s.actors[0].slot,index:15,bytes:64000},{slot:s.actors[0].slot,index:15,bytes:64000}]);
   expect(q.frames.length).toBe(1);expect(q.frames[0].frameIndex).toBe(1);
   expect(s.videoFills).toBe(undefined);
 });
 it('consumes real F6 tint bytes and F5 transient rendering bit only in combat GF',()=>{
   const c=catalog([0xf6,0x0201,0x0403,0x0605,0xf5,1,0x444f,2,0x444f,0xffff]);
   const a=c.battleStep(1,0,6,frame,{phaseWord:0,movementWord:1});
   expect(a.battleRegisters).toEqual({phaseWord:0,movementWord:1,tint:[1,2,3,4,5,6],renderFlags:0x20000});
   const b=c.battleStep(1,0,6,a.cursor.frame,a.battleRegisters!,a.cursor);
   expect(b.battleRegisters?.tint).toEqual([1,2,3,4,5,6]);expect(b.battleRegisters?.renderFlags).toBe(undefined);
   expect(()=>c.begin(1,0,frame)).toThrow();
 });
 it('sweeps only active nonhidden slots except the outer dispatch slot and hides phase18 on cycle end',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=numericSeed();
   s.actors[1].phaseWord=18<<16;
   const inactive=actor(7,8,16);inactive.flags=0;
   const hidden=actor(8,9,17);hidden.type=3;
   const delayed=actor(9,10,18);delayed.phaseWord=0x201;
   s.actors.push(inactive,hidden,delayed);
   const q=new OriginalBattleActionOwner(rt,stockAction(),stream).frame(s);
   expect(q.frames.length).toBe(1);expect(q.state.frameUpdates).toBe(1);
   expect(q.state.actors[0]).toEqual(s.actors[0]);
   expect(q.state.actors[1].type).toBe(3);expect(q.state.actors[1].phaseWord).toBe(0);
   expect(q.state.actors[2]).toEqual(inactive);expect(q.state.actors[3]).toEqual(hidden);
   expect(q.state.actors[4].phaseWord).toBe(0x101);expect(s.actors[1].type).toBe(0);
 });
 it('uses actual stock hit kernel only when FA is set, preserving uncommitted HP and exact RNG',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([0xfa,1,0x444f,0xffff]),grid,()=>{});
   const s=numericSeed(),owner=new OriginalBattleActionOwner(rt,stockAction(),stream);
   const m=new BattleActionScriptSession(rt,stockAction(),chapters([0x5b,0x5c,end]),s,createScriptState(),4,2,10,owner.owners());
   expect(m.run()).toEqual({kind:'battle-action',opcode:0x5b,request:'hit-required'});
   const expected=resolveStockHit(s.numeric!.profiles[0].actor,s.numeric!.profiles[1].actor,stockAction(),new OriginalRandom(stream),s.numeric!.counters,undefined,true);
   expect(m.snapshot.numeric?.rngCursor).toBe(0);
   expect(m.advance()).toEqual({kind:'battle-action',opcode:0x5c,request:'frame-required'});
   const q=m.snapshot;
   expect(q.numeric!.hits.length).toBe(1);
   expect(q.numeric!.profiles[1].actor.shownHp).toBe(expected.target.shownHp);
   expect(q.numeric!.profiles[1].actor.hp).toBe(expected.target.hp);
   expect(q.numeric!.rngCursor).toBe(expected.nextCursor);
   expect(()=>owner.hit(q)).toThrow();
   expect(m.advance().kind).toBe('end');expect(m.snapshot.numeric!.hits.length).toBe(1);
   expect(m.snapshot.frameUpdates).toBe(1);expect(s.numeric!.rngCursor).toBe(0);
 });
 it('uses ordered FALL slots, skips original bit2/19/type3/bit21 and applies sequential RNG',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=numericSeed(),a=stockAction(true);s.targetSlot=BATTLE_TARGET_ENEMIES;
   s.actors[0].flags=0xa0000000;
   for(let slot=7;slot<=11;slot++){
     const t=actor(slot,slot+1,slot+2);s.actors.push(t);
     s.numeric!.profiles.push({slot,actor:{...s.numeric!.profiles[1].actor}});
   }
   s.enemySlots=[11,7,6,8,9,10];s.actors.find(a=>a.slot===7)!.flags=0x80000004;
   s.actors.find(a=>a.slot===8)!.flags=0x80080000;
   s.actors.find(a=>a.slot===9)!.type=3;s.actors.find(a=>a.slot===10)!.flags=0x80200000;
   expect(originalBattleHitTargets(s)).toEqual([11,6]);
   // Original 33374 checks bit19, not bit3. A pending HP
   // target is still visited and the callback settles its prior HP.
   s.actors.find(a=>a.slot===8)!.flags=0x80000008;
   expect(originalBattleHitTargets(s)).toEqual([11,6,8]);
   s.actors.find(a=>a.slot===8)!.flags=0x80080000;
   const q=new OriginalBattleActionOwner(rt,a,stream).hit(s);
   expect(q.numeric!.hits.map(h=>h.target)).toEqual([11,6]);expect(q.numeric!.rngCursor).toBe(8);
   expect(q.numeric!.profiles.find(p=>p.slot===11)!.actor.shownHp).toBe(14);
   expect(q.numeric!.profiles.find(p=>p.slot===7)!.actor.shownHp).toBe(20);
   expect(s.numeric!.hits.length).toBe(0);
 });
 it('cleanup decrements a direct lock, honors sentinels, and clears only eligible area lock bits',()=>{
   const s=numericSeed();s.actors[0].phaseWord=0x00030201;s.actors[1].targetLocks=2;
   expect(originalBattleReturnCleanup(s,{...stockAction(),flags:0x80000000}).actors[1].targetLocks).toBe(2);
   s.actors[0].flags=0x90000000;
   const q=originalBattleReturnCleanup(s,{...stockAction(),flags:0x80000000});
   expect(q.actors[0].phaseWord).toBe(0x201);expect(q.actors[1].targetLocks).toBe(1);
   expect(q.actors[0].flags&0x10000000).toBe(0);
   expect(originalBattleReturnCleanup(q,{...stockAction(),flags:0x80000000}).actors[1].targetLocks).toBe(1);
   s.targetSlot=BATTLE_TARGET_NONE;expect(originalBattleReturnCleanup(s,stockAction()).actors[1].targetLocks).toBe(2);
   s.targetSlot=BATTLE_TARGET_PARTY;s.actors[0].flags=0x94000000;s.actors[1].flags=0x84080000;
   const area=originalBattleReturnCleanup(s,stockAction(true));
   expect(area.actors[0].flags&0x04000000).toBe(0);expect(area.actors[1].flags&0x04000000).toBe(0x04000000);
   s.actors[0].actionBits=0x08000000;expect(()=>originalBattleReturnCleanup(s,stockAction(true))).toThrow();
 });
 it('allows pure 1A and 11 in the action VM while still rejecting unowned world services',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=numericSeed(),owner=new OriginalBattleActionOwner(rt,stockAction(),stream);
   const m=new BattleActionScriptSession(rt,stockAction(),chapters([0x1a,0,7,0x5c,end]),s,createScriptState(),4,2,10,owner.owners());
   expect(m.run().kind).toBe('battle-action');expect(m.advance().kind).toBe('end');
   expect(m.scriptSnapshot.variables[0]).toBe(7);
 });
 it('zero-power native stock clears marker without draw or damage; unsupported status stays atomic',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{}),s=numericSeed();s.actors[0].flags=0xa0000000;
   const a=stockAction(),q=new OriginalBattleActionOwner(rt,{...a,basePower:0},stream).hit(s);
   expect(q.numeric!.hits.length).toBe(0);expect(q.numeric!.rngCursor).toBe(0);expect(q.actors[0].flags).toBe(0x80000000);
   const before=structuredClone(s);
   expect(()=>new OriginalBattleActionOwner(rt,{...a,flags:0xa0020000,field10:2},stream).hit(s)).toThrow();
   expect(s).toEqual(before);
 });
});

describe('Native combat presentation registers',()=>{
 it('09 uses current or explicit physical slots and sign extends only the low byte',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{}),s=seed();
   s.actors[0].screenX=17;s.actors[0].screenY=29;s.actors[1].screenX=99;s.actors[1].screenY=44;
   const m=new BattleActionScriptSession(rt,stockAction(),chapters([9,0x127f,0xab80,9,0x8006,0xffff,0x1212,end]),s,createScriptState(),4,2,10);
   expect(m.run().kind).toBe('end');const next=m.snapshot;
   expect(next.actors.map(a=>[a.screenX,a.screenY])).toEqual([[127,-128],[-1,18]]);
   expect(next.actors.map(a=>a.position)).toEqual(s.actors.map(a=>a.position));
   expect(s.actors.map(a=>[a.screenX,a.screenY])).toEqual([[17,29],[99,44]]);
   expect(m.presentation).toEqual({frames:[],sounds:[]});
 });
 it('09 refuses unbound physical slots and malformed words; an entity ID is not a slot',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{}),s=seed();
   for(const args of [[0x8007,0,0],[0x8006,1],[0x8006,1,65536],[1,2,3],[]]){
     const q=rt.screenPosition(s,args);expect(q.kind).toBe('blocked');expect(q.state).toBe(s);
   }
   const q=rt.screenPosition(s,[0x0080,0x12ff]);expect(q.kind).toBe('advanced');expect(q.state.actors[0].screenX).toBe(-128);expect(q.state.actors[0].screenY).toBe(-1);
 });

 it('copies or clears linked screen bases without moving the map anchor',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x0101,0,0,0xf3,1,0xf2,0,0xffff]),grid,()=>{});
   const s=seed();s.actors[0].screenX=17;s.actors[0].screenY=29;s.actors[1].screenX=99;s.actors[1].screenY=44;
   const q=rt.animation(s,65535,1);
   expect(q.kind).toBe('advanced');expect(q.state.actors[0].screenX).toBe(99);expect(q.state.actors[0].screenY).toBe(0);
   expect(q.state.actors[0].position).toBe(s.actors[0].position);expect(s.actors[0].screenX).toBe(17);
   const area=structuredClone(s);area.targetSlot=BATTLE_TARGET_ENEMIES;
   const skipped=rt.animation(area,65535,1);
   expect(skipped.kind).toBe('advanced');expect(skipped.state.actors[0].screenX).toBe(17);
   const missing=structuredClone(s);delete missing.actors[1].screenX;
   expect(rt.animation(missing,65535,1).kind).toBe('blocked');
 });
 it('uses shared palette arithmetic and validated WAV play/release requests',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=numericSeed();s.palette={current:Array(768).fill(5),reference:Array(768).fill(5),fadeBase:Array(768).fill(5),renderControl:0};
   const m=new BattleActionScriptSession(rt,stockAction(),chapters([3,0,3,10,0x49,2,7,0x5f,2,end]),s,createScriptState(),4,2,10,
     {sampleInfo:id=>{expect(id).toBe(2);return {dataBytes:10};}});
   expect(m.run().kind).toBe('end');
   expect(m.snapshot.palette?.current.slice(0,4)).toEqual([15,15,15,5]);expect(s.palette.current[0]).toBe(5);
   expect(m.presentation.sounds).toEqual([{kind:'play',id:2,parameter:7},{kind:'stop',id:2}]);
   const missing=new BattleActionScriptSession(rt,stockAction(),chapters([0x49,2,7,end]),s,createScriptState(),4,2,10);
   expect(missing.run().kind).toBe('stopped');expect(missing.presentation.sounds.length).toBe(0);
 });
});

function bridgeFixture(words:number[]){
 const s=numericSeed(),r=stockAction();
 const roster:RuntimeActor[]=s.actors.map((a,i)=>({...s.numeric!.profiles[i].actor,key:i?'E0':'P2',
   side:i?'enemy':'party',slot:i?0:2,...(i?{sceneEntityIndex:6}:{sourceSlot:4}),entityId:a.id,
   entityType:0,active:true,gaugeRate:8,gaugeCap:999,positionOffset:a.position}));
 const context:Phase15StockContext={runtime:new OriginalBattleActionRuntime(catalog([0xfa,1,0x444f,0xffff]),grid,()=>{}),
   chapters:chapters(words),sceneId:4,sceneChapter:2,activeChapter:10,script:createScriptState(),
   seed:a=>({...s.actors.find(x=>x.slot===nativeCombatSlot(a))!,screenX:12,screenY:34}),
   partyDirection:6,enemyDirection:4,partyAnchor:s.partyAnchor,enemyAnchor:s.enemyAnchor,screenOrigin:{x:0,y:0},randomStream:stream};
 return {s,r,roster,context};
}
describe('Formal native phase15 stock bridge',()=>{
 it('restores the phase15 calling slot screen bases, not the explicitly written other slot',()=>{
   const {s,r,roster,context}=bridgeFixture([9,0x00f0,0x0030,9,0x8006,0x0070,0x00e0,0x5b,0x5c,end]);
   const q=executePhase15Stock(context,r,roster[0],roster[1],roster,new OriginalRandom(stream),s.numeric!.counters,false);
   const actors=q.execution.state.actors;
   expect(actors.map(a=>[a.screenX,a.screenY])).toEqual([[12,34],[112,-32]]);
   expect(actors.map(a=>a.position)).toEqual(s.actors.map(a=>a.position));
 });

 it('runs one FA hit and strips temporary live slot identity from numeric commit results',()=>{
   const {s,r,roster,context}=bridgeFixture([0x5b,0x5c,end]),before=structuredClone(roster);
   const q=executePhase15Stock(context,r,roster[0],roster[1],roster,new OriginalRandom(stream),s.numeric!.counters,false);
   expect(q.hits.length).toBe(1);expect(q.hits[0].target).toBe('E0');
   expect(q.hits[0].result.target).toEqual(numericHitProfile(q.hits[0].result.target));
   expect((q.hits[0].result.target as Partial<RuntimeActor>).slot).toBe(undefined);
   expect(q.random.cursor).toBe(4);expect(q.hits[0].result.target.shownHp).toBe(14);
   expect(q.execution.state.actors[0].flags&0x10000000).toBe(0);
   expect(q.execution.state.actors[1].flags&0x04000000).toBe(0);
   expect(q.execution.state.actors[0].variant).toBe(2);expect(q.execution.state.actors[0].cursor).toBe(undefined);
   expect(q.execution.state.actors[0].screenX).toBe(12);expect(roster).toEqual(before);
 });
 it('completes a native zero-power script without fabricating a hit or consuming hit RNG',()=>{
    const {s,r,roster,context}=bridgeFixture([0x5b,0x5c,end]),before=structuredClone(roster),random=new OriginalRandom(stream);
    // Native phase15 uses the real GF body and effect-bank commit.
    const ctx={...context,continuousFrames:true as const,seed:(a:RuntimeActor)=>({...context.seed(a),phaseWord:0,targetLocks:0})};
    const bank={effects:[],tick:0,base:()=>({gaugeRate:8,attack:8,evadeWord:0})};
    const q=executePhase15Stock(ctx,{...r,basePower:0},roster[1],roster[0],roster,random,s.numeric!.counters,false,bank);
    expect(q.hits).toEqual([]);expect(q.execution.state.numeric!.hits).toEqual([]);
    expect(q.random.cursor).toBe(0);expect(q.counters).toEqual(s.numeric!.counters);
    expect(q.effectCommit!.profiles.map(p=>[p.actor.hp,p.actor.maxHp])).toEqual(roster.map(a=>[a.hp,a.maxHp]));
    expect(q.execution.state.actors.find(a=>a.slot===6)!.phaseWord>>>16).toBe(0);
    expect(q.execution.state.actors.find(a=>a.slot===2)!.targetLocks).toBe(0);
    expect(roster).toEqual(before);expect(random.cursor).toBe(0);
    expect(()=>executePhase15Stock(context,{...r,basePower:0},roster[1],roster[0],roster,random,s.numeric!.counters,false,bank)).toThrow();
  });
  it('refuses missing explicit GF target and leaves numeric roster/RNG unchanged',()=>{
   const {s,r,roster,context}=bridgeFixture([0x1c,12345,1,0x5b,end]),before=structuredClone(roster),random=new OriginalRandom(stream);
   expect(()=>executePhase15Stock(context,r,roster[0],roster[1],roster,random,s.numeric!.counters,false)).toThrow();
   expect(roster).toEqual(before);expect(random.cursor).toBe(0);
 });
 it('refuses mismatched slot geometry and unsupported phase without precomputing damage',()=>{
   const {s,r,roster,context}=bridgeFixture([0x5b,end]),random=new OriginalRandom(stream);
   expect(()=>executePhase15Stock({...context,seed:a=>({...context.seed(a),slot:99})},r,roster[0],roster[1],roster,random,s.numeric!.counters,false)).toThrow();
   expect(()=>executePhase15Stock(context,{...r,animation:11},roster[0],roster[1],roster,random,s.numeric!.counters,false)).toThrow();
   expect(random.cursor).toBe(0);
 });
});

describe('Shared original stock flag and effect-pool semantics',()=>{
 it('composes elemental resistance and formation-bypass bits without admitting physical or MP branches',()=>{
   const s=numericSeed(),source=s.numeric!.profiles[0].actor,target=s.numeric!.profiles[1].actor,c=s.numeric!.counters;
   const a={...stockAction(),flags:0x80280000};
   expect(supportsStockHit(a,true)).toBe(true);expect(supportsStockHit(a,false)).toBe(false);
   const half=resolveStockHit(source,{...target,effectMask:0x40},a,new OriginalRandom(stream),c,undefined,true);
   expect(half.afterResistance).toBe(2);expect(half.amount).toBe(3);
   const absorb=resolveStockHit(source,{...target,effectMask:0x80},a,new OriginalRandom(stream),c,undefined,true);
   expect(absorb.amount).toBe(0);expect(absorb.random.length).toBe(0);
   const protectedBoth={sourceProtected:true,targetProtected:true};
   const plain=resolveStockHit(source,target,stockAction(),new OriginalRandom(stream),c,protectedBoth,true);
   const bypass=resolveStockHit(source,target,{...stockAction(),flags:0x88480000},new OriginalRandom(stream),c,protectedBoth,true);
   expect(plain.amount).toBe(2);expect(bypass.amount).toBe(6);
   const heal=resolveStockHit(source,{...target,hp:10,shownHp:10,previousHp:10},{...a,flags:0xa2080000},new OriginalRandom(stream),c,undefined,true);
   expect(heal.kind).toBe('heal');expect(heal.target.hp).toBe(16);
   for(const flags of [0x84080000,0xe1010000,0x80100000,0x90000000,0x80040000])
     expect(supportsStockHit({...a,flags},true)).toBe(false);
 });
 it('allocates the first free type7 slot, stages cumulative stat changes and never mutates the supplied bank',()=>{
   const {s,r}=bridgeFixture([0x5b,end]),n=s.numeric!,source=n.profiles[0].actor,target=n.profiles[1].actor;
   const result=resolveStockHit(source,target,{...r,flags:0xa0020000,field10:4},new OriginalRandom(stream),n.counters,undefined,true);
   const existing:BattleStatusEffect<string>[]=[{poolSlot:1,target:'E0',kind:'slow',remaining:22,interval:0,elapsed:0,power:0,actionParameter:0}];
   const stats={gaugeRate:8,attack:8,evadeWord:0},before=structuredClone(existing);
   const q=planBattleEffectAllocation(existing,[{target:'E0',result},{target:'E0',result}],()=>({current:stats,base:stats}),19);
   expect(q.effects.map(e=>e.poolSlot)).toEqual([1,0,2]);
   expect(q.updates).toEqual([{target:'E0',stats:{...stats,evadeWord:0x14000000}}]);
   expect(q.events.length).toBe(2);expect(existing).toEqual(before);expect(stats.evadeWord).toBe(0);
   const full=Array.from({length:20},(_,poolSlot)=>({...existing[0],poolSlot}));
   expect(()=>planBattleEffectAllocation(full,[{target:'E0',result}],()=>({current:stats,base:stats}),19)).toThrow();
   expect(full.length).toBe(20);
 });
 it('stages a generic status allocation at FA, preserves an existing effect and returns one authoritative pool',()=>{
   // Synthetic phase15 persistent selector; original catalog uses
   // these timed selectors mainly in phase11. The shared allocation
   // contract is deliberately independent of the action phase.
   const {s,r,roster,context}=bridgeFixture([0x5b,0x5c,0x14,2,end]),before=structuredClone(roster);
   const prior:BattleStatusEffect<string>={poolSlot:3,target:'P2',kind:'evade-boost',remaining:40,interval:0,elapsed:0,power:0,actionParameter:0};
   const base={gaugeRate:8,attack:8,evadeWord:0};
   const q=executePhase15Stock(context,{...r,flags:0xa00a0000,field10:11},roster[0],roster[1],roster,
     new OriginalRandom(stream),s.numeric!.counters,false,{effects:[prior],tick:17,base:()=>base});
   expect(q.hits[0].result.status).toEqual({kind:'haste',selector:11,repeats:300});
   expect(q.effectCommit!.effects).toEqual([prior,{poolSlot:0,target:'E0',kind:'haste',remaining:300,interval:0,elapsed:0,power:0,actionParameter:0}]);
   expect(q.effectCommit!.events.length).toBe(1);expect(q.effectCommit!.events[0].tick).toBe(17);
   expect(q.effectCommit!.profiles.find(p=>p.key==='E0')?.gaugeRate).toBe(16);
   expect(q.effectCommit!.profiles.find(p=>p.key==='E0')?.actor.statusBits).toBe(0x400);
   expect(q.execution.state.timerTicks).toBe(2);expect(q.execution.state.frameUpdates).toBe(1);
   expect(roster).toEqual(before);expect(prior.remaining).toBe(40);
   const full=Array.from({length:20},(_,poolSlot)=>({...prior,poolSlot})),rng=new OriginalRandom(stream);
   expect(()=>executePhase15Stock(context,{...r,flags:0xa00a0000,field10:11},roster[0],roster[1],roster,
     rng,s.numeric!.counters,false,{effects:full,tick:17,base:()=>base})).toThrow();
   expect(rng.cursor).toBe(0);expect(roster).toEqual(before);expect(full[0].remaining).toBe(40);
 });
 it('requires an explicit timer owner and does not turn delay into a world or hit update',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{}),s=numericSeed();
   const a=stockAction(),no=new BattleActionScriptSession(rt,a,chapters([0x14,4,end]),s,createScriptState(),4,2,10);
   expect(no.run()).toEqual({kind:'wait',ticks:4});expect(()=>no.advance()).toThrow();expect(no.snapshot).toEqual(s);
   const owner=new OriginalBattleActionOwner(rt,a,stream),m=new BattleActionScriptSession(rt,a,chapters([0x14,4,end]),s,createScriptState(),4,2,10,owner.owners());
   expect(m.run()).toEqual({kind:'wait',ticks:4});expect(m.advance().kind).toBe('end');expect(m.snapshot.timerTicks).toBe(4);
   expect(m.snapshot.actors).toEqual(s.actors);expect(m.snapshot.numeric).toEqual(s.numeric);expect(m.snapshot.frameUpdates).toBe(undefined);
 });
 it('applies selector3 gauge reduction and clears caster phase without allocating a persistent effect',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{}),s=numericSeed();
   const rng=stream.slice();new DataView(rng.buffer).setUint32(4,1,true);
   s.actors[0].flags=0xa0000000;s.numeric!.profiles[1].actor.gauge=800;
   s.numeric!.effectPool={effects:[],events:[],tick:19};
   const q=new OriginalBattleActionOwner(rt,{...stockAction(),flags:0xa00a0000,field10:3},rng).hit(s);
   expect(q.numeric!.hits[0].result.status).toEqual({kind:'gauge-reduce',selector:3,roll:1,before:800,after:100});
   expect(q.numeric!.profiles[1].actor.gauge).toBe(100);expect(q.actors[0].phaseWord>>>16).toBe(0);
   const pool=q.numeric?.effectPool;if(!pool)throw new Error('Expected native effect pool');
    expect(pool.effects.length).toBe(0);expect(pool.events.length).toBe(0);
   expect(s.numeric!.profiles[1].actor.gauge).toBe(800);
 });
});

describe('Original combat slot registry and shared enemy phase15 owner',()=>{
 it('maps actual five swapped party slots, map residents and 20 reserved effect slots without inventing IDs',()=>{
   const {roster}=bridgeFixture([0x5b,end]);
   const lead=roster[0],enemy=roster[1],party=Array.from({length:5},(_,slot)=>slot===2?lead:
     {...lead,key:'P'+slot,slot,entityId:0,entityType:3,active:false});
   const records=Array.from({length:8},()=>({field00:0,field08:3}));
   records[5]={field00:321,field08:13};records[6]={field00:enemy.entityId,field08:3};
   const effect:BattleStatusEffect<string>={poolSlot:4,target:lead.key,kind:'haste',remaining:10,interval:0,elapsed:0,power:0,actionParameter:0};
   const bank=originalCombatSlots(records,[...party,enemy],[effect]);
   expect(bank.length).toBe(28);expect(bank[2]).toEqual({slot:2,id:lead.entityId,owner:'party',type:0,entryFlags:lead.flags});
   expect(bank[5]).toEqual({slot:5,id:321,owner:'map',type:13});
   expect(bank[6]).toEqual({slot:6,id:enemy.entityId,owner:'enemy',type:0,entryFlags:enemy.flags});
   expect(bank[12]).toEqual({slot:12,type:7,entryFlags:0x80080004,owner:'effect',effectPoolSlot:4});
   expect(bank[8].id).toBe(undefined);
   syncOriginalEffectSlots(bank,[]);expect(bank[12].type).toBe(3);
   expect(()=>originalCombatSlots(records,[lead,enemy],[])).toThrow();
   expect(()=>originalCombatSlots(Array.from({length:181},()=>records[0]),[...party,enemy],[])).toThrow();
 });
 it('does not skip an earlier real map ID match to select a later combat duplicate',()=>{
   const s=seed(),bank=[{slot:5,id:7,type:3,owner:'map' as const},{slot:6,id:7,type:0,owner:'enemy' as const}];
   expect(()=>combatSlotMatches(s.actors,bank,7)).toThrow();
   expect(combatSlotMatches(s.actors,undefined,7)).toEqual([6]);
   expect(()=>combatSlotMatches(s.actors,[{slot:6,id:7,type:0,owner:'enemy'},{slot:10,type:3,owner:'effect'}],7,true)).toThrow();
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   expect(rt.animation({...s,liveSlots:bank},7,1).kind).toBe('blocked');
 });
 it('refreshes GF on native type edits and leaves an explicit ordered write journal',()=>{
   const s=seed(),rt=new OriginalBattleActionRuntime(catalog([1,0x444f,2,0x444f,0xffff]),grid,()=>{});
   s.liveSlots=[{slot:2,id:1,type:0,owner:'party'},{slot:6,id:7,type:0,owner:'enemy'}];
   const q=rt.typeEdit(s,7,7);expect(q.kind).toBe('advanced');expect(q.frames.length).toBe(1);
   expect(q.state.actors[1].type).toBe(7);expect(q.state.liveSlots![1].type).toBe(7);
   const restore=rt.typeEdit(q.state,7,0);expect(restore.kind).toBe('advanced');
   expect(restore.state.typeEdits).toEqual([{slot:6,id:7,from:0,to:7},{slot:6,id:7,from:7,to:0}]);
   expect(restore.state.actors[1].frame.frameIndex).toBe(2);expect(s.actors[1].type).toBe(0);
 });
 it('uses ABCD and ascending real party slots for an enemy area action, with shared hit RNG',()=>{
   const {s,r,roster,context}=bridgeFixture([0x5b,end]);
   const first={...roster[0],key:'P0',slot:0,entityId:9,positionOffset:at(3,4)};
   const q=executePhase15Stock({...context,seed:a=>a.key==='P0'?{...s.actors[0],slot:0,id:9,position:first.positionOffset,target:first.positionOffset,home:first.positionOffset}:context.seed(a)},
     {...r,flags:0x90080000},roster[1],undefined,[first,...roster],new OriginalRandom(stream),s.numeric!.counters,true);
   expect(q.execution.state.targetSlot).toBe(BATTLE_TARGET_PARTY);expect(q.hits.map(h=>h.target)).toEqual(['P0','P2']);
   expect(q.execution.state.numeric!.hits.map(h=>[h.source,h.target])).toEqual([[6,0],[6,2]]);
   expect(q.random.cursor).toBe(8);expect(q.execution.state.actors.find(a=>a.slot===6)!.flags&0x10000000).toBe(0);
 });
});

describe('Original phase11 temporary effect transaction',()=>{
 function fixture(body:number[]){
   const {s,r,roster,context}=bridgeFixture([end]),lead=roster[0],enemy=roster[1];
   const party=Array.from({length:5},(_,slot)=>slot===2?lead:
     {...lead,key:'P'+slot,slot,entityId:0,entityType:3,active:false});
   const records=Array.from({length:8},()=>({field00:0,field08:3}));
   records[6]={field00:enemy.entityId,field08:0};
   const ctx={...context,includePhase11:true,records,
     runtime:new OriginalBattleActionRuntime(catalog(body),grid,()=>{})};
   return {s,r:{...r,animation:11,field06:1},roster:[...party,enemy],lead,enemy,ctx};
 }
 // FD resource, FC gate2, first frame establishes geometry,
 // FA marker belongs to the second GF image, cycle end at FFFF.
 const body=[0xfd,1,0xfc,2,1,0x0101,0,0,2,0x444f,0xfa,3,0x444f,0xffff];
 it('draws the real effect stream, waits on AH, and consumes one FA before release',()=>{
   const {s,r,roster,lead,enemy,ctx}=fixture(body),before=structuredClone(roster);
   const q=executeOriginalStock(ctx,r,lead,enemy,roster,new OriginalRandom(stream),s.numeric!.counters,false,
     {effects:[],tick:3,base:()=>({gaugeRate:8,attack:8,evadeWord:0})});
   expect(q.execution.phase).toBe(11);expect(q.execution.callbacks).toBe(5);
   expect(q.execution.temporary).toEqual({slot:8,poolSlot:0,animation:1,draws:3,hitMarkers:1,released:true});
   expect(q.hits.length).toBe(1);expect(q.hits[0].target).toBe('E0');expect(q.random.cursor).toBe(4);
   expect(q.execution.state.liveSlots![8].type).toBe(3);
   expect(q.execution.state.actors.some(a=>a.slot===8)).toBe(false);
   expect(q.effectCommit!.profiles.some(a=>a.key==='')).toBe(false);expect(roster).toEqual(before);
 });
 it('binds the temporary numeric carrier after pending caster HP commits during a consumable approach',()=>{
   const {s,r,roster,lead,enemy,ctx}=fixture(body);
   lead.flags=(lead.flags|8)>>>0;lead.shownHp=12;lead.hpDisplayWord=9<<16;
   s.actors[0].flags=(s.actors[0].flags|8)>>>0;
   const before=structuredClone(roster);
   const q=executeOriginalStock({...ctx,continuousFrames:true,nativeHitDisplay:'numbers',
     seed:a=>({...ctx.seed(a),phaseWord:0,targetLocks:0,savedAnimation:0})},r,lead,enemy,roster,
     new OriginalRandom(stream),s.numeric!.counters,false,
     {effects:[],tick:3,base:()=>({gaugeRate:8,attack:8,evadeWord:0})},undefined,331);
   expect(q.execution.temporary?.released).toBe(true);
   expect(q.execution.carry?.stage).toBe('done');
   expect(q.execution.state.hitDisplayFrames?.some(x=>x.slot===2&&x.hpBefore===20&&x.hpAfter===12)).toBe(true);
   expect(q.source.hp).toBe(12);expect(q.hits.length).toBe(1);
   expect(q.hits[0].result.source.hp).toBe(12);
   expect(q.execution.state.numeric!.profiles.some(x=>x.slot===8)).toBe(false);
   expect(roster).toEqual(before);
 });
 it('applies the two exact native impact/target resets before the first GF frame, preserving independent HP columns',()=>{
   for(const [impact,id,clearStock] of [[1455,560,true],[1359,364,false],[1455,364,false]] as const){
     const {s,r,roster,lead,enemy,ctx}=fixture(body);
     enemy.entityId=id;enemy.hp=enemy.maxHp=enemy.shownHp=enemy.previousHp=100;
     enemy.effectMask=0x80000000;enemy.stocks=Array.from({length:7},()=>({itemId:127,count:2}));
     s.actors[1].id=id;s.actors[1].hp=s.actors[1].maxHp=100;ctx.records[6].field00=id;
     const prior=structuredClone(roster),q=executeOriginalStock(ctx,{...r,field0e:impact,basePower:1},lead,enemy,roster,new OriginalRandom(stream),s.numeric!.counters,false,
       {effects:[],tick:3,base:()=>({gaugeRate:8,attack:8,evadeWord:0})});
     const hit=q.hits[0].result.target,commit=q.effectCommit!.profiles.find(x=>x.key==='E0')!;
     const expected=originalPhase11TargetReset(impact,id);
     expect(hit.maxHp).toBe(expected?5:100);expect(hit.hp).toBe(expected?5:100);
     expect(hit.effectMask).toBe(clearStock?0:0x80000000);
     expect(commit.clearStockIndex3).toBe(clearStock?true:undefined);
     expect(commit.actor.nativeHpReset).toBe(expected?true:undefined);
     expect(roster).toEqual(prior);
   }
 });
 it('keeps the pending native HP above the new cap when 32239 commits it',()=>{
   const {s,r,roster,lead,enemy,ctx}=fixture(body);
   enemy.entityId=560;enemy.hp=enemy.maxHp=enemy.previousHp=100;enemy.shownHp=80;enemy.flags|=8;
   enemy.hpDisplayWord=0;enemy.effectMask=0x80000000;enemy.stocks=Array.from({length:7},()=>({itemId:127,count:2}));
   s.actors[1].id=560;s.actors[1].hp=s.actors[1].maxHp=100;s.actors[1].flags|=8;ctx.records[6].field00=560;
   const q=executeOriginalStock(ctx,{...r,field0e:1455,basePower:1},lead,enemy,roster,new OriginalRandom(stream),s.numeric!.counters,false,
     {effects:[],tick:3,base:()=>({gaugeRate:8,attack:8,evadeWord:0})});
   expect(q.hits[0].result.target.hp).toBe(80);expect(q.hits[0].result.target.maxHp).toBe(5);
   expect(q.hits[0].result.target.nativeHpReset).toBe(true);
   expect(enemy.hp).toBe(100);expect(enemy.stocks[3]).toEqual({itemId:127,count:2});
 });
 it('suspends the original temporary actor at each owned frame without committing source registers',()=>{
   const {s,r,roster,lead,enemy,ctx}=fixture(body),prior=structuredClone(roster),rng=new OriginalRandom(stream);
   let globals=0;
   const steps=iterateOriginalStock({...ctx,mapFrame:c=>{globals++;return c;}},r,lead,enemy,roster,rng,s.numeric!.counters,false,
     {effects:[],tick:3,base:()=>({gaugeRate:8,attack:8,evadeWord:0})});
   expect(globals).toBe(0);
   const boundaries=[];
   let q=steps.next();
   while(!q.done){
     boundaries.push(q.value.kind);expect(roster).toEqual(prior);expect(rng.cursor).toBe(0);
     expect(q.value.globalUpdates).toBe(globals);q=steps.next();
   }
   expect(boundaries).toEqual(['global-frame','global-frame','global-frame','global-frame','release']);
   expect(globals).toBe(4);expect(q.value.execution.temporary?.released).toBe(true);
   expect(q.value.hits.length).toBe(1);expect(roster).toEqual(prior);
 });
 it('does not run future callbacks when the host abandons a suspended action',()=>{
   const {s,r,roster,lead,enemy,ctx}=fixture(body),prior=structuredClone(roster),rng=new OriginalRandom(stream);
   let globals=0;
   const steps=iterateOriginalStock({...ctx,mapFrame:c=>{globals++;return c;}},r,lead,enemy,roster,rng,s.numeric!.counters,false,
     {effects:[],tick:3,base:()=>({gaugeRate:8,attack:8,evadeWord:0})});
   expect(steps.next().done).toBe(false);expect(globals).toBe(1);
   steps.return(undefined as never);
   expect(steps.next().done).toBe(true);expect(globals).toBe(1);expect(roster).toEqual(prior);expect(rng.cursor).toBe(0);
 });
 it('does not allocate a persistent effect in the transient occupied slot',()=>{
   const {s,r,roster,lead,enemy,ctx}=fixture(body);
   const prior:BattleStatusEffect<string>={poolSlot:0,target:'P2',kind:'evade-boost',remaining:40,interval:0,elapsed:0,power:0,actionParameter:0};
   const q=executeOriginalStock(ctx,{...r,flags:0xa00a0000,field10:11},lead,enemy,roster,new OriginalRandom(stream),s.numeric!.counters,false,
     {effects:[prior],tick:7,base:()=>({gaugeRate:8,attack:8,evadeWord:0})});
   expect(q.execution.temporary!.poolSlot).toBe(1);expect(q.effectCommit!.effects.map(e=>e.poolSlot)).toEqual([0,2]);
   expect(q.execution.state.liveSlots!.slice(8,11).map(s=>s.type)).toEqual([7,3,7]);
   expect(q.effectCommit!.events.length).toBe(1);expect(prior.remaining).toBe(40);
 });
 it('rolls back when all persistent slots except the temporary slot are occupied',()=>{
   const {s,r,roster,lead,enemy,ctx}=fixture(body),before=structuredClone(roster),rng=new OriginalRandom(stream);
   const effects:BattleStatusEffect<string>[]=Array.from({length:19},(_,poolSlot)=>({poolSlot,target:'P2',kind:'haste',remaining:10,interval:0,elapsed:0,power:0,actionParameter:0}));
   expect(()=>executeOriginalStock(ctx,{...r,flags:0xa00a0000,field10:11},lead,enemy,roster,rng,s.numeric!.counters,false,
     {effects,tick:7,base:()=>({gaugeRate:8,attack:8,evadeWord:0})})).toThrow();
   expect(roster).toEqual(before);expect(rng.cursor).toBe(0);expect(effects.length).toBe(19);
 });
 it('requires a real FA marker and initial geometry, not an elapsed-delay substitute',()=>{
   for(const words of [[0xfd,1,1,0x0101,0,0,0xffff],[0xfd,1,0xfa,1,0x444f,0xffff]]){
     const {s,r,roster,lead,enemy,ctx}=fixture(words),rng=new OriginalRandom(stream);
     expect(()=>executeOriginalStock(ctx,r,lead,enemy,roster,rng,s.numeric!.counters,false,
       {effects:[],tick:0,base:()=>({gaugeRate:8,attack:8,evadeWord:0})})).toThrow();
     expect(rng.cursor).toBe(0);
   }
 });
 it('restores capped MP with the original latch2, skipping formation and preserving HP',()=>{
   const s=numericSeed(),source={...s.numeric!.profiles[0].actor,mp:5,maxMp:20},target={...s.numeric!.profiles[1].actor,mp:8,maxMp:10};
   const a={...stockAction(),animation:11,flags:0xe0010000};
   const q=resolveStockHit(source,target,a,new OriginalRandom(stream),s.numeric!.counters,{sourceProtected:true,targetProtected:true},true);
   expect(q.resource).toBe('mp');expect(q.kind).toBe('heal');expect(q.amount).toBe(6);
   expect(q.target.mp).toBe(10);expect(q.target.hp).toBe(target.hp);expect(q.target.shownHp).toBe(target.shownHp);
   expect(q.target.effectMarker>>>30).toBe(1);expect(q.nextCursor).toBe(4);
   expect(()=>resolveStockHit(source,s.numeric!.profiles[1].actor,a,new OriginalRandom(stream),s.numeric!.counters,undefined,true)).toThrow();
   expect(supportsStockHit(a,false)).toBe(false);
 });
});

describe('Original action ordinary combat type commit',()=>{
 it('retains explicit follower type17 -> type0 and rejects a permanent unowned type7',()=>{
   const {s,r,roster,context}=bridgeFixture([0x15,0x8000,0x8008,1,0,0x5b,end]);
   const lead={...roster[0],entityType:17};
   const enemy=roster[1],party=Array.from({length:5},(_,slot)=>slot===2?lead:
     {...lead,key:'P'+slot,slot,entityId:0,entityType:3,active:false});
   const records=Array.from({length:8},()=>({field00:0,field08:3}));records[6]={field00:enemy.entityId,field08:0};
   const ctx={...context,records,seed:(a:RuntimeActor)=>({...context.seed(a),type:a.entityType})};
   const bank={effects:[],tick:0,base:()=>({gaugeRate:8,attack:8,evadeWord:0})};
   const q=executePhase15Stock(ctx,r,lead,enemy,[...party,enemy],new OriginalRandom(stream),s.numeric!.counters,false,bank);
   expect(q.effectCommit!.profiles.find(p=>p.key==='P2')?.entityType).toBe(0);
   expect(lead.entityType).toBe(17);
   const presented={...lead,entityType:2};
   const q2=executePhase15Stock(ctx,r,presented,enemy,party.map(a=>a.key==='P2'?presented:a).concat(enemy),
     new OriginalRandom(stream),s.numeric!.counters,false,bank);
   expect(q2.effectCommit!.profiles.find(p=>p.key==='P2')?.entityType).toBe(0);
   expect(presented.entityType).toBe(2);
   expect(()=>executePhase15Stock({...ctx,chapters:chapters([0x15,0x8000,0x8008,1,2,0x5b,end])},r,lead,enemy,[...party,enemy],
     new OriginalRandom(stream),s.numeric!.counters,false,bank)).toThrow();
   expect(()=>executePhase15Stock({...ctx,chapters:chapters([0x15,0x8000,0x8008,1,7,0x5b,end])},r,lead,enemy,[...party,enemy],
     new OriginalRandom(stream),s.numeric!.counters,false,bank)).toThrow();
 });
});

describe('Original physical phase1/2/3 transaction',()=>{
 const physicalAction={...stockAction(),id:1,animation:1,flags:0x84000000,basePower:0,field06:0x20000};
 it('separates the party critical draw from FA damage, preserving the ordinary numerical oracle',()=>{
   const s=numericSeed(),source={...s.numeric!.profiles[0].actor,actionId:1},target=s.numeric!.profiles[1].actor;
   const counters={...s.numeric!.counters,criticalCounter:13};
   const random=new OriginalRandom(stream);
   const prep=preparePhysicalAttack(source,physicalAction,random,counters,'party',1,true);
   expect(prep.doubled).toBe(true);expect(prep.power).toBe(source.attack*2);
   expect(prep.random.map(d=>d.divisor)).toEqual([10]);expect(prep.nextCursor).toBe(4);
   expect(prep.counters.criticalCounter).toBe(0);expect(random.cursor).toBe(0);
   const q=resolvePreparedPhysicalHit(prep.source,target,physicalAction,random.fork(prep.nextCursor),prep.counters,prep,undefined,true);
   const ordinary=resolvePhysicalHit(source,target,physicalAction,random,counters,'party',1,undefined,true);
   expect(q.amount).toBe(ordinary.amount);expect(q.target).toEqual(ordinary.target);
   expect(q.counters).toEqual(ordinary.counters);expect(q.nextCursor).toBe(ordinary.nextCursor);
   expect([...prep.random,...q.random]).toEqual(ordinary.random);
   expect(q.doubled).toBe(true);
 });
 it('prepares a serialized scripted normal attack with native attack power and no party critical draw',()=>{
   const s=numericSeed(),source={...s.numeric!.profiles[0].actor,actionId:77},target=s.numeric!.profiles[1].actor;
   const action={...physicalAction,id:77,animation:15,flags:0x84080000},random=new OriginalRandom(stream);
   const prep=preparePhysicalAttack(source,action,random,s.numeric!.counters,'direct',0,true);
   expect(prep.power).toBe(source.attack);expect(prep.random).toEqual([]);
   const q=resolvePreparedPhysicalHit(prep.source,target,action,random,prep.counters,prep,undefined,true);
   const baseline=resolvePhysicalHit(source,target,{...physicalAction,id:77},random,s.numeric!.counters,'direct',0,undefined,true);
   expect(q.amount).toBe(baseline.amount);expect(q.target).toEqual(baseline.target);expect(q.random).toEqual(baseline.random);
   expect(()=>preparePhysicalAttack(source,action,random,s.numeric!.counters)).toThrow();
   expect(()=>resolvePhysicalHit(source,target,action,random,s.numeric!.counters,'direct',0,undefined,true)).toThrow();
   expect(()=>preparePhysicalAttack(source,{...action,flags:0x94080000},random,s.numeric!.counters,'direct',0,true)).toThrow();
 });
 it('uses the target footprint and the original special action-word displacement',()=>{
   const s=numericSeed(),rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   s.numeric!.physical={power:8,doubled:false};s.actors[0].phaseWord=1<<16;s.actors[1].frame.footprintWidth=3;
   const q=rt.preparePhysical(s);expect(q.actors[0].target).toBe(at(11,4));
   s.actors[0].actionWord=0x2100f;expect(rt.preparePhysical(s).actors[0].target).toBe(at(7,4));
   s.enemyDirection=6;expect(rt.preparePhysical(s).actors[0].target).toBe(at(0,5));
   s.actors[0].actionWord=0;expect(rt.preparePhysical(s).actors[0].target).toBe(at(18,4));
   // The byte addition can cross a row, but may not escape the decoded allocation.
   s.actors[1].position=at(grid.width-1,grid.height-1);
   expect(()=>rt.preparePhysical(s)).toThrow();
 });
 it('moves to the target, performs one FA at its live cursor, and returns to its home with a released lock',()=>{
   const {s,roster,context}=bridgeFixture([end]);
   const lead={...roster[0],actionId:1},enemy=roster[1],before=structuredClone([lead,enemy]);
   let frames=0;
   const q=executeOriginalStock({...context,includePhysical:true,followers:0,mapFrame:cursor=>{
     frames++;return new OriginalRandom(stream,cursor).draw(3).nextCursor;
   }},physicalAction,lead,enemy,[lead,enemy],new OriginalRandom(stream),s.numeric!.counters,false,
     {effects:[],tick:0,base:()=>({gaugeRate:8,attack:8,evadeWord:0})});
   expect(q.execution.physical!.phases).toEqual([1,2,3,0]);
   expect(q.execution.physical!.approach).toBe(at(11,4));expect(q.execution.physical!.home).toBe(at(5,4));
   expect(q.execution.physical!.hitCursor>4).toBe(true);expect(q.hits.length).toBe(1);
   expect(q.execution.state.actors[0].position).toBe(at(5,4));expect(q.execution.state.actors[1].targetLocks).toBe(1);
   expect(q.execution.state.actors[0].flags&0x10000000).toBe(0);expect(frames).toBe(q.execution.callbacks);
   expect(q.random.cursor>q.hits[0].result.nextCursor).toBe(true);
   expect([lead,enemy]).toEqual(before);
 });
 it('commits ordered MAPW globals for a physical action with no CHNA body',()=>{
   const {s,roster,context}=bridgeFixture([end]),lead={...roster[0],actionId:1},enemy=roster[1];
   let frames=0;const initial=structuredClone(context.script);
   const q=executeOriginalStock({...context,includePhysical:true,mapFrame:(cursor,script)=>{
     expect(script.variables[0]).toBe(frames);frames++;
     const variables=script.variables.slice();variables[0]=frames;
     return {cursor,flags:[42],variables};
   }},physicalAction,lead,enemy,[lead,enemy],new OriginalRandom(stream),s.numeric!.counters,false,
     {effects:[],tick:0,base:()=>({gaugeRate:8,attack:8,evadeWord:0})});
   expect(frames).toBe(q.execution.callbacks);expect(q.execution.script.variables[0]).toBe(frames);
   expect(q.execution.script.flags).toEqual([42]);expect(context.script).toEqual(initial);
 });
 it('stops atomically if the original attack GF never emits FA',()=>{
   const {s,roster,context}=bridgeFixture([end]),lead={...roster[0],actionId:1},enemy=roster[1],rng=new OriginalRandom(stream);
   const ctx={...context,includePhysical:true,runtime:new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{})};
   expect(()=>executeOriginalStock(ctx,physicalAction,lead,enemy,[lead,enemy],rng,s.numeric!.counters,false,
     {effects:[],tick:0,base:()=>({gaugeRate:8,attack:8,evadeWord:0})})).toThrow();
   expect(rng.cursor).toBe(0);expect(enemy.hp).toBe(20);
 });
 it('reads extended remap variants only inside the actual descriptor boundary',()=>{
   const bytes=new Uint8Array(512),v=new DataView(bytes.buffer);
   v.setUint32(0,8,true);bytes.set([68,79,77,79],4);
   v.setUint32(8,32,true);v.setUint32(12,68,true);
   v.setUint16(32,0x4647,true);for(let i=0;i<17;i++)v.setUint16(34+i*2,2,true);
   for(let i=0;i<4;i++)v.setUint32(68+4*i,128,true);
   [1,0x444f,0xffff].forEach((n,i)=>v.setUint16(128+2*i,n,true));
   const c=new AnimationCatalog(bytes);
   expect(c.battleStep(1,16,6,frame,{phaseWord:0,movementWord:1}).cursor.frame.frameIndex).toBe(1);
   expect(()=>c.battleStep(1,17,6,frame,{phaseWord:0,movementWord:1})).toThrow();
 });
});

describe('Continuous original idle GF bank',()=>{
 it('accepts a known released physical dispatch row without synthesizing a live actor',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,2,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors.forEach(a=>a.phaseWord=0);
   s.dispatchSlot=9;s.liveSlots=[{slot:9,type:3,owner:'effect',entryFlags:0x80080004,effectPoolSlot:0}];
   const q=rt.sweepOtherActors(s);
   expect(q.kind).toBe('advanced');expect(q.frames.length).toBe(2);
   expect(q.state.actors.length).toBe(2);expect(q.state.dispatchSlot).toBe(9);
   expect(rt.sweepOtherActors({...s,dispatchSlot:10}).kind).toBe('blocked');
   expect(rt.sweepOtherActors({...s,dispatchSlot:undefined,currentSlot:9}).kind).toBe('blocked');
 });
 it('advances both live slots on their own AL/AH gate without a dispatch exclusion',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,2,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors[0].phaseWord=0x0102;s.actors[1].phaseWord=2;
   const q=rt.idleFrame(s);expect(q.kind).toBe('advanced');expect(q.frames.length).toBe(1);
   expect(q.state.mainDispatch).toBe(undefined);
    expect(q.state.actors[0].phaseWord).toBe(2);expect(q.state.actors[0].cursor).toBe(undefined);
   expect(q.state.actors[1].cursor?.steps).toBe(1);expect(q.state.actors[1].phaseWord).toBe(0x0202);
   const r=rt.idleFrame(q.state);expect(r.kind).toBe('advanced');expect(r.frames.length).toBe(1);
   expect(r.state.actors[0].cursor?.steps).toBe(1);expect(r.state.actors[1].cursor).toEqual(q.state.actors[1].cursor);
   expect(s.actors[0].phaseWord).toBe(0x0102);expect(s.actors[1].cursor).toBe(undefined);
   const bad=structuredClone(q.state);bad.actors[1].phaseWord=1<<16;
   const stopped=rt.idleFrame(bad);expect(stopped.kind).toBe('blocked');expect(stopped.state).toBe(bad);
 });
 it('resets relative GF PC only when original HP threshold changes remap variant',()=>{
   const bytes=new Uint8Array(512),v=new DataView(bytes.buffer);
   v.setUint32(0,8,true);bytes.set([68,79,77,79],4);
   [32,64,80].forEach((p,i)=>v.setUint32(8+4*i,p,true));
   v.setUint16(32,0x4647,true);
   for(let i=0;i<11;i++)v.setUint16(34+i*2,i===7?3:2,true);
   for(let i=0;i<4;i++){v.setUint32(64+i*4,128,true);v.setUint32(80+i*4,192,true);}
   [1,0x444f,2,0x444f,3,0x444f,0xffff].forEach((n,i)=>v.setUint16(128+2*i,n,true));
   [7,0x444f,8,0x444f,0xffff].forEach((n,i)=>v.setUint16(192+2*i,n,true));
   const rt=new OriginalBattleActionRuntime(new AnimationCatalog(bytes),grid,()=>{}),s=seed();
   s.actors=[s.actors[0]];s.actors[0].phaseWord=0;s.actors[0].variant=2;
   let q=rt.idleFrame(s);q=rt.idleFrame(q.state);
   expect(q.state.actors[0].frame.frameIndex).toBe(2);expect(q.state.actors[0].cursor?.nextOffset).toBe(136);
   q.state.actors[0].hp=5;const low=rt.idleFrame(q.state);
   expect(low.kind).toBe('advanced');expect(low.state.actors[0].variant).toBe(7);
   expect(low.state.actors[0].frame.frameIndex).toBe(7);expect(low.state.actors[0].cursor?.nextOffset).toBe(196);
   const next=rt.idleFrame(low.state);expect(next.state.actors[0].frame.frameIndex).toBe(8);
   next.state.actors[0].hp=6;const high=rt.idleFrame(next.state);
   expect(high.state.actors[0].variant).toBe(2);expect(high.state.actors[0].frame.frameIndex).toBe(1);
 });
 it('rebinds current numeric state without recreating the GF cursor or moving a live actor',()=>{
   const {roster}=bridgeFixture([end]),s=seed(),a=roster[0],p=s.actors[0];
   p.phaseWord=2;p.variant=2;p.cursor=catalog([1,0x444f,2,0x444f,0xffff]).battleStep(1,2,p.direction,p.frame,{phaseWord:2,movementWord:1}).cursor;
   p.flags=0xc0000018;
   const q=rebindOriginalIdleActor(p,{...a,hp:7,flags:0x80000000});
   expect(q.hp).toBe(7);expect(q.flags).toBe(0xc0000000);expect(q.cursor).toEqual(p.cursor);
   expect(q.cursor===p.cursor).toBe(false);expect(p.hp).toBe(20);
   for(const edit of [{position:at(6,4)},{phaseWord:1<<16},{targetLocks:1},{flags:0x90000000}]){
     expect(()=>rebindOriginalIdleActor({...p,...edit},a)).toThrow();
   }
 });
});

describe('Native phase16 and 30D6F return guards',()=>{
 const registers={savedAnimation:0,animationWord:0x20001,targetLocks:0,flags:0x80060000,gauge:999};
 it('30D6F ends at RET: updates a saved GF word without touching gauge, flags or RNG',()=>{
   const r=new OriginalRandom(stream);
   for(const savedAnimation of [0,0x50001]){
     const input={...registers,savedAnimation};
     const q=planOriginalBattleReturn(input,r);
     expect(q.kind).toBe(savedAnimation?'saved-animation':'unchanged');
     expect(q.registers).toEqual({...input,savedAnimation:savedAnimation?registers.animationWord:0});
     expect(q.draws).toEqual([]);expect(q.nextCursor).toBe(0);
   }
   expect(r.cursor).toBe(0);
 });
 it('30D89 separately checks native target locks and bits27/26, not pending HP or death',()=>{
   const r=new OriginalRandom(stream);
   for(const [patch,kind] of [
     [{savedAnimation:0x50001,targetLocks:1,flags:0x8c00000c},'target-locked'],
     [{flags:0x8c00000c},'animation-interrupted'],
     [{flags:0x84000004},'area-locked']
   ] as const){
     const q=planOriginalPartyReaction({...registers,...patch},r);
     expect(q.kind).toBe(kind);expect(q.draws).toEqual([]);expect(q.nextCursor).toBe(0);
     expect(q.registers.gauge).toBe(999);
   }
   const q=planOriginalPartyReaction({...registers,flags:0x8000000c},r);
   expect(q.kind).toBe('idle');expect(q.draws.length).toBe(1);expect(q.registers.gauge).toBe(499);
   expect(r.cursor).toBe(0);
 });
 it('30D89 halves the actual gauge, clears bits17/18 and exposes the real party path reaction',()=>{
   const bytes=new Uint8Array(8192),v=new DataView(bytes.buffer);
   v.setUint32(0,65,true);v.setUint32(4,1,true);
   const r=new OriginalRandom(bytes),q=planOriginalPartyReaction(registers,r);
   expect(q.kind).toBe('path-reaction');expect(q.registers.gauge).toBe(499);
   expect(q.registers.flags).toBe(0x80000000);expect(q.draws[0].remainder).toBe(2);expect(q.nextCursor).toBe(4);
   expect(r.cursor).toBe(0);expect(registers.gauge).toBe(999);
   const idle=planOriginalPartyReaction(registers,r.fork(4));
   expect(idle.kind).toBe('idle');expect(idle.draws[0].divisor).toBe(63);expect(idle.nextCursor).toBe(8);
 });
 it('sets variant4/phase16, draws toward party, decrements once even if AH prevents a draw, and resets to enemy idle',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,2,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors[0].phaseWord=0;s.actors[1].phaseWord=2;
   s.actors[1]=rt.beginDelay(s.actors[1]);expect(s.actors[1].variant).toBe(4);
   expect(s.actors[1].phaseWord>>>16).toBe(16);
   let q=rt.idleFrame(s,[{slot:6,remaining:50}]);
   expect(q.kind).toBe('advanced');expect(q.state.delayFrames).toEqual([{slot:6,before:50,after:49}]);
   expect(q.state.actors[1].direction).toBe(6);expect(q.state.actors[1].phaseWord).toBe(0x100202);
   q=rt.idleFrame(q.state,[{slot:6,remaining:49}]);
   expect(q.state.delayFrames).toEqual([{slot:6,before:49,after:48}]);
   expect(q.state.actors[1].phaseWord).toBe(0x100102);
   const prior=q.state,other=rt.sweepOtherActors(prior);
   expect(other.kind).toBe('advanced');expect(other.state.delayFrames).toEqual(prior.delayFrames);
    expect(prior.mainDispatch).toEqual({slot:6,phase:16});
    expect(other.state.mainDispatch).toEqual(prior.mainDispatch);
   expect(other.state.actors[1].phaseWord>>>16).toBe(16);
   const end=rt.idleFrame(q.state,[{slot:6,remaining:1}]);
   expect(end.kind).toBe('advanced');expect(end.state.delayFrames).toEqual([{slot:6,before:1,after:0}]);
   expect(end.state.mainDispatch).toEqual({slot:6,phase:16});
    expect(end.state.actors[1].variant).toBe(2);expect(end.state.actors[1].phaseWord).toBe(2);
    expect(rt.idleFrame(end.state).state.mainDispatch).toBe(undefined);
   expect(end.state.actors[1].direction).toBe(4);expect(end.state.actors[1].cursor).toBe(undefined);
   expect(rt.idleFrame(s).kind).toBe('blocked');expect(rt.idleFrame(s,[{slot:6,remaining:0}]).kind).toBe('blocked');
 });
 it('rebinds the original nonzero delay phase to its sole numeric countdown owner',()=>{
   const {roster}=bridgeFixture([end]),rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const a=roster[1],p=seed().actors[1];p.phaseWord=0;
   const delay=rt.beginDelay(p);
   expect(rebindOriginalIdleActor(delay,{...a,delayUpdates:50}).phaseWord>>>16).toBe(16);
   expect(()=>rebindOriginalIdleActor(delay,a)).toThrow();
 });
});

describe('Shared original phase10 exit buffers',()=>{
 const make=()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,2,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors.forEach(a=>{a.phaseWord=0;a.targetLocks=0;});
   s.pathPool={};s.actors[1]=rt.prepareExitActor(s.actors[1]);
   return {rt,s};
 };
 it('allocates the first shared free slot and retains terminal FF on hide instead of releasing or teleporting',()=>{
   const {rt,s}=make();writeOriginalPathBuffer(s.pathPool!,0,[4,255]);
   const start=rt.installExitPath(s,6,at(17,4)),a=start.state.actors[1];
   expect(a.pathSlot).toBe(1);expect(a.position).toBe(at(15,4));expect(a.target).toBe(at(17,4));
   expect(a.phaseWord>>>16).toBe(10);expect(a.pathPcDelta).toBe(4);
   expect(originalPoolBusy(start.state.pathPool!)).toEqual([0,1]);
   expect(originalPoolBusy(s.pathPool!)).toEqual([0]);
   const outer=rt.sweepOtherActors(start.state);expect(outer.kind).toBe('advanced');
   expect(outer.state.actors[1].position).toBe(a.position);expect(outer.state.pathPool).toEqual(start.state.pathPool);
   let q=rt.idleFrame(start.state);expect(q.kind).toBe('advanced');
   expect(q.state.actors[1].position).toBe(at(16,4));expect(q.state.pathPool![1]?.cursor).toBe(1);
   q=rt.idleFrame(q.state);expect(q.kind).toBe('advanced');
   expect(q.state.exitFrames).toEqual([{slot:6,from:at(16,4),to:at(17,4),done:true,pathSlot:1,released:false,cells:[at(17,4)]}]);
   expect(q.state.actors[1].type).toBe(3);expect(q.state.actors[1].flags&0x200000).toBe(0);
   expect(q.state.actors[1].pathSlot).toBe(1);expect(q.state.pathPool![1]?.busy).toBe(true);
   expect(q.state.pathPool![1]?.bytes?.[q.state.pathPool![1]!.cursor]).toBe(255);
 });
 it('consumes FF for a zero-length route and honors a full pool without borrowing a live descriptor',()=>{
   const {rt,s}=make(),q=rt.installExitPath(s,6,s.actors[1].position);
   const a=rt.idleFrame(q.state);
   expect(a.kind).toBe('advanced');expect(a.state.exitFrames?.[0]?.released).toBe(true);
   expect(a.state.actors[1].type).toBe(3);expect(a.state.actors[1].pathSlot).toBe(undefined);
   expect(originalPoolBusy(a.state.pathPool!)).toEqual([]);
   for(let i=0;i<40;i++)writeOriginalPathBuffer(s.pathPool!,i,[255]);
   const full=rt.installExitPath(s,6,at(19,4));
   expect(full.plan.pathFound).toBe(false);expect(full.state.actors[1].pathSlot).toBe(undefined);
   expect(full.state.actors[1].pathPcDelta).toBe(-2);
   const hidden=rt.idleFrame(full.state);expect(hidden.kind).toBe('advanced');
   expect(hidden.state.actors[1].position).toBe(at(15,4));expect(hidden.state.actors[1].type).toBe(3);
   expect(hidden.state.pathPool).toEqual(s.pathPool);
 });
 it('preserves prior allocations on repeated explicit installs and resets the descriptor to the new first free index',()=>{
   const {rt,s}=make(),inner=rt.installExitPath(s,6,at(3,4)),outer=rt.installExitPath(inner.state,6,at(20,4));
   expect(inner.state.actors[1].pathSlot).toBe(0);expect(outer.state.actors[1].pathSlot).toBe(1);
   // Raw byte-row modulo includes the map's 20-byte header;
   // this anchor crosses a raw row even on the same logical tile row.
   expect(outer.state.actors[1].target).toBe(at(20,3));expect(originalPoolBusy(outer.state.pathPool!)).toEqual([0,1]);
   expect(outer.state.pathPool![0]).toEqual(inner.state.pathPool![0]);expect(outer.state.actors[1].pathPcDelta).toBe(8);
 });
 it('runs phase16 return allocation in original slot order before a later FF release',()=>{
   const {rt,s}=make();
   s.actors[1]=rt.beginDelay({...s.actors[1],flags:0x80000000,phaseWord:0});
   const other=actor(8,8,19);other.phaseWord=0;s.actors.push(rt.prepareExitActor(other));
   const entry=rt.installExitPath(s,8,other.position);
   const q=rt.idleFrame(entry.state,[{slot:6,remaining:1}],(state,slot)=>{
     const p=state.actors.find(a=>a.slot===slot)!;
     Object.assign(p,rt.prepareExitActor(p));delete p.cursor;
     return rt.installExitPath(state,slot,at(17,4));
   });
   expect(q.kind).toBe('advanced');expect(q.state.actors[1].pathSlot).toBe(1);
   expect(q.state.actors[2].type).toBe(3);expect(q.state.pathPool![0]?.busy).toBe(false);
   expect(q.state.pathPool![1]?.busy).toBe(true);expect(q.state.exitFrames?.length).toBe(1);
   expect(entry.state.actors[1].phaseWord>>>16).toBe(16);expect(entry.state.pathPool![1]).toBe(undefined);
 });
 it('rejects an unbound shared pool or invalid direction byte atomically',()=>{
   const {rt,s}=make(),entry=rt.installExitPath(s,6,at(17,4));
   const bad=structuredClone(entry.state);bad.pathPool![0]!.bytes![0]=99;
   const stop=rt.idleFrame(bad);expect(stop.kind).toBe('blocked');expect(stop.state).toBe(bad);
   expect(stop.frames).toEqual([]);expect(bad.pathPool![0]?.cursor).toBe(0);
   expect(bad.actors[1].position).toBe(at(15,4));
 });
});


describe('Original nested CHNA combat paths',()=>{
 const make=()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,2,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.pathPool={};s.screenOrigin={x:0,y:0};
   s.actors.forEach(a=>{a.phaseWord=0;a.targetLocks=0;a.flags=0x84000000;
     const screen=rt.screenBase(a.position,s.screenOrigin!);a.screenX=screen.x;a.screenY=screen.y;});
   return {rt,s};
 };
 it('allocates the first free raw buffer, walks one grouped step, and preserves the arrival FF until explicitly consumed',()=>{
   const {rt,s}=make();writeOriginalPathBuffer(s.pathPool!,0,[4,255]);
   let q=rt.interludePath(s,6,'search',at(17,4));
   expect(q.kind).toBe('advanced');expect(q.state.actors[1].pathSlot).toBe(1);
   expect(q.state.actors[1].pathPcDelta).toBe(4);
   expect(q.state.actors[1].position).toBe(at(15,4));expect(originalPoolBusy(s.pathPool!)).toEqual([0]);
   q=rt.interludePath(q.state,6,'step');expect(q.kind).toBe('advanced');
   expect(q.state.actors[1].position).toBe(at(16,4));expect(q.state.actors[1].screenX).toBe(128);
   q=rt.interludePath(q.state,6,'step');
   expect(q.state.actors[1].position).toBe(at(17,4));expect(q.state.actors[1].pathSlot).toBe(1);
   expect(q.state.actors[1].pathPcDelta).toBe(0);
   expect(q.state.pathPool![1]!.bytes![q.state.pathPool![1]!.cursor]).toBe(255);
   // An explicit 53 after arrival takes the native direct-refresh path:
   // it does not consume FF or allocate a replacement.
   const arrived=rt.interludePath(q.state,6,'step');expect(arrived.kind).toBe('advanced');
   expect(arrived.frames.length).toBe(2);expect(arrived.state.pathPool).toEqual(q.state.pathPool);
   expect(arrived.state.actors[1].type).toBe(0);
   expect(arrived.state.frameUpdates).toBe(undefined);
 });
 it('preserves the native full-pool placement and zero target instead of borrowing a lease',()=>{
   const {rt,s}=make();for(let i=0;i<40;i++)writeOriginalPathBuffer(s.pathPool!,i,[255]);
   const q=rt.interludePath(s,6,'search',at(17,4));expect(q.kind).toBe('advanced');
   expect(q.state.actors[1].position).toBe(at(17,4));expect(q.state.actors[1].target).toBe(0);
   expect(q.state.actors[1].pathPcDelta).toBe(0);expect(q.state.pathPool).toEqual(s.pathPool);
 });
 it('executes a settled defeated enemy path without inventing an interlude freeze',()=>{
   const {rt,s}=make();s.actors[1].flags=0x80000004;s.actors[1].hp=0;
   const original=structuredClone(s);
   expect(rt.interludePath(s,6,'search',at(17,4)).kind).toBe('blocked');
   let q=rt.resultPath(s,6,'search',at(17,4));expect(q.kind).toBe('advanced');
   expect(q.state.actors[1].pathSlot).toBe(0);
   q=rt.resultPath(q.state,6,'step');expect(q.kind).toBe('advanced');
   expect(q.state.actors[1].position).toBe(at(16,4));
   q=rt.resultPath(q.state,6,'step');expect(q.kind).toBe('advanced');
   expect(q.state.actors[1].position).toBe(at(17,4));
   expect(q.state.actors[1].hp).toBe(0);
   expect(q.state.actors[1].flags&0x04000000).toBe(0);
   expect(q.state.frameUpdates).toBe(undefined);
   expect(s).toEqual(original);
 });
 it('keeps locked, nonzero-phase and invalid result paths atomic',()=>{
   const {rt,s}=make();s.actors[1].flags=0x80000004;s.actors[1].hp=0;
   for(const change of [{targetLocks:1},{phaseWord:0x10000},{flags:0x90000004}]){
     const input=structuredClone(s);Object.assign(input.actors[1],change);const prior=structuredClone(input);
     const q=rt.resultPath(input,6,'search',at(17,4));expect(q.kind).toBe('blocked');expect(input).toEqual(prior);
   }
   const prior=structuredClone(s);
   expect(rt.resultPath(s,6,'search',-1).kind).toBe('blocked');expect(s).toEqual(prior);
 });
 it('rejects unowned frozen/phase/descriptor cases without changing any input',()=>{
   const {rt,s}=make();
   const q=rt.interludePath(s,6,'search',at(17,4));expect(q.kind).toBe('advanced');
   const prior=structuredClone(q.state);
   expect(rt.interludePath(q.state,6,'search',at(18,4)).kind).toBe('blocked');
   expect(q.state).toEqual(prior);
   s.actors[1].flags=0x80000000;
   expect(rt.interludePath(s,6,'search',at(17,4)).kind).toBe('blocked');
   expect(s.actors[1].position).toBe(at(15,4));expect(s.pathPool).toEqual({});
 });
});


describe('Original hit interruption 321FD / FFFF / 322F3',()=>{
 function remap(){
   const b=new Uint8Array(512),v=new DataView(b.buffer);
   v.setUint32(0,8,true);b.set([68,79,77,79],4);
   [32,64,96,128].forEach((n,i)=>v.setUint32(8+4*i,n,true));
   v.setUint16(32,0x4647,true);
   for(let i=0;i<11;i++)v.setUint16(34+2*i,i===5?3:i===6?4:2,true);
   for(const [p,start,index] of [[64,256,2],[96,300,5],[128,344,6]]){
     for(let d=0;d<4;d++)v.setUint32(p+4*d,start,true);
     [0xfd,1,index,0x444f,0xffff].forEach((n,i)=>v.setUint16(start+2*i,n,true));
   }
   return new AnimationCatalog(b);
 }
 const r=()=>new OriginalRandom(new Uint8Array(8192));
 const target=():BattleActionActor=>({...actor(6,7,15),variant:2,phaseWord:0,
   targetLocks:1,savedAnimation:0});
 const hit=(lethal=false):HitResult=>{
   const s=newHitActor({name:'hit source',hp:20,maxHp:20,attack:1,defense:0,actionId:1,
     actionParameter:2,effectMask:0,evadeWord:0,gauge:20});
   return {source:s,target:{...s,flags:lethal?0x8000000c:0x80000008,gauge:lethal?0:20,
     shownHp:lethal?0:15},counters:{evadeCounter:0,criticalCounter:0,suppressRandom:false},
     random:[],nextCursor:0,power:5,afterDefense:5,afterResistance:5,amount:lethal?20:5,
     kind:'damage',doubled:false,lethal,trace:[]};
 };
 it('saves the full original F159 exactly once and restores the first original image within FFFF draw',()=>{
   const t=target(),random=r(),q=applyOriginalHitReaction(t,2,action(),hit(),random);
   expect(q.actor.variant).toBe(5);expect(q.actor.savedAnimation).toBe(0x20001);
   expect(q.actor.flags&0x08000000).toBe(0x08000000);
   expect(q.events.map(e=>e.kind)).toEqual(['reaction']);
   const rt=new OriginalBattleActionRuntime(remap(),grid,()=>{});
   let s={...seed(),actors:[q.actor],currentSlot:6,targetSlot:BATTLE_TARGET_NONE};
   const first=rt.idleFrame(s);expect(first.kind).toBe('advanced');
   expect(first.state.actors[0].frame.frameIndex).toBe(5);
   const again=applyOriginalHitReaction(first.state.actors[0],2,action(),hit(),random);
   expect(again.events).toEqual([]);expect(again.actor.cursor).toEqual(first.state.actors[0].cursor);
   const restored=rt.idleFrame({...first.state,actors:[again.actor]});
   expect(restored.kind).toBe('advanced');
   expect(restored.state.actors[0].frame.frameIndex).toBe(2);
   expect(restored.state.actors[0].savedAnimation).toBe(0);
   expect(restored.state.actors[0].flags&0x08000000).toBe(0);
   expect(restored.state.hitPoseEvents?.at(-1)).toEqual({kind:'restore',slot:6,before:0x50001,after:0x20001,saved:0,savedBefore:0x20001,flags:0xc0000000});
   expect(random.cursor).toBe(0);expect(t.variant).toBe(2);
 });
 it('restores another actual GF ID, rather than incorrectly looping the interrupted descriptor',()=>{
   const c=remap(),q=c.battleStep(3,0,4,frame,{phaseWord:0,movementWord:1,savedAnimation:2});
   expect(q.cursor.frame.frameIndex).toBe(5);
   const b=c.battleStep(3,0,4,q.cursor.frame,q.battleRegisters!,q.cursor);
   expect(b.cursor.id).toBe(2);expect(b.cursor.frame.frameIndex).toBe(2);
   expect(b.battleRegisters?.restoredAnimation).toBe(2);
   expect(b.battleRegisters?.savedAnimation).toBe(0);
 });
 it('lethal direct hit uses death variant6 then saves it for variant5; pending reaction is retargeted without RNG',()=>{
   const random=r(),t={...target(),flags:0x8000000c,phaseWord:16<<16};
   const q=applyOriginalHitReaction(t,2,action(),hit(true),random);
   expect(q.cancelDelay).toBe(true);expect(q.actor.phaseWord>>>16).toBe(0);
   expect(q.events.map(e=>e.kind)).toEqual(['death','reaction']);
   expect(q.actor.savedAnimation).toBe(0x60001);expect(q.actor.variant).toBe(5);
   expect(q.events[0].returnPlan?.draws).toEqual([]);
   const interrupted={...target(),variant:5,savedAnimation:0x20001,flags:0x8800000c};
   const death=applyOriginalHitReaction(interrupted,2,action(),hit(true),random);
   expect(death.actor.variant).toBe(6);expect(death.actor.savedAnimation).toBe(0x60001);
   expect(death.events.map(e=>e.kind)).toEqual(['death']);
   expect(random.cursor).toBe(0);
   expect(()=>applyOriginalHitReaction({...t,phaseWord:15<<16},2,action(),hit(true),random)).toThrow();
 });
 it('revival writes variant2 and resets PC/AH without inventing a second numeric hit',()=>{
   const h={...hit(),kind:'heal' as const,revived:true as const};
   const q=applyOriginalHitReaction({...target(),variant:6,phaseWord:0x3402},2,{...action(),flags:0xe2100000},h,r());
   expect(q.actor.variant).toBe(2);expect(q.actor.phaseWord).toBe(2);
   expect(q.events[0].kind).toBe('revival');
 });
 it('distinguishes status bit0 reaction from bit1 effect-only and excludes self-hit interruption',()=>{
   const h={...hit(),kind:'noop' as const,amount:0,status:{kind:'gauge-reduce' as const,selector:3 as const,roll:0,before:20,after:20}};
   expect(applyOriginalHitReaction(target(),2,action(),h,r()).actor.variant).toBe(5);
   const evade={...h,status:{kind:'evade-boost' as const,selector:4 as const,repeats:250 as const}};
   expect(applyOriginalHitReaction(target(),2,action(),evade,r()).events).toEqual([]);
   expect(applyOriginalHitReaction(target(),6,action(),hit(),r()).events).toEqual([]);
 });
});


describe('Original 3226D and phase18 anonymous effect rows',()=>{
 const target={...actor(6,7,15),screenX:91,screenY:67};
 const body=[0xfd,1,0xfc,2,1,0x0101,0,0,2,0x444f,0xfa,3,0x444f,0xffff];
 it('allocates with an immediate ungated GF draw, copies all four target anchors, and releases only on the gated cycle',()=>{
   const rt=new OriginalBattleActionRuntime(catalog(body),grid,()=>{});
   const q=rt.seedImpact(8,3,1,target),a=q.impact!;
   expect([a.poolSlot,a.slot,a.type,a.animation,a.phaseWord]).toEqual([3,11,20,1,0x120002]);
   expect([a.position,a.direction,a.screenX,a.screenY]).toEqual([target.position,target.direction,91,67]);
   expect(a.frame.frameIndex).toBe(1);expect(a.draws).toBe(1);expect(a.updates).toBe(0);
   const b=rt.advanceImpact(a);expect(b.impact!.phaseWord).toBe(0x120202);
   expect(b.impact!.frame.frameIndex).toBe(2);expect(b.frames.length).toBe(1);
   const c=rt.advanceImpact(b.impact!);expect(c.frames).toEqual([]);expect(c.impact!.phaseWord).toBe(0x120102);
   const d=rt.advanceImpact(c.impact!);expect(d.frames).toEqual([]);expect(d.impact!.phaseWord).toBe(0x120002);
   const e=rt.advanceImpact(d.impact!);expect(e.impact).toBe(undefined);expect(e.frames[0].frameIndex).toBe(3);
   expect(e.events.map(x=>x.kind)).toEqual(['draw','release']);expect(e.events[1].phaseWord).toBe(0);
   expect(e.events[1].flags&0x60000000).toBe(0x60000000);
   expect(a.frame.frameIndex).toBe(1);expect(a.updates).toBe(0);
 });
 it('clears the allocation draw cycle flag before the first phase18 dispatch, rather than freeing early',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([0xfd,1,1,0x0101,0,0,0xffff]),grid,()=>{});
   const a=rt.seedImpact(8,0,1,target).impact!;
   expect(a.flags&0x40000000).toBe(0x40000000);
   const q=rt.advanceImpact(a);expect(q.impact).toBe(undefined);
   expect(q.events[1].draws).toBe(2);expect(q.events[1].updates).toBe(1);
 });
 it('does not invent initial WSK geometry or linked-screen registers',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([0xfd,1,1,0x444f,0xffff]),grid,()=>{});
   expect(()=>rt.seedImpact(8,0,1,target)).toThrow();
   expect(()=>rt.seedImpact(8,0,1,{...target,screenY:undefined})).toThrow();
   const shifted=new OriginalBattleActionRuntime(catalog([0xfd,1,1,0x0101,1,0,0xffff]),grid,()=>{});
   expect(()=>shifted.seedImpact(8,0,1,target)).toThrow();
 });
 it('shares first-free slots with type7 and phase12 and returns type3 without invented ID',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([0xfd,1,1,0x0101,0,0,0xffff]),grid,()=>{});
   const s=seed(),frames:AnimationFrame[]=[],sounds:import('../src/core/scene/Animation.js').AnimationSound[]=[];
   s.liveSlots=Array.from({length:20},(_,i)=>({slot:8+i,type:i===0?7:i===2?12:3,owner:'effect' as const,effectPoolSlot:i}));
   s.impacts=[];
   rt.allocateImpact(s,1,2,target,8,[0,2],frames,sounds);
   rt.allocateImpact(s,1,2,target,8,[0,2],frames,sounds);
   expect(s.impacts.map(x=>x.poolSlot)).toEqual([1,3]);expect(s.liveSlots[1].type).toBe(20);
   syncOriginalEffectSlots(s.liveSlots,[{poolSlot:0}]);expect(s.liveSlots[1].type).toBe(20);
   const liveSlots=s.liveSlots;if(!liveSlots)throw new Error('Expected live combat slots');
    expect(()=>syncOriginalEffectSlots(liveSlots,[{poolSlot:1}])).toThrow();
   rt.sweepImpact(s,1,frames,sounds);expect(s.impacts.map(x=>x.poolSlot)).toEqual([3]);
   expect(s.liveSlots[1].type).toBe(3);expect(s.liveSlots[1].id).toBe(undefined);
   rt.allocateImpact(s,1,2,target,8,[0,2],frames,sounds);
   expect(s.impacts.map(x=>x.poolSlot)).toEqual([1,3]);expect(s.impactEvents!.map(x=>x.kind)).toEqual(['allocate','allocate','draw','release','allocate']);
   expect(firstOriginalImpactPoolSlot([0,2])).toBe(1);
   expect(()=>firstOriginalImpactPoolSlot([0,0])).toThrow();
   expect(()=>firstOriginalImpactPoolSlot(Array.from({length:20},(_,i)=>i))).toThrow();
 });
 it('preserves F6 tint, F5 render flag and F9 sound in the immediate draw without a numeric profile',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([0xfd,1,0xf6,0x0201,0x0403,0x0605,0xf5,0xf9,2,8,1,0x0101,0,0,0xffff]),grid,()=>{});
   const q=rt.seedImpact(8,0,1,target);
   expect(q.tint).toEqual([1,2,3,4,5,6]);expect(q.impact!.renderFlags).toBe(0x20000);
   expect(q.sounds).toEqual([{kind:'play',id:2,parameter:8}]);
 });
 it('uses ORC field0e or critical 441, including recovery/status-only and no effect for zero power',()=>{
   const a={...action(),field0e:17},h={power:10,kind:'damage',amount:5,doubled:false} as HitResult;
   expect(originalImpactAnimation(a,h)).toBe(17);expect(originalImpactAnimation(a,{...h,doubled:true})).toBe(0x441);
   expect(originalImpactAnimation(a,{...h,power:0,doubled:true})).toBe(0);
   expect(originalImpactAnimation(a,{...h,amount:0})).toBe(0);
   for(const kind of ['miss','heal','noop'] as const)expect(originalImpactAnimation(a,{...h,kind,amount:0})).toBe(17);
   expect(originalImpactAnimation({...a,field0e:0},h)).toBe(0);
 });
});

describe('Original party consumable approach and phase21 return',()=>{
 for(const direction of [4,6]){
   it('moves five tile columns in direction '+direction+' and keeps the target lock until home',()=>{
     const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
     const s=seed(),a=s.actors[0],t=s.actors[1];
     a.flags=(a.flags|0x10000000)>>>0;a.direction=direction;a.position=at(10,4);a.home=a.position;
     a.screenX=80;a.screenY=32;a.movementWord=2;t.targetLocks=1;
     const original=structuredClone(s);
     let q=rt.beginPartyCarry(s,331,15);
     expect(q.actors[0].phaseWord>>>16).toBe(19);expect(q.actors[0].variant).toBe(4);
     const enter=rt.partyCarryFrame(q);
     expect(enter.kind).toBe('advanced');q=enter.state;
     const approach=at(direction===4?5:15,4);
     expect(q.partyCarry?.approach).toBe(approach);expect(q.actors[0].position).toBe(a.position);
     // Phase20 does not apply the normal AH gate.
     q.actors[0].phaseWord=(20<<16)|0xff00;
     for(let i=0;i<10&&q.partyCarry!.stage==='approach';i++){
       const z=rt.partyCarryFrame(q);expect(z.kind).toBe('advanced');q=z.state;
     }
     expect(q.partyCarry?.stage).toBe('body');
     expect(q.actors[0].position).toBe(approach);expect(q.actors[0].phaseWord>>>16).toBe(15);
     expect(q.actors[0].actionBits&0x0c000000).toBe(0x0c000000);
     q=originalBattleReturnCleanup(q,action());
     expect(q.actors[0].phaseWord>>>16).toBe(21);expect(q.actors[1].targetLocks).toBe(1);
     let release=false;
     for(let i=0;i<10;i++){
       const z=rt.partyCarryFrame(q);q=z.state;
       if(z.kind==='cleanup-required'){
         expect(q.actors[0].position).toBe(a.position);
         expect(q.actors[0].actionBits&0x0c000001).toBe(0);
         expect(q.actors[1].targetLocks).toBe(1);
         q=originalBattleReturnCleanup(q,action());release=true;break;
       }
       expect(z.kind).toBe('advanced');expect(q.actors[1].targetLocks).toBe(1);
     }
     expect(release).toBe(true);expect(q.partyCarry?.stage).toBe('done');
     expect(q.actors[0].phaseWord>>>16).toBe(0);expect(q.actors[0].screenX).toBe(80);
     expect(q.actors[0].direction).toBe(s.partyDirection);expect(q.actors[1].targetLocks).toBe(0);
     expect(s).toEqual(original);
   });
 }
 it('rejects an unowned special return and a carry approach crossing the map row',()=>{
   const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{});
   const s=seed();s.actors[0].actionBits=0x08000000;
   expect(()=>originalBattleReturnCleanup(s,action())).toThrow(/special phase21/);
   s.actors[0].actionBits=0;s.actors[0].flags=0x90000000;s.actors[0].position=at(2,4);s.actors[0].direction=4;
   const q=rt.beginPartyCarry(s,331,15),before=structuredClone(q),r=rt.partyCarryFrame(q);
   expect(r.kind).toBe('blocked');expect(q).toEqual(before);
 });
});


describe('Bounded defeat retreat pose projection',()=>{
 it('copies the live party pose, draws original variants and preserves the source',()=>{
  const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,2,0x444f,0xffff]),grid,()=>{}),s=seed();
  s.screenOrigin={x:0,y:0};s.actors[0].screenX=40;s.actors[0].screenY=32;s.actors[0].phaseWord=0;
  const original=structuredClone(s),row={slot:2,id:1,position:at(5,4),direction:4,moving:false,released:false};
  const a=rt.projectPartyRetreatPose(s,[row],'prepared');
  expect(a.kind).toBe('advanced');if(a.kind!=='advanced')throw Error(a.kind);
  expect(a.frames.length).toBe(1);expect(a.state.actors[0].variant).toBe(4);
  expect(a.state.actors[0].direction).toBe(6);
  const b=rt.projectPartyRetreatPose(a.state,[{...row,position:at(4,4),moving:true}],'sweep');
  expect(b.kind).toBe('advanced');if(b.kind!=='advanced')throw Error(b.kind);
  expect(b.state.actors[0].position).toBe(at(4,4));expect(b.state.actors[0].screenX).toBe(32);
  expect(b.state.actors[0].direction).toBe(4);
  const c=rt.projectPartyRetreatPose(b.state,[{...row,position:at(4,4),released:true}],'sweep');
  expect(c.kind).toBe('advanced');if(c.kind!=='advanced')throw Error(c.kind);
  expect(c.state.actors[0].variant).toBe(2);
  const end=rt.projectPartyRetreatPose(c.state,[{...row,position:at(4,4)}],'final');
  expect(end.kind).toBe('advanced');if(end.kind!=='advanced')throw Error(end.kind);
  expect(end.state.actors[0].type).toBe(3);expect(end.frames.length).toBe(0);
  expect(s).toEqual(original);
 });
 it('rejects a mismatched live binding and preserves the source on failure',()=>{
  const rt=new OriginalBattleActionRuntime(catalog([1,0x444f,0xffff]),grid,()=>{}),s=seed();
  s.screenOrigin={x:0,y:0};s.actors[0].screenX=40;s.actors[0].screenY=32;s.actors[0].phaseWord=0;
  const row={slot:2,id:999,position:at(5,4),direction:4,moving:false,released:false};
  const bad=rt.projectPartyRetreatPose(s,[row],'prepared');
  expect(bad.kind).toBe('blocked');expect(bad.state).toBe(s);
 });
});
