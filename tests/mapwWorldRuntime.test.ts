import {originalFieldMarkerAnchor} from '../src/core/scene/OriginalFieldMarker.js';
import {seedNativeEffect,type BattleStatusEffect} from '../src/core/battle/BattleEffectPool.js';
import {stageOriginalInterludeFrame} from '../src/core/scene/OriginalInterludeFrame.js';
import {originalCombatSlots} from '../src/core/battle/OriginalCombatSlots.js';
import {replayOriginalBattleRetreat} from '../src/core/battle/RetreatPathRuntime.js';
import type {SharedBattleResources} from '../src/core/scene/ChnaBattleSession.js';
import type {BattleCatalog,EncounterDefinition,ActionDefinition} from '../src/core/battle/BattleCatalog.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import type {ChnaPartyState,RecruitmentResource} from '../src/core/scene/ChnaParty.js';
import {describe,it,expect} from 'vitest';
import {writeOriginalPathBuffer,originalPoolBusy} from '../src/core/scene/OriginalPathPool.js';
import {ChnaWorldSession} from '../src/core/scene/ChnaWorldSession.js';
import {OriginalGameSession,type OriginalGameResources} from '../src/core/scene/OriginalGame.js';
import {MapwScriptSession} from '../src/core/scene/MapwScriptSession.js';
import {ChapterScripts} from '../src/core/script/ChapterScripts.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
import {MapwArchive} from '../src/core/scene/MapwArchive.js';
import {MapwVM,type MapwGlobals} from '../src/core/scene/MapwVM.js';
import {MapwWorldRuntime,battleMapLiveType, type MapwWorldState} from '../src/core/scene/MapwWorldRuntime.js';
import {SceneCatalog,originalMapByteAnchor,readOriginalMapDword,offsetToTile} from '../src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../src/core/scene/SceneWorld.js';
import {AnimationCatalog} from '../src/core/scene/Animation.js';
import {originalAudioCue} from '../src/core/scene/OriginalAudio.js';
import {MapImageArchive} from '../src/core/graphics/MapImageArchive.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid:TileGrid={width:10,height:10,dataOffset:20,cells:new Uint32Array(100)};
const pos=(x:number,y:number)=>20+4*(y*10+x);
function archive(words:number[]){
 const end=10+2*words.length,b=new Uint8Array(512+end+2),v=new DataView(b.buffer);
 v.setUint16(0,0x5a4d,true);
 [end,8,end,65535,10,...words,65535].forEach((n,i)=>v.setUint16(512+i*2,n,true));
 return new MapwArchive(b);
}
function catalog(options?:{sceneTransition?:true;destinationFlags?:number;regions?:{start:number;end:number;word:number}[]}){
 const b=new Uint8Array(700),v=new DataView(b.buffer);
 v.setUint32(0,696,true);v.setUint32(696,65535,true);v.setUint32(8,112,true);b.set([68,79,77,79],12);
 [28,54,80].forEach((p,i)=>{v.setUint32(16+4*i,p,true);v.setUint32(p,pos(2,2),true);v.setUint32(p+22,i===2?360:132,true);});
 v.setUint32(112,132,true);v.setUint32(116,360,true);v.setUint32(120,65535,true);
 if(options?.sceneTransition){
   const at=(x:number,y:number)=>20+4*(y*80+x);
   v.setUint32(28,at(20,13),true);v.setUint32(32,2,true);
   v.setUint32(54,at(30,14),true);v.setUint32(58,6,true);
   v.setUint32(80,at(61,27),true);v.setUint32(84,4,true);
   v.setUint16(132,0x4000,true);b[132+14]=1;
   v.setUint16(360,options.destinationFlags??0x2000,true);b[360+14]=2;
   for(let i=0;i<10;i++){v.setUint16(132+16+2*i,10+i,true);v.setUint16(360+16+2*i,30+i,true);}
 }
 for(const h of [132,360]){
   v.setUint16(h+36,7,true);
   for(let i=0;i<7;i++){
     v.setUint32(h+38+4*i,i===6?pos(7,7):h===132?pos(2,2):pos(5,5),true);
     const p=h+38+28+22*i;
     if(i<5){if(options?.sceneTransition)b[p+8]=3;continue;}
     v.setUint16(p,i===5?7:8,true);v.setUint16(p+6,257,true);b[p+8]=h===360?3:0;
     v.setUint16(p+12,i===5?1:0,true);v.setUint16(p+14,42,true);v.setUint16(p+16,1,true);
   }
 }
 if(options?.regions){
   v.setUint32(4,600,true);v.setUint32(600,620,true);
   options.regions.forEach((r,i)=>{const p=620+12*i;v.setUint32(p,r.start,true);v.setUint32(p+4,r.end,true);v.setUint32(p+8,r.word,true);});
   v.setUint16(620+12*options.regions.length,0xf000,true);
 }
 return new SceneCatalog(b);
}
function animation(emptyGf=false,physical=false,sampleGF=false){
 const b=new Uint8Array(1800),v=new DataView(b.buffer);
 v.setUint32(0,8,true);b.set([68,79,77,79],4);
 for(let i=0;i<405;i++)v.setUint32(8+4*i,1640,true);
 for(let i=0;i<4;i++)v.setUint32(1640+4*i,1660,true);
 b.set([253,0,11,0,0,0,1,1,0,0,0,0,1,0,79,68,255,255],1660);
 if(physical){
   v.setUint32(12,1680,true);
   for(let i=0;i<4;i++)v.setUint32(1680+4*i,1700,true);
   b.set([253,0,11,0,0,0,1,1,0,0,0,0,250,0,1,0,79,68,255,255],1700);
 }
 if(emptyGf){
   v.setUint32(12,1680,true);
   for(let i=0;i<4;i++)v.setUint32(1680+4*i,1700,true);
   b.set([253,0,11,0,0,0,0,0,0,0,0,0,255,255],1700);
 }
 if(sampleGF){
   v.setUint32(12,1680,true);
   for(let i=0;i<4;i++)v.setUint32(1680+4*i,1700,true);
   // FD 11, F9 7 2, F8 7, image+geometry, FFFF.
   [0xfd,11,0xf9,7,2,0xf8,7,0,0x0101,0,0,0xffff].forEach((w,i)=>v.setUint16(1700+2*i,w,true));
 }
 return new AnimationCatalog(b);
}
function setup(words:number[],g:TileGrid=grid,leader?:MapwWorldState['leader'],runtime:{randomCursor?:number;viewportX?:number}={},recruitment?:(id:number)=>RecruitmentResource,sceneCatalog= catalog(),animationCatalog=animation()){
 const globals:MapwGlobals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},
 mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};
 const randomStream=new Uint8Array(8192),rv=new DataView(randomStream.buffer);
 rv.setUint32(5052,33,true);rv.setUint32(5056,45,true);
 const world=new SceneWorld(sceneCatalog),rt=new MapwWorldRuntime(new MapwVM(archive(words)),{loadGrid:()=>g,loadPalette:()=>Array(768).fill(30),animations:animationCatalog,randomStream,recruitment,frameSize:()=>({width:24,height:32}),validateFrame:f=>{if(f.spriteId!==11)throw new Error('bad synthetic WSK');}});
 return {rt,s:rt.create(world,4,globals,leader,runtime),world};
}
const record=(s:MapwWorldState,slot=5)=>s.world.entry(s.entryId).entities.records[slot];
const offset=(s:MapwWorldState,slot=5)=>s.world.entry(s.entryId).entities.prefixValues[slot];
describe('Shared MAPW world services',()=>{
 it('executes real directory op2 and op27 with direction reset and explicit animation pose',()=>{
   const {rt,s}=setup([2,6,27,2,1]);
   const a=rt.tick(s,5);expect(a.kind).toBe('advanced');expect(record(a.state).field10).toBe(6);
   expect(a.state.actors[5].pose?.spriteId).toBe(11);expect(record(s).field20).toBe(0);
   const b=rt.tick(a.state,5);expect(b.kind).toBe('advanced');expect(record(b.state).field16).toBe(2);
   expect(b.state.actors[5].cursor?.steps).toBe(1);
 });
 it('uses the shared marked-path algorithm and consumes termination in a separate instruction',()=>{
   const {rt,s}=setup([3,pos(5,2),0,7,1]);
   let q=rt.tick(s,5);expect(q.state.actors[5].pathSlot).toBe(0);expect(record(q.state).field20).toBe(6);
   for(let i=0;i<3;i++){q=rt.tick(q.state,5);expect(q.kind).toBe('waiting');expect(record(q.state).field20).toBe(6);}
   expect(offset(q.state)).toBe(pos(5,2));
   q=rt.tick(q.state,5);expect(q.state.actors[5].path).toBe(undefined);expect(record(q.state).field20).toBe(8);
   expect(rt.tick(q.state,5).kind).toBe('stopped');expect(offset(s)).toBe(pos(2,2));
 });
 it('keeps the accepted vertical displacement if the later horizontal leg hits hard terrain',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[3*10+3]=0x80000000;
   const {rt,s}=setup([12,pos(3,3),0,1],g);
   const q=rt.tick(s,5);expect(q.kind).toBe('waiting');expect(offset(q.state)).toBe(pos(2,3));
   expect(record(q.state).field10).toBe(2);expect(record(q.state).field20).toBe(0);
   expect(q.events.map(e=>e.kind)).toEqual(['frame','move','collision']);
   g.cells[33]=0;const next=rt.tick(q.state,5);expect(offset(next.state)).toBe(pos(3,3));expect(record(next.state).field20).toBe(6);
 });
 it('permits a horizontal step after the vertical attempt was blocked',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[3*10+2]=0x80000000;
   const {rt,s}=setup([12,pos(3,3),0,1],g);
   const q=rt.tick(s,5);expect(offset(q.state)).toBe(pos(3,2));expect(record(q.state).field20).toBe(0);
   expect(q.events.map(e=>e.kind)).toEqual(['frame','collision','move','frame']);
 });
 it('retains accepted vertical movement and records original ordinary contact counter',()=>{
   const {rt,s}=setup([12,pos(3,3),0,1],grid,{offset:pos(3,3),width:1,height:1});
   const before=s.world.exportEdits(),q=rt.tick(s,5);
   expect(q.kind).toBe('waiting');expect(q.state.actors[5].contactWord).toBe(65536+record(s).field18);
   expect(q.events.some(e=>e.kind==='collision'&&e.collision==='leader')).toBe(true);
   expect(s.world.exportEdits()).toEqual(before);expect(offset(s)).toBe(pos(2,2));expect(offset(q.state)).toBe(pos(2,3));
 });
 it('executes high-byte delay writes and advances the original relative PC',()=>{
   const {rt,s}=setup([11,0x8000,0x800b,7,0x0204,4,1]);
   let q=rt.tick(s,5);expect(record(q.state).field11).toBe(4);expect(q.state.actors[5].remainingDelay).toBe(2);
   expect(record(q.state).field20).toBe(10);
   q=rt.tick(q.state,5);expect(q.kind).toBe('delay');expect(q.state.actors[5].remainingDelay).toBe(1);
   q=rt.tick(q.state,5);expect(q.kind).toBe('delay');
   q=rt.tick(q.state,5);expect(q.kind).toBe('advanced');expect(q.state.actors[5].remainingDelay).toBe(4);
 });
 it('writes remote records by exact width and matches all original IDs when high bit set',()=>{
   const {rt,s}=setup([11,2,0x800b,0x8007,9,11,2,65535,7,pos(4,4),0,1]);
   let q=rt.tick(s,5);expect(q.state.world.entry(6).entities.records[5].field11).toBe(9);
   q=rt.tick(q.state,5);expect(q.state.world.entry(6).entities.prefixValues[5]).toBe(pos(4,4));
   expect(s.world.entry(6).entities.prefixValues[5]).toBe(pos(5,5));
 });
 it('rebinds an existing nonparty live identity without changing GF, geometry, behavior or the path pool',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   const prior=rt.chnaCommand(s,5,0x52,[7,pos(5,2),0]);
   expect(prior.kind).toBe('advanced');
   const before=prior.state,old=structuredClone(record(before,5)),live=structuredClone(before.actors[5]);
   const q=rt.chnaCommand(before,5,0x15,[0x8000,0,7,1234]);
   expect(q.kind).toBe('advanced');
   expect(record(q.state,5)).toEqual({...old,field00:1234});
   expect(q.state.actors[5]).toEqual(live);expect(q.state.pathPool).toEqual(before.pathPool);
   expect(offset(q.state,5)).toBe(offset(before,5));expect(record(before,5)).toEqual(old);
   expect(q.events).toEqual([{kind:'edit',header:132,slots:[5],field:0,value:1234}]);
   const next=rt.chnaCommand(q.state,5,0x15,[0,14,1234,99]);
   expect(next.kind).toBe('advanced');expect(record(next.state,5).field14).toBe(99);
   expect(rt.chnaCommand(q.state,5,0x15,[0x8000,0,1234,0]).kind).toBe('blocked');
   expect(rt.chnaCommand(q.state,5,0x15,[0x8000,0,0,1234]).kind).toBe('blocked');
 });
 it('switches entity type by original explicit slot rather than actor identity',()=>{
   const {rt,s}=setup([10,0x8006,3,1]);
   const q=rt.tick(s,5);expect(q.kind).toBe('advanced');expect(record(q.state,6).field08).toBe(3);
   expect(record(q.state).field08).toBe(0);expect(rt.tick(q.state,6).kind).toBe('inactive');
 });
 it('transfers packed behavior fields to the original destination anchor and resumes there',()=>{
   const {rt,s}=setup([13,0,7,2,7,2,6,1]);
   const q=rt.tick(s,5);expect(q.kind).toBe('advanced');expect(record(q.state).field08).toBe(3);
   const dest=q.state.world.entry(6);expect(dest.entities.records[5].field08).toBe(0);
   expect(dest.entities.records[5].field20).toBe(10);expect(dest.entities.prefixValues[5]).toBe(pos(5,5));
   expect(q.state.world.entry(5).entities.records[5].field08).toBe(3);
   const target=rt.create(q.state.world,6,q.state.globals);const next=rt.tick(target,5);
   expect(next.kind).toBe('advanced');expect(record(next.state).field20).toBe(14);expect(record(next.state).field10).toBe(6);
   expect(offset(next.state)).toBe(pos(5,5));expect(rt.tick(next.state,5).kind).toBe('stopped');
 });
 it('keeps the path buffers and targets at both endpoints of a live transfer',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   let q=rt.chnaCommand(s,5,0x52,[7,pos(5,2),0]);
   expect(q.kind).toBe('advanced');
   q=rt.chnaCommand(q.state,5,0x52,[8,pos(7,5),0]);
   expect(q.kind).toBe('advanced');
   const before=q.state,source=structuredClone(before.actors[5]),dest=structuredClone(before.actors[6]);
   // Source and destination share the current header; no geometry
   // or path descriptor is among the seven transferred fields.
   const transferred=rt.chnaCommand(before,5,0x17,[0,7,0,8]);
   expect(transferred.kind).toBe('advanced');expect(record(transferred.state,5).field08).toBe(3);
   expect(transferred.state.actors[5]).toEqual(source);
   expect(transferred.state.actors[6].path).toEqual(dest.path);
   expect(transferred.state.actors[6].pathSlot).toBe(dest.pathSlot);
   expect(transferred.state.actors[6].target).toBe(dest.target);
   expect(offset(transferred.state,6)).toBe(offset(before,6));
   expect(record(before,5).field08).toBe(0);
 });
 it('retains a moving source lease when transferring off map, and packs only the behavioral columns',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   const q=rt.chnaCommand(s,5,0x52,[7,pos(5,2),0]);
   const moved=rt.chnaCommand(q.state,5,0x17,[0,7,2,7]);
   expect(moved.kind).toBe('advanced');
   expect(moved.state.actors[5]).toEqual(q.state.actors[5]);
   expect(record(moved.state,5).field08).toBe(3);
   expect(moved.state.world.entry(6).entities.prefixValues[5]).toBe(pos(5,5));
   const other=rt.chnaCommand(moved.state,5,0x52,[8,pos(7,5),0]);
   expect(other.kind).toBe('advanced');expect(other.state.actors[6].pathSlot).toBe(1);
 });
 it('distinguishes cancellation from overwriting a path descriptor at native search',()=>{
   const {rt,s}=setup([3,pos(5,2),0,3,pos(6,2),0,1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   const q=rt.tick(s,5);expect(q.state.actors[5].pathSlot).toBe(0);
   const replaced=rt.tick(q.state,5);
   expect(replaced.kind).toBe('advanced');
   expect(replaced.state.actors[5].pathSlot).toBe(1);
   expect(replaced.state.detachedPathSlots).toEqual([0]);
   const canceled=rt.chnaCommand(replaced.state,5,0x15,[0x8000,12,7,1]);
   expect(canceled.kind).toBe('advanced');expect(canceled.state.actors[5].stalePathSlot).toBe(1);
   expect(canceled.state.actors[5].pathSlot).toBe(undefined);
   expect(canceled.state.actors[5].target).toBe(undefined);
   const next=rt.chnaCommand(canceled.state,5,0x52,[8,pos(7,5),0]);
   expect(next.kind).toBe('advanced');expect(next.state.actors[6].pathSlot).toBe(1);
   expect(next.state.detachedPathSlots).toEqual([0]);
   const alias=rt.chnaCommand(next.state,5,0x15,[0x8000,12,7,1]);
   expect(alias.kind).toBe('advanced');expect(alias.state.pathPool?.[1]?.busy).toBe(false);
   expect(alias.state.actors[6].pathSlot).toBe(undefined);
   expect(alias.state.actors[6].stalePathSlot).toBe(1);
   expect(next.state.pathPool?.[1]?.busy).toBe(true);
   expect(replaced.state.actors[5].pathSlot).toBe(1);
 });
 it('advances a reallocated buffer through a retained descriptor using the caller relative position',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   let q=rt.chnaCommand(s,5,0x52,[7,pos(5,2),0]);
   q=rt.chnaCommand(q.state,5,0x15,[0x8000,12,7,1]);
   expect(q.kind).toBe('advanced');expect(q.state.actors[5].stalePathSlot).toBe(0);
   q=rt.chnaCommand(q.state,5,0x52,[8,pos(7,4),0]);
   expect(q.state.actors[6].pathSlot).toBe(0);
   // Native 15 cleared the target to raw zero; 53 still reads the
   // retained descriptor before any target placement.
   const seed=q.state;expect(seed.actors[5].target).toBe(undefined);
   const a=rt.chnaCommand(seed,5,0x53,[7]);
   expect(a.kind).toBe('advanced');expect(offset(a.state,5)).toBe(pos(2,1));
   expect(offset(a.state,6)).toBe(pos(7,7));expect(a.state.pathPool?.[0]?.cursor).toBe(1);
   const b=rt.chnaCommand(a.state,5,0x53,[8]);
   expect(b.kind).toBe('advanced');expect(offset(b.state,6)).toBe(pos(7,6));expect(b.state.pathPool?.[0]?.cursor).toBe(2);
   expect(seed.pathPool?.[0]?.cursor).toBe(0);
 });
 it('preserves a leased FF after scripted arrival and only releases it through native step/cancel',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   let q=rt.chnaCommand(s,5,0x52,[7,pos(3,2),0]);
   q=rt.chnaCommand(q.state,5,0x53,[7]);expect(offset(q.state,5)).toBe(pos(3,2));
   q=rt.chnaCommand(q.state,5,0x53,[7]);expect(q.kind).toBe('advanced');
   expect(q.state.actors[5].pathSlot).toBe(0);expect(q.state.pathPool?.[0]?.busy).toBe(true);
   const next=rt.chnaCommand(q.state,5,0x52,[8,pos(7,6),0]);expect(next.state.actors[6].pathSlot).toBe(1);
   expect(rt.chnaPathReached(q.state,7)).toBe(true);
 });
 it('rolls back a selected ordered sweep when a later slot cannot execute',()=>{
   const {rt,s}=setup([2,6,1]);const sec=s.world.editHeader(132);sec.records[6].field12=2;
   const q=rt.sweep(s,[5,6]);expect(q.kind).toBe('blocked');expect(q.state).toBe(s);
   expect(record(s).field20).toBe(0);expect(q.results).toEqual([]);
 });
 it('blocks an unsupported self-modifying target rather than modifying an arbitrary instruction',()=>{
   const {rt,s}=setup([18,4,1],grid,{offset:pos(5,2),width:1,height:1});const q=rt.tick(s,5);
   expect(q.kind).toBe('blocked');expect(q.state).toBe(s);expect(s.actors[5].prepared).toBe(false);
   expect(q.opcode).toBe(18);expect(q.events).toEqual([]);
 });
});

describe('Original MAPW random, zero-footprint and relative path semantics',()=>{
 it('lets a genuinely zero-footprint actor bypass hard and leader occupancy without unsafe grid access',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[23]=0x80000000;
   const {rt,s}=setup([12,pos(3,2),0,1],g,{offset:pos(3,2),width:1,height:1});
   const sec=s.world.editHeader(132);sec.records[5].field06=0;sec.records[5].field16=0;
   const q=rt.tick(s,5);
   expect(q.kind).toBe('advanced');expect(offset(q.state)).toBe(pos(3,2));expect(record(q.state).field20).toBe(6);
   expect(q.events.map(e=>e.kind)).toEqual(['move']);
 });
 it('uses the zero-footprint exception for marked search but preserves bounds',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[23]=g.cells[24]=0x80000000;
   const {rt,s}=setup([3,pos(4,2),0,7,1],g);
   const r=s.world.editHeader(132).records[5];r.field06=0;r.field16=0;
   const a=rt.tick(s,5);expect(a.state.actors[5].path?.steps.map(p=>p.offset)).toEqual([pos(3,2),pos(4,2)]);
   const b=rt.tick(a.state,5);expect(offset(b.state)).toBe(pos(3,2));
   const c=rt.tick(b.state,5);expect(offset(c.state)).toBe(pos(4,2));
 });
 it('uses height then width divisors and clears the random target while keeping the allocated path',()=>{
   const {rt,s}=setup([16,7,1],grid,undefined,{randomCursor:5052});
   const q=rt.tick(s,5);
   expect(q.kind).toBe('advanced');expect(q.state.randomCursor).toBe(5060);expect(s.randomCursor).toBe(5052);
   expect(q.state.actors[5].target).toBe(undefined);expect(q.state.actors[5].path?.target).toBe(pos(5,3));
   expect(q.events.map(e=>e.kind)).toEqual(['frame','random','random','path-search']);
   expect(record(q.state).field20).toBe(2);
 });
 it('requires explicit original RNG state and rolls back before the first draw on missing state',()=>{
   const {rt,s}=setup([16,7,1]);const q=rt.tick(s,5);
   expect(q.kind).toBe('blocked');expect(q.state).toBe(s);expect(q.events).toEqual([]);
 });
 it('uses original unsigned row-byte displacement test, including equality and underflow rejection',()=>{
   for(const [lead,delta,target] of [[pos(8,2),8,pos(0,3)],[pos(8,2),12,pos(8,2)],[pos(1,2),0xfff8,pos(1,2)],[pos(4,2),0xfffc,pos(3,2)]]){
     const {rt,s}=setup([26,0xffff,delta,7,1],grid,{offset:lead,width:1,height:1});
     const q=rt.tick(s,5);expect(q.kind).toBe('advanced');expect(q.state.actors[5].target).toBe(target);
     expect(record(q.state).field20).toBe(6);
   }
 });
 it('clears only the target for 19, and does not consume the next opcode as an operand',()=>{
   const {rt,s}=setup([19,7,1],grid,{offset:pos(6,2),width:1,height:1});
   const q=rt.tick(s,5);expect(q.state.actors[5].target).toBe(undefined);
   expect(q.state.actors[5].path?.target).toBe(pos(6,2));expect(record(q.state).field20).toBe(2);
 });
 it('advances an on-screen path once per 28 invocation but consumes multiple steps off screen',()=>{
   for(const viewportX of [0,800]){
     const {rt,s}=setup([3,pos(6,2),0,28,1],grid,undefined,{viewportX});
     const a=rt.tick(s,5),b=rt.tick(a.state,5);
     expect(offset(b.state)).toBe(viewportX===0?pos(3,2):pos(6,2));
     expect(record(b.state).field20).toBe(viewportX===0?6:8);
     expect(b.events.filter(e=>e.kind==='move').length).toBe(viewportX===0?1:4);
   }
 });
 it('releases a repeatedly obstructed offscreen path at the original 20-call limit',()=>{
   const g={...grid,cells:grid.cells.slice()};
   const {rt,s}=setup([3,pos(6,2),0,28,1],g,undefined,{viewportX:800});
   const a=rt.tick(s,5);g.cells[23]=0x80000000;
   const b=rt.tick(a.state,5);
   expect(b.kind).toBe('advanced');expect(record(b.state).field20).toBe(8);expect(b.state.actors[5].path).toBe(undefined);
   expect(b.events.filter(e=>e.kind==='collision').length).toBe(20);expect(offset(b.state)).toBe(pos(2,2));
 });
 it('resets variant/delay without drawing until a subsequent animation call',()=>{
   const {rt,s}=setup([29,2,1]);const a=rt.prepare(s,5);
   const q=rt.tick(a.state,5);
   expect(q.kind).toBe('advanced');expect(q.state.actors[5].variant).toBe(2);
   expect(q.state.actors[5].cursor).toBe(undefined);expect(q.events).toEqual([]);
 });
 it('faces the leader using original unsigned screen X, not an ordinary signed world-X comparison',()=>{
   for(const [viewportX,dir] of [[0,6],[24,4]]){
     const {rt,s}=setup([30,1],grid,{offset:pos(5,2),width:1,height:1},{viewportX});
     const q=rt.tick(s,5);expect(q.kind).toBe('advanced');expect(record(q.state).field10).toBe(dir);
   }
 });
});

// Chapter fixture uses an original 1700-entry directory and terminator.
function chapter78(blocks:number[][]){
 const bytes=new Uint8Array(512+3400+blocks.reduce((n,b)=>n+2*b.length,0)+2),v=new DataView(bytes.buffer);
 v.setUint16(0,0x5a4d,true);
 for(let i=0;i<1700;i++)v.setUint16(512+2*i,3400,true);
 let p=3400;
 blocks.forEach((block,i)=>{v.setUint16(512+2*i,p,true);for(const word of block){v.setUint16(512+p,word,true);p+=2;}});
 v.setUint16(512+p,65535,true);return new ChapterScripts(bytes);
}
const script78=(words:number[])=>new Map([[0,chapter78([words])]]);
describe('Original MAPW -> CHNA and runtime bytecode patches',()=>{
 it('dispatches 17 to the original chapter, freezes all actors and commits original flags only at @@',()=>{
   const {rt,s}=setup([17,0,1]);const q=rt.tick(s,5);
   expect(q.kind).toBe('script');expect(q.state.pendingScript).toEqual({scene:4,slot:5,reference:0,cause:'instruction'});
   expect(record(q.state).field20).toBe(4);
   expect(rt.tick(q.state,6).kind).toBe('blocked');
   const session=new MapwScriptSession(rt,q.state,script78([0x0b,42,1,0x4040]),createScriptState());
   expect(()=>session.finish()).toThrow();expect(session.run().kind).toBe('end');
   expect(q.state.globals.flags).toEqual([]);
   const result=session.finish();expect(result.world.kind).toBe('advanced');expect(result.script?.flags).toEqual([42]);
   expect(result.world.state.globals.flags).toEqual([42]);expect(result.world.state.pendingScript).toBe(undefined);
   expect(rt.tick(result.world.state,5).kind).toBe('stopped');expect(()=>session.finish()).toThrow();
 });
 it('allows a finite shared CHNA transaction beyond the old preview budget, without bypassing the cap',()=>{
   const {rt,s}=setup([17,0,1]),q=rt.tick(s,5);
   expect(q.kind).toBe('script');
   // 4200 original flag operations, not a scene-specific budget override.
   const words=Array.from({length:4200},()=>[0x0b,42,1]).flat();
   const session=new ChnaWorldSession(rt,q.state,script78([...words,0x4040]),createScriptState());
   expect(session.run().kind).toBe('end');expect(session.trace.length).toBe(4201);
   expect(session.finish().script?.flags).toEqual([42]);
   expect(q.state.globals.flags).toEqual([]);
   const limited=new ChnaWorldSession(rt,q.state,script78([...words,0x4040]),createScriptState(),{instructionLimit:4096});
   expect(limited.run()).toEqual({kind:'stopped',reason:'Instruction budget exceeded'});
   expect(()=>limited.finish()).toThrow();
 });
 it('retains a finite shared transaction watchdog for a nonyielding CHNA loop',()=>{
   const {rt,s}=setup([17,0,1]),q=rt.tick(s,5);
   const loop=new ChnaWorldSession(rt,q.state,script78([0x0b,42,1,0x10,0]),createScriptState());
   expect(loop.run()).toEqual({kind:'stopped',reason:'Instruction budget exceeded'});
   expect(loop.trace.length).toBe(8192);expect(()=>loop.finish()).toThrow();
   expect(q.state.globals.flags).toEqual([]);
 });
 it('rejects stale CHNA shared flags and keeps the suspended state on unsupported instructions',()=>{
   const {rt,s}=setup([17,0,1]);const q=rt.tick(s,5),seed=createScriptState();seed.flags=[99];
   expect(()=>new MapwScriptSession(rt,q.state,script78([0x4040]),seed)).toThrow();
   const session=new MapwScriptSession(rt,q.state,script78([0x0b,42,1,0x76,0x4040]),createScriptState());
   expect(session.run().kind).toBe('stopped');expect(()=>session.finish()).toThrow();
   expect(q.state.globals.flags).toEqual([]);
 });
 it('uses current entity field14 for proximity only when the expanded original footprint hits the lead',()=>{
   const a=setup([31,1],grid,{offset:pos(4,2),width:1,height:1});
   const q=a.rt.tick(a.s,5);expect(q.kind).toBe('script');
   expect(q.state.pendingScript?.reference).toBe(42);expect(q.state.pendingScript?.cause).toBe('proximity');
   expect(record(q.state).field20).toBe(2);
   const b=setup([31,1],grid,{offset:pos(5,2),width:1,height:1});
   expect(b.rt.tick(b.s,5).kind).toBe('advanced');
 });
 it('moves then checks proximity for 32, leaving the PC on an incomplete move',()=>{
   const {rt,s}=setup([32,pos(6,2),0,1],grid,{offset:pos(5,2),width:1,height:1});
   const q=rt.tick(s,5);expect(q.kind).toBe('script');
   expect(offset(q.state)).toBe(pos(3,2));expect(record(q.state).field20).toBe(0);
   expect(q.state.pendingScript?.cause).toBe('proximity');
 });
 it('type22 collision dispatches field18, then resumes 32 proximity as a separate request',()=>{
   const {rt,s}=setup([32,pos(5,2),0,1],grid,{offset:pos(3,2),width:1,height:1});
   const r=s.world.editHeader(132).records[5];r.field08=22;r.field18=0x8000;r.field14=0;
   const q=rt.tick(s,5);expect(q.kind).toBe('script');expect(q.state.pendingScript?.cause).toBe('collision');
   expect(q.state.resumeProximity).toBe(true);expect(offset(q.state)).toBe(pos(2,2));
   const session=new MapwScriptSession(rt,q.state,script78([0x4040]),createScriptState());session.run();
   const after=session.finish().world;expect(after.kind).toBe('script');expect(after.state.pendingScript?.cause).toBe('proximity');
   expect(after.state.resumeProximity).toBe(undefined);
   const second=new MapwScriptSession(rt,after.state,script78([0x4040]),createScriptState());second.run();
   expect(second.finish().world.state.pendingScript).toBe(undefined);
 });
 it('ordinary collision counter uses prior bit19 before dispatch and respects packed suppression',()=>{
   const {rt,s}=setup([12,pos(5,2),0,1],grid,{offset:pos(3,2),width:1,height:1});
   const r=s.world.editHeader(132).records[5];r.field18=42;
   let q=rt.tick(s,5);
   for(let i=1;i<8;i++){expect(q.kind).toBe('waiting');q=rt.tick(q.state,5);}
   expect(q.state.actors[5].contactWord).toBe(0x80000+42);
   q=rt.tick(q.state,5);expect(q.kind).toBe('script');expect(q.state.pendingScript?.reference).toBe(42);
   expect(q.state.actors[5].contactWord).toBe(0x10000000+42);
   const b=setup([12,pos(5,2),0,1],grid,{offset:pos(3,2),width:1,height:1});
   b.s.world.editHeader(132).records[5].field18=0x8000|42;
   expect(b.rt.tick(b.s,5).state.actors[5].contactWord).toBe(undefined);
 });
 it('patches the next dword target, recursively dispatches once and shares the patch across actors',()=>{
   const {rt,s}=setup([18,3,pos(7,7),0,7,1],grid,{offset:pos(5,2),width:1,height:1});
   const sec=s.world.editHeader(132);sec.records[6].field12=1;sec.records[6].field20=2;sec.prefixValues[6]=pos(2,3);
   const q=rt.tick(s,5);expect(q.kind).toBe('advanced');expect(q.opcode).toBe(18);
   expect(q.state.patches).toEqual([{bank:'MAPW',address:12,target:pos(5,2)}]);
   expect(record(q.state).field20).toBe(8);expect(q.state.actors[5].target).toBe(undefined);
   expect(q.state.actors[5].path?.target).toBe(pos(5,2));expect(s.patches).toBe(undefined);
   const second=rt.tick(q.state,6);expect(second.kind).toBe('advanced');
   expect(second.state.actors[6].path?.target).toBe(pos(5,2));expect(rt.vm.archive(1).instruction(1,12).operands).toEqual([pos(7,7),0]);
 });
 it('suspends ordered sweeps at the first script instead of dispatching a later actor',()=>{
   const {rt,s}=setup([17,0,1]);s.world.editHeader(132).records[6].field12=1;
   const q=rt.sweep(s,[5,6]);expect(q.kind).toBe('script');expect(q.results.length).toBe(1);
   expect(q.state.pendingScript?.slot).toBe(5);expect(record(q.state,6).field20).toBe(0);
 });
});

describe('CHNA live commit boundary',()=>{
 it('does not commit a presentation command simply because its final packed value is unchanged',()=>{
   const {rt,s}=setup([17,0,1]);
   const q=rt.tick(s,5);
   const session=new MapwScriptSession(rt,q.state,script78([0x1c,7,1,0x0b,42,1,0x4040]),createScriptState());
   expect(session.run().kind).toBe('end');expect(()=>session.finish()).toThrow();
   expect(q.state.globals.flags).toEqual([]);
 });
});

