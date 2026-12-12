import {replayOriginalBattleRetreat,type OriginalRetreatSample} from '../src/core/battle/RetreatPathRuntime.js';
import {describe,it,expect} from 'vitest';
import {stepBattleRetreatPath,sweepBattleRetreat,finishBattleRetreat,replayStraightBattleRetreat,type RetreatActor} from '../src/compat/campaign/save/RetreatPathRuntime.js';
import {projectNpcOccupancy,projectRestoredEntity} from '../src/core/save/RestoreEntityGeometry.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame} from '../src/core/scene/Animation.js';
const grid=():TileGrid=>({width:40,height:25,dataOffset:20,cells:new Uint32Array(1000)});
const off=(x:number,y:number)=>20+4*(40*y+x);
const actor=(extra:Partial<RetreatActor>={}):RetreatActor=>({slot:0,entityId:435,type:2,flags:0,positionOffset:off(5,5),targetOffset:off(8,5),
 screenX:40,screenY:40,direction:6,movementWord:12,path:{bytes:[6,6,6,255],cursor:0,poolSlot:0},...extra});
describe('Original 1D10F / 33D2E battle path loop numeric subset',()=>{
 it('skips zero bytes and consumes adjacent perpendicular moves in one call',()=>{
   const g=grid(),a=actor({path:{bytes:[0,8,6,0,2,255],cursor:0,poolSlot:0}});
   const r=stepBattleRetreatPath(g,a);expect(r.cells).toEqual([off(5,4),off(6,4)]);
   expect(r.actor.positionOffset).toBe(off(6,4));expect(r.actor.direction).toBe(6);
   expect([r.actor.screenX,r.actor.screenY,r.actor.movementWord,r.actor.path?.cursor]).toEqual([48,32,10,3]);
   expect(a.positionOffset).toBe(off(5,5));expect(a.path?.cursor).toBe(0);
 });
 it('does not combine orthogonal bytes separated by a zero',()=>{
   const r=stepBattleRetreatPath(grid(),actor({path:{bytes:[6,0,8,255],cursor:0,poolSlot:0}}));
   expect(r.cells).toEqual([off(6,5)]);expect(r.actor.path?.cursor).toBe(1);
 });
 it('does not release until a later call reads FF',()=>{
   const g=grid(),a=actor({path:{bytes:[6,255],cursor:0,poolSlot:7}}),r=stepBattleRetreatPath(g,a);
   expect(r.kind).toBe('moved');expect(r.actor.path?.cursor).toBe(1);
   const end=stepBattleRetreatPath(g,r.actor);expect(end.kind).toBe('released');expect(end.actor.path).toBe(undefined);
 });
 it('in combat ignores normal collision bits but not out-of-map accesses',()=>{
   const g=grid();g.cells[5*40+6]=0xaa000000;
   expect(stepBattleRetreatPath(g,actor()).actor.positionOffset).toBe(off(6,5));
   expect(()=>stepBattleRetreatPath(g,actor({positionOffset:off(39,5)}))).toThrow();
 });
 it('uses strict >600 timeout and counts skipped active path owners',()=>{
   const g=grid(),a=actor({type:3}),b=actor({slot:1,flags:2,path:{bytes:[255],cursor:0,poolSlot:1}});
   const r=sweepBattleRetreat(g,[a,b],600);expect(r.activePaths).toBe(2);expect(r.exit).toBe(undefined);
   expect(sweepBattleRetreat(g,[a,b],601).exit).toBe('timeout');
   expect(()=>finishBattleRetreat(g,r.actors,600)).toThrow();
   const final=finishBattleRetreat(g,r.actors,601);expect(final[0].positionOffset).toBe(a.targetOffset);
   expect(final[1].positionOffset).toBe(b.positionOffset);
 });
 it('finalizes nonzero targets on any type but not flag2 or zero target',()=>{
   const g=grid(),aa=[actor({type:3,path:undefined}),actor({slot:1,flags:2,path:undefined}),actor({slot:2,targetOffset:0,path:undefined})];
   expect(finishBattleRetreat(g,aa,0).map(a=>a.positionOffset)).toEqual([off(8,5),off(5,5),off(5,5)]);
   expect(aa[0].positionOffset).toBe(off(5,5));
 });
 it('rejects bad byte buffers, duplicate pool ownership and order',()=>{
   const g=grid();expect(()=>stepBattleRetreatPath(g,actor({path:{bytes:[6,9,255],cursor:0,poolSlot:0}}))).toThrow();
   expect(()=>sweepBattleRetreat(g,[actor(),actor({slot:1})],0)).toThrow();
   expect(()=>sweepBattleRetreat(g,[actor({slot:1}),actor()],0)).toThrow();
 });
 it('observes the same marked-path sweeps without changing the historical result',()=>{
   const g=grid(),geometry=[{sourceSlot:0,entityId:435,entityType:2,flags:4,positionOffset:off(5,5),direction:6}];
   const samples:OriginalRetreatSample[]=[];
   const plain=replayOriginalBattleRetreat(g,geometry,off(8,6));
   const r=replayOriginalBattleRetreat(g,geometry,off(8,6),s=>samples.push(s));
   expect(r).toEqual(plain);expect(samples.length).toBe(r.sweeps+2);
   expect(samples[0].phase).toBe('prepared');expect(samples[0].actors[0].position).toBe(off(5,5));
   expect(samples.at(-2)?.actors[0].pathActive).toBe(false);
   expect(samples.at(-1)?.phase).toBe('final');expect(samples.at(-1)?.actors[0].position).toBe(r.actors[0].target);
   expect(samples.at(-1)?.actors[0].moves).toBe(r.actors[0].moves);
   expect(geometry[0].positionOffset).toBe(off(5,5));
   const modified=replayOriginalBattleRetreat(g,geometry,off(8,6),s=>{s.actors[0].position=0;});
   expect(modified).toEqual(plain);
 });
 it('replays a clean horizontal path with one final release sweep',()=>{
   const g=grid(),r=replayStraightBattleRetreat(g,[{sourceSlot:0,entityId:435,entityType:2,flags:4,positionOffset:off(5,5)}],off(8,6));
   expect(r.paths[0].bytes).toEqual([6,6,6,255]);expect(r.sweeps).toBe(4);
   expect(r.frames[3][0].pathActive).toBe(true);expect(r.frames[4][0].pathActive).toBe(false);
   expect(r.final).toEqual([{slot:0,entityId:435,x:8,y:5}]);expect(r.complete).toBe(false);
   g.cells[5*40+6]=0x10000;expect(()=>replayStraightBattleRetreat(g,[{sourceSlot:0,entityId:435,entityType:2,flags:4,positionOffset:off(5,5)}],off(8,6))).toThrow();
 });
});
describe('Original entity geometry and occupancy subset',()=>{
 it('clears only bits25/27 and marks type-dependent footprint, ignoring party/hidden slots',()=>{
   const g=grid();g.cells[41]=0xfa000123;
   const r=projectNpcOccupancy(g,[{slot:5,type:2,positionOffset:off(1,1),width:1,height:1}],
    [{slot:0,type:2,positionOffset:off(1,1),width:1,height:1},{slot:5,type:16,positionOffset:off(2,1),width:1,height:1},
     {slot:6,type:23,positionOffset:off(3,1),width:1,height:1},{slot:7,type:3,positionOffset:off(4,1),width:1,height:1}]);
   expect(r.grid.cells[41]).toBe(0xf0000123);expect(r.grid.cells[42]).toBe(0x08000000);
   expect(r.grid.cells[43]).toBe(0x82000000);expect(r.grid.cells[44]).toBe(0);
   expect(g.cells[41]).toBe(0xfa000123);
 });
 it('replaces prior tile displacement, while screen coordinates use base anchor',()=>{
   const g=grid(),f:AnimationFrame={spriteId:1,frameIndex:0,frameWord:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:1,tileOffsetY:1,footprintWidth:1,footprintHeight:1};
   const c:AnimationCursor={id:1,direction:6,party:false,start:0,nextOffset:8,frame:f,steps:1,flags:0,cycleEnd:false};
   const anim={step:(p:AnimationCursor)=>({cursor:{...p,frame:{...p.frame,tileOffsetX:2,tileOffsetY:0}},sounds:[],skippedBattleWords:[],commands:[]})} as unknown as AnimationCatalog;
   const r=projectRestoredEntity(g,off(5,5),{x:1,y:2},c,anim,5,2);
   expect(r.oldDisplacement).toBe(164);expect(r.displacement).toBe(8);
   expect(r.positionOffset).toBe(off(7,5));expect(r.screen).toEqual({x:32,y:24});
   expect(c.frame.tileOffsetX).toBe(1);expect(r.complete).toBe(false);
 });
});
