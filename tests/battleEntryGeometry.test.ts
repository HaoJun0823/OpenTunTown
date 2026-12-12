import {describe,it,expect} from 'vitest';
import {originalEvacuationCandidate,originalEvacuationScreen,originalEvacuationTarget,replayOriginalBattleEntry,replayOriginalEvacuationReturn,type EntryGeometryActor} from '../src/core/battle/BattleEntryGeometry.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid:TileGrid={width:100,height:40,dataOffset:20,cells:new Uint32Array(4000)};
const pos=(x:number,y:number)=>grid.dataOffset+4*(y*grid.width+x);
const actor=(slot=5,x=20,y=20,extra:Partial<EntryGeometryActor>={}):EntryGeometryActor=>({
 slot,id:1000+slot,type:0,flags:0,behavior:1,position:pos(x,y),direction:6,pixelX:0,pixelY:0,...extra
});
describe('Original battle entry geometry 2FD50/2FF41',()=>{
 it('uses mask1, original type exclusions, nonzero behavior and executable hidden identities',()=>{
  for(const type of [0,2,5,7,9,12,16,17,22,23,24])expect(originalEvacuationCandidate(actor(5,20,20,{type}))).toBe(true);
  for(const type of [3,8,13,14])expect(originalEvacuationCandidate(actor(5,20,20,{type}))).toBe(false);
  for(const flags of [1,3,5])expect(originalEvacuationCandidate(actor(5,20,20,{flags}))).toBe(false);
  expect(originalEvacuationCandidate(actor(5,20,20,{flags:2}))).toBe(true);
  for(const id of [0x143,0x144,0x14d,0x14e,0x139,0x13a,0x13b,0x13c])expect(originalEvacuationCandidate(actor(5,20,20,{id}))).toBe(false);
  expect(originalEvacuationCandidate(actor(4))).toBe(false);
  expect(originalEvacuationCandidate(actor(5,20,20,{behavior:0}))).toBe(false);
 });
 it('uses exact unsigned visibility margins and base-X rather than sprite pixel-X for choosing the exit',()=>{
  const c={x:20,y:10};
  for(const x of [-100,319])for(const y of [-100,199])
   expect(originalEvacuationScreen(actor(5,20,10,{pixelX:x,pixelY:y}),grid,c).visible).toBe(true);
  for(const [x,y] of [[-101,0],[320,0],[0,-101],[0,200]])
   expect(originalEvacuationScreen(actor(5,20,10,{pixelX:x,pixelY:y}),grid,c).visible).toBe(false);
  for(const x of [-8,0,159,60001])expect(originalEvacuationTarget(x,1,2)).toBe(1);
  for(const x of [160,320,60000])expect(originalEvacuationTarget(x,1,2)).toBe(2);
  const a=actor(5,39,10,{pixelX:30}),screen=originalEvacuationScreen(a,grid,c);
  expect(screen.visible).toBe(true);expect(screen.x).toBe(152);expect(originalEvacuationTarget(screen.x,1,2)).toBe(1);
 });
 it('registers newly visible actors once, in scan order, and shares formation and evacuation path slots',()=>{
  const actors=[actor(0,1,10,{behavior:0}),actor(5,20,10),actor(6,45,10),actor(7,20,10,{flags:1})];
  const before=structuredClone(actors);
  const q=replayOriginalBattleEntry(grid,actors,[{slot:0,target:pos(90,10)}],{x:0,y:0},{x:30,y:0},pos(0,10),pos(70,10));
  expect(q.evacuated.map(x=>x.slot)).toEqual([5,6]);expect(q.evacuated[0].registeredAt).toBe(1);
  expect(q.evacuated[1].registeredAt).toBe(7);
  expect(q.maxActivePaths).toBe(3);expect(q.evacuated.every(x=>!x.finalWrite)).toBe(true);
  expect(q.formation[0].position).toBe(pos(90,10));expect(actors).toEqual(before);
  const ret=replayOriginalEvacuationReturn(grid,q);
  expect(ret.actors.map(x=>x.position)).toEqual([pos(20,10),pos(45,10)]);
  expect(ret.actors.every(x=>x.found&&!x.finalWrite)).toBe(true);
  expect(ret.maxActivePaths).toBe(2);
 });
 it('observes the actual return sweeps without changing the existing result',()=>{
  const q=replayOriginalBattleEntry(grid,[actor(0,1,10,{behavior:0}),actor(5,20,10)], [{slot:0,target:pos(40,10)}],{x:0,y:0},{x:0,y:0},pos(0,10),pos(70,10));
  const samples:import('../src/core/battle/BattleEntryGeometry.js').EvacuationReturnSample[]=[];
  const plain=replayOriginalEvacuationReturn(grid,q);
  const traced=replayOriginalEvacuationReturn(grid,q,s=>samples.push(s));
  expect(traced).toEqual(plain);expect(samples.length).toBe(plain.sweeps+2);
  expect(samples[0].phase).toBe('prepared');expect(samples[0].actors[0].position).toBe(q.evacuated[0].position);
  expect(samples.at(-2)?.actors[0].active).toBe(false);
  expect(samples.at(-1)?.actors[0].position).toBe(plain.actors[0].target);
  expect(samples.at(-1)?.actors[0].moves).toBe(plain.actors[0].moves);
  expect(replayOriginalEvacuationReturn(grid,q,s=>{s.actors[0].position=0;})).toEqual(plain);
 });
 it('does not continue scanning just to reach the camera target after the path pool empties',()=>{
  const q=replayOriginalBattleEntry(grid,[actor(0,1,1,{behavior:0}),actor(5,80,10)],
   [{slot:0,target:pos(1,1)}],{x:0,y:0},{x:60,y:0},pos(0,10),pos(70,10));
  expect(q.sweeps).toBe(1);expect(q.camera).toEqual({x:1,y:0});expect(q.evacuated).toEqual([]);
 });
 it('handles 40 occupied path slots, then performs the original final write without fabricating a move',()=>{
  const actors=Array.from({length:40},(_,i)=>actor(i,0,10,{behavior:0}));actors.push(actor(40,20,10));
  const q=replayOriginalBattleEntry(grid,actors,actors.slice(0,40).map(a=>({slot:a.slot,target:pos(80,10)})),
   {x:0,y:0},{x:0,y:0},pos(0,10),pos(70,10));
  expect(q.maxActivePaths).toBe(40);expect(q.evacuated[0].poolExhaustions).toBe(1);
  expect(q.evacuated[0].moves).toBe(0);expect(q.evacuated[0].finalWrite).toBe(true);
  expect(q.evacuated[0].position).toBe(pos(70,10));
 });
 it('records failed searches and final writes separately, and rejects out-of-map targets and unsupported mask2 overlap',()=>{
  const big:TileGrid={width:600,height:25,dataOffset:20,cells:new Uint32Array(15000)};
  const a=actor(5,0,0,{position:20});
  const q=replayOriginalBattleEntry(big,[a],[],{x:0,y:0},{x:0,y:0},20+599*4,20);
  expect(q.evacuated[0].failedSearches).toBe(1);expect(q.evacuated[0].moves).toBe(0);
  expect(q.evacuated[0].finalWrite).toBe(true);
  const ret=replayOriginalEvacuationReturn(big,q);expect(ret.actors[0].found).toBe(false);
  expect(ret.actors[0].finalWrite).toBe(true);expect(ret.actors[0].position).toBe(20);
  expect(()=>replayOriginalBattleEntry(grid,[actor(5,0,0)],[],{x:0,y:0},{x:0,y:0},0,pos(70,10))).toThrow();
  expect(()=>replayOriginalBattleEntry(grid,[actor(5,0,0,{flags:2})],[],{x:0,y:0},{x:0,y:0},pos(1,0),pos(70,10))).toThrow();
  expect(()=>replayOriginalBattleEntry(grid,Array.from({length:25},(_,i)=>actor(i+5,1,0)),[],{x:0,y:0},{x:0,y:0},pos(1,0),pos(70,10))).toThrow();
 });
});
