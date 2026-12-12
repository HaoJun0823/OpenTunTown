import {describe,it,expect} from 'vitest';
import {projectOriginalEvacuationGf,returnGfRegisters,type EvacuationGfSeed} from '../src/core/battle/OriginalEvacuationGf.js';
import type {EvacuationReturnSample} from '../src/core/battle/BattleEntryGeometry.js';
import type {AnimationCatalog,AnimationFrame,AnimationStep} from '../src/core/scene/Animation.js';
const frame:AnimationFrame={spriteId:1,frameIndex:0,frameWord:0,flipX:false,offsetX:-8,offsetY:-16,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
const seed:EvacuationGfSeed={slot:5,id:42,animation:12,direction:4,frame,phase2:true};
const actor={slot:5,id:42,position:0,target:12,direction:4,moves:0,active:true,found:true};
const samples:EvacuationReturnSample[]=[{phase:'prepared',sweep:0,actors:[actor]},
 {phase:'sweep',sweep:1,actors:[{...actor,position:4,moves:1}]},
 {phase:'sweep',sweep:2,actors:[{...actor,position:12,moves:3}]},
 {phase:'sweep',sweep:3,actors:[{...actor,position:12,moves:3,active:false}]},
 {phase:'final',sweep:3,actors:[{...actor,position:12,moves:3,active:false}]}];
function fake(){
 const calls:unknown[]=[];
 const animations:Pick<AnimationCatalog,'battleStep'>={battleStep(id,variant,direction,initial,registers,previous):AnimationStep{
   calls.push({id,variant,direction,previous:previous?.steps,phase:registers.phaseWord});
   const steps=(previous?.steps??0)+1;
   return {cursor:{id,direction,party:false,start:0,nextOffset:steps,frame:{...initial,frameIndex:steps},steps,flags:0,cycleEnd:false},sounds:[],skippedBattleWords:[],commands:[],battleRegisters:{phaseWord:registers.phaseWord+1,movementWord:0}};
 }};return {calls,animations};
}
describe('Original return GF direct draw projection',()=>{
 it('moves including a paired step draw once; FF resets cursor; final write does not draw',()=>{
  const f=fake(),r=projectOriginalEvacuationGf(samples,[seed],f.animations,()=>{});
  expect(r.map(s=>s.actors[0].draw)).toEqual(['none','move','move','release','none']);
  expect(r.map(s=>s.actors[0].frame.frameIndex)).toEqual([0,1,2,1,1]);
  expect(f.calls).toEqual([{id:12,variant:2,direction:4,previous:undefined,phase:0},{id:12,variant:2,direction:4,previous:1,phase:1},{id:12,variant:2,direction:4,previous:undefined,phase:2}]);
 });
 it('direction change resets cursor and explicit base variant remains base',()=>{
  const f=fake(),s=structuredClone(samples);for(let i=2;i<s.length;i++)s[i].actors[0].direction=6;
  const r=projectOriginalEvacuationGf(s,[{...seed,phase2:false}],f.animations,()=>{});
  expect(r.map(s=>s.actors[0].frame.frameIndex)).toEqual([0,1,1,1,1]);
  expect(f.calls).toEqual([{id:12,variant:0,direction:4,previous:undefined,phase:0},{id:12,variant:0,direction:6,previous:undefined,phase:1},{id:12,variant:0,direction:6,previous:undefined,phase:2}]);
 });
 it('copies samples and seed; validating and mutating output do not alter the input',()=>{
  const before=structuredClone({samples,seed}),f=fake(),r=projectOriginalEvacuationGf(samples,[seed],f.animations,()=>{});
  r[0].actors[0].frame.offsetX=100;r[0].actors[0].position=999;
  expect({samples,seed}).toEqual(before);expect(r[1].actors[0].frame.offsetX).toBe(-8);
 });
 it('blocks a failed allocation or unsupported final target teleport',()=>{
  const f=fake(),s=structuredClone(samples);s[0].actors[0].found=false;
  expect(()=>projectOriginalEvacuationGf(s,[seed],f.animations,()=>{})).toThrow('path/actor');
  const t=structuredClone(samples);t[4].actors[0].position=16;
  expect(()=>projectOriginalEvacuationGf(t,[seed],f.animations,()=>{})).toThrow('not a walked path');
 });
 it('blocks invalid actor identity, movement and missing resource frames',()=>{
  const f=fake(),s=structuredClone(samples);s[1].actors[0].id=43;
  expect(()=>projectOriginalEvacuationGf(s,[seed],f.animations,()=>{})).toThrow('path/actor');
  const t=structuredClone(samples);t[1].actors[0].position=0;
  expect(()=>projectOriginalEvacuationGf(t,[seed],f.animations,()=>{})).toThrow('transition');
  expect(()=>projectOriginalEvacuationGf(samples,[seed],f.animations,()=>{throw Error('Missing sprite')})).toThrow('Missing sprite');
 });
 it('preserves local FC/FB registers but rejects external side effects',()=>{
  const f=fake(),q=f.animations.battleStep(12,2,4,frame,{phaseWord:0,movementWord:0});
  expect(returnGfRegisters(q)).toEqual({phaseWord:1,movementWord:0});
  expect(()=>returnGfRegisters({...q,sounds:[{kind:'play',id:1,parameter:0}]})).toThrow('side effect');
  expect(()=>returnGfRegisters({...q,battleRegisters:{phaseWord:1,movementWord:0,videoFills:[1]}})).toThrow('side effect');
 });
});


describe('Original return GF deferred F9/F8 requests',()=>{
 it('collects only the actually drawn stages in actor order, including the FF draw, with no seed/final request',()=>{
  const f=fake(),base=f.animations.battleStep.bind(f.animations);
  const first={kind:'play' as const,id:140,parameter:1};
  const last={kind:'stop' as const,id:140};
  let count=0;
  f.animations.battleStep=(...args)=>{const q=base(...args);count++;return {...q,sounds:count===1?[first]:count===3?[last]:[]};};
  const r=projectOriginalEvacuationGf(samples,[seed],f.animations,()=>{});
  expect(r.map(s=>s.sounds??[])).toEqual([[],[{slot:5,sound:first}],[],[{slot:5,sound:last}],[]]);
  first.id=1;expect(r[1].sounds![0].sound.id).toBe(140);
 });
 it('rejects malformed F9 parameters and other external effects even when deferring sound',()=>{
  const f=fake(),base=f.animations.battleStep.bind(f.animations);
  f.animations.battleStep=(...args)=>({...base(...args),sounds:[{kind:'play',id:7,parameter:65536}]});
  expect(()=>projectOriginalEvacuationGf(samples,[seed],f.animations,()=>{})).toThrow('sound operand');
  f.animations.battleStep=(...args)=>({...base(...args),battleRegisters:{phaseWord:0,movementWord:0,videoFills:[15]},sounds:[{kind:'stop',id:7}]});
  expect(()=>projectOriginalEvacuationGf(samples,[seed],f.animations,()=>{})).toThrow('side effect');
 });
});

describe('Original return GF zero selector @1C779',()=>{
 it('moves and releases a static WSK actor without calling the GF directory',()=>{
   for(const animation of [0,0x8000]){
     const f=fake(),s=structuredClone(samples);
     for(let i=2;i<s.length;i++)s[i].actors[0].direction=6;
     const staticSeed={...seed,animation};
     const before=structuredClone(staticSeed);
     const r=projectOriginalEvacuationGf(s,[staticSeed],f.animations,()=>{});
     expect(r.map(q=>q.actors[0].position)).toEqual([0,4,12,12,12]);
     expect(r.map(q=>q.actors[0].direction)).toEqual([4,4,6,6,6]);
     expect(r.map(q=>q.actors[0].draw)).toEqual(['none','move','move','release','none']);
     expect(r.every(q=>JSON.stringify(q.actors[0].frame)===JSON.stringify(frame))).toBe(true);
     expect(r.every(q=>q.sounds===undefined)).toBe(true);
     expect(f.calls).toEqual([]);expect(staticSeed).toEqual(before);
   }
 });
 it('rejects a zero selector with explicit animation ownership or invalid packed pose',()=>{
   const f=fake();
   expect(()=>projectOriginalEvacuationGf(samples,[{...seed,animation:0,phase2:false}],f.animations,()=>{})).toThrow('static return GF seed');
   expect(()=>projectOriginalEvacuationGf(samples,[{...seed,animation:0,registers:{phaseWord:0,movementWord:0}}],f.animations,()=>{})).toThrow('static return GF seed');
   expect(()=>projectOriginalEvacuationGf(samples,[{...seed,animation:0,frame:{...frame,spriteId:0}}],f.animations,()=>{})).toThrow('geometry');
   expect(f.calls).toEqual([]);
 });
});