describe('Shared CHNA scene transaction',()=>{
 function session(words:number[],behavior:number[]=[1],options:{sweepPhase?:number;camera?:{x:number;y:number}}={},g:TileGrid=grid){
   const {rt,s}=setup(behavior,g,undefined,{randomCursor:5052,viewportX:0});
   s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   return {rt,s,vm:new ChnaWorldSession(rt,s,script78(words),createScriptState(),options)};
 }
 it('routes automatic sample play and release through the independent WAV owner, without a movie loader',()=>{
   const {rt,s}=setup([1]);
   s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   const sampleIds:number[]=[];
   const audioRt=new MapwWorldRuntime(rt.vm,{loadGrid:()=>grid,animations:animation(),validateFrame:()=>{},
     sampleInfo:id=>{
       sampleIds.push(id);
       if(id!==7)throw new Error('Unknown test sample');
       return {channels:1,sampleRate:11025,bitsPerSample:8,dataOffset:44,dataBytes:8,duration:8/11025,riffBytes:52};
     }});
   const opts={presentation:{frameDelay:25}},script=createScriptState();
   const vm=new ChnaWorldSession(audioRt,s,script78([0x49,7,20,0x5f,7,0x4040]),script,opts);
   expect(vm.run().kind).toBe('end');
   expect(vm.events.filter(e=>e.kind==='presentation-request')).toEqual([
     {kind:'presentation-request',opcode:0x49,words:[7,20],service:'sample-play'},
     {kind:'presentation-request',opcode:0x5f,words:[7],service:'sample-release'}]);
   expect(sampleIds).toEqual([7,7]);
   expect(vm.finish().world.kind).toBe('advanced');
   expect(s.pendingScript?.reference).toBe(0);
   const bad=new ChnaWorldSession(audioRt,s,script78([0x49,8,20,0x4040]),script,opts);
   expect(bad.run().kind).toBe('stopped');
   expect(bad.events).toEqual([]);
   expect(()=>bad.finish()).toThrow();
   expect(s.pendingScript?.reference).toBe(0);
 });
 it('continues a native unrecognized automatic audio request without creating a playable sample',()=>{
   const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   const audioRt=new MapwWorldRuntime(rt.vm,{loadGrid:()=>grid,animations:animation(),validateFrame:()=>{},
     sampleInfo:()=>{throw new Error('Strict PCM must not be requested');},
     automaticSampleRequestInfo:id=>{
       if(id!==7)throw new Error('Unknown test sample');
       return {kind:'native-unrecognized',archiveBytes:4776};
     }});
   const vm=new ChnaWorldSession(audioRt,s,script78([0x49,7,1,0x0b,42,1,0x4040]),createScriptState(),{presentation:{frameDelay:25}});
   expect(vm.run().kind).toBe('end');
   expect(vm.events.filter(e=>e.kind==='presentation-request')).toEqual([{kind:'presentation-request',opcode:0x49,words:[7,1],service:'sample-play'}]);
   const done=vm.finish();expect(done.world.kind).toBe('advanced');expect(done.script?.flags).toEqual([42]);
   expect(s.globals.flags).toEqual([]);
 });
 it('uses native CHNA type update without MAPW type-change animation, then shares explicit GF cursor',()=>{
   const {s,vm}=session([1,2,0x1c,65535,2,0x56,7,0x0b,42,1,0x4040]);
   expect(vm.run().kind).toBe('end');
   const draft=vm.worldDraft;expect(record(draft).field08).toBe(2);expect(record(draft).field16).toBe(2);
   expect(draft.actors[5].cursor?.steps).toBe(2);
   expect(vm.events.map(e=>e.kind)).toEqual(['type','frame','frame']);
   expect(record(s).field08).toBe(0);expect(s.actors[5].cursor).toBe(undefined);
   const done=vm.finish();expect(done.world.kind).toBe('advanced');
   expect(done.world.state.globals.flags).toEqual([42]);expect(done.world.state.actors[5].cursor?.steps).toBe(3);
   expect(()=>vm.finish()).toThrow();
 });
 it('consumes native CHNA live field26 as a no-op without changing actor or path state',()=>{
   const {rt,s}=session([0x4040]);
   const header=s.world.entry(s.entryId).headerOffset;
   s.world.editHeader(header).records[6].field00=7;
   for(const [selector,slots] of [[7,[5]],[0x8007,[5,6]]] as const){
     const q=rt.chnaCommand(s,5,0x15,[0x8000,26,selector,4]);
     expect(q.kind).toBe('advanced');
     expect(q.state.world.entry(s.entryId).entities).toEqual(s.world.entry(s.entryId).entities);
     expect(q.state.actors).toEqual(s.actors);
     expect(q.state.pathPool).toEqual(s.pathPool);
     expect(q.events).toEqual([{kind:'edit',header,slots,field:26,value:4,nativeNoop:true}]);
   }
   expect(rt.chnaCommand(s,5,0x15,[2,26,7,4]).kind).toBe('blocked');
   expect(rt.chnaCommand(s,5,0x15,[0x8000,0x401a,7,4]).kind).toBe('blocked');
   expect(rt.chnaCommand(s,5,0x15,[0x8000,24,7,4]).kind).toBe('blocked');
 });
 it('continues original CHNA after an ignored live field26 operand',()=>{
   const {s,vm}=session([0x15,0x8000,26,0x8007,4,0x0b,42,1,0x4040]);
   expect(vm.run().kind).toBe('end');
   expect(vm.events[0]).toEqual({kind:'edit',header:s.world.entry(s.entryId).headerOffset,slots:[5],field:26,value:4,nativeNoop:true});
   const done=vm.finish().world;
   expect(done.kind).toBe('advanced');expect(done.state.globals.flags).toEqual([42]);
   expect(record(done.state)).toEqual(record(s));
 });
 it('shares explicit slot reference edit and original remote packed transfer, retaining destination anchor',()=>{
   const {s,vm}=session([0x0a,0x8005,77,0x15,2,0x800b,7,9,0x17,0,7,2,7,0x4040]);
   expect(vm.run().kind).toBe('end');const done=vm.finish().world;
   expect(done.kind).toBe('advanced');expect(record(done.state).field08).toBe(3);
   const r=done.state.world.entry(6).entities.records[5];
   expect(r.field14).toBe(77);expect(r.field08).toBe(0);
   expect(done.state.world.entry(6).entities.prefixValues[5]).toBe(pos(5,5));
   expect(record(s).field14).toBe(42);
 });
 it('retains a single camera state across queue, explicit update and original camera comparison',()=>{
   const wide={width:50,height:30,dataOffset:20,cells:new Uint32Array(1500)};
   const {s,rt}=session([0x4040],[1],{sweepPhase:0,camera:{x:0,y:0}},wide);
   // The fixture points every unassigned directory index at the first
   // entry. Use a separate terminator entry for the camera branch.
   const m=new ChnaWorldSession(rt,s, new Map([[0,chapter78([[0x13,2,0x12,1,0x1e,0x11,65535,1,1,0x0b,99,1,0x4040],[0x0b,42,1,0x4040]])]]),createScriptState(),{sweepPhase:0,camera:{x:0,y:0}});
   expect(m.run().kind).toBe('wait');expect(m.worldDraft.chnaCamera?.x).toBe(0);
   expect(m.worldDraft.chnaCamera?.targetX).toBe(2);
   expect(()=>m.advance()).toThrow();expect(m.advanceWorldFrame().kind).toBe('end');
   expect(m.worldDraft.chnaCamera).toEqual({x:1,y:1,targetX:2,targetY:1,frame:1});
   expect(m.worldDraft.chnaSweepPhase).toBe(1);
   const done=m.finish();expect(done.script?.flags).toEqual([42]);expect(done.world.state.viewportX).toBe(8);
   expect(s.chnaCamera).toBe(undefined);expect(s.globals.flags).toEqual([]);
 });
 it('executes actual shared MAPW path search then movement during two explicit CHNA updates',()=>{
   const {s,vm}=session([0x1e,0x1e,0x4040],[3,pos(5,2),0,7,1],{sweepPhase:0});
   expect(vm.run().kind).toBe('wait');expect(vm.advanceWorldFrame().kind).toBe('wait');
   expect(vm.worldDraft.actors[5].path?.target).toBe(pos(5,2));
   expect(vm.advanceWorldFrame().kind).toBe('end');expect(offset(vm.worldDraft)).toBe(pos(3,2));
   expect(vm.events.filter(e=>e.kind==='move').length).toBe(1);
   expect(vm.finish().world.state.chnaSweepPhase).toBe(2);expect(offset(s)).toBe(pos(2,2));
 });
 it('keeps MAPW and CHNA RNG cursor synchronized across an actual world update',()=>{
   const {s,vm}=session([0x1e,0x4040],[16,7,1],{sweepPhase:0});
   expect(vm.run().kind).toBe('wait');expect(vm.advanceWorldFrame().kind).toBe('end');
   expect(vm.worldDraft.randomCursor).toBe(5060);
   expect(vm.finish().world.state.randomCursor).toBe(5060);expect(s.randomCursor).toBe(5052);
 });
 it('does not consume native 25-sweep callback or nested request as an ordinary frame',()=>{
   for(const [behavior,phase] of [[[1],24],[[17,0,1],0]] as [number[],number][]){
     const {s,vm}=session([0x1e,0x0b,42,1,0x4040],behavior,{sweepPhase:phase});
     const event=vm.run();expect(event.kind).toBe('wait');
     expect(()=>vm.advanceWorldFrame()).toThrow();
     expect(vm.event).toBe(event);expect(vm.scriptDraft.flags).toEqual([]);
     expect(vm.worldDraft.chnaSweepPhase).toBe(phase);expect(record(s).field20).toBe(0);
     expect(()=>vm.finish()).toThrow();
   }
 });
 it('rolls back a failed entity service and cannot commit a partially executed script',()=>{
   const {s,vm}=session([0x0b,42,1,0x15,0x8000,0x4000,7,1,0x4040]);
   expect(vm.run().kind).toBe('stopped');expect(vm.scriptDraft.flags).toEqual([42]);
   expect(s.globals.flags).toEqual([]);expect(()=>vm.finish()).toThrow();
 });
});

describe('Native CHNA script paths shared with MAPW',()=>{
 const lead={offset:pos(2,2),width:1,height:1};
 const frame={spriteId:11,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1};
 const player={id:1,animation:23,direction:6,frame};
 function fixture(words:number[],g:TileGrid=grid,viewportX=0){
   const {rt,s}=setup([1],g,lead,{viewportX,randomCursor:5052});
   s.world.editHeader(132).records[4].field08=3;
   s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   return {rt,s,vm:new ChnaWorldSession(rt,s,script78(words),createScriptState(),{player,sweepPhase:0})};
 }
 it('executes original 52 relative byte target, cancels autonomous program, and 53 ignores lead occupancy',()=>{
   const {rt,s}=fixture([0x4040]);
   const seeded=rt.seedChna(s,player,undefined,0);
   // actor at x2,y2 starts on the lead. Its next cell is occupied by
   // a three-cell lead; explicit script mode does not trigger contact.
   seeded.leader!.width=3;
   const p=rt.chnaCommand(seeded,5,0x52,[7,65535,16]);
   expect(p.kind).toBe('advanced');expect(record(p.state).field12).toBe(0);
   expect(p.state.actors[5].target).toBe(pos(6,2));expect(p.state.actors[5].pathSlot).toBe(0);
   const q=rt.chnaCommand(p.state,5,0x53,[7]);
   expect(q.kind).toBe('advanced');expect(offset(q.state)).toBe(pos(3,2));
   expect(q.events.some(e=>e.kind==='collision')).toBe(false);
   expect(rt.chnaPathReached(q.state,7)).toBe(false);expect(offset(s)).toBe(pos(2,2));
 });
 it('takes 21 only when live target equals the actor anchor, including arrival before consuming the terminator',()=>{
   const {rt,s}=fixture([0x4040]);
   const ch=chapter78([[0x52,7,pos(4,2),0,0x53,7,0x21,7,2,0x53,7,0x21,7,1,0x4040],[0x0b,42,1,0x4040],[0x0b,99,1,0x4040]]);
   const vm=new ChnaWorldSession(rt,s,new Map([[0,ch]]),createScriptState(),{player,sweepPhase:0});
   expect(vm.run().kind).toBe('end');expect(vm.scriptDraft.flags).toEqual([42]);
   expect(offset(vm.worldDraft)).toBe(pos(4,2));
   expect(vm.events.filter(e=>e.kind==='move').length).toBe(2);
   expect(vm.finish().world.kind).toBe('advanced');expect(s.globals.flags).toEqual([]);
 });
 it('uses original 53 offscreen loop and preserves a one-step on-screen invocation',()=>{
   for(const viewportX of [0,800]){
     const {rt,s}=fixture([0x4040],grid,viewportX);
     const p=rt.chnaCommand(rt.seedChna(s,player,undefined),5,0x52,[7,pos(6,2),0]);
     const q=rt.chnaCommand(p.state,5,0x53,[7]);expect(q.kind).toBe('advanced');
     expect(offset(q.state)).toBe(viewportX===0?pos(3,2):pos(6,2));
     expect(q.events.filter(e=>e.kind==='move').length).toBe(viewportX===0?1:4);
   }
 });
 it('models native failed-search placement as a distinct event, not a walked route',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[pos(4,2)/4-grid.dataOffset/4]=0x80000000;
   const {rt,s}=fixture([0x4040],g);
   const q=rt.chnaCommand(rt.seedChna(s,player,undefined),5,0x52,[7,pos(4,2),0]);
   expect(q.kind).toBe('advanced');expect(offset(q.state)).toBe(pos(4,2));
   expect(q.events.some(e=>e.kind==='place'&&e.reason==='search-failed')).toBe(true);
   expect(q.events.some(e=>e.kind==='move')).toBe(false);
   expect(q.state.actors[5].path).toBe(undefined);
   expect(rt.chnaPathReached(q.state,7)).toBe(true);
 });
 it('keeps hard-obstructed on-screen path pending and rolls back an offscreen no-progress loop',()=>{
   const g={...grid,cells:grid.cells.slice()};const {rt,s}=fixture([0x4040],g);
   const p=rt.chnaCommand(rt.seedChna(s,player,undefined),5,0x52,[7,pos(6,2),0]);
   g.cells[23]=0x80000000;
   const q=rt.chnaCommand(p.state,5,0x53,[7]);expect(q.kind).toBe('advanced');expect(offset(q.state)).toBe(pos(2,2));
   expect(q.state.actors[5].path?.index).toBe(0);
   const off={...p.state,viewportX:800};
   const b=rt.chnaCommand(off,5,0x53,[7]);expect(b.kind).toBe('blocked');expect(b.state).toBe(off);expect(b.events).toEqual([]);
 });
 it('creates reserved slot4, advances only on 39, and restores the actual current lead anchor',()=>{
   const {rt,s}=fixture([0x4040]);
   const seeded=rt.seedChna(s,player,undefined,0),before=seeded.world.entry(4).entities.records[4];
   const p=rt.chnaCommand(seeded,5,0x38,[pos(6,2),0]);
   expect(p.kind).toBe('advanced');expect(record(p.state,4).field00).toBe(1);expect(record(p.state,4).field16).toBe(405);
   const q=rt.chnaCommand(p.state,5,0x39,[]);
   expect(q.kind).toBe('advanced');expect(offset(q.state,4)).toBe(pos(3,2));
   expect(q.state.leader?.offset).toBe(pos(2,2));
   const z=rt.chnaCommand(q.state,5,0x3a,[]);
   expect(z.kind).toBe('advanced');expect(z.state.leader?.offset).toBe(pos(3,2));
   expect(z.state.chnaLead?.animation).toBe(23);expect(z.state.chnaTemporaryLead).toBe(undefined);
   expect(record(z.state,4)).toEqual(before);expect(seeded.leader?.offset).toBe(pos(2,2));
 });
 it('applies 29 to the dormant party registers without rotating the temporary slot4 actor',()=>{
   const {rt,s}=fixture([0x4040]);
   const seeded=rt.seedChna(s,player,undefined,0);
   const p=rt.chnaCommand(seeded,5,0x38,[pos(6,2),0]);
   const moving=rt.chnaCommand(p.state,5,0x39,[]);
   expect(moving.kind).toBe('advanced');
   const before=record(moving.state,4),pose=moving.state.actors[4];
   const q=rt.chnaCommand(moving.state,5,0x29,[4]);
   expect(q.kind).toBe('advanced');expect(q.state.chnaLead?.direction).toBe(4);
   expect(record(q.state,4)).toEqual(before);expect(q.state.actors[4]).toEqual(pose);
   expect(q.state.chnaTemporaryLead).toEqual(moving.state.chnaTemporaryLead);
   expect(q.state.leader?.offset).toBe(pos(2,2));
   expect(rt.playerStep(q.state,6).kind).toBe('blocked');
   const end=rt.chnaCommand(q.state,5,0x3a,[]);
   expect(end.kind).toBe('advanced');expect(end.state.chnaLead?.direction).toBe(before.field10);
   expect(end.state.leader?.offset).toBe(pos(3,2));expect(end.state.chnaTemporaryLead).toBe(undefined);
   expect(moving.state.chnaLead?.direction).toBe(seeded.chnaLead?.direction);
 });
 it('handles 38 FFFFFFFF sentinel without a path and preserves explicit 3B placement distinct from movement',()=>{
   const {rt,s}=fixture([0x4040]),seeded=rt.seedChna(s,player,undefined);
   const noPath=rt.chnaCommand(seeded,5,0x38,[65535,65535]);expect(noPath.kind).toBe('advanced');
   expect(noPath.state.actors[4].target).toBe(undefined);
   expect(rt.chnaCommand(noPath.state,5,0x39,[]).kind).toBe('blocked');
   const p=rt.chnaCommand(seeded,5,0x38,[pos(6,2),0]),q=rt.chnaCommand(p.state,5,0x3b,[]);
   expect(q.kind).toBe('advanced');expect(offset(q.state,4)).toBe(pos(6,2));
   expect(q.events).toEqual([{kind:'place',slot:4,from:pos(2,2),to:pos(6,2),reason:'explicit-target'}]);
   expect(record(q.state,4).field16).toBe(23);expect(q.state.actors[4].cursor).toBe(undefined);
   expect(rt.chnaPathReached(q.state,1)).toBe(true);
   const z=rt.chnaCommand(q.state,5,0x3a,[]);expect(z.state.leader?.offset).toBe(pos(6,2));
 });
 it('preserves the hidden arrived slot4 target through repeated 39/21/3B/3A without restoring a visible actor',()=>{
   const {rt,s}=fixture([0x4040]),seed=rt.seedChna(s,player,undefined,0);
   const begun=rt.chnaCommand(seed,5,0x38,[pos(6,2),0]);
   const placed=rt.chnaCommand(begun.state,5,0x3b,[]);
   const restored=rt.chnaCommand(placed.state,5,0x3a,[]);
   expect(restored.kind).toBe('advanced');expect(restored.state.chnaTemporaryLead).toBe(undefined);
   expect(restored.state.chnaRestoredLead?.record.field08).toBe(3);
   expect(restored.state.chnaRestoredLead?.record.field00).toBe(1);
   expect(restored.state.chnaRestoredLead?.actor.target).toBe(pos(6,2));
   expect(record(restored.state,4)).toEqual(record(seed,4));
   expect(rt.chnaPathReached(restored.state,1)).toBe(true);
   const facing=rt.chnaCommand(restored.state,5,0x29,[4]);
   const step=rt.chnaCommand(facing.state,5,0x39,[]);
   expect(step.kind).toBe('advanced');expect(step.state.chnaTemporaryLead).toBe(undefined);
   expect(step.state.chnaLead?.direction).toBe(4);
   expect(step.state.leader?.offset).toBe(pos(6,2));
   expect(step.events.some(e=>e.kind==='move')).toBe(false);
   expect(rt.chnaPathReached(step.state,1)).toBe(true);
   expect(record(step.state,4)).toEqual(record(seed,4));
   const place=rt.chnaCommand(step.state,5,0x3b,[]);
   const again=rt.chnaCommand(place.state,5,0x3a,[]);
   expect(again.kind).toBe('advanced');
   expect(again.state.chnaLead?.direction).toBe(restored.state.chnaLead?.direction);
   expect(again.state.leader?.offset).toBe(pos(6,2));
   expect(again.state.chnaTemporaryLead).toBe(undefined);
   expect(rt.chnaPathReached(again.state,1)).toBe(true);
   expect(restored.state.chnaRestoredLead?.actor).toEqual(again.state.chnaRestoredLead?.actor);
   const committed=rt.completeChna(again.state,1);
   expect(committed.kind).toBe('advanced');expect(committed.state.chnaRestoredLead?.record.field08).toBe(3);
   expect(committed.state.chnaRestoredLead?.actor.pathSlot).toBe(0);
   expect(record(committed.state,4)).toEqual(record(seed,4));
 });
 it('retains in-flight hidden slot4 and its buffer, and overwrites the descriptor on a new 38',()=>{
   const {rt,s}=fixture([0x4040]),seed=rt.seedChna(s,player,undefined,0);
   const p=rt.chnaCommand(seed,5,0x38,[pos(6,2),0]);
   const early=rt.chnaCommand(p.state,5,0x3a,[]);
   expect(early.kind).toBe('advanced');expect(early.state.chnaRestoredLead?.actor.pathSlot).toBe(0);
   const hiddenStep=rt.chnaCommand(early.state,5,0x39,[]);
   expect(hiddenStep.kind).toBe('advanced');expect(hiddenStep.state.chnaRestoredLead?.position).toBe(pos(3,2));
   expect(hiddenStep.state.leader?.offset).toBe(pos(2,2));
   const q=rt.chnaCommand(p.state,5,0x3b,[]);
   const restored=rt.chnaCommand(q.state,5,0x3a,[]);
   const mutation=rt.chnaCommand(restored.state,5,0x52,[1,pos(5,2),0]);
   expect(mutation.kind).toBe('advanced');expect(mutation.state.chnaRestoredLead?.actor.target).toBe(pos(5,2));
   expect(mutation.state.chnaRestoredLead?.actor.pathSlot).toBe(0);
   const newPath=rt.chnaCommand(restored.state,5,0x38,[pos(5,2),0]);
   expect(newPath.kind).toBe('advanced');expect(newPath.state.chnaRestoredLead).toBe(undefined);
   expect(newPath.state.actors[4].pathSlot).toBe(1);expect(newPath.state.detachedPathSlots).toEqual([0]);
   expect(rt.chnaPathReached(newPath.state,1)).toBe(false);
   expect(rt.chnaPathReached(restored.state,1)).toBe(true);
 });
 it('uses explicit native slot190 dwords for read-only arrival and zero-GF facing, never inserts a fake actor',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0});
   const seeded={...s,lookupScratch:{position:0,target:0,screenX:0,offsetX:0,direction:0,previousDirection:0,animation:0}};
   expect(rt.chnaPathReached(seeded,99)).toBe(true);
   expect(rt.chnaPathReached({...seeded,lookupScratch:{...seeded.lookupScratch,target:4}},99)).toBe(false);
   const from=rt.chnaCommand(seeded,5,0x55,[99,7]);
   expect(from.kind).toBe('advanced');expect(from.state.lookupScratch?.direction).toBe(6);
   expect(from.state.lookupScratch?.previousDirection).toBe(0);
   const to=rt.chnaCommand(from.state,5,0x55,[7,99]);
   expect(to.kind).toBe('advanced');expect(record(to.state,5).field10).toBe(4);
   expect(to.state.actors.length).toBe(s.actors.length);
   expect(seeded.lookupScratch.direction).toBe(0);
   const mutation=rt.chnaCommand(seeded,5,0x52,[99,pos(4,4),0]);
   expect(mutation.kind).toBe('blocked');expect(mutation.state).toBe(seeded);
 });
 it('does not commit a CHNA terminator while temporary lead is still active or fabricate a missing path actor',()=>{
   const {s,vm}=fixture([0x38,65535,65535,0x4040]);expect(vm.run().kind).toBe('end');
   const q=vm.finish().world;expect(q.kind).toBe('blocked');expect(q.state).toBe(s);
   const bad=fixture([0x52,99,pos(6,2),0,0x4040]);expect(bad.vm.run().kind).toBe('stopped');expect(()=>bad.vm.finish()).toThrow();
 });
});

function expectSceneLoad(event:unknown,expected:Record<string,unknown>){
 expect(event===undefined).toBe(false);
 const actual=event as Record<string,unknown>;
 for(const [k,v] of Object.entries(expected))expect(actual[k]).toEqual(v);
}
describe('Native CHNA 27 packed map lifecycle',()=>{
 const wide:TileGrid={width:80,height:40,dataOffset:20,cells:new Uint32Array(3200)};
 const at=(x:number,y:number)=>20+4*(y*80+x);
 const pose={spriteId:11,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1};
 const player={id:1,animation:23,direction:2,frame:pose};
 const audio={current:Array.from({length:10},(_,i)=>100+i),saved:Array.from({length:10},(_,i)=>200+i)};
 function fixture(program:number[][],flags=0x2000,second:number[][]=[[0x4040],[0x0b,77,1,0x4040]]){
   const globals:MapwGlobals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:3},elapsedTime:{hours:0,minutes:3},mapFlags:0,palette:{base:[128,128,128],target:[120,121,122],transition:0}};
   const cat=catalog({sceneTransition:true,destinationFlags:flags}),world=new SceneWorld(cat);
   const randomStream=new Uint8Array(8192);
   const rt=new MapwWorldRuntime(new MapwVM(archive([1])),{loadGrid:()=>wide,loadPalette:e=>Array(768).fill(e.id===6?18:30),animations:animation(),randomStream,validateFrame:f=>{if(f.spriteId!==11)throw new Error('bad synthetic WSK');}});
   const s=rt.create(world,4,globals,{offset:at(20,13),width:1,height:1},{viewportX:0,randomCursor:5052});
   s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   const chapters=new Map([[1,chapter78(program)],[2,chapter78(second)]]);
   const script={...createScriptState(),audio:structuredClone(audio)};
   return {rt,s,chapters,script,vm:new ChnaWorldSession(rt,s,chapters,script,{player,camera:{x:0,y:0},sweepPhase:3})};
 }
 it('packs nonzero original targets, reloads aliased header, clears path leases, and preserves world registers',()=>{
   const {rt,s}=fixture([[0x4040]]);
   const seeded=rt.seedChna(s,player,{x:0,y:0},3);
   const prepared=rt.chnaCommand(seeded,5,0x52,[7,at(12,3),0]);
   expect(prepared.kind).toBe('advanced');expect(prepared.state.actors[5].pathSlot).toBe(0);
   const before=prepared.state.world.exportEdits(),q=rt.chnaTransition(prepared.state,[10]);
   expect(q.kind).toBe('advanced');expect(q.state.entryId).toBe(5);
   expect(q.state.world.entry(4).entities.prefixValues[5]).toBe(at(12,3));
   expect(q.state.world.entry(5).entities.prefixValues[5]).toBe(at(12,3));
   expect(q.state.actors[5].pathSlot).toBe(undefined);expect(q.state.actors[5].target).toBe(undefined);
   expect(q.state.world.entry(4).entities.records.slice(0,4).map(r=>r.field08)).toEqual([3,3,3,3]);
   expect(q.state.leader?.offset).toBe(at(30,14));expect(q.state.chnaLead?.direction).toBe(6);
   expect(q.state.chnaCamera).toEqual({x:12,y:2,targetX:12,targetY:2,frame:0});
   expect(q.state.randomCursor).toBe(5052);expect(q.state.chnaSweepPhase).toBe(3);
   expect(q.state.globals.worldTime).toEqual({hour:10,minute:3});
   expectSceneLoad(q.events.find(e=>e.kind==='scene-load'),{from:4,to:5,mode:'ordinary',packedTargets:1,releasedPaths:1});
   expect(prepared.state.world.exportEdits()).toEqual(before);expect(prepared.state.actors[5].pathSlot).toBe(0);
 });
 it('keeps the active script chapter for plain load, but resolves subsequent local jump in new scene chapter',()=>{
   const {s,vm}=fixture([[0x27,12,0x0b,42,1,0x10,1,0x4040]]);
   expect(vm.run().kind).toBe('end');expect(vm.scriptDraft.flags).toEqual([42,77]);
   expect(vm.trace.map(t=>t.chapter)).toEqual([1,1,1,2,2]);
   const q=vm.finish();expect(q.world.kind).toBe('advanced');expect(q.world.state.entryId).toBe(6);
   expect(q.world.state.activeChapter).toBe(2);expect(q.world.state.leader?.offset).toBe(at(61,27));
   expect(q.world.state.chnaCamera).toEqual({x:40,y:15,targetX:40,targetY:15,frame:0});
   expect(q.script?.audio).toEqual({current:Array.from({length:10},(_,i)=>30+i),saved:Array.from({length:10},(_,i)=>30+i)});
   expect(q.world.state.chnaAudio).toEqual(q.script?.audio);
   expect(q.world.state.pendingScript).toBe(undefined);expect(q.world.state.chnaLoads).toBe(undefined);
   expect(s.entryId).toBe(4);expect(s.globals.flags).toEqual([]);
 });
 it('GO enters target local chapter immediately and does not execute old fallthrough',()=>{
   const {vm}=fixture([[0x27,12,0x474f,1,0x0b,99,1,0x4040]]);
   expect(vm.run().kind).toBe('end');expect(vm.scriptDraft.flags).toEqual([77]);
   expect(vm.trace.map(t=>t.chapter)).toEqual([1,2,2]);
   expectSceneLoad(vm.events.find(e=>e.kind==='scene-load'),{mode:'GO',sceneChapter:2,music:'replace'});
   expect(vm.finish().world.state.activeChapter).toBe(2);
 });
 it('initializes the restore bank on an ordinary CHNA load, then 64/2B restore the new room',()=>{
   const temporary=Array(10).fill(123);
   const {vm}=fixture([[0x27,12,0x64,...temporary,0x2b,0x4040]]);
   expect(vm.run().kind).toBe('end');const q=vm.finish();
   const dest=Array.from({length:10},(_,i)=>30+i);
   expect(q.script?.audio).toEqual({current:dest,saved:dest});
   expect(q.world.state.chnaAudio).toEqual(q.script?.audio);
   expect(vm.events.flatMap(e=>e.kind==='presentation-request'&&e.service==='music-configure'?[e.words]:[])).toEqual([dest,temporary,dest]);
 });
 it('publishes the committed edited destination music words, not the immutable catalog',()=>{
   const {rt,s}=fixture([[0x4040]]);
   const seeded=rt.seedChna(s,player,undefined,3);
   const entry=seeded.world.entry(6),original=entry.musicIds[0];
   seeded.world.setFirstMusicWord(entry.headerOffset,56);
   const q=rt.chnaTransition(seeded,[12]);
   expect(q.kind).toBe('advanced');
   const words=[56,...entry.musicIds.slice(1),...entry.musicParameters];
   expectSceneLoad(q.events.find(e=>e.kind==='scene-load'),{music:'replace',musicWords:words});
   expect(q.state.chnaAudio?.current).toEqual(words);
   expect(q.state.world.catalog.entry(6).musicIds[0]).toBe(original);
   const ts=rt.chnaTransition(seeded,[12,0x5354]);
   expectSceneLoad(ts.events.find(e=>e.kind==='scene-load'),{music:'preserve',musicWords:undefined});
 });
 it('TS preserves both audio arrays; BN still packs old records but skips native exit presentation',()=>{
   const ts=fixture([[0x27,12,0x5354,0x4040]]);
   expect(ts.vm.run().kind).toBe('end');const result=ts.vm.finish();expect(result.script?.audio).toEqual(audio);expect(result.world.state.chnaAudio).toEqual(audio);
   const {rt,s}=fixture([[0x4040]]);
   const p=rt.seedChna(s,player,undefined,3);
   p.world.editHeader(132).records[5].field14=88;
   p.actors[5].target=at(4,4);
   const q=rt.chnaTransition(p,[12,0x4e42]);
   expect(q.kind).toBe('advanced');
   expect(q.state.world.entry(4).entities.records[5].field14).toBe(88);
   expect(q.state.world.entry(4).entities.prefixValues[5]).toBe(at(4,4));
   expectSceneLoad(q.events.find(e=>e.kind==='scene-load'),{mode:'BN',exitPresentation:false,music:'replace'});
 });
 function imageTransition(words:number[]){
   const {rt,s,chapters,script}=fixture([words]);
   const t=new Uint8Array(4+3*64+864),tv=new DataView(t.buffer);
   tv.setUint32(0,3,true);t.fill(7,4+64,4+128);t.fill(8,4+128,4+192);
   t.fill(31,4+192,4+192+768);
   const stride=4008,terminal=12+2*stride,g=new Uint8Array(terminal+14),v=new DataView(g.buffer);
   [12,12+stride,terminal].forEach((n,i)=>v.setUint32(i*4,n,true));
   for(let i=0;i<2;i++){
     const p=12+i*stride;v.setUint32(p,25,true);v.setUint32(p+4,40,true);
     for(let j=0;j<1000;j++)v.setUint32(p+8+4*j,i+1,true);
   }
   v.setUint32(terminal,0xffffffff,true);
   const images=new MapImageArchive(t,g);let resets=0;
   const vm=new ChnaWorldSession(rt,s,chapters,script,{player,camera:{x:0,y:0},sweepPhase:3,
     paletteEffects:true,presentation:{frameDelay:25},loadMapImages:id=>{if(id!==12)throw Error('Unknown test image');return images;},
     resetDisplayResources:()=>{resets++;}});
   return {s,vm,get resets(){return resets;}};
 }
 it('releases a fully displayed bank image through 51 before TS loads the destination and preserves audio',()=>{
   const q=imageTransition([0x50,0x4a,12,0x4b,1,0x41,15,0x51,0x27,12,0x5354,0x4040]);
   const vm=q.vm;
   expect(vm.run().kind).toBe('map-image');
   expect(vm.advanceMapImageFrame().kind).toBe('wait');
   expect(vm.worldDraft.chnaPresentation?.mapImageIndex).toBe(0);
   expect(vm.worldDraft.chnaPalette?.current[0]).toBe(31);
   expect(vm.advance().kind).toBe('end');expect(q.resets).toBe(1);
   expect(vm.worldDraft.entryId).toBe(6);
   expect(vm.worldDraft.chnaPresentation?.mapImageIndex).toBe(undefined);
   expect(vm.worldDraft.chnaPresentation?.mapImageArchive).toBe(undefined);
   expect(vm.worldDraft.chnaPresentation?.mapImageNext).toBe(undefined);
   expect(vm.worldDraft.chnaPresentation?.mapImageReleased).toBe(undefined);
   expect(vm.worldDraft.chnaPalette?.current[0]).toBe(18);
   expect(vm.worldDraft.chnaPalette?.renderControl).toBe(0);
   expect(vm.worldDraft.chnaPresentation?.mapImageControl).toBe(0);
   expect(vm.finish().script?.audio).toEqual(audio);expect(q.s.entryId).toBe(4);
 });
 it('releases a second image bank after 156E0 clears both render control bits',()=>{
    const q=imageTransition([0x50,0x4a,12,0x4b,1,0x51,0x4a,12,0x4b,1,0x51,0x27,12,0x5354,0x4040]);
    expect(q.vm.run().kind).toBe('map-image');
    expect(q.vm.advanceMapImageFrame().kind).toBe('map-image');
    expect(q.resets).toBe(1);expect(q.vm.worldDraft.chnaPalette?.renderControl).toBe(0);
    expect(q.vm.worldDraft.chnaPresentation?.mapImageReleased).toBe(false);
    expect(q.vm.advanceMapImageFrame().kind).toBe('end');
    expect(q.resets).toBe(2);expect(q.vm.worldDraft.entryId).toBe(6);
    expect(q.vm.finish().script?.audio).toEqual(audio);
  });
  it('rejects an unreleased image transition, leaving the original scene intact',()=>{
   const q=imageTransition([0x50,0x4a,12,0x4b,1,0x27,12,0x5354,0x4040]);
   expect(q.vm.run().kind).toBe('map-image');
   expect(q.vm.advanceMapImageFrame().kind).toBe('stopped');
   expect(q.vm.worldDraft.entryId).toBe(4);expect(q.resets).toBe(0);
   expect(q.vm.worldDraft.chnaPresentation?.mapImageIndex).toBe(0);expect(()=>q.vm.finish()).toThrow();
 });
 it('does not reuse release permission for a newly drawn image in the same bank',()=>{
   const q=imageTransition([0x50,0x4a,12,0x4b,1,0x51,0x4b,1,0x27,12,0x5354,0x4040]);
   expect(q.vm.run().kind).toBe('map-image');expect(q.vm.advanceMapImageFrame().kind).toBe('map-image');
   expect(q.resets).toBe(1);expect(q.vm.advanceMapImageFrame().kind).toBe('stopped');
   expect(q.vm.worldDraft.chnaPresentation?.mapImageIndex).toBe(1);
   expect(q.vm.worldDraft.chnaPresentation?.mapImageReleased).toBe(false);expect(()=>q.vm.finish()).toThrow();
 });
 function sweepReload(raw:number,returnType=0,scriptWords?:number[]){
   const {rt,s}=setup([17,0,1],wide,{offset:at(20,13),width:1,height:1},{viewportX:0,randomCursor:5052},
     undefined,catalog({sceneTransition:true}));
   // Later slot proves that the old counter advances once, not
   // a fresh sweep starting at zero or an extra input step.
   s.world.editHeader(132).records[6].field08=2;
   s.world.editHeader(132).records[6].field16=1;
   const party:ChnaPartyState={count:0,creativePoints:0,followers:[],slots:Array.from({length:5},(_,i)=>({
     id:i===4?1:0,hp:21,maxHp:21,mp:5,maxMp:5,equipment:[151,218,6,6,0],skills:[0,6,0],level:1,experience:0,
     base:[8,6,25],calculated:[8,6,25],actionId:1,effectMask:0,field6D871:200,field6D8AD:1
   }))};
   const world=rt.seedChna(s,player,{x:0,y:0},3,{packedSweeps:true,controls:{control:4},worldSubtick:0,elapsedSubtick:0,party});
   const chapters=new Map([[1,chapter78([scriptWords??[0x15,0x8000,0x8008,7,returnType,0x27,raw,0x4040]])]]);
   const resources={runtime:rt,chapters,seedRoom:()=>({world,script:createScriptState()}),newGameMedia:()=>({mode:0,currentCode:0,acceptedCode:55})} as unknown as OriginalGameResources;
   return new OriginalGameSession(resources,'diagnostic',4);
 }
 it('rejects field item actions before the original flag52 unlock without changing the field',()=>{
    const s=sweepReload(10),before=s.committedScript,world=s.committedWorld;
    expect(s.fieldItemsAvailable).toBe(false);expect(s.fieldItemMenu).toBe(undefined);
    expect(()=>s.openFieldItems('development')).toThrow();
    expect(()=>s.openFieldItems('combination')).toThrow();
    expect(()=>s.combineFieldItems(1,2)).toThrow();
    expect(()=>s.selectFieldItemMode('equipment')).toThrow();
    expect(()=>s.allocateDevelopment(0,1)).toThrow();
    expect(()=>s.manufactureDevelopment(2)).toThrow();
    expect(()=>s.equipFieldItem(4,0,6)).toThrow();
    expect(()=>s.closeFieldItems()).toThrow();
    expect(s.committedScript).toEqual(before);expect(s.committedWorld.chnaParty).toEqual(world.chnaParty);
    expect(s.fieldInputReady).toBe(true);expect(s.frameCount).toBe(0);
 });
 it('resumes the original next slot after a same-header MAPW instruction reload, without replaying movement or time',()=>{
   const s=sweepReload(10);
   s.tick(6);if(s.phase!=='field')throw Error(s.reason);expect(s.committedWorld.entryId).toBe(5);
   expect(s.completedScripts).toEqual([{scene:4,reference:0,cause:'instruction'}]);
   expect(s.frameCount).toBe(0);expect(s.committedWorld.leader?.offset).toBe(at(30,14));
   s.tick(6);if(s.phase!=='field')throw Error(s.reason);expect(s.frameCount).toBe(1);
   expect(s.committedWorld.leader?.offset).toBe(at(30,14));
   expect(s.completedScripts.length).toBe(1);
   expect(s.events.filter(e=>e.kind==='clock'&&e.source==='main-frame').length).toBe(1);
   expect(s.events.some(e=>e.kind==='frame'&&e.slot===6)).toBe(true);
 });
 it('abandons the previous field sweep on 6E instead of resuming its next slot',()=>{
   const s=sweepReload(10,0,[0x0b,42,1,0x6e,0x0b,43,1,0x4040]);
   s.tick(6);if(s.phase!=='field')throw Error(s.reason);
   expect(s.committedWorld.entryId).toBe(4);expect(s.frameCount).toBe(0);
   expect(s.committedWorld.leader?.offset).toBe(at(21,13));
   expect(s.committedScript.flags).toEqual([42]);expect(s.completedScripts.length).toBe(1);
   // The next tick is fresh input, not continuation of the suspended
   // actor sweep. The first input is never replayed.
   s.tick(6);if(s.phase!=='field')throw Error(s.reason);
   expect(s.committedWorld.leader?.offset).toBe(at(22,13));
   expect(s.frameCount).toBe(1);expect(s.completedScripts.length).toBe(1);
 });
 it('keeps cross-header and post-dispatch type2/5 reloads explicit blockers',()=>{
   for(const s of [sweepReload(12),sweepReload(10,2),sweepReload(10,5)]){
     s.tick();expect(s.phase).toBe('stopped');expect(s.reason?.includes('sweep continuation across scene load')).toBe(true);
     expect(s.frameCount).toBe(0);expect(s.completedScripts.length).toBe(1);
   }
 });
 it('MT uses three temporary palette words while preserving native base register values',()=>{
   const {vm}=fixture([[0x27,12,0x544d,20,40,60,0x4040]]);
   expect(vm.run().kind).toBe('end');
   const q=vm.finish().world;expect(q.kind).toBe('advanced');
   expect(q.state.globals.palette.base).toEqual([128,128,128]);expect(q.state.globals.palette.target).toEqual([20,40,60]);
   expectSceneLoad(vm.events.find(e=>e.kind==='scene-load'),{mode:'MT',paletteWords:[20,40,60]});
 });
 it('hides followers rather than the independent player on bit8000 destinations',()=>{
   const {vm,rt}=fixture([[0x27,12,0x4040]],0x8000);
   expect(vm.run().kind).toBe('end');const loaded=vm.finish().world.state;
   expect(loaded.chnaLeadHidden).toBe(false);
   expect(vm.events.some(e=>e.kind==='frame')).toBe(true);
   expectSceneLoad(vm.events.find(e=>e.kind==='scene-load'),{hiddenLead:false,hiddenFollowers:true,exitPresentation:false});
   const q=rt.playerStep(rt.seedChna(loaded,undefined,undefined,undefined,{controls:{control:4}}),4);
   if(q.kind==='blocked')throw Error(q.reason);
   expect(q.kind).toBe('advanced');
   expect(q.state.leader?.offset).toBe(loaded.leader!.offset-4);
 });
 it('does not mutate source on invalid raw index, temporary party or unresolved collision continuation',()=>{
   const {rt,s}=fixture([[0x4040]]);
   const seeded=rt.seedChna(s,player,undefined,3);
   const before=seeded.world.exportEdits();
   for(const args of [[9],[9998],[12,0x1234],[12,0x474f]]){
     const q=rt.chnaTransition(seeded,args);expect(q.kind).toBe('blocked');expect(q.state).toBe(seeded);expect(q.events).toEqual([]);
   }
   const pending={...seeded,resumeProximity:true};
   expect(rt.chnaTransition(pending,[12]).state).toBe(pending);
   const temp=rt.chnaCommand(seeded,5,0x38,[65535,65535]);
   expect(temp.kind).toBe('advanced');expect(rt.chnaTransition(temp.state,[12]).state).toBe(temp.state);
   expect(seeded.world.exportEdits()).toEqual(before);
 });
 it('prevents post-load implicit current actor edits from mutating unrelated destination NPCs',()=>{
   const {s,vm}=fixture([[0x27,12,0x01,0,0x4040]]);
   expect(vm.run().kind).toBe('stopped');expect(()=>vm.finish()).toThrow();
   expect(s.entryId).toBe(4);expect(s.world.entry(6).entities.records[5].field08).toBe(3);
 });
 it('reports the destination scene, not the initiating room, in a later battle request',()=>{
   const {vm}=fixture([[0x27,12,0x1f,20,0,0x4040]]);
   const e=vm.run();expect(e.kind).toBe('battle');
   if(e.kind!=='battle')throw new Error('Expected original battle request');
   expect(e.sceneId).toBe(6);expect(e.encounterId).toBe(20);expect(()=>vm.finish()).toThrow();
 });
});

