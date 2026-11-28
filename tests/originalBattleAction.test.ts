import {describe,it,expect} from 'vitest';
import {AnimationCatalog,battleAnimationGate,type AnimationFrame} from '../src/core/scene/Animation.js';
import {OriginalBattleActionRuntime,originalActionScript,type BattleActionActor,type BattleActionState,type BattleActionOpcode} from '../src/core/battle/OriginalBattleAction.js';
import {BattleActionScriptSession} from '../src/core/battle/BattleActionScriptSession.js';
import {ChapterScripts} from '../src/core/script/ChapterScripts.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import type {ActionDefinition} from '../src/core/battle/BattleCatalog.js';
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
