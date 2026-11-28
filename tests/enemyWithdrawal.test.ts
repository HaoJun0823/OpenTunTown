import {describe,it,expect} from 'vitest';
import {projectRetreatPath,projectSharedRetreatPath,projectWithdrawal} from '../src/core/battle/EnemyWithdrawal.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
import type {EnemyDecision} from '../src/core/battle/EnemyAI.js';
const grid=():TileGrid=>({width:40,height:25,dataOffset:16,cells:new Uint32Array(1000)});
const off=(x:number,y:number)=>16+4*(40*y+x);
const decision=(kind:'retreat'|'delay',halveGauge=true):Extract<EnemyDecision,{kind:'retreat'|'delay'}>=>({kind,halveGauge,draws:[],nextCursor:4,trace:[]});
describe('Original enemy withdrawal projection',()=>{
 it('uses source row and original marked path, not a teleport',()=>{
   const p=projectRetreatPath(grid(),off(22,15),off(17,20),3,1);
   expect(p.targetOffset).toBe(off(17,15));expect(p.finalOffset).toBe(off(17,15));
   expect(p.pathFound).toBe(true);expect(p.disconnected).toBe(false);
   expect(p.pathOffsets).toEqual([21,20,19,18,17].map(x=>off(x,15)));
 });
 it('releases path slot without moving when a clear destination is disconnected',()=>{
   const g=grid();for(let y=0;y<25;y++)g.cells[y*40+20]=0x80000000;
   const p=projectRetreatPath(g,off(24,15),off(17,20),3,1);
   expect(p.targetBlocked).toBe(false);expect(p.disconnected).toBe(true);
   expect(p.pathFound).toBe(false);expect(p.finalOffset).toBe(off(24,15));
 });
 it('excludes low-HP withdrawal rewards but preserves scripted high-rate rewards',()=>{
   const p=projectRetreatPath(grid(),off(22,15),off(17,20),3,1);
   const low=projectWithdrawal(decision('retreat'),999,4,4,0x01030000,p);
   if(low.kind!=='retreat')throw new Error('Expected retreat');
   expect([low.experienceAfter,low.moneyAfter,low.rewardExcluded,low.phase]).toEqual([0,0,true,10]);
   const high=projectWithdrawal(decision('retreat',false),999,4,4,0x010a0000,p);
   if(high.kind!=='retreat')throw new Error('Expected retreat');
   expect([high.experienceAfter,high.moneyAfter,high.rewardExcluded]).toEqual([4,4,false]);
   expect(()=>projectWithdrawal(decision('retreat'),999,4,4,0x01030000)).toThrow();
 });
 it('projects the 50-update delay and original conditional half gauge',()=>{
   expect(projectWithdrawal(decision('delay'),999,5,5,0x02040000)).toEqual({kind:'delay',gaugeBefore:999,gaugeAfter:499,remainingUpdates:50,phase:16,animationVariant:4});
   expect(projectWithdrawal(decision('delay',false),999,5,5,0x020a0000)).toEqual({kind:'delay',gaugeBefore:999,gaugeAfter:999,remainingUpdates:50,phase:16,animationVariant:4});
 });
});

describe('Generic shared battle withdrawal path',()=>{
 it('uses the original raw remainder with battle footprint zero rather than exploration wall collision',()=>{
   const g=grid();for(let y=0;y<25;y++)g.cells[y*40+20]=0x80000000;
   const p=projectSharedRetreatPath(g,off(24,15),off(17,20));
   expect(p.pathFound).toBe(true);expect(p.finalOffset).toBe(off(17,15));expect(p.width).toBe(0);
   expect(p.pathOffsets).toEqual([23,22,21,20,19,18,17].map(x=>off(x,15)));
 });
 it('leaves an actor at its source if the marked path exceeds its native byte budget',()=>{
   const g:TileGrid={width:601,height:25,dataOffset:16,cells:new Uint32Array(601*25)};
   const p=projectSharedRetreatPath(g,16+4,16+4*550);
   expect(p.pathFound).toBe(false);expect(p.finalOffset).toBe(20);expect(p.pathOffsets).toEqual([]);
   expect(()=>projectSharedRetreatPath(g,20,0)).toThrow();
 });
});