describe('Native 25-sweep packed map callback and CHNA controls',()=>{
 it('executes the original off-map handler, forces another sweep, and preserves active and source state',()=>{
   const {rt,s}=setup([2,6,1],grid,undefined,{randomCursor:5052,viewportX:0});
   s.world.editHeader(360).records[5].field08=0;
   s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   const seed=rt.seedChna(s,undefined,undefined,24,{packedSweeps:true});
   const first=rt.chnaFrame(seed,true);expect(first.kind).toBe('advanced');
   expect(first.state.world.entry(6).entities.records[5].field10).toBe(6);
   expect(first.state.world.entry(6).entities.records[5].field20).toBe(4);
   expect(first.state.chnaSweepPhase).toBe(30);
   expect(first.events.find(e=>e.kind==='packed-sweep')).toEqual({kind:'packed-sweep',headers:2,visited:1,executed:1,opcodes:{2:1},nextPhase:30});
   const second=rt.chnaFrame(first.state,true);expect(second.kind).toBe('advanced');
   expect(second.state.world.entry(6).entities.records[5].field12).toBe(0);
   expect(second.state.chnaSweepPhase).toBe(0);
   expect(seed.world.entry(6).entities.records[5].field20).toBe(0);
   expect(seed.globals.worldTime).toEqual(second.state.globals.worldTime);
 });
 it('rolls back a remote callback error including earlier live changes',()=>{
   const {rt,s}=setup([2,6,1],grid,undefined,{randomCursor:5052,viewportX:0});
   const r=s.world.editHeader(360).records[5];r.field08=0;r.field20=0x7fff;
   s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   const seed=rt.seedChna(s,undefined,undefined,24,{packedSweeps:true}),q=rt.chnaFrame(seed,true);
   expect(q.kind).toBe('blocked');expect(q.state).toBe(seed);expect(q.events).toEqual([]);
   expect(record(seed).field10).toBe(0);expect(seed.chnaSweepPhase).toBe(24);
 });
 it('implements HUD coordinate/control bits, saved mask, timer request and elapsed reset with no invented world ticks',()=>{
   const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   s.globals.elapsedTime={hours:2,minutes:10};
   const vm=new ChnaWorldSession(rt,s,script78([0x36,10,20,0x37,0x3d,0x3e,0x42,25,0x14,33,0x2f,0x4040]),createScriptState(),{controls:{control:4},elapsedSubtick:5});
   expect(vm.run()).toEqual({kind:'wait',ticks:33});expect(vm.worldDraft.chnaControls?.control).toBe(36);
   expect(vm.worldDraft.chnaControls?.hudX).toBe(10);expect(vm.worldDraft.chnaControls?.hudY).toBe(20);
   expect(vm.worldDraft.chnaControls?.dialogueTimer).toBe(25);
   expect(vm.advance().kind).toBe('end');const q=vm.finish().world;expect(q.kind).toBe('advanced');
   expect(q.state.globals.elapsedTime).toEqual({hours:0,minutes:0});expect(q.state.elapsedSubtick).toBe(0);
   expect(q.state.chnaControls?.dialogueTimer).toBe(0);expect(s.globals.elapsedTime).toEqual({hours:2,minutes:10});
 });
 it('branches on the shared elapsed timer and requires a real saved control mask',()=>{
   const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};s.globals.elapsedTime={hours:1,minutes:30};
   const chapters=new Map([[0,chapter78([[0x30,1,30,1,0x0b,99,1,0x4040],[0x0b,42,1,0x4040]])]]);
   const vm=new ChnaWorldSession(rt,s,chapters,createScriptState(),{controls:{control:4}});
   expect(vm.run().kind).toBe('end');expect(vm.finish().script?.flags).toEqual([42]);
   const bad=new ChnaWorldSession(rt,s,script78([0x3e,0x4040]),createScriptState(),{controls:{control:4}});
   expect(bad.run().kind).toBe('stopped');expect(()=>bad.finish()).toThrow();
 });
});

describe('Native CHNA five-slot party and presentation services',()=>{
 it('restores palette target registers without changing base/current DAC buffers',()=>{
   const {rt,s}=setup([1]);
   s.globals.palette={base:[17,201,65535],target:[9,8,7],transition:1};
   const seed=rt.seedChna(s,undefined,undefined,undefined,{paletteEffects:true});
   const q=rt.chnaCommand(seed,5,0x22,[0x010f]);expect(q.kind).toBe('advanced');
   expect(q.state.globals.palette).toEqual({base:[17,201,65535],target:[17,201,65535],transition:15});
   expect(q.state.chnaPalette).toEqual(seed.chnaPalette);
   expect(seed.globals.palette.target).toEqual([9,8,7]);
 });
 it('uses actual sampled register branches and preserves input-mode state through a VM wait',()=>{
   for(const mode of ['none','mouse','menu']){
     const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
     s.chnaInput={menuLatch:mode==='menu'?1:0,mouseButtons:0,modeBits:0x80,cursorMode:0};
     const chapters=new Map([[0,chapter78([[0x67,0x41,1,0x69,1,0x0b,1,1,0x68,0x4040],[0x0b,2,1,0x68,0x4040]])]]);
     const vm=new ChnaWorldSession(rt,s,chapters,createScriptState());
     expect(vm.run().kind).toBe('wait');expect(vm.worldDraft.chnaInput?.modeBits).toBe(0x82);
     if(mode==='mouse')vm.sampleMouseButtons(2);
     expect(vm.advance().kind).toBe('end');expect(vm.scriptDraft.flags).toEqual([mode==='none'?1:2]);
     const q=vm.finish();expect(q.world.kind).toBe('advanced');
     expect(q.world.state.chnaInput?.modeBits).toBe(0x80);
     expect(q.world.state.chnaInput?.cursorMode).toBe(0);
     expect(s.chnaInput).toEqual({menuLatch:mode==='menu'?1:0,mouseButtons:0,modeBits:0x80,cursorMode:0});
   }
 });
 it('writes saved direction separately from actor state and consumes it on contact return',()=>{
   const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:5,reference:0,cause:'interaction'};
   s.interactionFacing={scene:4,slot:5,id:7,direction:2};
   const q=rt.chnaCommand(s,5,0x65,[6]);expect(q.kind).toBe('advanced');
   expect(record(q.state).field10).toBe(record(s).field10);
   expect(q.state.savedInteractionDirection).toBe(6);
   const done=rt.completeChna(q.state,0);expect(done.kind).toBe('advanced');
   expect(record(done.state).field10).toBe(6);expect(done.state.interactionFacing).toBe(undefined);
   expect(s.savedInteractionDirection).toBe(undefined);
 });
 it('commits a main-loop escape without executing subsequent code or returning to the abandoned parent',()=>{
   const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:5,reference:0,cause:'interaction'};
   s.interactionFacing={scene:4,slot:5,id:7,direction:6};s.resumeProximity=true;s.fieldRegion={scene:4,cell:pos(2,2),next:1};
   s.chnaControls={control:0x14,dialogueTimer:7};s.chnaPresentation={frameDelay:12,defaultFrameDelay:25};
   const vm=new ChnaWorldSession(rt,s,script78([0x0b,42,1,0x6e,0x0b,43,1,0x4040]),createScriptState());
   const e=vm.run();expect(e.kind).toBe('end');if(e.kind!=='end')throw Error();
   expect(e.returnMode).toBe('main-loop');expect(vm.trace.map(t=>t.opcode)).toEqual([0x0b,0x6e]);
   const q=vm.finish();expect(q.world.kind).toBe('advanced');expect(q.script?.flags).toEqual([42]);
   expect(q.world.state.pendingScript).toBe(undefined);expect(q.world.state.fieldRegion).toBe(undefined);
   expect(q.world.state.resumeProximity).toBe(undefined);expect(q.world.state.interactionFacing).toBe(undefined);
   expect(q.world.state.chnaControls?.dialogueTimer).toBe(7);expect(q.world.state.chnaPresentation?.frameDelay).toBe(12);
   expect(record(q.world.state).field10).toBe(record(s).field10);expect(s.pendingScript).not.toBe(undefined);
 });

 const party=():ChnaPartyState=>({count:0,creativePoints:7,slots:Array.from({length:5},(_,i)=>({
   id:i===4?1:0,hp:1,maxHp:21,mp:2,maxMp:5,equipment:[151,218,6,6,0],skills:[0,6,0],level:1,experience:0,base:[8,6,25],calculated:[8,6,25],actionId:1,effectMask:0,field6D871:200,field6D8AD:1
 }))});
 const frame={spriteId:11,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1};
 const player={id:1,animation:23,direction:2,frame};
 const profile=(id:number):RecruitmentResource=>({profile:{entityId:id,level:2,experience:8,field6D871:222,field6D8AD:2,
   hp:23,maxHp:23,mp:6,maxMp:6,base:[9,7,25],calculated:[9,7,25],equipment:[6,6,6,6],actionId:1,effectMask:0},skills:[11,0,6]});
 function fixture(words:number[],physicalGF=false){
   const {rt,s}=setup([1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052},profile,catalog(),animation(false,physicalGF));
   s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   return {rt,s,vm:new ChnaWorldSession(rt,s,script78(words),createScriptState(),{player,party:party(),
     presentation:{fadeStep:4,frameDelay:25},paletteEffects:true})};
 }
 it('removes skills through the first native map slot, including the retained hidden slot4',()=>{
   const {rt,s}=fixture([0x4040]);const p=party();p.slots[4].skills=[16,17,0,6];
   let seed=rt.seedChna(s,player,undefined,0,{party:p});
   const missing=rt.chnaCommand(seed,5,0x73,[1,16]);expect(missing.kind).toBe('blocked');expect(missing.state).toBe(seed);
   seed.world.editHeader(seed.world.entry(seed.entryId).headerOffset).records[4].field08=3;
   const mounted=rt.chnaCommand(seed,5,0x38,[65535,65535]);
   if(mounted.kind==='blocked')throw Error(mounted.reason);
   seed=mounted.state;
   const a=rt.chnaCommand(seed,5,0x73,[1,16]);expect(a.kind).toBe('advanced');
   expect(a.state.chnaParty?.slots[4].skills).toEqual([17,0,0,6]);
   const restored=rt.chnaCommand(a.state,5,0x3a,[]);expect(restored.kind).toBe('advanced');
   const b=rt.chnaCommand(restored.state,5,0x73,[1,17]);expect(b.kind).toBe('advanced');
   expect(b.state.chnaParty?.slots[4].skills).toEqual([0,0,0,6]);
   const failed=rt.chnaCommand(b.state,5,0x73,[1,16]);expect(failed.kind).toBe('blocked');expect(failed.state).toBe(b.state);
   expect(seed.chnaParty?.slots[4].skills).toEqual([16,17,0,6]);
   const recruited=rt.chnaCommand(restored.state,5,0x43,[7,1]);expect(recruited.kind).toBe('advanced');
   const removed=rt.chnaCommand(recruited.state,5,0x73,[7,11]);expect(removed.kind).toBe('advanced');
   expect(removed.state.chnaParty?.slots[0].skills).toEqual([0,0,6]);
 });
 it('allocates original follower slot, copies source anchor and GF, installs original profile and skills, hides source',()=>{
   const {s,vm}=fixture([0x43,7,1,0x6a,7,12,0x6b,0x66,4,0x4040]);
   expect(vm.run().kind).toBe('end');const q=vm.finish().world;expect(q.kind).toBe('advanced');
   expect(q.state.chnaParty?.count).toBe(1);expect(q.state.chnaParty?.slots[0].id).toBe(7);
   expect(q.state.chnaParty?.slots[0].skills).toEqual([11,12,6]);expect(q.state.chnaParty?.slots[0].hp).toBe(23);
   expect(q.state.chnaParty?.slots[4].hp).toBe(21);expect(q.state.chnaParty?.creativePoints).toBe(11);
   expect(record(q.state,0).field08).toBe(17);expect(record(q.state,5).field08).toBe(3);
   expect(offset(q.state,0)).toBe(offset(s,5));expect(record(s,5).field08).toBe(0);expect(s.chnaParty).toBe(undefined);
 });
 it('temporarily aliases a recruited live follower to rename its hidden original record',()=>{
   const {rt,s}=fixture([0x4040]);
   const seed=rt.seedChna(s,player,undefined,0,{party:party()});
   const recruited=rt.chnaCommand(seed,5,0x43,[7,1]);
   expect(recruited.kind).toBe('advanced');
   const original=recruited.state,roster=structuredClone(original.chnaParty);
   // A second hidden resident may still carry the original ID, just
   // as in the native CHNA12/3562 sequence.
   original.world.editHeader(original.world.entry(original.entryId).headerOffset).records[6].field00=7;
   original.world.editHeader(original.world.entry(original.entryId).headerOffset).records[6].field08=3;
   const a=rt.chnaCommand(original,5,0x15,[0x8000,0,7,99]);
   expect(a.kind).toBe('advanced');expect(rt.hasFollowerIdentityAlias(a.state)).toBe(true);
   expect(record(a.state,0).field00).toBe(99);expect(record(a.state,5).field00).toBe(7);
   expect(a.state.chnaParty).toEqual(roster);expect(a.state.actors).toEqual(original.actors);
   expect(rt.chnaFrame(a.state,false).kind).toBe('blocked');
   expect(rt.completeChna(a.state,1).kind).toBe('blocked');
   expect(rt.chnaCommand(a.state,5,0x15,[0x8000,0,99,98]).kind).toBe('blocked');
   expect(rt.chnaCommand(a.state,5,0x1c,[7,1]).kind).toBe('blocked');
   const b=rt.chnaCommand(a.state,5,0x15,[0x8000,0,7,337]);
   expect(b.kind).toBe('advanced');expect(record(b.state,5).field00).toBe(337);
   expect(record(b.state,6).field00).toBe(7);
   const c=rt.chnaCommand(b.state,5,0x15,[0x8000,0,99,7]);
   expect(c.kind).toBe('advanced');expect(rt.hasFollowerIdentityAlias(c.state)).toBe(false);
   expect(c.state.chnaParty).toEqual(roster);expect(c.state.actors).toEqual(original.actors);
   expect(c.state.pathPool).toEqual(original.pathPool);expect(offset(c.state,0)).toBe(offset(original,0));
   expect(record(original,0).field00).toBe(7);expect(record(original,5).field00).toBe(7);
   expect(rt.completeChna(c.state,1).kind).toBe('advanced');
 });
 it('blocks a live follower alias at the next non-identity CHNA instruction',()=>{
   const {s,vm}=fixture([0x43,7,1,0x15,0x8000,0,7,99,0x4040]);
   const e=vm.run();expect(e.kind).toBe('stopped');if(e.kind!=='stopped')throw Error();
   expect(e.reason.includes('temporary follower identity alias')).toBe(true);
   expect(s.chnaParty).toBe(undefined);expect(record(s,5).field08).toBe(0);
   expect(()=>vm.finish()).toThrow();
 });
 it('commits the contiguous original alias/rename/restore sequence through CHNA',()=>{
   const {vm}=fixture([0x43,7,1,0x15,0x8000,0,7,99,0x15,0x8000,0,7,337,
     0x15,0x8000,0,99,7,0x4040]);
   expect(vm.run().kind).toBe('end');const q=vm.finish().world;
   expect(q.kind).toBe('advanced');expect(record(q.state,0).field00).toBe(7);
   expect(record(q.state,5).field00).toBe(337);expect(record(q.state,5).field08).toBe(3);
   expect(q.state.chnaParty?.slots[0].id).toBe(7);expect(q.state.chnaParty?.slots[0].hp).toBe(23);
 });
 it('keeps multiple live aliases through the original chained GF preparation and recruitment',()=>{
   const {vm}=fixture([0x43,7,1,0x15,0x8000,0,7,99,0x15,0x8000,0,7,9,
     0x15,0x8000,16,9,1,0x43,9,1,0x15,0x8000,0,9,98,
     0x15,0x8000,0,9,337,0x15,0x8000,0,99,7,0x15,0x8000,0,98,9,0x4040]);
   expect(vm.run().kind).toBe('end');const q=vm.finish().world;
   expect(q.kind).toBe('advanced');expect(q.state.chnaParty?.count).toBe(2);
   expect(q.state.chnaParty?.slots.slice(0,2).map(x=>x.id)).toEqual([7,9]);
   expect([record(q.state,0).field00,record(q.state,1).field00,record(q.state,5).field00]).toEqual([7,9,337]);
   expect(q.state.chnaParty?.slots.slice(0,2).map(x=>x.hp)).toEqual([23,23]);
 });
 it('recruits an arrived map actor without copying or releasing its source terminator lease',()=>{
   const {rt,s}=fixture([0x4040]),seed=rt.seedChna(s,player,undefined,0,{party:party()});
   const search=rt.chnaCommand(seed,5,0x52,[7,pos(5,2),0]);
   expect(search.kind).toBe('advanced');expect(search.state.actors[5].pathSlot).toBe(0);
   const premature=rt.chnaCommand(search.state,5,0x43,[7,1]);
   expect(premature.kind).toBe('advanced');
   expect(premature.state.actors[5]).toEqual(search.state.actors[5]);
   expect(record(premature.state,5).field08).toBe(3);
   expect(offset(premature.state,0)).toBe(offset(search.state,5));
   expect(premature.state.actors[0].path).toBe(undefined);
   expect(search.state.chnaParty?.count).toBe(0);
   let q=search;
   for(let i=0;i<10&&!rt.chnaPathReached(q.state,7);i++)q=rt.chnaCommand(q.state,5,0x53,[7]);
   expect(q.kind).toBe('advanced');expect(rt.chnaPathReached(q.state,7)).toBe(true);
   const lease=structuredClone(q.state.actors[5]);
   expect(lease.pathSlot).toBe(0);expect(lease.path?.index).toBe(lease.path?.steps.length);
   const recruited=rt.chnaCommand(q.state,5,0x43,[7,1]);
   expect(recruited.kind).toBe('advanced');
   const after=recruited.state;
   expect(after.chnaParty?.count).toBe(1);expect(record(after,5).field08).toBe(3);
   expect(after.actors[5]).toEqual(lease);expect(record(q.state,5).field08).toBe(0);
   expect(after.actors[0].pathSlot).toBe(undefined);expect(after.actors[0].path).toBe(undefined);
   expect(after.actors[0].target).toBe(undefined);expect(offset(after,0)).toBe(pos(5,2));
   const next=rt.chnaCommand(after,5,0x52,[8,pos(5,2),0]);
   expect(next.kind).toBe('advanced');expect(next.state.actors[6].pathSlot).toBe(1);
   const sweep=rt.chnaFrame(after,true);expect(sweep.kind).toBe('advanced');
   expect(sweep.state.actors[5]).toEqual(lease);
 });
 it('retains a script-owned zero lead footprint until the original temporary actor restores the field pose',()=>{
    const {rt,s}=setup([1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052},profile,catalog(),animation(true));
    s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
    s.world.editHeader(132).records[4].field08=3;
    const seed=rt.seedChna(s,player,undefined,0,{party:party()});
    const empty=rt.chnaCommand(seed,5,0x1c,[1,2]);
    expect(empty.kind).toBe('advanced');
    expect(empty.state.leader).toEqual({offset:pos(2,2),width:0,height:0});
    expect(seed.leader).toEqual({offset:pos(2,2),width:1,height:1});
    expect(rt.playerStep(empty.state,6).kind).toBe('blocked');
    const temp=rt.chnaCommand(empty.state,5,0x38,[65535,65535]);
    expect(temp.kind).toBe('advanced');expect(record(temp.state,4).field06).toBe(257);
    const restored=rt.chnaCommand(temp.state,5,0x3a,[]);
    expect(restored.kind).toBe('advanced');
    expect(restored.state.leader).toEqual(seed.leader);
    expect(restored.state.chnaTemporaryLead).toBe(undefined);
 });
 it('recruits an original 0x0000 GF footprint without inventing collision geometry',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052},profile,catalog(),animation(true));
   s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   s.world.editHeader(132).records[5].field16=2;
   const seed=rt.seedChna(s,player,undefined,0,{party:party()});
   const q=rt.chnaCommand(seed,5,0x43,[7,1]);
   expect(q.kind).toBe('advanced');expect(q.state.chnaParty?.count).toBe(1);
   expect(record(q.state,0).field06).toBe(0);
   expect(q.state.actors[0].pose?.footprintWidth).toBe(0);
   expect(q.state.actors[0].pose?.footprintHeight).toBe(0);
   expect(record(q.state,5).field08).toBe(3);expect(record(seed,5).field08).toBe(0);
   const sweep=rt.chnaFrame(q.state,true);expect(sweep.kind).toBe('advanced');
 });
 it('does not duplicate an existing member, rejects unknown actor, and dispatches a bound follower',()=>{
   const {vm}=fixture([0x43,7,1,0x43,7,1,0x4040]);expect(vm.run().kind).toBe('end');expect(vm.worldDraft.chnaParty?.count).toBe(1);
   const {rt,s}=fixture([0x4040]),q=rt.seedChna(s,player,undefined,0,{party:party()});
   const bad=rt.chnaCommand(q,5,0x43,[99,1]);expect(bad.kind).toBe('blocked');expect(bad.state).toBe(q);
   const a=rt.chnaCommand(q,5,0x43,[7,1]);expect(a.kind).toBe('advanced');
   const b=rt.chnaFrame(a.state,true);expect(b.kind).toBe('advanced');
   expect(record(b.state,0).field12).toBe(0);expect(record(a.state,0).field12).toBe(1);
 });
 it('restores all five original numeric slots, including inactive slots, with no fabricated experience',()=>{
   const {vm}=fixture([0x6b,0x4040]);expect(vm.run().kind).toBe('end');const q=vm.finish().world.state.chnaParty!;
   expect(q.slots.map(s=>[s.hp,s.mp,s.experience])).toEqual(Array.from({length:5},()=>[21,5,0]));
 });
 it('replaces first matching equipment across five original rows without recomputing stats, branches on miss',()=>{
   const {rt,s}=fixture([0x4040]),seed=rt.seedChna(s,player,undefined,0,{party:party()});
   const hit=rt.chnaReplaceEquipment(seed,[1,151,6,1]);expect(hit.matched).toBe(true);
   expect(hit.result.state.chnaParty?.slots[4].equipment).toEqual([6,218,6,6,0]);
   expect(hit.result.state.chnaParty?.slots[4].calculated).toEqual([8,6,25]);
   const miss=rt.chnaReplaceEquipment(hit.result.state,[1,999,6,1]);expect(miss.matched).toBe(false);
   expect(seed.chnaParty?.slots[4].equipment).toEqual([151,218,6,6,0]);
   const ch=new Map([[0,chapter78([[0x61,1,999,6,1,0x0b,99,1,0x4040],[0x0b,42,1,0x4040]])]]);
   const vm=new ChnaWorldSession(rt,s,ch,createScriptState(),{player,party:party()});expect(vm.run().kind).toBe('end');expect(vm.scriptDraft.flags).toEqual([42]);
 });
 it('executes 54 through the shared VM, compacts active slots, and retains the original mutable row',()=>{
   const {rt,s}=fixture([0x4040]);
   const chapters=script78([0x43,7,1,0x43,8,1,0x6a,7,12,0x61,7,6,151,0,0x54,7,0x4040]);
   const initial=createScriptState();initial.inventory=[{id:151,count:98}];
   const vm=new ChnaWorldSession(rt,s,chapters,initial,{player,party:party()});
   expect(vm.run().kind).toBe('end');const q=vm.finish();
   expect(q.world.kind).toBe('advanced');expect(q.script?.inventory).toEqual([{id:151,count:99}]);
   const p=q.world.state.chnaParty!;
   expect(p.count).toBe(1);expect(p.slots[0].id).toBe(8);expect(p.followers?.map(x=>x.id)).toEqual([8]);
   expect(record(q.world.state,0).field00).toBe(8);expect(record(q.world.state,1).field00).toBe(0);
   expect(p.recruitmentOverrides?.[7]).toEqual({level:2,experience:8,skills:[11,12,6]});
   expect(record(s,5).field08).toBe(0);expect(initial.inventory).toEqual([{id:151,count:98}]);
 });
 it('leaves source, equipment and bag unchanged when native dismissal cannot fit inventory',()=>{
   const {rt,s}=fixture([0x4040]),a=rt.seedChna(s,player,undefined,0,{party:party()});
   const recruited=rt.chnaCommand(a,5,0x43,[7,1]);expect(recruited.kind).toBe('advanced');
   const st=recruited.state;st.chnaParty!.slots[0].equipment[0]=500;
   const bag=Array.from({length:293},(_,i)=>({id:1000+i,count:1}));
   const before=st.world.exportEdits(),q=rt.chnaDismiss(st,7,bag);
   expect(q.result.kind).toBe('blocked');expect(q.result.state).toBe(st);expect(q.inventory).toEqual(bag);
   expect(st.chnaParty?.count).toBe(1);expect(st.chnaParty?.recruitmentOverrides).toBe(undefined);expect(st.world.exportEdits()).toEqual(before);
 });
 it('does not fabricate a path release in 54; returns no-op for a nonmember',()=>{
   const {rt,s}=fixture([0x4040]),a=rt.seedChna(s,player,undefined,0,{party:party()});
   const recruited=rt.chnaCommand(a,5,0x43,[7,1]);expect(recruited.kind).toBe('advanced');
   const st=recruited.state;
   const missing=rt.chnaDismiss(st,99,[]);expect(missing.result.kind).toBe('advanced');expect(missing.result.state.chnaParty?.count).toBe(1);
   const q=rt.chnaCommand(st,5,0x52,[7,pos(5,2),0]);expect(q.kind).toBe('advanced');expect(q.state.actors[0].pathSlot).toBe(0);
   const b=rt.chnaDismiss(q.state,7,[]);expect(b.result.kind).toBe('advanced');
   expect(b.result.state.actors[3]).toEqual(q.state.actors[0]);
   expect(record(b.result.state,3).field08).toBe(3);
   expect(q.state.chnaParty?.count).toBe(1);
 });
 it('dismisses an arrived follower with an unconsumed terminator lease, retaining it in dormant slot3',()=>{
   const {rt,s}=fixture([0x4040]),seed=rt.seedChna(s,player,undefined,0,{party:party()});
   const recruited=rt.chnaCommand(seed,5,0x43,[7,1]);
   const search=rt.chnaCommand(recruited.state,5,0x52,[7,pos(5,2),0]);
   let q=search;
   for(let i=0;i<3;i++)q=rt.chnaCommand(q.state,5,0x53,[7]);
   expect(q.kind).toBe('advanced');expect(rt.chnaPathReached(q.state,7)).toBe(true);
   const lease=structuredClone(q.state.actors[0]);
   expect(lease.pathSlot).toBe(0);expect(lease.path?.index).toBe(lease.path?.steps.length);
   const dismissed=rt.chnaDismiss(q.state,7,[]);
   expect(dismissed.result.kind).toBe('advanced');
   const after=dismissed.result.state;
   expect(after.chnaParty?.count).toBe(0);expect(after.chnaParty?.followers).toEqual([]);
   expect(record(after,3).field00).toBe(0);expect(record(after,3).field08).toBe(3);
   expect(after.actors[3]).toEqual(lease);expect(q.state.actors[0]).toEqual(lease);
   expect(after.actors[0].pathSlot).toBe(undefined);
   const next=rt.chnaCommand(after,5,0x52,[8,pos(5,2),0]);
   expect(next.kind).toBe('advanced');expect(next.state.actors[6].pathSlot).toBe(1);
   const sweep=rt.chnaFrame(after,true);expect(sweep.kind).toBe('advanced');expect(sweep.state.actors[3]).toEqual(lease);
 });
 it('does not release a dormant busy descriptor overwritten by native 43',()=>{
   const {rt,s}=fixture([0x4040]),seed=rt.seedChna(s,player,undefined,0,{party:party()});
   // Simulate the native dormant slot at the point of allocation.
   // It is not a live actor and never participates in a sweep.
   seed.actors[0].pathSlot=0;seed.actors[0].path={start:pos(2,2),target:pos(3,2),index:0,steps:[{offset:pos(3,2),direction:6,cells:[pos(3,2)]}]};
   writeOriginalPathBuffer(seed.pathPool!,0,[6,255]);
   const q=rt.chnaCommand(seed,5,0x43,[7,1]);
   expect(q.kind).toBe('advanced');expect(q.state.actors[0].pathSlot).toBe(undefined);
   expect(q.state.detachedPathSlots).toEqual([0]);
   const next=rt.chnaCommand(q.state,5,0x52,[8,pos(7,5),0]);
   expect(next.kind).toBe('advanced');expect(next.state.actors[6].pathSlot).toBe(1);
   expect(seed.actors[0].pathSlot).toBe(0);
 });
 it('reloads persistent roster words instead of live GF/PC/path across ordinary and hidden destinations',()=>{
   const wide:TileGrid={width:80,height:40,dataOffset:20,cells:new Uint32Array(3200)};
   const at=(x:number,y:number)=>20+4*(y*80+x);
   for(const flags of [0x2000,0x8000]){
     const world=new SceneWorld(catalog({sceneTransition:true,destinationFlags:flags}));
     const globals:MapwGlobals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};
     const rt=new MapwWorldRuntime(new MapwVM(archive([1])),{loadGrid:()=>wide,animations:animation(),validateFrame:()=>{},recruitment:profile});
     const source=rt.create(world,4,globals,{offset:at(20,13),width:1,height:1},{viewportX:0});
     source.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
     const seed=rt.seedChna(source,player,undefined,0,{party:party()});
     const a=rt.chnaCommand(seed,5,0x43,[7,1]);expect(a.kind).toBe('advanced');
     const b=rt.chnaCommand(a.state,5,0x43,[8,1]);expect(b.kind).toBe('advanced');
     const c=rt.chnaCommand(b.state,5,0x1c,[7,2]);expect(c.kind).toBe('advanced');
     const d=rt.chnaCommand(c.state,5,0x52,[7,at(25,2),0]);expect(d.kind).toBe('advanced');
     expect(d.state.actors[0].pathSlot).toBe(0);
     const q=rt.chnaTransition(d.state,[12]);expect(q.kind).toBe('advanced');
     expect(q.state.chnaParty?.followers?.map(x=>x.id)).toEqual([7,8]);
     expect(q.state.world.entry(4).entities.records.slice(0,4).map(r=>r.field00)).toEqual([0,0,0,0]);
     expect(q.state.world.entry(6).entities.records.slice(0,2).map(r=>[r.field00,r.field08,r.field10,r.field12,r.field16,r.field20])).toEqual([[7,flags&0x8000?3:17,4,1,1,0],[8,flags&0x8000?3:17,4,1,1,0]]);
     expect(q.state.world.entry(6).entities.prefixValues.slice(0,2)).toEqual([at(61,27),at(61,27)]);
     expect(q.state.actors[0].pathSlot).toBe(undefined);expect(d.state.actors[0].pathSlot).toBe(0);
     const ev=q.events.find(e=>e.kind==='scene-load');
     if(!ev||ev.kind!=='scene-load')throw new Error('Missing original load event');
     expect(ev.releasedPaths).toBe(1);
     expect(ev.hiddenLead).toBe(false);expect(ev.hiddenFollowers).toBe(!!(flags&0x8000));
     expect(q.state.chnaLeadHidden).toBe(false);
     if(flags&0x8000)expect(q.state.actors.slice(0,2).map(a=>a.prepared)).toEqual([false,false]);
   }
 });
 it('activates a resident follower roster from an unbound room and keeps it through temporary lead 38/3A',()=>{
   const {rt,s}=fixture([0x4040]);
   const p=party();p.count=1;p.slots[0].id=7;
   p.followers=[{id:7,animation:1,behavior:1,conversation:0,contactWord:0,delayWord:0}];
   delete s.pendingScript;
   s.world.editHeader(s.world.entry(s.entryId).headerOffset).records[4].field08=3;
   const before=s.world.exportEdits();
   const a=rt.activateParty(s,p,player);expect(a.kind).toBe('advanced');
   expect(record(a.state,0).field00).toBe(7);expect(offset(a.state,0)).toBe(s.leader!.offset);
   expect(s.world.exportEdits()).toEqual(before);expect(s.chnaParty).toBe(undefined);
   const st=a.state;st.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   const temp=rt.chnaCommand(st,5,0x38,[65535,65535]);expect(temp.kind).toBe('advanced');
   expect(temp.state.chnaTemporaryLead===undefined).toBe(false);expect(record(temp.state,4).field00).toBe(1);
   expect(record(temp.state,0).field00).toBe(7);
   const seed=rt.seedChna(temp.state,undefined,undefined,0),sweep=rt.chnaFrame(seed,true);
   expect(sweep.kind).toBe('advanced');expect(record(sweep.state,0).field12).toBe(0);
   const end=rt.chnaCommand(sweep.state,5,0x3a,[]);expect(end.kind).toBe('advanced');
   expect(end.state.chnaTemporaryLead).toBe(undefined);expect(record(end.state,4).field00).toBe(0);
   expect(end.state.chnaParty?.count).toBe(1);expect(record(end.state,0).field00).toBe(7);
 });
 it('runs native CHNA60, then resolves world-time and elapsed branches against the current shared registers',()=>{
   const {rt,s}=fixture([0x4040]);s.globals.worldTime={hour:12,minute:9};
   s.globals.elapsedTime={hours:0,minutes:59};
   const p=party();p.slots[4].level=9;
   const ch=new Map([[0,chapter78([
     [0x60,0x16,12,10,1,0x0b,99,1,0x4040],
     [0x30,1,0,2,0x0b,98,1,0x4040],[0x0b,42,1,0x4040]
   ])]]);
   const vm=new ChnaWorldSession(rt,s,ch,createScriptState(),{player,party:p,controls:{control:4},worldSubtick:17,elapsedSubtick:17});
   expect(vm.run().kind).toBe('end');expect(vm.scriptDraft.flags).toEqual([42]);
   const q=vm.finish().world;expect(q.kind).toBe('advanced');
   expect(q.state.globals.worldTime).toEqual({hour:12,minute:10});
   expect(q.state.globals.elapsedTime).toEqual({hours:1,minutes:0});
   expect(q.state.chnaParty?.slots.map(s=>[s.hp,s.mp])).toEqual(Array.from({length:5},()=>[6,5]));
   expect(vm.events.filter(e=>e.kind==='clock').length).toBe(1);
   expect(s.globals.worldTime).toEqual({hour:12,minute:9});expect(p.slots[4].hp).toBe(1);
 });
 it('keeps CHNA 1E/0F independent from frame_delta and refuses a main-frame clock during a suspended request',()=>{
   const {rt,s}=fixture([0x4040]);
   const seed=rt.seedChna(s,player,undefined,0,{party:party(),controls:{control:4},worldSubtick:17,elapsedSubtick:17});
   const draw=rt.chnaFrame(seed,false),update=rt.chnaFrame(draw.state,true);
   expect(update.kind).toBe('advanced');expect(update.state.worldSubtick).toBe(17);expect(update.state.elapsedSubtick).toBe(17);
   expect(rt.mainFrameClock(seed).kind).toBe('blocked');
   delete update.state.pendingScript;
   const q=rt.mainFrameClock(update.state);
   expect(q.kind).toBe('advanced');expect(q.state.worldSubtick).toBe(0);expect(q.state.globals.worldTime).toEqual({hour:10,minute:1});
   expect(q.events[0].kind).toBe('clock');expect(seed.worldSubtick).toBe(17);
   const missing=rt.chnaCommand(s,5,0x60,[]);expect(missing.kind).toBe('blocked');expect(missing.state).toBe(s);
 });
 function combatResources(options:{defeat?:boolean;area?:boolean;special?:boolean;protectedEnemy?:boolean;mixed?:boolean;status?:'periodic'|'slow';evacuation?:boolean;entryDefeated?:boolean;hideDefeated?:boolean}={}):SharedBattleResources{
   const action=(id:number):ActionDefinition=>({id,offset:0,animation:1,basePower:id===1?0:id===4||id===5?1:10,field04:0,field06:0,
     flags:id===1?0x84000000:id===2?0xe2000000:id===3?0xb0080002:id===4?0xa0420000:id===5?0xa0020000:0x80000002,
     field0e:0,field10:id===4?1:id===5?12:0,field14:0});
   const enc:EncounterDefinition={id:77,offset:0,partyDirection:6,enemyDirection:4,rawHeader:[6,4,options.evacuation?pos(1,7):0,options.evacuation?pos(8,7):0,pos(1,1),0,3,0,0],
     partyPositions:[pos(3,4),pos(3,5),pos(4,4),pos(3,6),pos(3,7)],alternatePartyPositions:[],
     bindings:(options.area?[7,8]:[7]).map((id,i)=>({entityId:id,targetOffset:pos(6,4+i),flags:options.special?4:i?0x1000000:0,
       definition:{offset:0,definitionId:id,name:'synthetic',animation:1,attack:options.defeat?100:1,defense:0,
       gaugeRate:options.defeat?1000:options.mixed?100:options.status?8:1,normalAction:1,actionParameter:1,effectMask:0,hp:options.status?100:2,maxHp:options.status?100:2,
       rawDwords:Array(8).fill(0),field36:4,field38:12|(options.protectedEnemy?0x4000:0)|(options.entryDefeated&&i===1?0x2000:0)|(options.hideDefeated?0x1000:0)}}))};
   const catalog={encounter:(id:number)=>{if(id!==77)throw new Error('wrong encounter');return enc;},action,
     growth:()=>({rows:()=>[
       {level:1,experience:0,hp:21,mp:5,attack:30,defense:6,rate:80,field0c:0,learnItem:6},
       {level:2,experience:2,hp:23,mp:7,attack:31,defense:7,rate:80,field0c:0,learnItem:9},
       {level:3,experience:59999,hp:23,mp:7,attack:31,defense:7,rate:80,field0c:0,learnItem:6}
     ]})} as unknown as BattleCatalog;
   const items={definition:(id:number)=>{const fields=Array(13).fill(0);fields[3]=id===331||id===302||id===253?128:id===10?64:0;
      fields[4]=id===331?2:id===10?3:id===302?4:id===253?5:1;return {id,name:'synthetic',kind:'definition',fields};}} as unknown as ItemCatalog;
   return {catalog,items,registers:{enemyGaugeCap:999,slots:Array.from({length:5},()=>({gaugeCap:999,evadeWord:0,runtimeFlags:0,persistentFlags:0}))}};
 }
 function combatFixture(words:number[],defeat=false,loss=[0x0b,99,1,0x47,0x25,0x4040],follower=false,statusStock=false,mapFlags?:number,mapBehavior=0,mapWords?:number[],mapDelay=0,evacuation=false,presentation?:{frameDelay:number;defaultFrameDelay:number},physicalGF=false,paletteEffects=false){
   const {rt,s}=mapWords?setup(mapWords,grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052},profile):fixture([0x4040],physicalGF),p=party();
   if(mapWords){
     s.world.editHeader(132).records[4].field08=3;
     s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   }
   if(mapFlags!==undefined){
     const r=s.world.editHeader(132).records[6];
     r.field09=mapFlags;r.field12=mapBehavior;r.field10=6;r.field11=mapDelay;
   }
   const lead=p.slots[4];lead.hp=defeat?1:21;lead.mp=5;lead.base=statusStock?[0,6,8]:[30,6,80];lead.calculated=lead.base.slice() as typeof lead.base;lead.skills=[10,0,6];
   let start=s;
   if(follower){
     p.count=1;p.slots[0].id=9;p.slots[0].hp=1;p.followers=[{id:9,animation:1,behavior:0,conversation:0,contactWord:0,delayWord:0}];
     const request=s.pendingScript!;delete s.pendingScript;
     const activated=rt.activateParty(s,p,player);expect(activated.kind).toBe('advanced');
     start=activated.state;start.pendingScript=request;
   }
   const ch=new Map([[0,chapter78([words,loss,[0x0b,100,1,0x4040]])]]);
   const initial=createScriptState(100);initial.inventory=statusStock?[{id:253,count:1}]:[{id:331,count:2}];
   const vm=new ChnaWorldSession(rt,start,ch,initial,{player,party:p,controls:{control:4},...(evacuation?{camera:{x:0,y:0}}:{}),...(presentation?{presentation}:{}),...(paletteEffects?{paletteEffects:true as const}:{})});
   return {vm,s:start,initial,p,rt};
 }
 it('retains a protected enemy map record on victory while awarding the original result',()=>{
    const f=combatFixture([0x1f,77,1,0x46,0x48,0x4040]);
    expect(f.vm.run().kind).toBe('battle');
    const prior=structuredClone(f.vm.worldDraft.world.entry(4).entities.records[5]);
    const b=f.vm.beginBattle(combatResources({protectedEnemy:true}));
    for(let n=0;n<30&&!b.snapshot.outcome;n++){
      b.advance(10000);
      if(b.snapshot.outcome)break;
      if(b.snapshot.ready.party)b.attack('E0');
      else if(b.snapshot.ready.enemy)b.enemy();
      else throw new Error('No ready actor');
      b.complete();
    }
    expect(b.snapshot.outcome).toBe(2);
    expect(b.result().enemyReset[0].type3OnVictory).toBe(false);
    expect(f.vm.resumeBattle().kind).toBe('end');
    expect(f.vm.finish().world.state.world.entry(4).entities.records[5]).toEqual(prior);
  });
 it('keeps predefeated original field38 bit13 HP and gauge, excluding it from living targets and rewards only by original masks',()=>{
    const f=combatFixture([0x1f,77,1,0x46,0x48,0x4040]);
    expect(f.vm.run().kind).toBe('battle');
    const b=f.vm.beginBattle(combatResources({area:true,entryDefeated:true}));
    const e=b.snapshot.enemies[1];expect(e.flags).toBe(0x80000004);
    expect(e.hp).toBe(e.maxHp);expect(e.gauge).toBe(499);
    b.advance(10000);const before=b.snapshot;
    expect(()=>b.attack('E1')).toThrow();expect(b.snapshot).toEqual(before);
    b.attack('E0');b.complete();
    expect(b.snapshot.outcome).toBe(2);
    const r=b.result();expect(r.reward?.money).toBe(24);expect(r.reward?.totalExperience).toBe(8);
    expect(r.enemyReset[1].hpBefore).toBe(e.maxHp);
    expect(f.vm.resumeBattle().kind).toBe('end');
 });
 it('hides original bit12 defeated actor in result bank without altering numeric result or field draft',()=>{
    const f=combatFixture([0x1f,77,1,0x46,0x48,0x4040],
       false,undefined,false,false,undefined,0,undefined,0,false,undefined,true);
    expect(f.vm.run().kind).toBe('battle');
    const b=f.vm.beginBattle({...combatResources({hideDefeated:true}),partyBattleAnimations:new Map([[1,2]])});
    settleSyntheticResult(b);
    const prior=b.snapshot,settlement=b.result();
    const packed=structuredClone(f.vm.worldDraft.world.exportEdits());
    expect(b.nativeFrameSnapshot!.actors.some(a=>a.id===7&&a.type!==3)).toBe(true);
    b.prepareResultDraw();
    expect(b.nativeFrameSnapshot!.actors.find(a=>a.id===7)?.type).toBe(3);
    expect(b.resultVisualFrame?.actors.some(a=>a.slot===5)).toBe(false);
    expect(b.snapshot).toEqual(prior);expect(b.result()).toEqual(settlement);
    expect(f.vm.worldDraft.world.exportEdits()).toEqual(packed);
 });
 it('binds a script-presented type2 follower to its actual physical battle slot without rewriting the map',()=>{
    const f=combatFixture([0x15,0x8000,0x8008,9,2,0x1f,77,1,0x46,0x48,0x4040],false,undefined,true);
    expect(f.vm.run().kind).toBe('battle');
    const b=f.vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,1],[9,1]])});
    const a=b.snapshot.party.find(x=>x.sourceSlot===0)!;
    expect(a.active).toBe(true);expect(a.entityId).toBe(9);expect(a.entityType).toBe(2);
    expect(f.vm.worldDraft.world.entry(4).entities.records[0].field08).toBe(2);
    b.enableNativeFrames();expect(b.nativeFrameSnapshot!.actors.find(x=>x.slot===a.slot)?.type).toBe(2);
    b.advance(1);expect(b.nativeFrameSnapshot!.actors.find(x=>x.slot===a.slot)?.type).toBe(2);
 });
 it('binds a script-presented type0 follower to its actual physical battle slot without rewriting the map',()=>{
    const f=combatFixture([0x15,0x8000,0x8008,9,0,0x1f,77,1,0x46,0x48,0x4040],false,undefined,true);
    expect(f.vm.run().kind).toBe('battle');
    const b=f.vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,1],[9,1]])});
    const a=b.snapshot.party.find(x=>x.sourceSlot===0)!;
    expect(a.active).toBe(true);expect(a.entityId).toBe(9);expect(a.entityType).toBe(0);
    expect(f.vm.worldDraft.world.entry(4).entities.records[0].field08).toBe(0);
    b.enableNativeFrames();expect(b.nativeFrameSnapshot!.actors.find(x=>x.slot===a.slot)?.type).toBe(0);
    b.advance(1);expect(b.nativeFrameSnapshot!.actors.find(x=>x.slot===a.slot)?.type).toBe(0);
 });
 it('keeps a hidden resident follower in its numeric slot but outside native battle actors and victory growth',()=>{
   const f=combatFixture([0x15,0x8000,0x8008,9,3,0x1f,77,1,0x46,0x48,0x4040],
     false,undefined,true,false,undefined,0,undefined,0,false,undefined,true);
   expect(f.vm.run().kind).toBe('battle');
   const before=structuredClone(f.vm.worldDraft.chnaParty!.slots[0]);
   const b=f.vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,2]])});
   const a=b.snapshot.party.find(x=>x.sourceSlot===0)!;
   expect(a.entityId).toBe(9);expect(a.active).toBe(false);expect(a.entityType).toBe(3);
   settleSyntheticResult(b);
   expect(b.nativeFrameSnapshot!.actors.some(x=>x.id===9)).toBe(false);
   const result=b.result();expect(result.reward?.survivors).toBe(1);
   expect(result.party[0].eligible).toBe(false);expect(result.party[0].growth).toBe(undefined);
   expect(f.vm.resumeBattle().kind).toBe('end');
   const restored=f.vm.finish().world;expect(restored.kind).toBe('advanced');
   expect(restored.state.chnaParty?.count).toBe(1);expect(record(restored.state,0).field08).toBe(17);
   const after=restored.state.chnaParty!.slots[0];
   expect([after.id,after.hp,after.mp,after.level,after.experience]).toEqual([before.id,before.hp,before.mp,before.level,before.experience]);
 });
 it('does not force a hidden resident into the defeat retreat or clear its carried HP/MP',()=>{
   const f=combatFixture([0x15,0x8000,0x8008,9,3,0x1f,77,1,0x46,0x48,0x4040],
     true,[0x47,0x25,0x4040],true);
   expect(f.vm.run().kind).toBe('battle');
   const before=structuredClone(f.vm.worldDraft.chnaParty!.slots[0]);
   const b=f.vm.beginBattle(combatResources({defeat:true}));
   b.advance();b.enemy();expect(b.complete()).toBe(1);
   const result=b.result();expect(result.party[0].eligible).toBe(false);
   const retreat=b.defeatPlan(grid);expect(retreat.retreat.actors.map(a=>a.sourceSlot)).toEqual([4]);
   expect(f.vm.resumeBattle().kind).toBe('end');
   const restored=f.vm.finish().world;expect(restored.kind).toBe('advanced');expect(record(restored.state,0).field08).toBe(17);
   expect(restored.state.chnaParty?.slots[0].hp).toBe(before.hp);
   expect(restored.state.chnaParty?.slots[0].mp).toBe(before.mp);
   expect(restored.state.chnaParty?.slots[4].hp).toBe(0);
 });
 it('does not invent an initial 8B2A for a due serial-host timer',()=>{
    const {vm}=combatFixture([0x0b,56,1,0x70,2,2,77,1,0x4040]);
    const req=vm.run();expect(req.kind).toBe('battle');
    const b=vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,1]])},
      {kind:'serial-host'},{ink:49,shadow:129,plain:false});
    b.enableNativeFrames();expect(b.timedBattleStatus?.dispatch).toBe(undefined);
    expect(b.timedBattleStatus?.state.counter).toBe(2);
    expect(()=>b.advance(1)).toThrow('inherited 8B2A');
    expect(b.timedBattleStatus?.commands).toBe(0);
    expect(b.battleCallbackPending).toBe(true);
    expect(()=>b.result()).toThrow();
  });
  it('keeps a continuous native GF clock on the formal battle owner without allowing numeric action mixing',()=>{
   const {vm}=combatFixture([0x1f,77,1,0x46,0x48,0x4040]);
   vm.run();const b=vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,1]])});
   b.enableNativeFrames();const initial=b.nativeFrameSnapshot!,initialCursor=b.snapshot.rngCursor;
   expect(initial.actors.length).toBe(2);expect(initial.idleUpdates).toBe(0);
   expect(b.advance(1)).toBe(1);const current=b.nativeFrameSnapshot!;
   expect(current.idleUpdates).toBe(1);expect(current.idleDraws).toBe(2);
   expect(current.actors.map(a=>a.cursor?.steps)).toEqual(initial.actors.map(a=>(a.cursor?.steps??0)+1));
   expect(b.mapActorSweeps.map(s=>[s.clock,s.rngBefore,s.rngAfter])).toEqual([['idle',initialCursor,initialCursor]]);
   expect(()=>b.attack('E0')).toThrow();expect(()=>b.enemy()).toThrow();
   b.enableNativeFrames();expect(b.nativeFrameSnapshot).toEqual(current);
   const f=combatFixture([0x1f,77,1,0x46,0x48,0x4040]);f.vm.run();
   const late=f.vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,1]])});
   late.advance(1);expect(()=>late.enableNativeFrames()).toThrow();
 });
 it('does not commit idle GF progress when the same global frame MAPW service fails',()=>{
   const {vm}=combatFixture([0x1f,77,1,0x46,0x48,0x4040],false,undefined,false,false,3,1,[17,42,1]);
   vm.run();const b=vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,1]])});
   b.enableNativeFrames();
   const before=b.snapshot,clock=b.nativeFrameSnapshot,overlays=b.mapActorOverlays();
   expect(()=>b.advance(1)).toThrow();expect(b.snapshot).toEqual(before);
   expect(b.nativeFrameSnapshot).toEqual(clock);expect(b.mapActorOverlays()).toEqual(overlays);expect(b.mapActorSweeps).toEqual([]);
 });
 it('owns a generic original battle, runs actual 46/48 and commits growth/learning/flags only at @@',()=>{
   const {vm,s,initial,p}=combatFixture([0x1f,77,1,0x1c,7,1,0x56,7,0x46,0x48,0x0b,42,1,0x4040]);
   expect(vm.run().kind).toBe('battle');expect(()=>vm.resumeBattle()).toThrow();
   const b=vm.beginBattle(combatResources());expect(()=>vm.beginBattle(combatResources())).toThrow();
   expect(()=>vm.resumeBattle()).toThrow();expect(b.snapshot.party.map(x=>x.sourceSlot)).toEqual([0,1,4,2,3]);
   b.advance();b.attack('E0');expect(()=>vm.resumeBattle()).toThrow();expect(b.complete()).toBe(2);
   expect(vm.resumeBattle().kind).toBe('end');
   const q=vm.finish();expect(q.world.kind).toBe('advanced');expect(q.script?.money).toBe(112);expect(q.script?.flags).toEqual([42]);
   const member=q.world.state.chnaParty!.slots[4];
   expect([member.id,member.level,member.experience,member.hp,member.maxHp,member.mp,member.maxMp]).toEqual([1,2,4,23,23,7,7]);
   expect(member.skills).toEqual([10,9,6]);
   expect(q.world.state.chnaParty?.creativePoints).toBe(10);expect(record(q.world.state,5).field08).toBe(3);
   expect(q.world.state.leader?.offset).toBe(pos(4,4));expect(q.world.state.randomCursor).toBe(b.snapshot.rngCursor);
   expect(vm.events.filter(e=>e.kind==='battle-presentation').length).toBe(2);
   expect(q.world.state.chnaControls?.control).toBe(4);expect(record(s,5).field08).toBe(0);
   expect(p.slots[4].level).toBe(1);expect(initial.money).toBe(100);expect(()=>vm.finish()).toThrow();
 });
 it('owns the independent result presentation delay before restoration and resets it on script completion',()=>{
   const {vm}=combatFixture([0x1f,77,1,7,20,0x46,0x48,0x4040],false,undefined,false,false,undefined,0,undefined,0,false,{frameDelay:12,defaultFrameDelay:12});
   expect(vm.run().kind).toBe('battle');
   const b=vm.beginBattle(combatResources());b.advance();b.attack('E0');expect(b.complete()).toBe(2);
   const settled=b.result();
   expect(vm.resumeBattle().kind).toBe('end');expect(vm.worldDraft.chnaPresentation?.frameDelay).toBe(20);
   expect(vm.events.filter(e=>e.kind==='control'&&e.opcode===7)).toEqual([{kind:'control',opcode:7,words:[20]}]);
   const q=vm.finish();expect(q.world.kind).toBe('advanced');expect(q.world.state.chnaPresentation?.frameDelay).toBe(12);
   expect(b.result()).toEqual(settled);
 });
 it('rejects result type writes without a native owner or with unsupported binding/type',()=>{
   const {vm,s}=combatFixture([0x1f,77,1,0x46,0x48,0x4040]);
   vm.run();const b=vm.beginBattle(combatResources());b.advance();b.attack('E0');expect(b.complete()).toBe(2);
   const settled=b.result();
   for(const args of [[0x8000,0x8008,7,0],[0x8000,0x8008,7,3],[0x8000,0x8008,1,0],[0x8000,0x8008,0x8007,0]])
     expect(()=>b.resultActorType(args)).toThrow();
   expect(b.result()).toEqual(settled);expect(record(s,5).field08).toBe(0);
   expect(vm.resumeBattle().kind).toBe('end');expect(vm.finish().world.kind).toBe('advanced');
 });

 function settleSyntheticResult(b:ReturnType<ChnaWorldSession['beginBattle']>){
   b.enableNativeFrames();
   for(let n=0;n<20&&!b.snapshot.outcome;n++){
     b.advance();
     if(b.snapshot.outcome)break;
     if(b.snapshot.ready.party)b.scriptedAttack('E0');
     else if(b.snapshot.ready.enemy)b.scriptedEnemy(true,true);
     else throw Error('No synthetic ready actor');
     b.complete();
   }
   expect(b.snapshot.outcome).toBe(2);
 }
 it('owns result palette subtraction without changing combat settlement or the field reload palette',()=>{
   const {vm}=combatFixture([0x1f,77,1,2,0,768,5,0x14,20,2,0,768,25,0x14,20,
     0x46,0x48,0x4040],false,undefined,false,false,undefined,0,undefined,0,false,undefined,true,true);
   vm.run();const b=vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,2]])});
   settleSyntheticResult(b);
   const settled=b.result(),before=structuredClone(vm.worldDraft.chnaPalette);
   expect(before?.current[0]).toBe(30);
   expect(vm.resumeBattle().kind).toBe('wait');
   expect(vm.resultBattleFrame?.palette?.current).toEqual(Array(768).fill(25));
   const shown=structuredClone(vm.resultBattleFrame);
   expect(()=>b.resultPaletteSubtract([767,2,5])).toThrow();
   expect(vm.resultBattleFrame).toEqual(shown);
   expect(vm.advance().kind).toBe('wait');
   expect(vm.resultBattleFrame?.palette?.current).toEqual(Array(768).fill(0));
   expect(vm.advance().kind).toBe('end');
   expect(vm.finish().world.state.chnaPalette).toEqual(before);
   expect(b.result()).toEqual(settled);
 });
 it('resolves a current header alias and stages result map placement, party-facing and hiding before ordinary restore',()=>{
   const {vm,s}=combatFixture([0x15,0x8000,0x8008,8,3,0x1f,77,1,
     0x15,0,0x8008,8,0,0x15,0,65535,8,pos(8,7),0,
     0x55,8,1,0x15,0,0x8008,8,3,0x46,0x48,0x4040],false,undefined,false,false,undefined,0,undefined,0,false,undefined,true);
   expect(vm.run().kind).toBe('battle');
   const b=vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,2]])});
   settleSyntheticResult(b);
   const settled=b.result();
   const resumed=vm.resumeBattle();if(resumed.kind!=='end')throw Error(JSON.stringify(resumed));
   const placements=vm.events.filter(e=>e.kind==='place');
   expect(placements.some(e=>e.kind==='place'&&e.slot===6&&e.to===pos(8,7))).toBe(true);
   expect(vm.events.some(e=>e.kind==='edit'&&e.field===0x800a&&e.value===4&&e.slots[0]===6)).toBe(true);
   const types=vm.events.filter(e=>e.kind==='battle-result-type');
   expect(types.map(e=>e.kind==='battle-result-type'?[e.slot,e.from,e.to]:[])).toEqual([[6,3,0],[6,0,3]]);
   const q=vm.finish();expect(q.world.kind).toBe('advanced');
   expect(record(q.world.state,6).field08).toBe(3);expect(offset(q.world.state,6)).toBe(pos(7,7));
   expect(b.result()).toEqual(settled);expect(record(s,6).field08).toBe(0);
 });
 it('rejects a genuinely remote result edit and an unowned placement without publishing a partial world',()=>{
   for(const args of [[2,0x8008,8,0],[0,65535,8,pos(8,7),0]]){
     const {vm,s}=combatFixture([0x1f,77,1,0x15,...args,0x46,0x48,0x4040],false,undefined,false,false,undefined,0,undefined,0,false,undefined,true);
     vm.run();const b=vm.beginBattle({...combatResources(),partyBattleAnimations:new Map([[1,2]])});
     settleSyntheticResult(b);
     const settled=b.result();
     expect(vm.resumeBattle().kind).toBe('stopped');
     expect(vm.events.filter(e=>e.kind==='battle-result-type')).toEqual([]);
     expect(b.result()).toEqual(settled);expect(record(s,6).field08).toBe(0);
     expect(()=>vm.finish()).toThrow();
   }
 });
 it('retains result-phase follower behavior writes through the ordinary restoration only',()=>{
   const {vm,s}=combatFixture([0x15,0x8000,12,9,1,0x1f,77,1,0x46,0x15,0x8000,12,9,0,0x48,0x4040],false,undefined,true);
   expect(vm.run().kind).toBe('battle');
   expect(record(vm.worldDraft,0).field12).toBe(1);
   const b=vm.beginBattle(combatResources({mixed:true}));b.advance();b.enemy();b.complete();b.advance();b.attack('E0');expect(b.complete()).toBe(2);
   const settled=b.result();
   expect(vm.resumeBattle().kind).toBe('end');const q=vm.finish();
   expect(q.world.kind).toBe('advanced');expect(record(q.world.state,0).field12).toBe(0);
   expect(record(q.world.state,0).field20).toBe(0);
   expect(q.world.state.chnaParty?.followers?.[0]?.behavior).toBe(0);
   expect(vm.events.filter(e=>e.kind==='battle-result-behavior')).toEqual([{kind:'battle-result-behavior',slot:0,id:9,program:0}]);
   expect(b.result()).toEqual(settled);expect(record(s,0).field12).toBe(0);
 });
 it('rejects result behavior writes to other actors or unsupported selectors without a commit',()=>{
   for(const args of [[0x8000,12,7,0],[0x8000,12,0x8009,0],[0x8000,14,9,0]]){
     const {vm,s}=combatFixture([0x1f,77,1,0x46,0x15,...args,0x48,0x4040],false,undefined,true);
     vm.run();const b=vm.beginBattle(combatResources({mixed:true}));b.advance();b.enemy();b.complete();b.advance();b.attack('E0');expect(b.complete()).toBe(2);
     expect(vm.resumeBattle().kind).toBe('stopped');
     expect(vm.events.filter(e=>e.kind==='battle-result-behavior')).toEqual([]);
     expect(record(s,0).field12).toBe(0);expect(record(s,5).field08).toBe(0);
     expect(()=>vm.finish()).toThrow();
   }
 });
 it('accepts data-defined area skill and consumes MP only once, independent of encounter ID',()=>{
   const {vm}=combatFixture([0x1f,77,1,0x46,0x48,0x4040]);
   vm.run();const b=vm.beginBattle(combatResources({area:true}));b.advance();
   const before=b.snapshot;expect(()=>b.skill(10,'E0')).toThrow();expect(b.snapshot).toEqual(before);
   const a=b.skill(10,'FALL');expect(a.areaHits?.map(x=>x.target)).toEqual(['E0','E1']);
   expect(a.sharedSkillUse?.mpBefore).toBe(5);expect(a.sharedSkillUse?.mpAfter).toBe(3);
   expect(b.complete()).toBe(2);expect(vm.resumeBattle().kind).toBe('end');
   expect(vm.finish().world.state.chnaParty?.slots[4].skills).toEqual([10,9,6]);
 });
 it('uses actual defeat result, 47 retreat and 25 restoration before committing the original failure branch',()=>{
   const {vm,s,initial}=combatFixture([0x1f,77,1,0x0b,42,1,0x4040],true);
   vm.run();const b=vm.beginBattle(combatResources({defeat:true}));b.advance();
   expect(b.enemy().kind).toBe('action');expect(b.complete()).toBe(1);
   expect(vm.resumeBattle().kind).toBe('end');const q=vm.finish();
   expect(q.world.kind).toBe('advanced');expect(q.script?.flags).toEqual([99]);
   expect(q.script?.money).toBe(initial.money);expect(q.script?.inventory).toEqual(initial.inventory);
   expect(q.world.state.chnaParty?.slots[4].hp).toBe(0);
   expect(q.world.state.chnaParty?.slots[4].experience).toBe(0);
   expect(q.world.state.chnaParty?.creativePoints).toBe(7);
   expect(q.world.state.leader?.offset).toBe(pos(1,4));expect(q.world.state.chnaLead?.direction).toBe(4);
   expect(q.world.state.chnaControls?.control).toBe(4);expect(record(q.world.state,5).field08).toBe(0);
   expect(vm.events.filter(e=>e.kind==='battle-retreat').length).toBe(1);
   expect(s.globals.flags).toEqual([]);expect(record(s,5).field08).toBe(0);
   expect(s.chnaParty).toBe(undefined);
 });
 it('preserves the raw byte remainder when the original retreat target crosses a logical row',()=>{
   const q=replayOriginalBattleRetreat(grid,[{sourceSlot:4,entityId:1,entityType:0,flags:0x80000004,positionOffset:pos(4,4),direction:6}],pos(8,1));
   expect(q.actors[0].from).toBe(pos(4,4));
   expect(q.actors[0].target).toBe(pos(8,3));expect(q.actors[0].moves).toBe(5);
   expect(q.actors[0].found).toBe(true);expect(q.actors[0].finalWrite).toBe(false);
   expect(q.sweeps).toBe(5);
 });
 it('awards experience only to the surviving party member and retains the defeated follower at HP0',()=>{
   const {vm,s}=combatFixture([0x1f,77,1,0x46,0x48,0x4040],false,undefined,true);
   vm.run();const b=vm.beginBattle(combatResources({mixed:true}));b.advance();
   const enemy=b.enemy();expect(enemy.kind).toBe('action');expect(b.complete()).toBe(0);
   expect(b.snapshot.party[0].hp).toBe(0);b.advance();b.attack('E0');expect(b.complete()).toBe(2);
   expect(b.result().reward?.survivors).toBe(1);expect(vm.resumeBattle().kind).toBe('end');
   const q=vm.finish();expect(q.world.kind).toBe('advanced');const p=q.world.state.chnaParty!;
   expect(p.count).toBe(1);expect(p.slots[0].hp).toBe(0);expect(p.slots[0].experience).toBe(0);
   expect(p.slots[4].experience).toBe(4);expect(p.slots[4].level).toBe(2);
   expect(record(q.world.state,0).field08).toBe(17);expect(record(q.world.state,5).field08).toBe(3);
   expect(s.chnaParty?.slots[0].hp).toBe(1);
 });
 it('requires 47 before 25, prohibits duplicate 47 and never commits a partially restored defeat',()=>{
   for(const loss of [[0x25,0x4040],[0x47,0x47,0x25,0x4040],[0x47,0x4040]]){
     const {vm,s}=combatFixture([0x1f,77,1,0x4040],true,loss);
     vm.run();const b=vm.beginBattle(combatResources({defeat:true}));b.advance();b.enemy();b.complete();
     const e=vm.resumeBattle();expect(e.kind).toBe(loss.length===2&&loss[0]===0x47?'end':'stopped');
     expect(()=>vm.finish()).toThrow();expect(s.globals.flags).toEqual([]);expect(record(s,5).field08).toBe(0);
   }
 });
 it('allocates a slow effect separately from the target, consumes the stock once and restores the original rate on expiry',()=>{
   const {vm}=combatFixture([0x1f,77,1,0x46,0x48,0x4040],false,undefined,false,true);
   vm.run();const b=vm.beginBattle(combatResources({status:'slow'}));b.advance();
   const before=b.snapshot;expect(before.enemies[0].gaugeRate).toBe(8);
   const action=b.item(253,'E0');expect(action.result.kind).toBe('noop');
   expect(action.result.status?.kind).toBe('slow');b.complete();
   let s=b.snapshot;expect(s.enemies[0].gaugeRate).toBe(4);expect(s.enemies[0].hp).toBe(100);
   expect(s.inventory).toEqual([]);expect(s.statusEffects?.[0].remaining).toBe(200);expect(s.enemies[0].statusBits).toBe(0x800);
   // The original serial host advances idle update counters only
   // until a ready actor. Use ordinary low-attack actions to service
   // those boundaries, not a manual write to the effect duration.
   for(let n=0;n<30&&b.snapshot.statusEffects?.length&&!b.snapshot.outcome;n++){
     b.advance(10000);s=b.snapshot;
     if(s.outcome||!s.statusEffects?.length)break;
     if(s.ready.party){
       b.attack('E0');b.complete();
     }else if(s.ready.enemy){b.enemy();b.complete();}
     else throw new Error('No original ready actor');
   }
   expect(b.snapshot.statusEffects?.length).toBe(0);
   expect(b.snapshot.enemies[0].gaugeRate).toBe(8);expect(b.snapshot.enemies[0].statusBits).toBe(0);
   expect(b.snapshot.enemies[0].hp).toBe(100);
   expect(b.snapshot.statusEvents?.map(e=>e.kind)).toEqual(['allocated','expired']);
 });
 it('decodes noncombat 1C/56 in a separate battle frame, discards it unless original mask 2 is set',()=>{
   for(const flag of [0,1,2,3]){
     const {vm,s}=combatFixture([0x1f,77,1,0x1c,8,2,0x56,8,0x46,0x48,0x4040],false,undefined,false,false,flag);
     vm.run();const b=vm.beginBattle(combatResources());b.advance();b.attack('E0');b.complete();
     expect(vm.resumeBattle().kind).toBe('end');
     const events=vm.events.filter(e=>e.kind==='battle-presentation');
     expect(events.length).toBe(2);
     const frames=events.map(e=>e.kind==='battle-presentation'?e.mapFrame:undefined);
     expect(frames.map(f=>f?.actor.cursor?.steps)).toEqual([1,2]);
     expect(frames.map(f=>f?.advances)).toEqual([0,1]);
     expect(frames[1]?.actor.pose?.frameIndex).toBe(1);
     expect(record(s,6).field16).toBe(1);expect(s.actors[6].cursor).toBe(undefined);
     const q=vm.finish();expect(q.world.kind).toBe('advanced');
     expect(record(q.world.state,6).field16).toBe(flag&2?2:1);
     expect(record(q.world.state,6).field10).toBe(flag&2?4:6);
     expect(q.world.state.actors[6].cursor?.steps).toBe(flag&2?2:undefined);
     expect(record(q.world.state,6).field09).toBe(flag);
     expect(record(s,6).field16).toBe(1);
     expect(vm.events.filter(e=>e.kind==='battle-map-restore')).toEqual([
       {kind:'battle-map-restore',slot:6,id:8,animation:2,preserved:!!(flag&2)}]);
   }
 });
 it('shares a single owned autonomous MAPW/GF actor through result CHNA, preserving the real path and delay',()=>{
   const {vm,s}=combatFixture([0x1f,77,1,0x56,8,0x1c,8,2,0x46,0x56,8,0x48,0x4040],
     false,undefined,false,false,3,1,[3,pos(9,9),0,7,1],255);
   vm.run();const b=vm.beginBattle(combatResources());b.advance();
   const prior=b.mapActorOverlays()[0];
   expect(prior.actor.pathSlot).toBe(0);expect(prior.record.field20).toBe(6);
   expect(prior.actor.battleMapPhase2).toBe(true);
   b.attack('E0');b.complete();expect(vm.resumeBattle().kind).toBe('end');
   const events=vm.events.filter(e=>e.kind==='battle-presentation');
   const frames=events.map(e=>e.kind==='battle-presentation'?e.mapFrame!:undefined);
   expect(frames.length).toBe(3);
   expect(frames[0]?.actor.cursor?.steps).toBe(prior.actor.cursor!.steps+1);
   expect(frames.map(f=>f?.record.field16)).toEqual([1,2,2]);
   expect(frames.map(f=>f?.actor.cursor?.steps).slice(1)).toEqual([1,2]);
   for(const f of frames){
     expect(f?.position).toBe(prior.position);expect(f?.record.field10).toBe(prior.record.field10);
     expect(f?.actor.path).toEqual(prior.actor.path);expect(f?.record.field20).toBe(6);
     expect(f?.actor.remainingDelay).toBe(prior.actor.remainingDelay);
   }
   expect(frames[0]?.actor.battleMapPhase2).toBe(true);expect(frames[1]?.actor.battleMapPhase2).toBe(undefined);
   expect(b.mapPresentationRestores()).toEqual([]);
   const q=vm.finish();expect(q.world.kind).toBe('advanced');
   expect(record(q.world.state,6).field16).toBe(2);expect(record(q.world.state,6).field20).toBe(8);
   expect(q.world.state.actors[6].cursor).toEqual(frames[2]?.actor.cursor);
   expect(q.world.state.actors[6].path).toBe(undefined);
   expect(vm.events.filter(e=>e.kind==='battle-map-restore')).toEqual([{kind:'battle-map-restore',slot:6,id:8,animation:2,preserved:true}]);
   expect(record(s,6).field16).toBe(1);expect(s.actors[6].cursor).toBe(undefined);
 });
 it('keeps explicit interlude noncombat paths in the battle-owned pool and rejects combat or autonomous slots',()=>{
    const {rt,s}=setup([1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052});
    const r=s.world.editHeader(132).records[6];r.field09=0;r.field12=0;r.field08=3;
    const base=rt.beginBattleMapActors(s,[4,5],4,true)!;
    const cmd=(d:typeof base,op:number,args:number[])=>rt.battleInterludeMapCommand(d,[4,5],op,args).draft;
    let d=cmd(base,0x15,[0x8000,0xffff,8,pos(7,7),0]);
    const wide=cmd(d,0x15,[0x8000,0x8008,8,0x0305]);
    expect(battleMapLiveType(wide,6)).toBe(0x0305);
    expect(record(wide.state,6).field08).toBe(3);
    expect(battleMapLiveType(d,6)).toBe(3);
    const swept=rt.battleMapSweep(wide,5052).draft;
    expect(battleMapLiveType(swept,6)).toBe(0x0305);
    d=cmd(wide,0x15,[0x8000,0x8008,8,5]);d=cmd(d,0x1c,[8,1]);
    expect(battleMapLiveType(d,6)).toBe(5);expect(record(d.state,6).field08).toBe(3);
    d=cmd(d,0x52,[8,pos(9,7),0]);
    expect(d.state.actors[6].pathSlot).toBe(0);expect(rt.battleInterludeMapPathReached(d,[4,5],8)).toBe(false);
    d=cmd(d,0x53,[8]);
    for(let i=0;i<10&&!rt.battleInterludeMapPathReached(d,[4,5],8);i++)d=cmd(d,0x53,[8]);
    expect(rt.battleInterludeMapPathReached(d,[4,5],8)).toBe(true);
    expect(offset(d.state,6)).toBe(pos(9,7));expect(d.ticks).toBe(0);
    expect(offset(base.state,6)).toBe(pos(7,7));expect(record(base.state,6).field08).toBe(3);
    expect(()=>cmd(d,0x1c,[7,1])).toThrow();
    expect(()=>rt.battleInterludeMapPathReached(d,[4,5],7)).toThrow();
    expect(()=>cmd(d,0x15,[0x8000,0x8008,999,3])).toThrow();
    expect(()=>cmd(d,0x52,[8,65535,0])).toThrow();
    expect(record(d.state,5)).toEqual(record(base.state,5));expect(record(s,6).field08).toBe(3);
  });
   it('keeps preserved result actors in their existing map bank through CHNA path and wide type writes',()=>{
    const {rt,s}=setup([3,pos(9,9),0,7,1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052});
    const r=s.world.editHeader(132).records[6];r.field09=3;r.field12=1;r.field08=16;
    const base=rt.battleMapSweep(rt.beginBattleMapActors(s,[4,5],4)!,5052).draft;
    const before=rt.battleMapOverlays(base);
    expect(before[0].actor.pathSlot).toBe(0);
    const cmd=(d:typeof base,op:number,args:number[])=>rt.battleInterludeMapCommand(d,[4,5],op,args,6).draft;
    expect(()=>rt.battleInterludeMapCommand(base,[4,5],0x52,[8,pos(9,7),0])).toThrow();
    expect(()=>rt.battleInterludeMapCommand(base,[4,5],0x52,[8,pos(9,7),0],5)).toThrow();
    expect(()=>rt.battleInterludeMapCommand(base,[4,5,6],0x52,[8,pos(9,7),0],6)).toThrow();
    let d=cmd(base,0x52,[8,pos(9,7),0]);
    expect(record(d.state,6).field12).toBe(0);
    expect(d.slots).toEqual([6]);expect(d.ticks).toBe(base.ticks);
    for(let i=0;i<10&&!rt.battleInterludeMapPathReached(d,[4,5],8,6);i++)d=cmd(d,0x53,[8]);
    expect(rt.battleInterludeMapPathReached(d,[4,5],8,6)).toBe(true);
    expect(offset(d.state,6)).toBe(pos(9,7));
    d=cmd(d,0x15,[0x8000,0x8008,8,0x0303]);
    expect(battleMapLiveType(d,6)).toBe(0x0303);
    expect(record(d.state,6).field08).toBe(16);
    expect(rt.battleMapOverlays(d)[0].record.field08).toBe(3);
    expect(rt.battleMapOverlays(d)[0].position).toBe(pos(9,7));
    expect(rt.battleMapOverlays(base)).toEqual(before);
    expect(record(s,6).field08).toBe(16);
    expect(record(s,6).field12).toBe(1);
  });
it('stages 5C GF and MAPW together, synchronizes live registers and rejects inconsistent banks',()=>{
   const {vm}=combatFixture([0x1f,77,1,0x46,0x48,0x4040],false,undefined,false,false,3,1,[14,99,1,22,0,12,1]);
   vm.run();const resources={...combatResources(),partyBattleAnimations:new Map([[1,1]])};
   const battle=vm.beginBattle(resources);battle.enableNativeFrames();
   const state=vm.worldDraft,snap=battle.snapshot,enc=resources.catalog.encounter(77);
   // The fixture has a 10x10 grid; this is an explicit diagnostic origin,
   // not the field camera or a production menu cadence.
   const rt=(setup([14,99,1,22,0,12,1])).rt;
   const base=rt.beginBattleMapActors(state,[4,5],enc.enemyDirection,true)!;
   const g=rt.battleActionContext(base.state,enc,resources.partyBattleAnimations,{x:0,y:0});
   const draft={...base,state:{...base.state,viewportX:0,chnaCamera:{x:0,y:0,targetX:0,targetY:0,frame:0}}};
   const bank=originalCombatSlots(state.world.entry(state.entryId).entities.records,[...snap.party,...snap.enemies],[]);
   for(const r of bank)if(r.owner==='map')r.entryFlags=state.world.entry(state.entryId).entities.records[r.slot].field09;
   const actors=battle.nativeFrameSnapshot!.actors.map(a=>({...a,flags:(a.flags|0x04000000)>>>0}));
   const combat={actors,liveSlots:bank,currentSlot:2,dispatchSlot:actors.find(a=>a.slot<5)!.slot,targetSlot:0x4e4f4154,
     partyDirection:6,enemyDirection:4,partyAnchor:pos(3,4),enemyAnchor:pos(1,1),
     screenOrigin:{x:0,y:0},pathPool:structuredClone(draft.state.pathPool??{})};
   const script=createScriptState();script.flags=[5];
   const before=structuredClone(combat),random=rt.scriptRandom(state)!;
   const q=stageOriginalInterludeFrame(g.runtime,rt,combat,draft,script,{stream:random.stream,cursor:snap.rngCursor});
   expect(q.resume.flags).toEqual([5,99]);expect(q.combat.frameUpdates).toBe(1);expect(q.draft.ticks).toBe(1);
   expect(q.combat.actors.find(a=>a.slot===combat.dispatchSlot)).toEqual(combat.actors.find(a=>a.slot===combat.dispatchSlot));
   expect(combat).toEqual(before);expect(draft.ticks).toBe(0);expect(script.flags).toEqual([5]);
   expect(()=>stageOriginalInterludeFrame(g.runtime,rt,{...combat,liveSlots:bank.slice(0,-1)},draft,script,random)).toThrow();
   expect(()=>stageOriginalInterludeFrame(g.runtime,rt,{...combat,dispatchSlot:undefined},draft,script,random)).toThrow();
   expect(()=>stageOriginalInterludeFrame(g.runtime,rt,combat,{...draft,state:{...draft.state,viewportX:8}},script,random)).toThrow();
   const effects:BattleStatusEffect<string>[]=[0,1].map(poolSlot=>({
     poolSlot,target:snap.party.find(a=>a.active)!.key,kind:'slow',remaining:3,interval:7,elapsed:2,
     power:0,actionParameter:0,native:{...seedNativeEffect(pos(3,4)),
       phaseWord:(5<<16)|0x201,flags:0x84080004}
   }));
   const records=state.world.entry(state.entryId).entities.records;
   const effectBank=originalCombatSlots(records,[...snap.party,...snap.enemies],effects);
   for(const r of effectBank)if(r.owner==='map')r.entryFlags=records[r.slot].field09;
   for(const e of effects)effectBank[records.length+e.poolSlot].entryFlags=e.native!.flags;
   const live={...combat,liveSlots:effectBank,dispatchSlot:records.length,interludeEffects:effects};
   const prior=structuredClone(live);
   const passive=stageOriginalInterludeFrame(g.runtime,rt,live,draft,script,{stream:random.stream,cursor:snap.rngCursor});
   expect(passive.combat.interludeEffects![0]).toEqual(effects[0]);
   expect(passive.combat.interludeEffects![1]).toEqual({...effects[1],native:{...effects[1].native!,phaseWord:(5<<16)|0x101}});
   expect(live).toEqual(prior);
   expect(()=>stageOriginalInterludeFrame(g.runtime,rt,{...live,interludeEffects:effects.slice(0,1)},draft,script,random)).toThrow();
   expect(()=>stageOriginalInterludeFrame(g.runtime,rt,{...live,interludeEffects:effects.map(e=>({...e,native:{...e.native!,locked:true}}))},draft,script,random)).toThrow();
   const released=stageOriginalInterludeFrame(g.runtime,rt,{...combat,dispatchSlot:records.length},draft,script,random);
   expect(released.combat.frameUpdates).toBe(1);

 });
 it('updates an explicit CHNA live type through MAPW10 and MAPW11 without mutating the packed backing or earlier draft',()=>{
   const {rt,s}=setup([10,0x8006,0x0305,11,0x8000,0x8008,8,3,10,0,1]);
   const r=s.world.editHeader(132).records[6];r.field09=3;r.field12=1;r.field08=16;r.field11=0;
   const base=rt.beginBattleMapActors(s,[4,5],4)!;
   const seeded=rt.battleInterludeMapCommand(base,[4,5],0x15,[0x8000,0x8008,8,0x1234],6).draft;
   const q=rt.battleMapSweep(seeded,5052),next=rt.battleMapSweep(q.draft,5052),last=rt.battleMapSweep(next.draft,5052);
   expect([q.summary.opcodes,next.summary.opcodes,last.summary.opcodes]).toEqual([{'10':1},{'11':1},{'10':1}]);
   expect([q.draft,next.draft,last.draft].map(d=>battleMapLiveType(d,6))).toEqual([0x0305,3,0]);
   expect([q.draft,next.draft,last.draft].map(d=>rt.battleMapOverlays(d)[0].record.field08)).toEqual([5,3,0]);
   expect([q.draft,next.draft,last.draft].map(d=>record(d.state,6).field08)).toEqual([16,16,16]);
   expect([q,next,last].map(d=>d.summary.events.filter(e=>e.kind==='frame').length)).toEqual([1,1,1]);
   expect([q,next,last].map(d=>d.summary.rngAfter)).toEqual([5052,5052,5052]);
   expect([q.draft,next.draft,last.draft].map(d=>d.ticks)).toEqual([1,2,3]);
   expect(battleMapLiveType(seeded,6)).toBe(0x1234);expect(battleMapLiveType(base,6)).toBe(16);
   expect(record(seeded.state,6).field20).toBe(0);expect(record(s,6).field08).toBe(16);
 });
 it('accepts a full native type word from a MAPW11 write without any previous CHNA override',()=>{
   const {rt,s}=setup([11,0x8000,0x8008,8,65535,10,3,1]);
   const r=s.world.editHeader(132).records[6];r.field09=3;r.field12=1;r.field08=16;r.field11=0;
   const base=rt.beginBattleMapActors(s,[4,5],4)!;
   const q=rt.battleMapSweep(base,5052),next=rt.battleMapSweep(q.draft,5052);
   expect(battleMapLiveType(q.draft,6)).toBe(65535);expect(rt.battleMapOverlays(q.draft)[0].record.field08).toBe(255);
   expect(battleMapLiveType(next.draft,6)).toBe(3);expect(record(next.draft.state,6).field08).toBe(16);
   expect(base.liveTypes).toBe(undefined);expect(record(base.state,6).field20).toBe(0);
 });
 it('retains narrow legacy MAPW type projection, and rejects a later invalid target without publishing partial live writes',()=>{
   const {rt,s}=setup([10,0x8006,0x0503,10,0x8005,0x0700,1]);
   const r=s.world.editHeader(132).records[6];r.field09=3;r.field12=1;r.field08=0;r.field11=0;
   const base=rt.beginBattleMapActors(s,[4,5],4)!;
   const q=rt.battleMapSweep(base,5052).draft;
   expect(()=>rt.battleMapSweep(q,5052)).toThrow();expect(battleMapLiveType(q,6)).toBe(0x0503);
   expect(record(q.state,6).field20).toBe(6);expect(record(s,6).field20).toBe(0);
   const f=setup([10,3,1]);const rr=f.s.world.editHeader(132).records[6];rr.field09=3;rr.field12=1;rr.field11=0;
   const narrow=f.rt.battleMapSweep(f.rt.beginBattleMapActors(f.s,[4,5],4)!,5052).draft;
   expect(record(narrow.state,6).field08).toBe(3);expect(narrow.liveTypes).toBe(undefined);
 });
 it('discards an earlier physical-slot live type write when a later slot fails in the same composite sweep',()=>{
   const {rt,s}=setup([10,0x0305,10,0x8004,0x1234,1]);
   const sec=s.world.editHeader(132);for(const slot of [5,6]){const r=sec.records[slot];r.field09=3;r.field12=1;r.field11=0;}
   sec.records[6].field20=4;
   const base=rt.beginBattleMapActors(s,[4],4)!;
   const seeded=rt.battleInterludeMapCommand(base,[4],0x15,[0x8000,0x8008,7,0x0402],5).draft;
   const before=rt.battleMapOverlays(seeded);
   expect(()=>rt.battleMapSweep(seeded,5052)).toThrow();
   expect(battleMapLiveType(seeded,5)).toBe(0x0402);expect(seeded.ticks).toBe(0);
   expect(rt.battleMapOverlays(seeded)).toEqual(before);expect(record(seeded.state,5).field20).toBe(0);
   expect(record(s,5).field08).toBe(0);expect(record(s,6).field20).toBe(4);
 });
 it('projects exactly twenty mode-2 callbacks from existing countdowns without ordinary prepare or clock updates',()=>{
   const {rt,s}=setup([2,6,1],grid,undefined,{randomCursor:5052,viewportX:0});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field08=3;r.field11=2;
   s.actors[6].remainingDelay=1;s.actors[6].prepared=true;
   s.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:7};s.chnaSweepPhase=23;
   const frames=rt.projectPostRestoreUpdates(s);
   expect(frames.length).toBe(20);expect(frames.map(f=>f.summary.tick)).toEqual(Array.from({length:20},(_,i)=>i+1));
   expect(frames.slice(0,6).map(f=>[f.summary.dispatched,f.summary.delayed])).toEqual([[0,1],[1,0],[0,1],[0,1],[1,0],[0,0]]);
   expect(frames[1].summary.opcodes).toEqual({'2':1});expect(frames[4].summary.opcodes).toEqual({'1':1});
   expect(frames[19].state.chnaCamera?.frame).toBe(27);expect(frames[19].state.chnaSweepPhase).toBe(23);
   expect(frames[19].state.globals).toEqual(s.globals);expect(frames[19].state.randomCursor).toBe(5052);
   expect(frames[19].state.pendingScript).toEqual(s.pendingScript);expect(record(s,6).field20).toBe(0);
   expect(s.actors[6].remainingDelay).toBe(1);expect(s.chnaCamera.frame).toBe(7);
   expect(record(frames[1].state,6).field20).toBe(4);expect(record(frames[19].state,6).field12).toBe(0);
   expect(record(frames[19].state,5)).toEqual(record(s,5));
 });
 it('projects GF F9/F8 field requests in order without publishing the source or playing audio',()=>{
   const {rt,s}=setup([27,2,1],grid,undefined,{randomCursor:5052,viewportX:0},undefined,catalog(),animation(false,false,true));
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
   s.actors[6].prepared=true;s.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};
   const before=s.world.exportEdits(),frames=rt.projectPostRestoreUpdates(s);
   const sounds=frames.flatMap(f=>f.summary.events.filter(e=>e.kind==='sound'));
   expect(sounds).toEqual([{kind:'sound',slot:6,sound:{kind:'play',id:7,parameter:2}},
     {kind:'sound',slot:6,sound:{kind:'stop',id:7}}]);
   expect(sounds.map(originalAudioCue)).toEqual([{kind:'sample-play',id:7,loops:2},{kind:'sample-release',id:7}]);
   expect(s.world.exportEdits()).toEqual(before);expect(s.actors[6].cursor).toBe(undefined);
   expect(rt.projectPostRestoreUpdates(s).map(f=>f.summary)).toEqual(frames.map(f=>f.summary));
 });
 it('publishes ordered post-restore GF sounds exactly once after all sweeps pass, and rejects late unsupported or malformed events atomically',()=>{
   const {vm,rt}=combatFixture([0x1f,77,1,0x46,0x48,0x4040],false,undefined,false,false,3,1,[3,pos(9,9),0,7,1],255,true);
   vm.run();const b=vm.beginBattle(combatResources());b.advance();b.attack('E0');b.complete();
   expect(vm.resumeBattle(false,false,true,true).kind).toBe('wait');
   const owner=vm.advance();expect(owner.kind==='wait'&&owner.resultMapRestored).toBe(true);
   const events=vm.events,trace=vm.trace,script=vm.scriptDraft,source=vm.worldDraft;
   const project=rt.projectPostRestoreUpdates.bind(rt);
   const play={kind:'sound' as const,slot:6,sound:{kind:'play' as const,id:7,parameter:2}};
   const stop={kind:'sound' as const,slot:6,sound:{kind:'stop' as const,id:7}};
   for(const invalid of [{kind:'presentation-request' as const,opcode:0x48,words:[],service:'sample-play' as const},
     {...play,sound:{...play.sound,parameter:65536}}, {...stop,slot:999}]){
     rt.projectPostRestoreUpdates=st=>{const f=project(st);f[0].summary.events.push(play);f[19].summary.events.push(invalid);return f;};
     expect(()=>vm.applyPostRestoreUpdates()).toThrow('tick 20');
     expect(vm.events).toEqual(events);expect(vm.trace).toEqual(trace);expect(vm.scriptDraft).toEqual(script);expect(vm.event).toBe(owner);
     expect(vm.worldDraft.actors).toEqual(source.actors);expect(vm.worldDraft.chnaCamera).toEqual(source.chnaCamera);
     expect(vm.presentationEventsSince(events.length).events).toEqual([]);
   }
   rt.projectPostRestoreUpdates=st=>{const f=project(st);f[1].summary.events.push(play);f[6].summary.events.push(play,stop);return f;};
   vm.projectPostRestoreUpdates();expect(vm.events).toEqual(events);
   vm.applyPostRestoreUpdates();const q=vm.presentationEventsSince(events.length);
   expect(q.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(20);
   expect(q.events.flatMap(e=>originalAudioCue(e)??[])).toEqual([{kind:'sample-play',id:7,loops:2},{kind:'sample-play',id:7,loops:2},{kind:'sample-release',id:7}]);
   expect(vm.presentationEventsSince(q.next).events).toEqual([]);expect(vm.event).toBe(owner);expect(vm.scriptDraft).toEqual(script);expect(vm.trace).toEqual(trace);
   expect(()=>vm.applyPostRestoreUpdates()).toThrow('No fresh');expect(vm.presentationEventsSince(q.next).events).toEqual([]);
   expect(vm.advance().kind).toBe('end');expect(vm.finish().world.kind).toBe('advanced');
   expect(vm.presentationEventsSince(q.next).events.flatMap(e=>originalAudioCue(e)??[])).toEqual([]);
 });
 // Exercise the real host acknowledgment and script commit, using only
 // the same synthetic combat seed as the existing core tests.
 function hostAtRestoredWait(presentReward:boolean,active=true){
   const f=combatFixture([0x1f,77,1,0x46,0x48,0x4040],false,undefined,false,false,active?3:0,active?1:0,[3,pos(9,9),0,7,1],255,true);
   f.vm.run();const b=f.vm.beginBattle(combatResources());b.advance();b.attack('E0');b.complete();
   const resources={runtime:f.rt,seedRoom:()=>({world:f.s,script:f.initial})} as unknown as OriginalGameResources;
   const host=new OriginalGameSession(resources,'diagnostic',4,true);
   Object.assign(host,{chna:f.vm,combat:b,phaseValue:'script',chnaAudioCursor:f.vm.events.length});
   host.resumeBattle(false,false,presentReward,true);
   if(presentReward)host.advance();
   expect(host.event).toEqual({kind:'wait',ticks:0,inputInterruptible:true,resultMapRestored:true});
   expect(host.committedScript.money).toBe(f.initial.money);host.drainAudio();
   return {...f,host};
 }
 it('commits twenty validated updates exactly once through normal host confirmation, with or without reward art',()=>{
   for(const present of [true,false]){
     const {vm,host,rt}=hostAtRestoredWait(present),before=host.displayWorld,script=host.displayScript;
     const project=rt.projectPostRestoreUpdates.bind(rt);let attempts=0;
     rt.projectPostRestoreUpdates=state=>{attempts++;const frames=project(state);
       frames[1].summary.events.push({kind:'sound',slot:6,sound:{kind:'play',id:7,parameter:2}});return frames;};
     const expected=project(before).at(-1)!.state;
     host.advance();expect(host.phase).toBe('field');expect(host.reason).toBe(undefined);
     expect(host.postRestoreUpdateResult).toEqual({kind:'applied',scene:4,encounter:77});
     expect(host.committedWorld.actors).toEqual(expected.actors);
     expect(host.committedWorld.chnaCamera).toEqual(expected.chnaCamera);
     expect(host.committedScript.money).toBe(script.money);expect(host.completedScripts.length).toBe(1);
     expect(host.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(20);
     expect(host.drainAudio()).toEqual([{kind:'sample-play',id:7,loops:2}]);expect(host.drainAudio()).toEqual([]);
     expect(attempts).toBe(1);expect(()=>host.advance()).toThrow('No active');expect(attempts).toBe(1);
     expect(vm.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(20);
   }
 });
 it('continues from the unchanged restoration if a late unsupported effect rejects the transaction',()=>{
   const {host,rt}=hostAtRestoredWait(false),before=host.displayWorld,script=host.displayScript;
   const project=rt.projectPostRestoreUpdates.bind(rt);let attempts=0;
   rt.projectPostRestoreUpdates=state=>{attempts++;const frames=project(state);
     frames[0].summary.events.push({kind:'sound',slot:6,sound:{kind:'play',id:7,parameter:2}});
     frames[19].summary.events.push({kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'});return frames;};
   host.advance();expect(host.phase).toBe('field');expect(host.reason).toBe(undefined);
   expect(host.postRestoreUpdateResult?.kind).toBe('fallback');expect(host.postRestoreUpdateResult?.reason?.includes('tick 20')).toBe(true);
   expect(host.committedWorld.actors).toEqual(before.actors);expect(host.committedWorld.chnaCamera).toEqual(before.chnaCamera);
   expect(host.committedScript.money).toBe(script.money);expect(host.completedScripts.length).toBe(1);
   expect(host.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(0);expect(host.drainAudio()).toEqual([]);expect(attempts).toBe(1);
 });
 it('updates the restored camera even when there are no preview-eligible actors, without repeating a pre-applied transaction',()=>{
   const {host,vm,rt}=hostAtRestoredWait(false,false),before=host.displayWorld;
   expect(host.postRestoreUpdatesAvailable).toBe(false);
   const project=rt.projectPostRestoreUpdates.bind(rt);let attempts=0;
   rt.projectPostRestoreUpdates=state=>{attempts++;return project(state);};
   vm.applyPostRestoreUpdates();expect(attempts).toBe(1);expect(host.displayWorld.chnaCamera!.frame).toBe(before.chnaCamera!.frame+20);
   host.advance();expect(host.phase).toBe('field');expect(attempts).toBe(1);
   expect(host.committedWorld.chnaCamera!.frame).toBe(before.chnaCamera!.frame+20);
   expect(host.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(20);
 });
 // The true-resource verifier exercises actual 34587 candidate capture.
 // These controlled fixtures isolate the suspended-wait ownership and
 // publication guards without requiring a particular real battle layout.
 function seedDiagnosticCandidate(vm:ChnaWorldSession,rt:MapwWorldRuntime,audioRequests=0){
   const baseline=Object.getOwnPropertyDescriptor(vm,'staged')!.value as MapwWorldState;
   const state=rt.seedChna(baseline,undefined,undefined);
   state.globals.flags.push(42);state.globals.variables[0]=17;
   state.randomCursor=(baseline.randomCursor!+4)%8192;
   Object.assign(vm,{returnRestoreCandidate:{baseline,state,audioRequests:audioRequests===0?[]:audioRequests,sweeps:81,returnSlots:[5],mapwSlots:[6]}});
   return {baseline,state};
 }
 it('selects the private return candidate only on explicit continuation, carrying its shared register chain',()=>{
   const {vm,rt,host}=hostAtRestoredWait(false,false),owner=vm.event,before=vm.scriptDraft;
   const {state}=seedDiagnosticCandidate(vm,rt),expected=rt.projectPostRestoreUpdates(state);
   const projection=vm.projectReturnRestoreContinuation();projection[19].state.globals.variables[0]=99;
   expect(vm.scriptDraft).toEqual(before);
   const receipt=vm.applyReturnRestoreContinuation()!;
   expect(receipt.map(f=>f.summary)).toEqual(expected.map(f=>f.summary));
   expect(vm.event).toBe(owner);expect(vm.scriptDraft.flags).toEqual([42]);expect(vm.scriptDraft.variables[0]).toBe(17);
   expect(vm.worldDraft.randomCursor).toBe(state.randomCursor);expect(vm.scriptDraft.money).toBe(before.money);
   receipt[19].state.globals.flags.push(43);expect(vm.scriptDraft.flags).toEqual([42]);
   expect(()=>vm.applyReturnRestoreContinuation()).toThrow('No fresh');expect(()=>vm.applyPostRestoreUpdates()).toThrow('No fresh');
   host.advance();expect(host.phase).toBe('field');expect(host.committedWorld.randomCursor).toBe(state.randomCursor);
   expect(host.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(20);
 });
 it('rejects missing, stale and audio-bearing candidates without losing the ordinary confirmation path',()=>{
   for(const variant of ['missing','stale','audio']){
     const {vm,rt,host}=hostAtRestoredWait(false,false),owner=vm.event,before=vm.scriptDraft;
     if(variant!=='missing'){
       const {baseline}=seedDiagnosticCandidate(vm,rt,variant==='audio'?1:0);
       if(variant==='stale')Object.assign(vm,{staged:rt.seedChna(baseline,undefined,undefined)});
     }
     expect(()=>vm.projectReturnRestoreContinuation()).toThrow(variant==='audio'?'audio owner':'No fresh');
     expect(()=>vm.applyReturnRestoreContinuation()).toThrow(variant==='audio'?'audio owner':'No fresh');
     expect(vm.event).toBe(owner);expect(vm.scriptDraft).toEqual(before);
     host.advance();expect(host.phase).toBe('field');expect(host.committedScript.flags).toEqual(before.flags);
     expect(host.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(20);
   }
 });
 it('retries the legacy base on ordinary host confirmation if the candidate rejects, without leaking an event prefix',()=>{
   const {vm,rt,host}=hostAtRestoredWait(false,false),before=vm.scriptDraft,history=vm.events,owner=vm.event;
   const {baseline}=seedDiagnosticCandidate(vm,rt),project=rt.projectPostRestoreUpdates.bind(rt);
   rt.projectPostRestoreUpdates=st=>{const frames=project(st);frames[19].summary.events.push({kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'});return frames;};
   expect(()=>vm.applyReturnRestoreContinuation()).toThrow('tick 20');
   expect(vm.events).toEqual(history);expect(vm.event).toBe(owner);expect(vm.scriptDraft).toEqual(before);
   rt.projectPostRestoreUpdates=st=>{const frames=project(st);if(st.randomCursor!==baseline.randomCursor)frames[19].summary.events.push({kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'});return frames;};
   host.advance();expect(host.phase).toBe('field');expect(host.committedScript.flags).toEqual(before.flags);
   expect(host.postRestoreUpdateResult?.returnCandidate).toBe('fallback');
   expect(host.committedWorld.randomCursor).toBe(baseline.randomCursor);expect(host.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(20);
 });
 it('automatically selects an owned return candidate and publishes its ordered audio prefix once',()=>{
   const {vm,rt,host}=hostAtRestoredWait(false,false),{state}=seedDiagnosticCandidate(vm,rt);
   const c=Object.getOwnPropertyDescriptor(vm,'returnRestoreCandidate')!.value;
   c.audioRequests=[{sweep:2,owner:'return-gf',slot:5,sound:{kind:'play',id:140,parameter:1}},
     {sweep:7,owner:'mapw',slot:6,sound:{kind:'stop',id:140}}];
   const project=rt.projectPostRestoreUpdates.bind(rt);
   rt.projectPostRestoreUpdates=st=>{const f=project(st);f[0].summary.events.push({kind:'sound',slot:6,sound:{kind:'play',id:138,parameter:1}});return f;};
   vm.projectReturnRestoreContinuation();expect(host.drainAudio()).toEqual([]);
   host.advance();expect(host.phase).toBe('field');expect(host.postRestoreUpdateResult?.returnCandidate).toBe('applied');
   expect(host.committedWorld.randomCursor).toBe(state.randomCursor);expect(host.committedScript.flags).toEqual([42]);
   expect(host.drainAudio()).toEqual([{kind:'sample-play',id:140,loops:1},{kind:'sample-release',id:140},{kind:'sample-play',id:138,loops:1}]);
   expect(host.drainAudio()).toEqual([]);
 });
 it('rejects malformed return audio order and retries legacy without publishing the prefix',()=>{
   const {vm,rt,host}=hostAtRestoredWait(false,false);seedDiagnosticCandidate(vm,rt);
   const c=Object.getOwnPropertyDescriptor(vm,'returnRestoreCandidate')!.value;
   c.audioRequests=[{sweep:2,owner:'mapw',slot:6,sound:{kind:'play',id:140,parameter:1}},
     {sweep:2,owner:'return-gf',slot:5,sound:{kind:'stop',id:140}}];
   expect(()=>vm.applyReturnRestoreContinuation()).toThrow('audio owner');
   host.advance();expect(host.phase).toBe('field');expect(host.postRestoreUpdateResult?.returnCandidate).toBe('fallback');
   expect(host.drainAudio()).toEqual([]);expect(host.committedScript.flags).toEqual([]);
 });
 it('captures only the actual published frames without exposing staged state or history to a caller',()=>{
   const {vm,host,rt}=hostAtRestoredWait(false),owner=host.event,project=rt.projectPostRestoreUpdates.bind(rt);let attempts=0;
   rt.projectPostRestoreUpdates=state=>{attempts++;const frames=project(state);frames[1].summary.events.push({kind:'sound',slot:6,sound:{kind:'play',id:7,parameter:2}});return frames;};
   const receipt=vm.applyPostRestoreUpdates(true)!;expect(receipt.length).toBe(20);expect(attempts).toBe(1);
   const camera=host.displayWorld.chnaCamera,actors=host.displayWorld.actors,events=vm.events;
   receipt[19].state.chnaCamera!.frame=999;receipt[19].state.actors[6].remainingDelay=999;receipt[1].summary.events.length=0;
   expect(host.displayWorld.chnaCamera).toEqual(camera);expect(host.displayWorld.actors).toEqual(actors);expect(vm.events).toEqual(events);
   expect(host.event).toBe(owner);expect(()=>vm.applyPostRestoreUpdates(true)).toThrow('No fresh');host.advance();expect(attempts).toBe(1);
   expect(host.drainAudio()).toEqual([{kind:'sample-play',id:7,loops:2}]);expect(host.phase).toBe('field');
 });
 it('uses one ordinary continuation if committed raster preparation fails or the transaction itself is rejected',()=>{
   for(const fault of [false,true]){
     const {host,rt}=hostAtRestoredWait(false),project=rt.projectPostRestoreUpdates.bind(rt);let attempts=0;
     rt.projectPostRestoreUpdates=state=>{attempts++;const f=project(state);f[1].summary.events.push({kind:'sound',slot:6,sound:{kind:'play',id:7,parameter:2}});
       if(fault)f[19].summary.events.push({kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'});return f;};
     // Synthetic resources have no full raster; actual resource success is tested separately.
     const result=host.beginPostRestorePlayback();expect(result.kind).toBe('continued');expect(host.phase).toBe('field');expect(attempts).toBe(1);
     expect(host.postRestoreUpdateResult?.kind).toBe(fault?'fallback':'applied');expect(host.completedScripts.length).toBe(1);
     expect(host.drainAudio()).toEqual(fault?[]:[{kind:'sample-play',id:7,loops:2}]);expect(host.drainAudio()).toEqual([]);
   }
 });
 it('intentionally skips committed visuals without requiring a raster, preserving prior cues and new ordered releases',()=>{
   for(const includeReturn of [false,true]){
     const {vm,rt,host}=hostAtRestoredWait(false,false),{state}=seedDiagnosticCandidate(vm,rt);
     const c=Object.getOwnPropertyDescriptor(vm,'returnRestoreCandidate')!.value;
     c.audioRequests=[{sweep:2,owner:'return-gf',slot:5,sound:{kind:'play',id:140,parameter:1}},
       {sweep:7,owner:'mapw',slot:6,sound:{kind:'stop',id:140}}];
     const project=rt.projectPostRestoreUpdates.bind(rt);let attempts=0;
     rt.projectPostRestoreUpdates=st=>{attempts++;const f=project(st);
       f[1].summary.events.push({kind:'sound',slot:6,sound:{kind:'play',id:138,parameter:1}});
       f[19].summary.events.push({kind:'sound',slot:6,sound:{kind:'stop',id:138}});return f;};
     Object.assign(host,{audioQueue:[{kind:'sample-play',id:12,loops:1}]});
     // No visual bank or raster resources; skip must never capture them.
     vm.captureReturnPlayback=()=>{throw Error('Unexpected return capture');};
     expect(host.beginPostRestorePlayback('native','legacy',includeReturn,true)).toEqual({kind:'continued'});
     expect(host.phase).toBe('field');expect(attempts).toBe(1);expect(host.completedScripts.length).toBe(1);
     expect(host.committedWorld.randomCursor).toBe(state.randomCursor);expect(host.committedScript.flags).toEqual([42]);
     expect(host.postRestoreUpdateResult?.returnCandidate).toBe('applied');
     expect(host.drainAudio()).toEqual([{kind:'sample-play',id:12,loops:1},{kind:'sample-release',id:140},{kind:'sample-release',id:138}]);
     expect(host.drainAudio()).toEqual([]);expect(()=>host.beginPostRestorePlayback('native','legacy',includeReturn,true)).toThrow('No fresh');
   }
 });
 it('intentional skip uses only committed fallback releases and publishes nothing from rejected transactions',()=>{
   for(const rejectFallback of [false,true]){
     const {vm,rt,host}=hostAtRestoredWait(false,false),{baseline}=seedDiagnosticCandidate(vm,rt);
     const c=Object.getOwnPropertyDescriptor(vm,'returnRestoreCandidate')!.value;
     c.audioRequests=[{sweep:2,owner:'return-gf',slot:5,sound:{kind:'stop',id:140}}];
     const project=rt.projectPostRestoreUpdates.bind(rt);let attempts=0;
     rt.projectPostRestoreUpdates=st=>{attempts++;const f=project(st);
       f[1].summary.events.push({kind:'sound',slot:6,sound:{kind:'play',id:138,parameter:1}});
       f[6].summary.events.push({kind:'sound',slot:6,sound:{kind:'stop',id:138}});
       if(rejectFallback||st.randomCursor!==baseline.randomCursor)f[19].summary.events.push({kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'});return f;};
     expect(host.beginPostRestorePlayback('native','legacy',true,true)).toEqual({kind:'continued'});
     expect(host.phase).toBe('field');expect(attempts).toBe(2);expect(host.completedScripts.length).toBe(1);
     expect(host.postRestoreUpdateResult?.returnCandidate).toBe('fallback');
     expect(host.postRestoreUpdateResult?.kind).toBe(rejectFallback?'fallback':'applied');
     expect(host.committedWorld.randomCursor).toBe(baseline.randomCursor);
     expect(host.events.filter(e=>e.kind==='post-restore-map-sweep').length).toBe(rejectFallback?0:20);
     expect(host.drainAudio()).toEqual(rejectFallback?[]:[{kind:'sample-release',id:138}]);expect(host.drainAudio()).toEqual([]);
   }
 });
 it('keeps flag, variable and RNG effects inside the post-restore frame chain, not the suspended script',()=>{
   const {rt,s}=setup([14,42,1,22,0,17,16,1],grid,undefined,{randomCursor:5052,viewportX:0});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
   s.actors[6].prepared=true;s.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};
   const before=s.world.exportEdits(),q=rt.projectPostRestoreUpdates(s);
   expect(q[0].state.globals.flags).toEqual([42]);expect(q[0].state.globals.variables[0]).toBe(0);
   expect(q[1].state.globals.variables[0]).toBe(17);expect(q[2].summary.rngBefore).toBe(5052);expect(q[2].summary.rngAfter).toBe(5060);
   expect(q[2].summary.events.filter(e=>e.kind==='random').length).toBe(2);expect(q[19].state.randomCursor).toBe(5060);
   expect(q[19].state.globals.flags).toEqual([42]);expect(q[19].state.globals.variables[0]).toBe(17);
   expect(q[19].state.pendingScript).toEqual(s.pendingScript);expect(q[0].state.randomCursor).toBe(5052);
   expect(s.globals.flags).toEqual([]);expect(s.globals.variables[0]).toBe(0);expect(s.randomCursor).toBe(5052);expect(s.world.exportEdits()).toEqual(before);
   expect(rt.projectPostRestoreUpdates(s).map(f=>f.summary)).toEqual(q.map(f=>f.summary));
 });
 it('rejects late nested instructions even after local flag, variable and RNG effects',()=>{
   const {rt,s}=setup([14,42,1,22,0,17,16,17,42,1],grid,undefined,{randomCursor:5052,viewportX:0});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
   s.actors[6].prepared=true;s.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};const before=s.world.exportEdits();
   expect(()=>rt.projectPostRestoreUpdates(s)).toThrow('tick=4');
   expect(s.globals.flags).toEqual([]);expect(s.globals.variables[0]).toBe(0);expect(s.randomCursor).toBe(5052);
   expect(s.world.exportEdits()).toEqual(before);expect(s.actors[6].path).toBe(undefined);expect(s.pendingScript.reference).toBe(42);
 });
 it('post-restore callbacks use field collision rather than battle no-footprint movement',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[7*10+8]=0x80000000;
   const {rt,s}=setup([12,pos(9,7),0,1],g,undefined,{randomCursor:5052,viewportX:0});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
   s.actors[6].prepared=true;s.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};
   const frames=rt.projectPostRestoreUpdates(s);
   expect(frames[0].summary.events.some(e=>e.kind==='collision')).toBe(true);
   expect(offset(frames[19].state,6)).toBe(pos(7,7));expect(record(frames[19].state,6).field20).toBe(0);
   const battle=rt.battleMapSweep(rt.beginBattleMapActors(s,[4,5],4)!,5052);
   expect(offset(battle.draft.state,6)).toBe(pos(8,7));expect(offset(s,6)).toBe(pos(7,7));
 });
 it('rejects an unsupported late post-restore callback atomically and leaves source and prior state unchanged',()=>{
   const {rt,s}=setup([2,6,17,42,1],grid,undefined,{randomCursor:5052,viewportX:0});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
   s.actors[6].prepared=true;s.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};
   expect(()=>rt.projectPostRestoreUpdates(s)).toThrow('tick=2');
   expect(record(s,6).field10).toBe(0);expect(record(s,6).field20).toBe(0);expect(s.actors[6].cursor).toBe(undefined);
   expect(s.chnaCamera.frame).toBe(0);expect(s.pendingScript.reference).toBe(42);
   const unowned={...s,actors:structuredClone(s.actors)};unowned.actors[6].prepared=false;
   expect(()=>rt.projectPostRestoreUpdates(unowned)).toThrow('unowned live actor');
 });
 it('runs MAPW after a shared explicit GF reset without a second cursor or a changed movement PC',()=>{
   const {rt,s}=setup([12,pos(9,7),0,1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052});
   const r=s.world.editHeader(132).records[6];r.field09=3;r.field12=1;r.field11=0;
   let d=rt.beginBattleMapActors(s,[4,5],4)!;
   d=rt.battleMapSweep(d,5052).draft;
   expect(record(d.state,6).field10).toBe(6);
   const prior=rt.battleMapOverlays(d)[0],q=rt.battleMapPresentation(d,6,2);
   expect(q.frame.record.field10).toBe(6);expect(q.frame.actor.cursor?.steps).toBe(1);
   expect(q.frame.actor.target).toBe(prior.actor.target);expect(q.draft.ticks).toBe(d.ticks);
   const next=rt.battleMapSweep(q.draft,5052).draft;
   expect(record(next.state,6).field16).toBe(2);expect(record(next.state,6).field20).toBe(6);
   expect(offset(next.state,6)).toBe(pos(9,7));expect(next.state.actors[6].cursor?.steps).toBe(2);
   expect(rt.battleMapOverlays(d)[0]).toEqual(prior);
   const stopped=rt.battleMapSweep(next,5052).draft;
   expect(record(stopped.state,6).field12).toBe(0);
   expect(rt.battleMapPresentation(stopped,6).frame.actor.cursor?.steps).toBe(3);
 });
 it('rejects bad owned GF words or detached slots atomically, without losing an allocated path',()=>{
   const {rt,s}=setup([3,pos(9,9),0,7,1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052});
   const r=s.world.editHeader(132).records[6];r.field09=3;r.field12=1;
   const d=rt.battleMapSweep(rt.beginBattleMapActors(s,[4,5],4)!,5052).draft;
   const before=rt.battleMapOverlays(d);
   expect(before[0].actor.pathSlot).toBe(0);
   for(const n of [0,32768,65536,9999])expect(()=>rt.battleMapPresentation(d,6,n)).toThrow();
   expect(()=>rt.battleMapPresentation(d,5,2)).toThrow();
   expect(rt.battleMapOverlays(d)).toEqual(before);
   expect(record(s,6).field20).toBe(0);
 });
 it('uses FFFF only for 1C current slot; 56 follows original ID lookup',()=>{
   const {vm}=combatFixture([0x1f,77,1,0x1c,65535,2,0x56,65535,0x56,7,0x46,0x48,0x4040]);
   vm.run();const b=vm.beginBattle(combatResources());b.advance();b.attack('E0');b.complete();
   expect(vm.resumeBattle().kind).toBe('end');
   const e=vm.events.filter(x=>x.kind==='battle-presentation');
   expect(e.length).toBe(2);expect(e.map(x=>x.kind==='battle-presentation'?[x.id,x.advances]:[])).toEqual([[7,0],[7,1]]);
   expect(vm.finish().world.kind).toBe('advanced');
 });
 it('refuses 56 before an explicit noncombat battle cursor is initialized',()=>{
   const {vm,s}=combatFixture([0x1f,77,1,0x56,8,0x46,0x48,0x4040],false,undefined,false,false,0);
   vm.run();const b=vm.beginBattle(combatResources());b.advance();b.attack('E0');b.complete();
   expect(vm.resumeBattle().kind).toBe('stopped');expect(()=>vm.finish()).toThrow();
   expect(record(s,6).field16).toBe(1);
 });
 it('dispatches mask2 MAPW regardless of hidden type, reloads delay and bypasses battle collision without extra GF draws',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[7*10+8]=0x80000000;
   const {rt,s}=setup([12,pos(9,7),0,1],g,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052});
   const r=s.world.editHeader(132).records[6];r.field09=3;r.field08=3;r.field12=1;r.field11=2;
   let d=rt.beginBattleMapActors(s,[4,5],4)!;
   expect(d.slots).toEqual([6]);expect(d.state.actors[6].remainingDelay).toBe(0);
   let q=rt.battleMapSweep(d,5052);d=q.draft;
   expect(q.summary.dispatched).toBe(1);expect(q.summary.opcodes).toEqual({'12':1});
   expect(offset(d.state,6)).toBe(pos(8,7));expect(record(d.state,6).field20).toBe(0);
   expect(q.summary.events.filter(e=>e.kind==='frame').length).toBe(1);
   for(let i=0;i<2;i++){
     q=rt.battleMapSweep(d,5052);d=q.draft;
     expect(q.summary.delayed).toBe(1);expect(q.summary.events).toEqual([]);
   }
   q=rt.battleMapSweep(d,5052);d=q.draft;
   expect(offset(d.state,6)).toBe(pos(9,7));expect(record(d.state,6).field20).toBe(6);
   for(let i=0;i<3;i++)d=rt.battleMapSweep(d,5052).draft;
   expect(record(d.state,6).field12).toBe(0);expect(record(d.state,6).field20).toBe(0);
   expect(record(d.state,6).field08).toBe(3);expect(record(d.state,5)).toEqual(record(s,5));
   expect(offset(s,6)).toBe(pos(7,7));expect(record(s,6).field20).toBe(0);
 });
 it('runs preserved MAPW within owned combat and exposes its actual global writes to the resumed original CHNA branch',()=>{
   const {vm,s}=combatFixture([0x1f,77,1,0x46,0x48,0x0c,99,2,0x0b,42,1,0x4040],
     false,undefined,false,false,3,1,[14,99,1,22,0,12,1]);
   vm.run();const b=vm.beginBattle(combatResources());b.advance();
   expect(b.mapActorSweeps.length).toBe(b.snapshot.ticks);
   expect(b.mapActorGlobals()).toEqual({flags:[99],variables:[12,...Array(14).fill(0)]});
   expect(vm.scriptDraft.flags).toEqual([]);expect(s.globals.flags).toEqual([]);
   b.attack('E0');expect(b.complete()).toBe(2);
   expect(vm.resumeBattle().kind).toBe('end');const q=vm.finish();
   expect(q.world.kind).toBe('advanced');expect(q.script?.flags).toEqual([99,100]);
   expect(q.script?.variables[0]).toBe(12);expect(q.world.state.globals.flags).toEqual([99,100]);
   expect(record(q.world.state,6).field12).toBe(0);expect(record(s,6).field12).toBe(1);
 });
 it('releases an allocated battle path and advances its saved behavior PC by two at original restore',()=>{
   const {vm,s}=combatFixture([0x1f,77,1,0x46,0x48,0x4040],false,undefined,false,false,3,1,[3,pos(9,9),0,7,1],255);
   vm.run();const b=vm.beginBattle(combatResources());b.advance();
   const overlay=b.mapActorOverlays()[0];
   expect(overlay.record.field20).toBe(6);expect(overlay.actor.pathSlot).toBe(0);
   expect(overlay.actor.target).toBe(pos(9,9));expect(overlay.actor.battleMapPhase2).toBe(true);
   b.attack('E0');b.complete();expect(vm.resumeBattle().kind).toBe('end');const q=vm.finish();
   expect(q.world.kind).toBe('advanced');expect(record(q.world.state,6).field20).toBe(8);
   expect(q.world.state.actors[6].path).toBe(undefined);expect(q.world.state.actors[6].pathSlot).toBe(undefined);
   expect(q.world.state.actors[6].target).toBe(undefined);expect(q.world.state.actors[6].battleMapPhase2).toBe(true);
   expect(record(s,6).field20).toBe(0);
 });
 it('blocks unsupported nested battle MAPW before the failing tick can mutate gauges, RNG, map or globals',()=>{
   const {vm,s}=combatFixture([0x1f,77,1,0x46,0x48,0x4040],false,undefined,false,false,3,1,[14,99,1,17,42,1]);
   vm.run();const b=vm.beginBattle(combatResources());expect(b.advance(1)).toBe(1);
   const before=b.snapshot,overlay=b.mapActorOverlays(),globals=b.mapActorGlobals();
   expect(()=>b.advance(1)).toThrow();expect(b.snapshot).toEqual(before);
   expect(b.mapActorOverlays()).toEqual(overlay);expect(b.mapActorGlobals()).toEqual(globals);
   expect(b.mapActorSweeps.length).toBe(1);expect(vm.scriptDraft.flags).toEqual([]);
   expect(()=>vm.resumeBattle()).toThrow();expect(()=>vm.finish()).toThrow();expect(s.globals.flags).toEqual([]);
 });
 it('uses the actual isolated evacuated position for explicit GF and returns to the saved map only on victory',()=>{
   for(const defeat of [false,true]){
     const words=[0x1f,77,1,0x1c,8,2,0x56,8,0x46,0x48,0x4040];
     const loss=[0x1c,8,2,0x56,8,0x47,0x25,0x4040];
     const {vm,s}=combatFixture(words,defeat,loss,false,false,0,1,[1],0,true);
     vm.run();const b=vm.beginBattle(combatResources({defeat,evacuation:true}));
     const a=b.battleEntryGeometry!.evacuated[0];
     expect(a.slot).toBe(6);expect(a.from).toBe(pos(7,7));expect(a.position).toBe(pos(1,7));expect(a.moves).toBe(6);
     expect(offset(vm.worldDraft,6)).toBe(pos(7,7));expect(offset(s,6)).toBe(pos(7,7));
     b.advance();if(defeat)b.enemy();else b.attack('E0');expect(b.complete()).toBe(defeat?1:2);
     expect(vm.resumeBattle().kind).toBe('end');
     const frames=vm.events.filter(e=>e.kind==='battle-presentation').map(e=>e.kind==='battle-presentation'?e.mapFrame:undefined);
     expect(frames.map(f=>f?.position)).toEqual([pos(1,7),pos(1,7)]);
     expect(frames[1]?.actor.cursor?.steps).toBe(2);
     const q=vm.finish();expect(q.world.kind).toBe('advanced');expect(offset(q.world.state,6)).toBe(pos(7,7));
     expect(record(q.world.state,6)).toEqual(record(s,6));expect(q.world.state.actors[6]).toEqual(s.actors[6]);
     const ret=vm.events.filter(e=>e.kind==='battle-map-return');
     expect(ret.length).toBe(defeat?0:1);
     if(!defeat&&ret[0].kind==='battle-map-return'){
       expect(ret[0].geometry.actors[0].moves).toBe(6);
       expect(vm.events.findIndex(e=>e.kind==='battle-map-return')<vm.events.findIndex(e=>e.kind==='battle-result'&&e.phase==='restored')).toBe(true);
     }
   }
 });
 it('restores both music banks on ordinary victory and defeat, preserving them only for original TS requests',()=>{
   const music=Array.from({length:10},(_,i)=>200+i);
   const roomMusic=Array.from({length:10},(_,i)=>100+i);
   for(const defeat of [false,true])for(const ts of [false,true]){
     const args=[0x64,...roomMusic,0x2a,...music,0x1f,77,...(ts?[0x5354]:[]),1,0x46,0x48,0x4040];
     const f=combatFixture(args,defeat,[0x47,0x25,0x4040]);
     const request=f.vm.run();expect(request.kind).toBe('battle');
     const prior=f.vm.scriptDraft.audio;
     const b=f.vm.beginBattle(combatResources({defeat}));
     b.advance();if(defeat)b.enemy();else b.attack('E0');
     expect(b.complete()).toBe(defeat?1:2);
     expect(f.vm.resumeBattle().kind).toBe('end');
     const q=f.vm.finish(),entry=f.s.world.entry(4);
     const words=[...entry.musicIds,...entry.musicParameters];
     expect(q.script?.audio).toEqual(ts?prior:{current:words,saved:words});
     expect(q.world.state.chnaAudio).toEqual(q.script?.audio);
     expect(f.vm.events.filter(e=>e.kind==='presentation-request'&&e.service==='music-configure').length).toBe(ts?2:3);
   }
 });
 it('rejects unsupported binding flags, unfinished or missing reward restoration atomically',()=>{
   const {vm,s}=combatFixture([0x1f,77,1,0x48,0x4040]);
   vm.run();expect(()=>vm.beginBattle(combatResources({special:true}))).toThrow();
   const b=vm.beginBattle(combatResources());b.advance();b.attack('E0');b.complete();
   expect(vm.resumeBattle().kind).toBe('stopped');expect(()=>vm.finish()).toThrow();expect(record(s,5).field08).toBe(0);
   const q=combatFixture([0x1f,77,1,0x4040]).vm;q.run();
   const c=q.beginBattle(combatResources());c.advance();c.attack('E0');c.complete();
   expect(q.resumeBattle().kind).toBe('end');expect(()=>q.finish()).toThrow();
 });
 it('translates timing and palette words, issues explicit fade/cursor/music presentation requests',()=>{
   const {vm}=fixture([7,33,8,1,2,3,0x44,64,128,256,0x45,128,100,80,7,0x4e,0x4d,0x26,0x2c,0x4040]);
   expect(vm.run().kind).toBe('end');const q=vm.finish().world;
   expect(q.kind).toBe('advanced');expect(q.state.chnaPresentation?.frameDelay).toBe(33);
   expect(q.state.chnaPresentation?.timingWords).toEqual([1,2,3]);
   expect(q.state.chnaPresentation?.hudSuppressed).toBe(false);
   expect(q.state.chnaPalette?.current).toEqual(Array(768).fill(0));
   expect(q.state.chnaPresentation?.musicReleaseRequested).toBe(true);
   expect(vm.events.filter(e=>e.kind==='presentation-request').length).toBe(4);
 });
});

describe('Shared native CHNA audio register transaction',()=>{
 it('retains desired current/saved configuration and emits original configure/stop requests without performing playback',()=>{
   const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
   const initial=Array.from({length:10},(_,i)=>100+i),next=Array.from({length:10},(_,i)=>200+i);
   const script={...createScriptState(),audio:{current:initial,saved:initial.slice()}};
   const vm=new ChnaWorldSession(rt,s,script78([0x2a,...next,0x2e,3,0x2b,7,40,0x4040]),script,{presentation:{frameDelay:25,defaultFrameDelay:25}});
   expect(vm.run().kind).toBe('end');expect(vm.worldDraft.chnaPresentation?.frameDelay).toBe(40);
   const q=vm.finish();expect(q.world.kind).toBe('advanced');expect(q.world.state.chnaPresentation?.frameDelay).toBe(25);
   expect(q.world.state.chnaAudio).toEqual({current:initial,saved:initial});
   expect(q.script?.audio).toEqual(q.world.state.chnaAudio);
   expect(vm.events.filter(e=>e.kind==='presentation-request')).toEqual([
     {kind:'presentation-request',opcode:0x2a,words:next,service:'music-configure'},
     {kind:'presentation-request',opcode:0x2e,words:[3],service:'sample-release'},
     {kind:'presentation-request',opcode:0x2b,words:initial,service:'music-configure'}
   ]);
   expect(s.chnaAudio).toBe(undefined);expect(script.audio.current).toEqual(initial);
 });
});

describe('Shared field owner primitives',()=>{
 const party:ChnaPartyState={count:0,creativePoints:0,slots:Array.from({length:5},(_,i)=>({
   id:i===4?1:0,hp:21,maxHp:21,mp:5,maxMp:5,equipment:[151,218,6,6,0],skills:[0,6,0],
   level:1,experience:0,base:[8,6,25],calculated:[8,6,25],actionId:1,effectMask:0,field6D871:200,field6D8AD:1}))};
 const player={id:1,animation:23,direction:2,frame:{spriteId:11,frameWord:0,frameIndex:0,flipX:false,
 offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1}};
 function seeded(words:number[],g:TileGrid=grid,sceneCatalog=catalog()){
  const {rt,s}=setup(words,g,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052},undefined,sceneCatalog);
  const state=rt.seedChna(s,player,{x:0,y:0},0,{party,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0});
  return {rt,state};
 }
 it('accepts a system-root script and does not resume or mutate a fake map actor',()=>{
  const {rt,state}=seeded([1]);state.pendingScript={scene:4,slot:0,reference:0,cause:'system'};
  const m=new ChnaWorldSession(rt,state,script78([0x0b,42,1,0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');const q=m.finish();
  expect(q.world.kind).toBe('advanced');expect(q.script?.flags).toEqual([42]);
  expect(q.world.state.pendingScript).toBe(undefined);expect(state.globals.flags).toEqual([]);
  const bad=new ChnaWorldSession(rt,state,script78([1,3,0x4040]),createScriptState());
  expect(bad.run().kind).toBe('stopped');
 });
 it('moves the independent lead and increments the native clock once after a completed sweep',()=>{
  const {rt,state}=seeded([1]);const q=rt.playerStep(state,6);
  expect(q.kind).toBe('advanced');expect(q.state.leader?.offset).toBe(pos(3,2));
  expect(state.leader?.offset).toBe(pos(2,2));expect(q.state.chnaLead?.animation).toBe(1);
  const idle=rt.playerIdle(q.state);expect(idle.state.chnaLead?.animation).toBe(23);
  const frame=rt.fieldFrame(idle.state);expect(frame.kind).toBe('advanced');
  expect(frame.state.chnaSweepPhase).toBe(1);expect(frame.state.worldSubtick).toBe(1);
  expect(frame.events.filter(e=>e.kind==='clock').length).toBe(1);
  expect(state.worldSubtick).toBe(0);
 });
 it('preserves the native HUD toggle without blocking cardinal movement, but blocks a script-owned lead',()=>{
  const {rt,state}=seeded([1]);state.chnaControls!.control|=0x10;
  const q=rt.playerStep(state,6);
  expect(q.kind).toBe('advanced');expect(q.state.leader?.offset).toBe(pos(3,2));
  expect(q.state.chnaControls?.control).toBe(0x14);
  state.pendingScript={scene:4,slot:0,reference:0,cause:'system'};
  const busy=rt.playerStep(state,6);expect(busy.kind).toBe('blocked');expect(busy.state).toBe(state);
 });
 it('retains native screen text through both waits and commits its style only at script end',()=>{
  const {rt,state}=seeded([1]);state.pendingScript={scene:4,slot:0,reference:0,cause:'system'};
  const m=new ChnaWorldSession(rt,state,script78([0x6c,16,10,64,48,0x0f43,0x40a4,0x2424,0x14,600,0x41,55555,0x4040]),createScriptState(),
    {presentation:{},screenTextStyle:{ink:170,shadow:161,plain:true}});
  expect(m.run()).toEqual({kind:'wait',ticks:600});
  expect(m.screenText[0].glyphs[0].ink).toBe(15);
  const copy=m.screenText;copy[0].glyphs[0].ink=99;
  expect(m.screenText[0].glyphs[0].ink).toBe(15);
  expect(m.advance()).toEqual({kind:'wait',ticks:55555,inputInterruptible:true});
  expect(m.screenText.length).toBe(1);expect(m.advance().kind).toBe('end');
  const q=m.finish();expect(q.world.kind).toBe('advanced');
  expect(q.world.state.chnaPresentation?.screenTextStyle?.ink).toBe(15);
  expect(state.chnaPresentation?.screenTextStyle).toBe(undefined);
 });
 it('draws positioned text without an artificial dialogue wait and clears it at the next world redraw',()=>{
  const {rt,state}=seeded([1]);state.pendingScript={scene:4,slot:0,reference:0,cause:'system'};
  const m=new ChnaWorldSession(rt,state,script78([0x5e,7,9,0x1743,0x40a4,0x2424,0x14,1,0x0f,0x14,1,0x4040]),createScriptState(),
    {presentation:{},screenTextStyle:{ink:170,shadow:161,plain:true}});
  expect(m.run()).toEqual({kind:'wait',ticks:1});
  expect(m.screenText[0].glyphs[0]).toEqual({x:7,y:9,code:0xa440,ink:23,shadow:161,plain:true});
  expect(m.advance().kind).toBe('wait');expect(m.screenText.length).toBe(1);
  expect(m.advanceWorldFrame()).toEqual({kind:'wait',ticks:1});expect(m.screenText.length).toBe(0);
  expect(m.advance().kind).toBe('end');
 });
 it('exposes a proven raw search result instead of inventing a walked path',()=>{
   const g={width:160,height:30,dataOffset:16,cells:new Uint32Array(4800)};
   const {rt,s}=setup([1],g);
   const res=(rt as unknown as {res:{projectProvenScratchFailure?:boolean}}).res;
   s.lookupScratch={position:0,target:0,screenX:0,offsetX:0,direction:0,previousDirection:0,animation:0,screenY:0,footprint:0,type:0,occupancy:0,behavior:0,behaviorPc:0,pathDescriptor:0,animationCursor:0,flags:0};
   expect(rt.chnaCommand(s,5,0x52,[600,14076,0]).kind).toBe('blocked');
   res.projectProvenScratchFailure=true;
   const q=rt.chnaCommand(s,5,0x52,[600,14076,0]);
   expect(q.kind).toBe('advanced');expect(q.state.lookupScratch?.position).toBe(14076);
   const event=q.events.find(e=>e.kind==='path-search');
   if(!event||event.kind!=='path-search')throw Error('missing path result');
   expect(event.found).toBe(false);expect(event.attempts).toBe(null);expect(event.proof?.kind).toBe('raw-target-unreachable');
   expect(q.events.some(e=>e.kind==='move')).toBe(false);
   expect(q.events.some(e=>e.kind==='place'&&e.reason==='search-failed')).toBe(true);
   expect(s.lookupScratch.position).toBe(0);
 });
 it('stops reading frame extents after the first native pointer hit',()=>{
   const {rt,state}=seeded([1]);
   const p=rt.prepare(rt.prepare(state,5).state,6).state;
   // Model a later native frame read that is outside the supplied archive.
   p.actors[6].pose!.spriteId=999;
   const res=(rt as unknown as {res:{frameSize:(f:{spriteId:number})=>{width:number;height:number}}}).res;
   const reads:number[]=[];
   res.frameSize=f=>{reads.push(f.spriteId);if(f.spriteId===999)throw Error('later frame extent unavailable');return {width:24,height:32};};
   expect(rt.pointerTarget(p,10,10)?.slot).toBe(5);
   expect(reads).toEqual([11]);reads.length=0;
   expect(rt.playerInteract(p,10,10).kind).toBe('script');
   expect(reads).toEqual([11]);reads.length=0;
   expect(()=>rt.pointerTarget(p,300,190)).toThrow('later frame extent unavailable');
   expect(reads).toEqual([11,999]);
 });
 it('accepts native raw pointer WORD extents independently of the drawing limit',()=>{
   const {rt,state}=seeded([1]);
   const p=rt.prepare(state,5).state;
   const res=(rt as unknown as {res:{frameSize:()=>{width:number;height:number}}}).res;
   res.frameSize=()=>({width:65535,height:65535});
   expect(rt.pointerTarget(p,319,199)?.slot).toBe(5);
   res.frameSize=()=>({width:0,height:0});
   expect(rt.pointerTarget(p,10,10)?.slot).toBe(5);
   res.frameSize=()=>({width:65536,height:1});
   expect(()=>rt.pointerTarget(p,10,10)).toThrow('Invalid original pointer frame extent');
 });
 it('retains an unaligned actor byte anchor in pointer selection and contact',()=>{
   const {rt,state}=seeded([1]),e=state.world.editHeader(132);
   e.prefixValues[5]=pos(5,2)+3;e.records[5].field08=5;e.records[5].field14=0x8000;
   const p=rt.prepare(state,5).state;
   // 5 tiles + 3 bytes -> 46px, not 40px; pointer tolerance starts at 36.
   expect(rt.pointerTarget(p,35,16)).toBe(undefined);
   expect(rt.pointerTarget(p,36,16)?.slot).toBe(5);
   const q=rt.playerInteract(p,36,16);
   expect(q.kind).toBe('script');expect(q.state.pendingScript?.slot).toBe(5);
   expect(q.state.world.entry(q.state.entryId).entities.prefixValues[5]).toBe(pos(5,2)+3);
 });
 it('treats a legal non-idle lead animation as ordinary pointer input rather than a fatal error',()=>{
   const {rt,state}=seeded([1]);
   const r=state.world.editHeader(132).records[5];r.field14=0x8000;
   const p=rt.prepare(state,5).state;
   // Synthetic guard matrix only: real GF14 is exercised by the
   // separate original-resource alternate boot route.
   for(const animation of [1,14,22,23,24,1044]){
     const q={...p,chnaLead:{...p.chnaLead!,animation}};
     const miss=rt.playerInteract(q,300,190);
     expect(miss.kind).toBe('advanced');expect(miss.state).toBe(q);expect(miss.events).toEqual([]);
     expect(rt.playerInteract(q,10,10).kind).toBe('script');
     expect(rt.playerTalk(q).kind).not.toBe('blocked');
   }
 });
 it('continues to reject interaction during actual pending-script or hidden-lead ownership',()=>{
   const {rt,state}=seeded([1]);const r=state.world.editHeader(132).records[5];r.field14=0x8000;
   const p=rt.prepare(state,5).state;
   const hidden={...p,chnaLeadHidden:true};
   expect(rt.playerInteract(hidden,10,10).kind).toBe('blocked');
   expect(rt.playerTalk(hidden).kind).toBe('blocked');
   const q=rt.playerInteract(p,10,10);
   expect(rt.playerInteract(q.state,10,10).kind).toBe('blocked');
   expect(rt.playerTalk(q.state).kind).toBe('blocked');
 });
 it('uses a live pointer slot and low15 conversation word, then restores actor facing after @@',()=>{
  const {rt,state}=seeded([1]);
  const r=state.world.editHeader(132).records[5];r.field14=0x8000;r.field10=6;
  const prepared=rt.prepare(state,5);expect(prepared.kind).toBe('prepared');
  const p=prepared.state;
  expect(rt.pointerTarget(p,10,10)).toEqual({slot:5,id:7,type:0,reference:0});
  expect(rt.pointerTarget(p,300,190)).toBe(undefined);
  const miss=rt.playerInteract(p,300,190);expect(miss.state).toBe(p);expect(miss.events).toEqual([]);
  const q=rt.playerInteract(p,10,10);
  expect(q.kind).toBe('script');expect(q.state.pendingScript).toEqual({scene:4,slot:5,reference:0,cause:'interaction'});
  expect(q.state.leader?.offset).toBe(p.leader?.offset);expect(p.pendingScript).toBe(undefined);
  expect(q.state.interactionFacing?.direction).toBe(6);
  expect(rt.playerInteract(q.state,10,10).kind).toBe('blocked');
  const m=new ChnaWorldSession(rt,q.state,script78([0x0a,77,0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');const result=m.finish().world;
  expect(result.kind).toBe('advanced');expect(record(result.state).field14).toBe(77);
  expect(record(result.state).field10).toBe(6);expect(result.state.interactionFacing).toBe(undefined);
  expect(record(p).field14).toBe(0x8000);
 });
 it('projects an off-grid static marker using native unsigned DIV without relaxing map-cell bounds',()=>{
  const g:TileGrid={width:40,height:25,dataOffset:16,cells:new Uint32Array(1000)};
  expect(originalFieldMarkerAnchor(g,6656)).toEqual({byteX:80,y:41,pixelX:160,pixelY:328});
  expect(()=>originalMapByteAnchor(g,6656)).toThrow();
  expect(()=>originalFieldMarkerAnchor(g,15)).toThrow();
 });
 it('projects an anonymous static high-bit field marker and hides only the clicked physical slot',()=>{
  const {rt,s}=setup([1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0,randomCursor:5052},undefined,catalog(),animation(true));
  const state=rt.seedChna(s,player,{x:0,y:0},0,{party,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0});
  const e=state.world.editHeader(132),r=e.records[5];
  Object.assign(r,{field00:0,field08:7,field12:0,field14:0x8000,field16:2,field18:0,field06:0});
  expect(state.actors[5].pose).toBe(undefined);
  expect(rt.pointerTarget(state,10,10)).toEqual({slot:5,id:0,type:7,reference:0});
  expect(state.actors[5].pose).toBe(undefined);
  const q=rt.playerInteract(state,10,10);
  expect(q.kind).toBe('script');expect(q.state.pendingScript).toEqual({scene:4,slot:5,reference:0,cause:'interaction'});
  const m=new ChnaWorldSession(rt,q.state,script78([1,3,0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');
  const result=m.finish().world;expect(result.kind).toBe('advanced');
  expect(record(result.state).field08).toBe(3);
  expect(record(state).field08).toBe(7);expect(record(result.state,6)).toEqual(record(state,6));
  expect(rt.pointerTarget(result.state,10,10)).toBe(undefined);
 });
 it('opens ordinary type1 pointer conversations through the same native facing and script owner',()=>{
  const {rt,state}=seeded([1]);
  const r=state.world.editHeader(132).records[5];r.field08=1;r.field14=0x8000;r.field10=6;
  const p=rt.prepare(state,5).state;
  expect(rt.pointerTarget(p,10,10)).toEqual({slot:5,id:7,type:1,reference:0});
  const q=rt.playerInteract(p,10,10);
  expect(q.kind).toBe('script');expect(q.state.pendingScript).toEqual({scene:4,slot:5,reference:0,cause:'interaction'});
  expect(q.state.leader?.offset).toBe(p.leader?.offset);expect(q.state.interactionFacing?.direction).toBe(6);
  const m=new ChnaWorldSession(rt,q.state,script78([0x0a,77,0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');const result=m.finish().world;
  expect(result.kind).toBe('advanced');expect(record(result.state).field14).toBe(77);
  expect(record(result.state).field10).toBe(6);expect(result.state.interactionFacing).toBe(undefined);
  expect(record(p).field14).toBe(0x8000);
 });
 for(const type of [5,24])it('keeps stationary interaction actor type '+type+' direction and GF cursor intact',()=>{
  const {rt,state}=seeded([1]),e=state.world.editHeader(132);
  e.prefixValues[5]=pos(5,2);e.records[5].field08=type;e.records[5].field14=0x8000;e.records[5].field10=6;
  state.chnaLead!.direction=6;
  const p=rt.prepare(state,5).state,prior=structuredClone(p.actors[5]),r=record(p);
  const a=rt.playerTalk(p);expect(a.kind).toBe('script');
  expect(a.state.pendingScript).toEqual({scene:4,slot:5,reference:0,cause:'interaction'});
  expect(record(a.state)).toEqual(r);expect(a.state.actors[5]).toEqual(prior);
  expect(a.events.some(e=>e.kind==='frame'&&e.slot===5)).toBe(false);
  const click=rt.playerInteract(p,40,16);expect(click.kind).toBe('script');
  expect(record(click.state)).toEqual(r);expect(click.state.actors[5]).toEqual(prior);
  const m=new ChnaWorldSession(rt,a.state,script78([0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');const result=m.finish().world;
  expect(result.kind).toBe('advanced');expect(result.state.actors[5]).toEqual(prior);
  expect(result.state.interactionFacing).toBe(undefined);
 });
 it('clears the original empty caption registers without requiring the historical scene draft',()=>{
  const {rt,state}=seeded([1]);const e=state.world.editHeader(132);
  e.records[6].field00=7;
  state.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
  const m=new ChnaWorldSession(rt,state,script78([0x24,1,0x24,7,0x24,0x8007,0x24,1234,0x24,0xffff,0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');expect(m.finish().world.kind).toBe('advanced');
  expect(m.events.filter(e=>e.kind==='caption-clear')).toEqual([
   {kind:'caption-clear',selector:1,targets:[-1]},
   {kind:'caption-clear',selector:7,targets:[5]},
   {kind:'caption-clear',selector:0x8007,targets:[5,6]},
   {kind:'caption-clear',selector:1234,targets:[]},
   {kind:'caption-clear',selector:0xffff,targets:[]}
  ]);
  expect(record(state).field00).toBe(7);
  const unsupported=new ChnaWorldSession(rt,state,script78([0x23,7,0,0,0x2424,0x4040]),createScriptState());
  expect(unsupported.run().kind).toBe('stopped');expect(()=>unsupported.finish()).toThrow();
 });
 it('commits map captions with original raw glyphs and clears only selected slots across CHNA transactions',()=>{
  const {rt,state}=seeded([1]);const e=state.world.editHeader(132);
  e.records[6].field00=7;state.activeChapter=0;
  state.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
  const style={ink:170,shadow:161,plain:false};
  const m=new ChnaWorldSession(rt,state,script78([0x23,0x8007,0xfff4,3,0x40a4,0x2424,0x4040]),createScriptState(),{screenTextStyle:style});
  expect(m.run().kind).toBe('end');
  expect(m.events.filter(e=>e.kind==='caption-set').map(e=>e.targets)).toEqual([[5,6]]);
  const first=m.finish().world;expect(first.kind).toBe('advanced');
  expect(first.state.chnaCaptions?.[5].dx).toBe(-12);
  expect(first.state.chnaCaptions?.[6].text.tokens[0].raw).toEqual([0xa4,0x40]);
  expect(state.chnaCaptions).toBe(undefined);
  const pending={...first.state,pendingScript:state.pendingScript};
  const clear=new ChnaWorldSession(rt,pending,script78([0x24,7,0x4040]),createScriptState(),{screenTextStyle:style});
  expect(clear.run().kind).toBe('end');const after=clear.finish().world.state;
  expect(after.chnaCaptions?.[5]).toBe(undefined);expect(!!after.chnaCaptions?.[6]).toBe(true);
  expect(!!first.state.chnaCaptions?.[5]).toBe(true);
  const change=new ChnaWorldSession(rt,{...after,pendingScript:{...state.pendingScript,reference:400}},
    new Map([[4,chapter78([[0x4040]])]]),createScriptState(),{screenTextStyle:style});
  expect(change.run().kind).toBe('end');expect(change.finish().world.state.chnaCaptions).toBe(undefined);
  const reserved=state.world.editHeader(132).records[4];reserved.field00=9;reserved.field08=0;
  const bad=new ChnaWorldSession(rt,state,script78([0x23,9,0,0,0x40a4,0x2424,0x4040]),createScriptState(),{screenTextStyle:style});
  expect(bad.run().kind).toBe('stopped');
 });
 it('keeps the native lead caption independent of map slots and supports progressive replacement',()=>{
  const {rt,state}=seeded([1]);state.activeChapter=0;
  state.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
  const style={ink:170,shadow:161,plain:false};
  const m=new ChnaWorldSession(rt,state,script78([
    0x23,1,0xffe8,0xffdc,0x40a4,0x2424,0x0f,
    0x23,1,0xffe8,0xffdc,0x40a4,0x41a4,0x2424,0x0f,
    0x24,1,0x4040]),createScriptState(),{screenTextStyle:style});
  expect(m.run().kind).toBe('wait');
  expect(m.worldDraft.chnaCaptions?.[-1].dx).toBe(-24);
  expect(m.worldDraft.chnaCaptions?.[-1].dy).toBe(-36);
  expect(m.worldDraft.chnaCaptions?.[-1].text.tokens.length).toBe(1);
  expect(state.chnaCaptions).toBe(undefined);
  expect(m.advanceWorldFrame().kind).toBe('wait');
  expect(m.worldDraft.chnaCaptions?.[-1].text.tokens.length).toBe(2);
  expect(Object.keys(m.worldDraft.chnaCaptions??{})).toEqual(['-1']);
  expect(m.advanceWorldFrame().kind).toBe('end');
  expect(m.finish().world.state.chnaCaptions).toBe(undefined);
  expect(m.events.filter(e=>e.kind==='caption-set').map(e=>e.targets)).toEqual([[-1],[-1]]);
  expect(m.events.filter(e=>e.kind==='caption-clear')).toEqual([{kind:'caption-clear',selector:1,targets:[-1]}]);
 });
 it('keeps long independent and guarded map captions as real CHNA pointers until cleared',()=>{
  const {rt,state}=seeded([1]);state.activeChapter=0;
  state.pendingScript={scene:4,slot:5,reference:0,cause:'instruction'};
  const words=Array(35).fill(0x40a4),style={ink:170,shadow:161,plain:false};
  const m=new ChnaWorldSession(rt,state,script78([
    0x23,1,0xffd0,0xffd6,...words,0x2424,
    0x23,7,0,0,...words,0x2424,0x0f,
    0x24,7,0x24,1,0x4040]),createScriptState(),{screenTextStyle:style});
  expect(m.run().kind).toBe('wait');
  expect(m.worldDraft.chnaCaptions?.[-1].text.tokens.length).toBe(35);
  expect(m.worldDraft.chnaCaptions?.[5].text.tokens.length).toBe(35);
  expect(state.chnaCaptions).toBe(undefined);
  expect(m.advanceWorldFrame().kind).toBe('end');
  expect(m.finish().world.state.chnaCaptions).toBe(undefined);
 });
 it('dispatches keyboard conversation via the actual front probe, without consuming a move',()=>{
  const {rt,state}=seeded([1]);const e=state.world.editHeader(132);
  e.prefixValues[5]=pos(5,2);e.records[5].field14=42;e.records[5].field18=0x8043;
  state.chnaLead!.direction=6;
  const p=rt.prepare(state,5).state,q=rt.playerTalk(p);
  expect(q.kind).toBe('script');expect(q.state.pendingScript).toEqual({scene:4,slot:5,reference:42,cause:'interaction'});
  expect(q.state.leader?.offset).toBe(pos(2,2));expect(p.pendingScript).toBe(undefined);
  expect(q.events.find(e=>e.kind==='field-contact')).toEqual({kind:'field-contact',scene:4,slot:5,reference:42,cell:pos(5,2),flags:0x02000000,step:3,side:undefined,input:'keyboard'});
 });
 it('uses the live high-bit contact reference for automatic bumps and does not walk into the actor',()=>{
  const {rt,state}=seeded([1]);const e=state.world.editHeader(132);
  e.prefixValues[5]=pos(3,2);e.records[5].field08=16;e.records[5].field14=42;e.records[5].field18=0x8043;
  const p=rt.prepare(state,5).state;p.actors[5].contactWord=0x18044;
  const q=rt.playerStep(p,6);expect(q.kind).toBe('script');
  expect(q.state.pendingScript).toEqual({scene:4,slot:5,reference:68,cause:'collision'});
  expect(q.state.leader?.offset).toBe(pos(2,2));expect(p.pendingScript).toBe(undefined);
  expect(rt.playerTalk(q.state).kind).toBe('blocked');
 });
 it('dispatches zero-GF hard contact records without inventing a sprite pose',()=>{
  const {rt,state}=seeded([1]);const e=state.world.editHeader(132);
  e.prefixValues[5]=pos(3,2);e.records[5].field08=16;e.records[5].field16=0;
  e.records[5].field14=0;e.records[5].field18=0x8000;
  const p=rt.prepare(state,5).state;expect(p.actors[5].pose).toBe(undefined);
  const q=rt.playerStep(p,6);expect(q.kind).toBe('script');
  expect(q.state.pendingScript).toEqual({scene:4,slot:5,reference:0,cause:'collision'});
  expect(q.state.actors[5].pose).toBe(undefined);
  const m=new ChnaWorldSession(rt,q.state,script78([0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');const result=m.finish().world;
  expect(result.kind).toBe('advanced');expect(result.state.actors[5].pose).toBe(undefined);
  expect(result.state.leader?.offset).toBe(pos(2,2));
 });
 it('does not stop the session for a blocked nonscript decoration or a missed keyboard scan',()=>{
  const {rt,state}=seeded([1]);const e=state.world.editHeader(132);
  e.prefixValues[5]=pos(3,2);e.records[5].field08=16;e.records[5].field14=0;e.records[5].field18=0;
  const p=rt.prepare(state,5).state;
  const q=rt.playerStep(p,6);expect(q.kind).toBe('advanced');expect(q.state.leader?.offset).toBe(pos(2,2));
  expect(q.state.pendingScript).toBe(undefined);
  const miss=rt.playerTalk(p);expect(miss.state).toBe(p);expect(miss.events).toEqual([]);
 });
 it('retains the explicit special lead GF during movement, blocked movement and idle PC reset',()=>{
  const g={...grid,cells:grid.cells.slice()};g.cells[24]=0x80000000;
  const {rt,state}=seeded([1],g);
  state.pendingScript={scene:4,slot:0,reference:0,cause:'system'};
  const m=new ChnaWorldSession(rt,state,script78([0x1c,1,24,0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');const before=m.finish().world.state;
  expect(before.chnaLead?.animation).toBe(24);
  const q=rt.playerStep(before,6);if(q.kind==='blocked')throw Error(q.reason);
  expect(q.state.chnaLead?.animation).toBe(24);expect(q.state.leader?.offset).toBe(pos(3,2));
  const block=rt.playerStep(q.state,6);expect(block.kind).toBe('advanced');
  expect(block.state.leader?.offset).toBe(pos(3,2));expect(block.state.chnaLead?.animation).toBe(24);
  const idle=rt.playerIdle(block.state);expect(idle.kind).toBe('advanced');
  expect(idle.state.chnaLead?.animation).toBe(24);expect(idle.state.chnaLead?.cursor?.steps).toBe(1);
  expect(before.leader?.offset).toBe(pos(2,2));
 });
 it('returns to idle animation with the native HUD bit retained',()=>{
  const {rt,state}=seeded([1]);state.chnaControls!.control|=16;
  const q=rt.playerStep(state,6);expect(q.kind).toBe('advanced');
  const idle=rt.playerIdle(q.state);expect(idle.kind).toBe('advanced');expect(idle.state.chnaLead?.animation).toBe(23);
  expect(idle.state.chnaControls?.control).toBe(20);
 });
 it('returns normally on bit28 with no matching row, without inventing a script or skipping movement',()=>{
  const g={...grid,cells:grid.cells.slice()};g.cells[2*10+3]=0x10000000;
  const {rt,state}=seeded([1],g,catalog({regions:[{start:pos(7,2),end:pos(7,2),word:0x08000000}]}));
  const q=rt.playerStep(state,6);
  expect(q.kind).toBe('advanced');expect(q.state.leader?.offset).toBe(pos(3,2));
  expect(state.leader?.offset).toBe(pos(2,2));
  expect(q.state.pendingScript).toBe(undefined);expect(q.state.fieldRegion).toBe(undefined);
  expect(q.events.filter(e=>e.kind==='region-contact')).toEqual([]);
  expect(q.events.filter(e=>e.kind==='player-move').length).toBe(1);
  expect(q.state.worldSubtick).toBe(0);
  const frame=rt.fieldFrame(q.state);expect(frame.kind).toBe('advanced');
  expect(frame.state.worldSubtick).toBe(1);
 });
 it('still fails closed for a genuinely matched unowned region action',()=>{
  const g={...grid,cells:grid.cells.slice()};g.cells[23]=0x10000000;
  const {rt,state}=seeded([1],g,catalog({regions:[{start:pos(3,2),end:pos(3,2),word:0x40000005}]}));
  const q=rt.playerStep(state,6);
  expect(q.kind).toBe('blocked');expect(q.state).toBe(state);expect(q.events).toEqual([]);
 });

 it('dispatches the original region reference without assigning an actor parent, then commits only at @@',()=>{
  const g={...grid,cells:grid.cells.slice()};g.cells[23]=0x10000000;
  const {rt,state}=seeded([1],g,catalog({regions:[{start:pos(3,2),end:pos(3,2),word:0x08000000}]}));
  const q=rt.playerStep(state,6);
  expect(q.kind).toBe('script');expect(q.state.leader?.offset).toBe(pos(3,2));
  expect(q.state.pendingScript).toEqual({scene:4,slot:0,reference:0,cause:'region'});
  expect(q.events.filter(e=>e.kind==='region-contact').length).toBe(1);
  expect(state.pendingScript).toBe(undefined);expect(state.leader?.offset).toBe(pos(2,2));
  expect(rt.fieldFrame(q.state).kind).toBe('blocked');
  const vm=new ChnaWorldSession(rt,q.state,script78([0x0b,42,1,0x4040]),createScriptState());
  expect(vm.run().kind).toBe('end');const done=vm.finish();
  expect(done.script?.flags).toEqual([42]);expect(done.world.state.pendingScript).toBe(undefined);
  expect(done.world.state.worldSubtick).toBe(0);
  const frame=rt.fieldFrame(done.world.state);expect(frame.kind).toBe('advanced');
  expect(frame.state.worldSubtick).toBe(1);
 });
 it('returns from the first portal without dispatching later matching source rows',()=>{
  const g={...grid,width:40,height:25,cells:new Uint32Array(40*25)};g.cells[23]=0x10000000;
  const r={start:pos(3,2),end:pos(3,2),word:12};
  const {rt,state}=seeded([1],g,catalog({regions:[r,{...r,word:0x08000001}]}));
  const q=rt.playerStep(state,6);
  if(q.kind==='blocked')throw Error(q.reason);
  expect(q.kind).toBe('advanced');expect(q.state.entryId).toBe(6);
  expect(q.state.pendingScript).toBe(undefined);expect(q.state.fieldRegion).toBe(undefined);
  expect(q.events.filter(e=>e.kind==='region-contact').length).toBe(1);
  expect(state.entryId).toBe(4);expect(state.leader?.offset).toBe(pos(2,2));
 });
 it('commits scripts before a terminal portal but never a source row following it',()=>{
  const g={...grid,width:40,height:25,cells:new Uint32Array(40*25)};g.cells[23]=0x10000000;
  const r={start:pos(3,2),end:pos(3,2),word:0x08000000};
  const {rt,state}=seeded([1],g,catalog({regions:[r,{...r,word:12},{...r,word:0x40000005}]}));
  const first=rt.playerStep(state,6);expect(first.kind).toBe('script');
  expect(first.state.fieldRegion?.next).toBe(1);
  const m=new ChnaWorldSession(rt,first.state,script78([0x4040]),createScriptState());
  expect(m.run().kind).toBe('end');
  const q=rt.continueFieldRegion(m.finish().world.state);
  if(q.kind==='blocked')throw Error(q.reason);
  expect(q.kind).toBe('advanced');expect(q.state.entryId).toBe(6);
  expect(q.state.fieldRegion).toBe(undefined);
  expect(q.events.filter(e=>e.kind==='region-contact').length).toBe(1);
 });
 it('continues overlapping script rows in original order without reapplying movement or clocks',()=>{
  const g={...grid,cells:grid.cells.slice()};g.cells[23]=0x10000000;
  const r={start:pos(3,2),end:pos(3,2),word:0x08000000};
  const {rt,state}=seeded([1],g,catalog({regions:[r,{...r,word:0x08000001}]}));
  const first=rt.playerStep(state,6);expect(first.kind).toBe('script');
  expect(first.state.fieldRegion?.next).toBe(1);
  expect(rt.continueFieldRegion(first.state).kind).toBe('blocked');
  const vm=new ChnaWorldSession(rt,first.state,script78([0x4040]),createScriptState());
  expect(vm.run().kind).toBe('end');const done=vm.finish();
  expect(rt.fieldFrame(done.world.state).kind).toBe('blocked');
  const second=rt.continueFieldRegion(done.world.state);expect(second.kind).toBe('script');
  expect(second.state.pendingScript?.reference).toBe(1);expect(second.state.fieldRegion).toBe(undefined);
  expect(second.state.leader?.offset).toBe(pos(3,2));expect(second.state.worldSubtick).toBe(0);
 });
});

describe('Native 270F bounded raw header word',()=>{
 it('updates the first music word on all aliases, retaining isolation and fork persistence',()=>{
   const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:0,reference:0,cause:'system'};
   const m=new ChnaWorldSession(rt,s,script78([0x15,0,9999,16,33,0x4040]),createScriptState());
   const e=m.run();if(e.kind==='stopped')throw Error(e.reason);expect(e.kind).toBe('end');expect(s.world.entry(4).musicIds[0]).toBe(0);
   const q=m.finish();expect(q.world.kind).toBe('advanced');
   expect(q.world.state.world.entry(4).musicIds[0]).toBe(33);
   expect(q.world.state.world.entry(5).musicIds[0]).toBe(33);
   expect(q.world.state.world.fork().entry(5).musicIds[0]).toBe(33);
   expect(q.world.state.world.entry(6).musicIds[0]).toBe(0);
   expect(m.events.filter(e=>e.kind==='header-edit')).toEqual([{kind:'header-edit',header:132,offset:16,value:33}]);
 });
 it('refuses other raw fields without mutating the original map',()=>{
   const {rt,s}=setup([1]);s.pendingScript={scene:4,slot:0,reference:0,cause:'system'};
   const m=new ChnaWorldSession(rt,s,script78([0x15,0,9999,14,33,0x4040]),createScriptState());
   expect(m.run().kind).toBe('stopped');expect(s.world.entry(4).musicIds[0]).toBe(0);
   expect(()=>m.finish()).toThrow();
 });
});

describe('Native live position edit with shared path descriptors',()=>{
 it('preserves the allocated path, target, behavior PC and cursor and continues relative to the new anchor',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   const found=rt.chnaCommand(s,5,0x52,[7,pos(6,2),0]);
   expect(found.kind).toBe('advanced');
   const moving=rt.chnaCommand(found.state,5,0x53,[7]);expect(moving.kind).toBe('advanced');
   const before=moving.state,old=structuredClone(before.actors[5]),pool=structuredClone(before.pathPool);
   const q=rt.chnaCommand(before,5,0x15,[0x8000,65535,7,pos(3,4),0]);
   expect(q.kind).toBe('advanced');expect(offset(q.state)).toBe(pos(3,4));
   expect(q.state.actors[5].pathSlot).toBe(old.pathSlot);expect(q.state.actors[5].path).toEqual(old.path);
   expect(q.state.actors[5].target).toBe(old.target);expect(q.state.pathPool).toEqual(pool);
   expect(record(q.state).field20).toBe(record(before).field20);
   expect(q.events.some(e=>e.kind==='place'&&e.reason==='live-edit')).toBe(true);
   expect(q.events.some(e=>e.kind==='path-search'||e.kind==='move')).toBe(false);
   const next=rt.chnaCommand(q.state,5,0x53,[7]);expect(next.kind).toBe('advanced');
   expect(offset(next.state)).toBe(pos(4,4));expect(next.state.pathPool?.[0]?.cursor).toBe(2);
   expect(before.pathPool).toEqual(pool);expect(offset(before)).toBe(pos(3,2));
 });
 it('preserves an unconsumed FF at arrival even when the actor is placed elsewhere',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   const p=rt.chnaCommand(s,5,0x52,[7,pos(3,2),0]),a=rt.chnaCommand(p.state,5,0x53,[7]);
   expect(rt.chnaPathReached(a.state,7)).toBe(true);
   const q=rt.chnaCommand(a.state,5,0x15,[0x8000,65535,7,pos(4,4),0]);
   expect(q.kind).toBe('advanced');expect(rt.chnaPathReached(q.state,7)).toBe(false);
   expect(q.state.pathPool).toEqual(a.state.pathPool);expect(q.state.actors[5].pathSlot).toBe(0);
   const next=rt.chnaCommand(q.state,5,0x53,[7]);expect(next.kind).toBe('advanced');
   expect(offset(next.state)).toBe(pos(3,2));expect(next.state.pathPool?.[0]?.busy).toBe(false);
 });
 it('retains stale aliases and does not allocate/release an unrelated busy buffer',()=>{
   const {rt,s}=setup([1],grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   let a=rt.chnaCommand(s,5,0x52,[7,pos(5,2),0]);
   a=rt.chnaCommand(a.state,5,0x15,[0x8000,12,7,1]);
   a=rt.chnaCommand(a.state,5,0x52,[8,pos(7,4),0]);
   const q=rt.chnaCommand(a.state,5,0x15,[0x8000,65535,7,pos(4,5),0]);
   expect(q.kind).toBe('advanced');expect(q.state.actors[5].stalePathSlot).toBe(0);
   expect(q.state.actors[5].target).toBe(undefined);expect(q.state.pathPool).toEqual(a.state.pathPool);
   const step=rt.chnaCommand(q.state,5,0x53,[7]);expect(step.kind).toBe('advanced');
   expect(offset(step.state)).toBe(pos(4,4));expect(step.state.pathPool?.[0]?.cursor).toBe(1);
   expect(offset(step.state,6)).toBe(pos(7,7));
 });
 it('bounds the newly drawn footprint after native anchor replacement, rolling back an invalid final pose',()=>{
   const {rt,s}=setup([1]);
   const r=s.world.editHeader(132).records[5];r.field06=0x0f01;
   const q=rt.chnaCommand(s,5,0x15,[0x8000,65535,7,pos(9,2),0]);
   expect(q.kind).toBe('advanced');expect(offset(q.state)).toBe(pos(9,2));
   expect(record(q.state).field06).toBe(0x0101);
   expect(record(s).field06).toBe(0x0f01);
   const badSeed=s.world.fork();badSeed.editHeader(132).records[5].field16=0;
   const bad={...s,world:badSeed};
   const stop=rt.chnaCommand(bad,5,0x15,[0x8000,65535,7,pos(9,2),0]);
   expect(stop.kind).toBe('blocked');expect(stop.state).toBe(bad);
   expect(stop.events).toEqual([]);
 });
 it('allows hidden native live-edit staging across the row edge within allocation only',()=>{
   const {rt,s}=setup([1]);
   const r=s.world.editHeader(132).records[5];r.field08=3;r.field16=0;r.field06=0x0401;
   const q=rt.chnaCommand(s,5,0x15,[0x8000,65535,7,pos(8,2),0]);
   expect(q.kind).toBe('advanced');expect(offset(q.state)).toBe(pos(8,2));
   expect(record(q.state).field08).toBe(3);expect(record(q.state).field06).toBe(0x0401);
   expect(offset(s)).not.toBe(pos(8,2));
   const bad=rt.chnaCommand(q.state,5,0x15,[0x8000,65535,7,pos(9,grid.height-1),0]);
   expect(bad.kind).toBe('blocked');expect(bad.state).toBe(q.state);
   const active=q.state.world.fork();active.editHeader(132).records[5].field08=0;
   const activeState={...q.state,world:active};
   expect(rt.chnaCommand(activeState,5,0x15,[0x8000,65535,7,pos(8,2),0]).kind).toBe('blocked');
 });
 it('stores F6 globally, F5 only in the owning live frame, without changing packed records or inputs',()=>{
   const b=new Uint8Array(1800),v=new DataView(b.buffer);
   v.setUint32(0,8,true);b.set([68,79,77,79],4);
   for(let i=0;i<405;i++)v.setUint32(8+4*i,1640,true);
   for(let i=0;i<4;i++)v.setUint32(1640+4*i,1660,true);
   b.set([246,0,71,55,63,128,128,128,245,0,253,0,11,0,0,0,1,1,0,0,0,0,1,0,79,68,255,255],1660);
   const {rt,s}=setup([1],grid,undefined,{},undefined,catalog(),new AnimationCatalog(b));
   const q=rt.chnaCommand(s,5,0x1c,[7,1]);
   if(q.kind==='blocked')throw new Error(q.reason);expect(q.kind).toBe('advanced');expect(q.state.chnaTint).toEqual([71,55,63,128,128,128]);
   expect(q.state.actors[5].renderFlags).toBe(0x20000);expect(record(q.state).field02).toBe(0);
   expect(s.chnaTint).toBe(undefined);expect(s.actors[5].renderFlags).toBe(undefined);
   const next=rt.chnaCommand(q.state,5,0x56,[7]);
   if(next.kind==='blocked')throw new Error(next.reason);expect(next.kind).toBe('advanced');expect(next.state.chnaTint).toEqual(q.state.chnaTint);
   expect(next.state.actors[5].renderFlags).toBe(undefined);expect(record(next.state).field02).toBe(1);
   const edited=rt.chnaCommand(q.state,5,0x15,[0x8000,2,7,1]);
   expect(edited.kind).toBe('blocked');expect(edited.state).toBe(q.state);
   expect(q.state.actors[5].renderFlags).toBe(0x20000);
 });
 it('retains a field FA marker and advances the real animation without a combat callback',()=>{
   const b=new Uint8Array(1800),v=new DataView(b.buffer);
   v.setUint32(0,8,true);b.set([68,79,77,79],4);
   for(let i=0;i<405;i++)v.setUint32(8+4*i,1640,true);
   for(let i=0;i<4;i++)v.setUint32(1640+4*i,1660,true);
   b.set([253,0,11,0,0,0,1,1,0,0,0,0,250,0,1,0,79,68,2,0,79,68,255,255],1660);
   const {rt,s}=setup([1],grid,undefined,{},undefined,catalog(),new AnimationCatalog(b));
   const first=rt.chnaCommand(s,5,0x1c,[7,1]);
   if(first.kind==='blocked')throw new Error(first.reason);
   expect(first.state.actors[5].cursor?.flags).toBe(0);
   const next=rt.chnaCommand(first.state,5,0x56,[7]);
   if(next.kind==='blocked')throw new Error(next.reason);
   expect(next.kind).toBe('advanced');expect(next.state.actors[5].cursor?.flags).toBe(0x20000000);
   expect(record(next.state).field02).toBe(1);expect(record(next.state).field09).toBe(record(first.state).field09);
   expect(offset(next.state)).toBe(offset(first.state));expect(next.state.randomCursor).toBe(first.state.randomCursor);
   expect(next.state.chnaParty).toEqual(first.state.chnaParty);
   expect(next.events.map(e=>e.kind)).toEqual(['frame']);
   expect(first.state.actors[5].cursor?.flags).toBe(0);
   const third=rt.chnaCommand(next.state,5,0x56,[7]);
   if(third.kind==='blocked')throw new Error(third.reason);
   expect(record(third.state).field02).toBe(2);expect(third.state.actors[5].cursor?.flags).toBe(0x20000000);
 });
 it('does not treat a field FA marker as authorization for unsupported tile displacement',()=>{
   const b=new Uint8Array(1800),v=new DataView(b.buffer);
   v.setUint32(0,8,true);b.set([68,79,77,79],4);
   for(let i=0;i<405;i++)v.setUint32(8+4*i,1640,true);
   for(let i=0;i<4;i++)v.setUint32(1640+4*i,1660,true);
   b.set([253,0,11,0,0,0,1,1,0,0,0,0,250,0,1,0,1,1,1,0,0,0,255,255],1660);
   const {rt,s}=setup([1],grid,undefined,{},undefined,catalog(),new AnimationCatalog(b));
   const first=rt.chnaCommand(s,5,0x1c,[7,1]);
   if(first.kind==='blocked')throw new Error(first.reason);
   const next=rt.chnaCommand(first.state,5,0x56,[7]);
   expect(next.kind).toBe('blocked');expect(next.state).toBe(first.state);expect(next.events).toEqual([]);
   expect(first.state.actors[5].cursor?.flags).toBe(0);
 });
 it('uses the same live placement semantics for MAPW edits, and rolls back invalid targets',()=>{
   const {rt,s}=setup([3,pos(6,2),0,11,0x8000,65535,7,pos(3,4),0,7,1],
     grid,{offset:pos(1,1),width:1,height:1},{viewportX:0});
   const a=rt.tick(s,5);expect(a.kind).toBe('advanced');expect(a.state.actors[5].pathSlot).toBe(0);
   const q=rt.tick(a.state,5);expect(q.kind).toBe('advanced');
   expect(offset(q.state)).toBe(pos(3,4));expect(q.state.pathPool).toEqual(a.state.pathPool);
   expect(q.state.actors[5].target).toBe(pos(6,2));
   const bad=rt.chnaCommand(q.state,5,0x15,[0x8000,65535,7,0,0]);
   expect(bad.kind).toBe('blocked');expect(bad.state).toBe(q.state);expect(bad.events).toEqual([]);
   expect(q.state.pathPool).toEqual(a.state.pathPool);
 });
});


describe('Single-draft ordered frame sweep',()=>{
  function frameSeed(words:number[]){
    const {rt,s}=setup(words);
    // A later resident uses the same actual behavior. The public
    // sweep continues to expose detached per-slot snapshots.
    s.world.editHeader(132).records[6].field12=1;
    const state=rt.seedChna(s,undefined,undefined,0,{packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0});
    state.chnaParty={count:0,creativePoints:0,slots:Array.from({length:5},(_,i)=>({
      id:i===4?1:0,hp:21,maxHp:21,mp:5,maxMp:5,equipment:[151,218,6,6,0],skills:[0,6,0],level:1,experience:0,base:[8,6,25],calculated:[8,6,25],actionId:1,effectMask:0,field6D871:200,field6D8AD:1}))};
    return {rt,state};
  }
  it('keeps ordered writes, frames and public per-slot snapshot isolation',()=>{
    const {rt,state}=frameSeed([2,6,1]);
    const reference=rt.sweep(state);
    expect(reference.kind).toBe('advanced');
    const q=rt.fieldFrame(state);
    if(q.kind==='blocked')throw new Error(q.reason);
    expect(q.kind).toBe('advanced');
    expect(q.state.world.exportEdits()).toEqual(reference.state.world.exportEdits());
    expect(q.state.actors).toEqual(reference.state.actors);
    expect(q.events.filter(e=>e.kind!=='clock')).toEqual(reference.results.flatMap(r=>r.events));
    expect(record(reference.results[0].state,6).field10).toBe(0);
    expect(record(q.state,6).field10).toBe(6);
    expect(record(state,5).field10).toBe(0);
    expect(q.state.worldSubtick).toBe(1);
  });
  it('rolls back all earlier slot mutations and events if a later slot fails',()=>{
    const {rt,state}=frameSeed([2,6,1]);
    state.world.editHeader(132).records[6].field20=0x7fff;
    const before=state.world.exportEdits();
    const q=rt.fieldFrame(state);
    expect(q.kind).toBe('blocked');expect(q.state).toBe(state);
    expect(q.events).toEqual([]);expect(q.slot).toBe(6);
    expect(state.world.exportEdits()).toEqual(before);
    expect(state.worldSubtick).toBe(0);
  });
  it('suspends immediately at the first CHNA request and resumes the remaining slots only once',()=>{
    const {rt,state}=frameSeed([17,42,1]);
    const q=rt.fieldFrame(state);
    expect(q.kind).toBe('script');expect(q.nextSlot).toBe(6);
    expect(q.state.pendingScript).toEqual({scene:4,slot:5,reference:42,cause:'instruction'});
    expect(q.state.actors[6].prepared).toBe(false);
    expect(q.state.worldSubtick).toBe(0);
    const done=rt.completeChna(q.state,0);
    if(done.kind==='blocked')throw new Error(done.reason);
    const next=rt.fieldFrame(done.state,q.nextSlot);
    expect(next.kind).toBe('script');expect(next.nextSlot).toBe(7);
    expect(next.state.pendingScript?.slot).toBe(6);
    expect(record(next.state,5).field20).toBe(record(q.state,5).field20);
  });
});

// @15320 sets the native current selector to 199 for region roots;
// @1F3A1 writes only its conversation column, not the active party.
describe('Original region-root conversation register',()=>{
 it('commits a region 0A write to reserved slot199 without editing any map or party record',()=>{
   const {rt,s}=setup([1]);
   const root:MapwWorldState={...s,pendingScript:{scene:4,slot:0,reference:322,cause:'region'}};
   const q=rt.chnaCommand(root,0,0x0a,[324]);
   expect(q.kind).toBe('advanced');expect(q.state.regionConversation).toBe(324);
   expect(root.regionConversation).toBe(undefined);
   expect(q.state.world.entry(4).entities).toEqual(root.world.entry(4).entities);
   expect(q.state.actors).toEqual(root.actors);
   const committed=rt.completeChna(q.state,2);expect(committed.kind).toBe('advanced');
   expect(committed.state.regionConversation).toBe(324);expect(committed.state.pendingScript).toBe(undefined);
 });
 it('preserves ordinary explicit slot writes and rejects unknown region type/system/current-load writes',()=>{
   const {rt,s}=setup([1]);
   const root={...s,regionConversation:324,pendingScript:{scene:4,slot:0,reference:322,cause:'region' as const}};
   const q=rt.chnaCommand(root,0,0x0a,[0x8005,42]);
   expect(q.kind).toBe('advanced');expect(record(q.state).field14).toBe(42);expect(q.state.regionConversation).toBe(324);
   expect(rt.chnaCommand(root,0,1,[3]).kind).toBe('blocked');
   expect(rt.chnaCommand({...root,chnaLoads:1},0,0x0a,[7]).kind).toBe('blocked');
   expect(rt.chnaCommand({...root,pendingScript:{...root.pendingScript,cause:'system'}},0,0x0a,[7]).kind).toBe('blocked');
   const r=rt.chnaCommand(root,0,0x0a,[0]);expect(r.kind).toBe('advanced');expect(r.state.regionConversation).toBe(0);
   expect(root.regionConversation).toBe(324);
 });
});


describe('Original byte-addressed MAPW movement and raw proximity',()=>{
 it('keeps a half-cell actor anchor and native pixel remainder, without relaxing tile validation',()=>{
   const {rt,s}=setup([12,pos(5,3),0,1]);
   s.world.editHeader(s.world.entry(s.entryId).headerOffset).prefixValues[5]=pos(2,2)+2;
   const q=rt.tick(s,5);expect(q.kind).toBe('waiting');
   expect(offset(q.state)).toBe(pos(3,3)+2);expect(offset(s)).toBe(pos(2,2)+2);
   expect(originalMapByteAnchor(grid,offset(q.state))).toEqual({byteX:14,y:3,pixelX:28,pixelY:24});
   expect(()=>offsetToTile(grid,offset(q.state))).toThrow();
 });
 it('reads unaligned little-endian collision words and never silently reads past the decoded allocation',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[23]=0x00000000;g.cells[24]=0x00008000;
   const {rt,s}=setup([12,pos(5,2),0,1],g);
   s.world.editHeader(s.world.entry(s.entryId).headerOffset).prefixValues[5]=pos(2,2)+2;
   expect(readOriginalMapDword(g,pos(3,2)+2)).toBe(0x80000000);
   const q=rt.tick(s,5);expect(q.kind).toBe('waiting');expect(offset(q.state)).toBe(offset(s));
   expect(q.events.some(e=>e.kind==='collision'&&e.collision==='hard')).toBe(true);
   expect(()=>readOriginalMapDword(g,pos(9,9)+2)).toThrow();
 });
 it('uses the actual raw bit29 in a proximity probe, not rounded tile occupancy',()=>{
   const g={...grid,cells:grid.cells.slice()};g.cells[12]=0x2000;
   const {rt,s}=setup([31,1],g);
   s.world.editHeader(s.world.entry(s.entryId).headerOffset).prefixValues[5]=pos(2,2)+2;
   const q=rt.tick(s,5);expect(q.kind).toBe('script');
   expect(q.state.pendingScript?.reference).toBe(42);expect(s.pendingScript).toBe(undefined);
 });
});

// @2FEA4 calls the map scheduler before testing the global busy bank.
// The return sample fixture has a single one-cell walk and a separate FF.
function compoundReturnFixture(words:number[],gf=animation()){
 const {rt,s}=setup(words,grid,undefined,{randomCursor:5052,viewportX:0},undefined,catalog(),gf);
 const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
 const draft=rt.beginBattleMapActors(s,[4],4,true)!;
 const row={slot:5,id:7,position:pos(3,2),target:pos(2,2),direction:4,moves:0,active:true,found:true};
 const samples:import('../src/core/battle/BattleEntryGeometry.js').EvacuationReturnSample[]=[
   {phase:'prepared',sweep:0,actors:[row]},
   {phase:'sweep',sweep:1,actors:[{...row,position:row.target,moves:1}]},
   {phase:'sweep',sweep:2,actors:[{...row,position:row.target,moves:1,active:false}]},
   {phase:'final',sweep:2,actors:[{...row,position:row.target,moves:1,active:false}]}];
 const stages=rt.battleReturnGf(s,samples,[],4);
 return {rt,s,draft,samples,stages};
}
describe('Original compound victory return callback projection',()=>{
 it('reserves the return buffer, visits MAPW after each move/FF and extends until the whole bank drains',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([3,pos(9,9),0,7,1]);
   const before=rt.battleMapOverlays(draft),pool=structuredClone(draft.state.pathPool);
   const q=rt.projectBattleReturnCallbacks(draft,samples,stages,5052);
   expect(q.sweeps).toBe(5);expect(q.extraSweeps).toBe(3);
   expect(q.frames.map(f=>f.busy)).toEqual([[0],[0,1],[1],[1],[1],[],[]]);
   expect(q.frames.map(f=>f.stage.actors[0].draw)).toEqual(['none','move','release','none','none','none','none']);
   expect(q.frames.slice(1,-1).map(f=>f.summary?.tick)).toEqual([1,2,3,4,5]);
   expect(q.frames.at(-1)?.actors[0].position).toBe(pos(9,9));
   expect(q.rngAfter).toBe(5052);expect(rt.battleMapOverlays(draft)).toEqual(before);expect(draft.state.pathPool).toEqual(pool);
 });
 it('rejects a late nested callback without altering the source, even after a path release',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([2,6,17,42,1]);
   const before=rt.battleMapOverlays(draft),pool=structuredClone(draft.state.pathPool);
   expect(()=>rt.projectBattleReturnCallbacks(draft,samples,stages,5052)).toThrow('Original battle MAPW side effect not migrated: 17');
   expect(rt.battleMapOverlays(draft)).toEqual(before);expect(draft.state.pathPool).toEqual(pool);
 });
 it('rejects an inconsistent supplied GF stage before running the map callback',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([2,6,1]);
   const bad=structuredClone(stages);bad[1].actors[0].position=pos(9,9);
   expect(()=>rt.projectBattleReturnCallbacks(draft,samples,bad,5052)).toThrow('sample/GF binding');
   expect(draft.ticks).toBe(0);expect(originalPoolBusy(draft.state.pathPool!)).toEqual([]);
 });
 it('clears prior path and target descriptors at 2FD01, not only the return actor descriptor',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([7,1]);
   const a=draft.state.actors[6];writeOriginalPathBuffer(draft.state.pathPool!,0,[6,255]);
   a.pathSlot=0;a.path={start:pos(7,7),target:pos(8,7),steps:[{offset:pos(8,7),direction:6,cells:[pos(8,7)]}],index:0};a.target=pos(8,7);
   const q=rt.projectBattleReturnCallbacks(draft,samples,stages,5052);
   expect(q.frames[0].busy).toEqual([0]);expect(q.frames[0].actors[0].actor.pathSlot).toBe(undefined);
   expect(q.frames.at(-1)?.actors[0].position).toBe(pos(7,7));expect(q.sweeps).toBe(2);
   expect(a.pathSlot).toBe(0);expect(a.target).toBe(pos(8,7));expect(originalPoolBusy(draft.state.pathPool!)).toEqual([0]);
 });
});

describe('Original compound return nominal hardware timeout',()=>{
 it('allows exactly 1200 ticks and stops normally when the pool drains on sweep 80',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([3,pos(8,7),0,7,1]);
   draft.state.world.editHeader(132).records[6].field11=38;
   draft.state.actors[6].remainingDelay=1;
   const q=rt.projectBattleReturnCallbacks(draft,samples,stages,5052);
   expect(q.sweeps).toBe(80);expect(q.timing.elapsedTicks).toBe(1200);
   expect(q.timing.exitReason).toBe('pool-empty');expect(q.timing.busyAtExit).toEqual([]);
   expect(q.frames.length).toBe(82);expect(q.frames.at(-1)?.summary).toBe(undefined);
 });
 it('checks the strict unsigned timer before the empty-pool branch on sweep 81',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([3,pos(8,7),0,7,1]);
   draft.state.world.editHeader(132).records[6].field11=39;
   const q=rt.projectBattleReturnCallbacks(draft,samples,stages,5052);
   expect(q.sweeps).toBe(81);expect(q.timing.elapsedTicks).toBe(1215);
   expect(q.timing.exitReason).toBe('timer');expect(q.timing.busyAtExit).toEqual([]);
   expect(q.frames.length).toBe(83);
 });
 it('does not drain, fabricate extra GF draws, or mutate an active preserved path at timeout',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([3,pos(8,7),0,7,1]);
   draft.state.world.editHeader(132).records[6].field11=40;
   const before=rt.battleMapOverlays(draft),pool=structuredClone(draft.state.pathPool);
   const q=rt.projectBattleReturnCallbacks(draft,samples,stages,5052);
   expect(q.sweeps).toBe(81);expect(q.extraSweeps).toBe(79);expect(q.unplayedSweeps).toBe(0);
   expect(q.timing.exitReason).toBe('timer');expect(q.timing.busyAtExit).toEqual([1]);
   expect(q.frames.at(-1)?.busy).toEqual([1]);expect(q.frames.at(-1)?.summary).toBe(undefined);
   expect(q.frames.at(-1)?.stage.actors[0].draw).toBe('none');
   expect(q.frames.at(-1)?.stage.actors[0].frame).toEqual(q.frames.at(-2)?.stage.actors[0].frame);
   expect(rt.battleMapOverlays(draft)).toEqual(before);expect(draft.state.pathPool).toEqual(pool);
 });
});


describe('Original compound return deferred effects receipt',()=>{
 it('captures real GF F9/F8 from the map callback after direct GF, without relaxing the ordinary battle sweep',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([27,2,1],animation(false,false,true));
   const before=rt.battleMapOverlays(draft),pool=structuredClone(draft.state.pathPool);
   const s=structuredClone(stages);
   s[1].sounds=[{slot:5,sound:{kind:'play',id:140,parameter:1}}];
   s[2].sounds=[{slot:5,sound:{kind:'stop',id:140}}];
   expect(()=>rt.battleMapSweep(draft,5052)).toThrow('animation flag effect');
   const q=rt.projectBattleReturnCallbacks(draft,samples,s,5052);
   expect(q.effects.audioRequests).toEqual([
     {sweep:1,owner:'return-gf',slot:5,sound:{kind:'play',id:140,parameter:1}},
     {sweep:1,owner:'mapw',slot:6,sound:{kind:'play',id:7,parameter:2}},
     {sweep:1,owner:'mapw',slot:6,sound:{kind:'stop',id:7}},
     {sweep:2,owner:'return-gf',slot:5,sound:{kind:'stop',id:140}}]);
   expect(q.effects.registers.before).toEqual(q.effects.registers.after);
   expect(rt.battleMapOverlays(draft)).toEqual(before);expect(draft.state.pathPool).toEqual(pool);
   q.effects.audioRequests[0].sound.id=999;
   expect(rt.projectBattleReturnCallbacks(draft,samples,s,5052).effects.audioRequests[0].sound.id).toBe(140);
 });
 it('keeps flag and variable changes in a copied receipt and rejects all effects on a later unsupported callback',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([14,3,1,22,0,7,1]);
   const a=rt.projectBattleReturnCallbacks(draft,samples,stages,5052);
   expect(a.effects.registers.before.flags).toEqual([]);
   expect(a.effects.registers.after.flags).toEqual([3]);
   expect(a.effects.registers.after.variables[0]).toBe(7);
   expect(draft.state.globals.flags).toEqual([]);expect(draft.state.globals.variables[0]).toBe(0);
   a.effects.registers.after.flags.push(9);expect(draft.state.globals.flags).toEqual([]);
   const f=compoundReturnFixture([27,2,17,42,1],animation(false,false,true));
   const before=f.rt.battleMapOverlays(f.draft);
   expect(()=>f.rt.projectBattleReturnCallbacks(f.draft,f.samples,f.stages,5052)).toThrow('Original battle MAPW side effect not migrated: 17');
   expect(f.rt.battleMapOverlays(f.draft)).toEqual(before);expect(f.draft.ticks).toBe(0);
 });
 it('rejects audio not owned by a draw before executing any sweep',()=>{
   const {rt,draft,samples,stages}=compoundReturnFixture([2,6,1]);
   const bad=structuredClone(stages);bad[0].sounds=[{slot:5,sound:{kind:'stop',id:7}}];
   expect(()=>rt.projectBattleReturnCallbacks(draft,samples,bad,5052)).toThrow('sound owner');
   bad[0].sounds=[];bad[1].sounds=[{slot:6,sound:{kind:'stop',id:7}}];
   expect(()=>rt.projectBattleReturnCallbacks(draft,samples,bad,5052)).toThrow('sound owner');
   bad[1].sounds=[{slot:5,sound:{kind:'play',id:7,parameter:65536}}];
   expect(()=>rt.projectBattleReturnCallbacks(draft,samples,bad,5052)).toThrow('sound operand');
   expect(draft.ticks).toBe(0);
 });
});

// Diagnostic return-to-reload ownership. The saved field bank must
// never acquire the compound projection's battle buffer leases.
function returnRestoreFixture(words:number[]){
 const f=compoundReturnFixture(words);
 const q=f.rt.projectBattleReturnCallbacks(f.draft,f.samples,f.stages,5052);
 const g:import('../src/core/battle/BattleEntryGeometry.js').BattleEntryGeometry={sweeps:1,camera:{x:0,y:0},cameraTarget:{x:0,y:0},maxActivePaths:1,formation:[],evacuated:[{
  slot:5,id:7,from:pos(2,2),registeredAt:0,camera:{x:0,y:0},screenX:0,screenY:0,target:pos(3,2),position:pos(3,2),direction:6,moves:1,searches:1,failedSearches:0,poolExhaustions:0,finalWrite:false}]};
 return {...f,q,g,expected:f.rt.battleMapOverlays(f.draft)};
}
describe('Original return restoration input ownership',()=>{
 it('copies only preserved actor overlays and shared registers without importing the return actors or path bank',()=>{
   const f=returnRestoreFixture([14,3,1,22,0,7,1]);
   const q=f.rt.projectReturnRestoreInputs(f.s,f.expected,f.q,f.g);
   expect(q.discardedReturnSlots).toEqual([5]);expect(q.overlays.map(a=>a.slot)).toEqual([6]);
   expect(q.state.globals.flags).toEqual([3]);expect(q.state.globals.variables[0]).toBe(7);
   expect(q.state.randomCursor).toBe(5052);expect(q.state.actors).toEqual(f.s.actors);
   expect(q.state.world.exportEdits()).toEqual(f.s.world.exportEdits());expect(q.state.pathPool).toEqual(f.s.pathPool);
   q.state.globals.flags.push(9);q.overlays[0].record.field20=123;
   expect(f.s.globals.flags).toEqual([]);expect(f.q.frames.at(-1)?.actors[0].record.field20).not.toBe(123);
 });
 it('does not copy a live battle path into the field baseline, and leaves its cleanup for 34587',()=>{
   const f=compoundReturnFixture([3,pos(8,7),0,7,1]);
   f.draft.state.world.editHeader(132).records[6].field11=40;
   const p=f.rt.projectBattleReturnCallbacks(f.draft,f.samples,f.stages,5052);
   const {g}=returnRestoreFixture([1]);
   expect(p.timing.busyAtExit).toEqual([1]);
   const q=f.rt.projectReturnRestoreInputs(f.s,f.rt.battleMapOverlays(f.draft),p,g);
   expect(q.overlays[0].actor.pathSlot).toBe(1);expect(q.state.pathPool).toEqual(f.s.pathPool);
   expect(q.state.actors[6].pathSlot).toBe(undefined);
 });
 it('rejects a stale shared register bank and malformed outgoing RNG or flags',()=>{
   const f=returnRestoreFixture([14,3,1,22,0,7,1]);
   f.s.globals.variables[0]=1;
   expect(()=>f.rt.projectReturnRestoreInputs(f.s,f.expected,f.q,f.g)).toThrow('stale shared registers');
   f.s.globals.variables[0]=0;
   f.q.effects.registers.after.rng=5053;
   expect(()=>f.rt.projectReturnRestoreInputs(f.s,f.expected,f.q,f.g)).toThrow('random cursor');
   f.q.effects.registers.after.rng=5052;f.q.effects.registers.after.flags=[1600];
   expect(()=>f.rt.projectReturnRestoreInputs(f.s,f.expected,f.q,f.g)).toThrow('invalid shared registers');
 });
 it('rejects unowned rows, missing preserved actors and a terminal snap that disagrees with the saved map',()=>{
   const f=returnRestoreFixture([1]),bad=structuredClone(f.q);
   bad.frames.at(-1)!.stage.actors[0].position=pos(3,2);
   expect(()=>f.rt.projectReturnRestoreInputs(f.s,f.expected,bad,f.g)).toThrow('unpreserved actor mismatch');
   expect(()=>f.rt.projectReturnRestoreInputs(f.s,[],f.q,f.g)).toThrow('preserved set mismatch');
   f.q.frames.at(-1)!.actors[0].slot=5;
   expect(()=>f.rt.projectReturnRestoreInputs(f.s,f.expected,f.q,f.g)).toThrow('preserved actor mismatch');
 });
});

// @2FEA4 and @2FEA9 execute even when @2FBCC visits no preserved actors.
describe('Original return callbacks with an empty MAPW owner set',()=>{
 it('advances the shared return pool, retains direct GF sound ownership, and never invents a preserved actor',()=>{
   const {rt,s,samples,stages}=compoundReturnFixture([2,6,1]);
   s.world.editHeader(132).records[6].field09=0;
   const draft=rt.beginBattleMapActors(s,[4],4,true)!;
   expect(draft.slots).toEqual([]);
   const copy=structuredClone(stages);
   copy[1].sounds=[{slot:5,sound:{kind:'play',id:140,parameter:1}}];
   copy[2].sounds=[{slot:5,sound:{kind:'stop',id:140}}];
   const pool=structuredClone(draft.state.pathPool),before=draft.state.world.exportEdits();
   const q=rt.projectBattleReturnCallbacks(draft,samples,copy,5052);
   expect(q.sweeps).toBe(2);expect(q.timing.exitReason).toBe('pool-empty');expect(q.timing.elapsedTicks).toBe(30);
   expect(q.frames.map(f=>f.busy)).toEqual([[0],[0],[],[]]);
   expect(q.frames.map(f=>f.actors)).toEqual([[],[],[],[]]);
   expect(q.frames.slice(1,-1).map(f=>f.summary?.visited)).toEqual([0,0]);
   expect(q.effects.audioRequests).toEqual([{sweep:1,owner:'return-gf',slot:5,sound:{kind:'play',id:140,parameter:1}},{sweep:2,owner:'return-gf',slot:5,sound:{kind:'stop',id:140}}]);
   expect(q.effects.registers.before).toEqual(q.effects.registers.after);
   expect(draft.state.pathPool).toEqual(pool);expect(draft.state.world.exportEdits()).toEqual(before);
 });
});


describe('Shared original 1D8DF/31E85 preserved-map variant service',()=>{
 it('keeps cursor and reloaded delay when the requested variant is already phase2',()=>{
   const {rt,s}=setup([29,2,1],grid,undefined,{randomCursor:5052});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=5;
   const d=rt.beginBattleMapActors(s,[4,5],4)!;
   const before=structuredClone(d.state.actors[6]);
   const q=rt.battleMapSweep(d,5052);
   expect(q.summary.opcodes).toEqual({'29':1});expect(q.summary.events).toEqual([]);
   expect(record(q.draft.state,6).field20).toBe(4);
   expect(q.draft.state.actors[6]).toEqual({...before,remainingDelay:5});
   expect(d.state.actors[6]).toEqual(before);expect(record(s,6).field20).toBe(0);
 });
 it('resets only the changed variant and delay; direct GF draws then re-enter phase2 without losing the pose',()=>{
   const {rt,s}=setup([29,4,2,6,29,2,2,6,1],grid,undefined,{randomCursor:5052});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
   const base=rt.beginBattleMapActors(s,[4,5],4)!;
   let q=rt.battleMapSweep(base,5052),a=q.draft.state.actors[6];
   expect(a.variant).toBe(4);expect(a.battleMapPhase2).toBe(undefined);expect(a.cursor).toBe(undefined);
   expect(a.remainingDelay).toBe(0);expect(a.pose).toEqual(base.state.actors[6].pose);expect(q.summary.events).toEqual([]);
   q=rt.battleMapSweep(q.draft,5052);a=q.draft.state.actors[6];
   expect(a.cursor?.steps).toBe(1);expect(a.cursor?.direction).toBe(6);expect(a.variant).toBe(4);
   q=rt.battleMapSweep(q.draft,5052);a=q.draft.state.actors[6];
   expect(a.battleMapPhase2).toBe(true);expect(a.variant).toBe(undefined);expect(a.cursor).toBe(undefined);
   expect(q.summary.events).toEqual([]);expect(a.remainingDelay).toBe(0);
   q=rt.battleMapSweep(q.draft,5052);expect(q.draft.state.actors[6].cursor?.steps).toBe(1);
   expect(record(q.draft.state,6).field20).toBe(16);expect(offset(q.draft.state,6)).toBe(offset(base.state,6));
   expect(base.state.actors[6].battleMapPhase2).toBe(true);expect(record(s,6).field20).toBe(0);
 });
 it('uses the same direct GF variant service during the isolated restored-map sweep',()=>{
   const {rt,s}=setup([29,2,2,6,1],grid,undefined,{randomCursor:5052,viewportX:0});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
   s.actors[6].prepared=true;s.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};
   const q=rt.projectPostRestoreUpdates(s);
   expect(q[0].summary.opcodes).toEqual({'29':1});expect(q[0].state.actors[6].variant).toBe(2);
   expect(q[0].state.actors[6].cursor).toBe(undefined);
   expect(q[1].state.actors[6].cursor?.steps).toBe(1);expect(q[1].state.actors[6].cursor?.direction).toBe(6);
   expect(q[19].state.actors[6].variant).toBe(2);expect(record(q[19].state,6).field12).toBe(0);
   expect(s.actors[6].variant).toBe(undefined);expect(record(s,6).field20).toBe(0);
 });
 it('rejects unsupported high words without publishing the partial sweep',()=>{
   const {rt,s}=setup([29,7,1],grid,undefined,{randomCursor:5052});
   const r=s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=5;
   const d=rt.beginBattleMapActors(s,[4,5],4)!;
   const before=rt.battleMapOverlays(d);
   expect(()=>rt.battleMapSweep(d,5052)).toThrow('Unimplemented GF variant 7');
   expect(rt.battleMapOverlays(d)).toEqual(before);expect(d.ticks).toBe(0);
   expect(d.state.randomCursor).toBe(5052);expect(record(s,6).field20).toBe(0);
 });
});

describe('Bounded MAPW accelerated exit and raw screen facing services',()=>{
 const fixture=(words:number[],leader?:MapwWorldState['leader'],viewportX?:number)=>{
   const f=setup(words,grid,leader,{randomCursor:5052,viewportX});
   const r=f.s.world.editHeader(132).records[6];r.field09=2;r.field12=1;r.field11=0;
   return {...f,d:f.rt.beginBattleMapActors(f.s,[4,5],4)!};
 };
 it('advances accelerated battle PC with no descriptor even without a screen seed',()=>{
   const {rt,d}=fixture([28,1]);const before=structuredClone(d.state.actors[6]);
   const q=rt.battleMapSweep(d,5052);
   expect(q.summary.opcodes).toEqual({'28':1});expect(q.summary.events).toEqual([]);
   expect(record(q.draft.state,6).field20).toBe(2);expect(q.draft.state.actors[6]).toEqual(before);
   expect(record(d.state,6).field20).toBe(0);
 });
 it('releases an exclusively owned FF terminal descriptor without moving or reading viewport',()=>{
   const {rt,d}=fixture([28,1]);const a=d.state.actors[6];a.pathSlot=0;a.target=pos(7,7);
   writeOriginalPathBuffer(d.state.pathPool!,0,[255]);
   const q=rt.battleMapSweep(d,5052);
   expect(q.summary.events).toEqual([]);expect(record(q.draft.state,6).field20).toBe(2);
   expect(q.draft.state.actors[6].pathSlot).toBe(undefined);expect(q.draft.state.actors[6].target).toBe(pos(7,7));
   expect(q.draft.state.pathPool![0]?.busy).toBe(false);expect(q.draft.state.pathPool![0]?.cursor).toBe(0);
   expect(d.state.pathPool![0]?.busy).toBe(true);expect(d.state.actors[6].pathSlot).toBe(0);
 });
 it('rejects a moving or aliased terminal battle path without publishing',()=>{
   for(const [bytes,alias] of [[[6,255],false],[[255],true]] as [number[],boolean][]){
     const {rt,d}=fixture([28,1]);d.state.actors[6].pathSlot=0;
     writeOriginalPathBuffer(d.state.pathPool!,0,bytes);
     if(alias)d.state.actors[5].stalePathSlot=0;
     const before=structuredClone(d.state.pathPool);
     expect(()=>rt.battleMapSweep(d,5052)).toThrow('exclusive terminal descriptor');
     expect(d.state.pathPool).toEqual(before);expect(record(d.state,6).field20).toBe(0);
   }
 });
 it('requires actual unsigned BF59/AA01 inputs in mode 1 and draws exactly once',()=>{
   const {rt,d}=fixture([30,1],{offset:pos(1,1),width:1,height:1},0);
   const before=structuredClone(d.state.actors[6]);
   for(const input of [undefined,{leaderScreenX:10,actorScreenX:{}},{leaderScreenX:-1,actorScreenX:{6:0}}])
     expect(()=>rt.battleMapSweep(d,5052,false,input)).toThrow('explicit BF59/AA01');
   for(const [actor,lead,dir] of [[0,0,6],[0xfffffff8,8,4],[8,0xfffffff8,6]]){
     const q=rt.battleMapSweep(d,5052,false,{leaderScreenX:lead,actorScreenX:{6:actor}});
     expect(record(q.draft.state,6).field10).toBe(dir);expect(record(q.draft.state,6).field20).toBe(2);
     expect(q.summary.events.map(e=>e.kind)).toEqual(['frame']);expect(q.summary.rngAfter).toBe(5052);
     expect(()=>rt.battleMapSweep(d,5052)).toThrow('explicit BF59/AA01');
   }
   expect(d.state.actors[6]).toEqual(before);expect(record(d.state,6).field20).toBe(0);
 });
 it('preserves raw byte residue in field facing without adding sprite offsets',()=>{
   const {rt,s}=setup([30,1],grid,{offset:pos(2,2),width:1,height:1},{viewportX:0});
   s.world.editHeader(132).prefixValues[5]=pos(2,2)+1;
   const q=rt.tick(s,5);expect(q.kind).toBe('advanced');expect(record(q.state,5).field10).toBe(4);
 });
 it('runs facing and an empty accelerated path in the isolated restored-map sweeps',()=>{
   const {rt,s}=fixture([30,28,1],{offset:pos(1,1),width:1,height:1},0);
   s.actors[6].prepared=true;s.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   s.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};
   const q=rt.projectPostRestoreUpdates(s);
   expect(q[0].summary.opcodes).toEqual({'30':1});expect(record(q[0].state,6).field10).toBe(4);
   expect(q[1].summary.opcodes).toEqual({'28':1});expect(record(q[1].state,6).field20).toBe(4);
   expect(record(q[19].state,6).field12).toBe(0);expect(record(s,6).field20).toBe(0);
   // Restored mode 2 has the ordinary viewport and collision owner;
   // it may use the existing active path implementation, unlike mode 1.
   const m=fixture([28,1],{offset:pos(1,1),width:1,height:1},0),ms=m.s;
   ms.actors[6].prepared=true;ms.actors[6].pathSlot=0;
   writeOriginalPathBuffer(ms.pathPool!,0,[6,255]);
   ms.pendingScript={scene:4,slot:5,reference:42,cause:'interaction'};
   ms.chnaCamera={x:0,y:0,targetX:0,targetY:0,frame:0};
   const moved=m.rt.projectPostRestoreUpdates(ms);
   expect(offset(moved[0].state,6)).toBe(pos(8,7));expect(record(moved[0].state,6).field20).toBe(0);
   expect(moved[1].state.pathPool![0]?.busy).toBe(false);expect(record(moved[1].state,6).field20).toBe(2);
   expect(offset(ms,6)).toBe(pos(7,7));expect(ms.pathPool![0]?.busy).toBe(true);
 });
});

describe('Original compound return for a static map WSK',()=>{
 it('seeds a zero GF from packed geometry and retains path and MAPW ownership',()=>{
   const {rt,s,samples}=compoundReturnFixture([7,1]);
   const r=s.world.editHeader(s.world.entry(s.entryId).headerOffset).records[5];
   r.field00=11;r.field16=0;r.field02=0;r.field06=0x0101;r.signed04=0;r.signed05=0;
   for(const sample of samples)sample.actors[0].id=11;
   delete s.actors[5].pose;delete s.actors[5].cursor;
   const draft=rt.beginBattleMapActors(s,[4],4,true)!;
   const before=structuredClone(s.world.entry(s.entryId).entities.records[5]);
   const stages=rt.battleReturnGf(s,samples,[],4);
   expect(stages.map(x=>x.actors[0].frame.spriteId)).toEqual([11,11,11,11]);
   expect(stages.map(x=>x.actors[0].frame.frameWord)).toEqual([0,0,0,0]);
   expect(stages.map(x=>x.actors[0].draw)).toEqual(['none','move','release','none']);
   const q=rt.projectBattleReturnCallbacks(draft,samples,stages,5052);
   expect(q.sweeps).toBe(2);expect(q.timing.exitReason).toBe('pool-empty');
   expect(q.frames.at(-1)?.stage.actors[0].position).toBe(samples[0].actors[0].target);
   expect(s.world.entry(s.entryId).entities.records[5]).toEqual(before);
 });
});
