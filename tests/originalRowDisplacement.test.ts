import {describe,it,expect} from 'vitest';
import {planOriginalRowDisplacement} from '../src/core/graphics/OriginalRowDisplacement.js';
import {blitOriginalSprite} from '../src/core/graphics/OriginalSpriteRaster.js';
import {decodeSpriteFrame} from '../src/core/graphics/SpriteArchive.js';
import {advanceBattleRowPhase,type OriginalBattleVisualFrame} from '../src/core/battle/OriginalBattleView.js';
const wave={offsets:[0,1,-1,2],initialPhase:0};
const f=decodeSpriteFrame(Uint8Array.from([3,0,3,0,77,84,3,4,255,1,253,2,254,255,3,6,255]));
const lookup=new Uint8Array(69632).fill(42),palette=new Uint8Array(768),mode={kind:'row-displacement' as const,flipX:false};
describe('Native 2B97E shared row cursor',()=>{
 it('wraps local rows before the exclusive end and the shared phase after the inclusive end',()=>{
   expect(planOriginalRowDisplacement(f,1,0,8,3,wave,2)).toEqual({firstY:0,shifts:[-1,0,1],nextPhase:3});
   expect(planOriginalRowDisplacement(f,1,0,8,3,wave,3)).toEqual({firstY:0,shifts:[2,0,1],nextPhase:0});
 });
 it('does not advance for wholly clipped draws and starts visible rows at global phase',()=>{
   expect(planOriginalRowDisplacement(f,1,-1,8,3,wave,1)).toEqual({firstY:1,shifts:[1,-1],nextPhase:2});
   expect(planOriginalRowDisplacement(f,8,0,8,3,wave,1).nextPhase).toBe(1);
   expect(planOriginalRowDisplacement(f,1,-3,8,3,wave,1).shifts).toEqual([]);
 });
 it('uses literal FD instead of background lookup, respects transparent runs and linear displacement',()=>{
   const dst=new Uint8Array(24).fill(9);
   const q=blitOriginalSprite(dst,8,3,f,2,0,mode,lookup,palette,undefined,wave,1);
   expect([...dst]).toEqual([9,9,9,4,4,4,9,9,9,253,9,9,9,9,9,9,9,9,6,6,6,9,9,9]);
   expect(q.nextRowPhase).toBe(2);expect(q.lookupPixels).toBe(0);
   const raw=decodeSpriteFrame(Uint8Array.from([1,0,2,0,254,15]));
   const r=blitOriginalSprite(dst,8,3,raw,0,0,mode,lookup,palette,undefined,wave,2);
   expect([...dst.slice(0,2)]).toEqual([254,15]);expect(r.nextRowPhase).toBe(undefined);
 });
 it('plans shared draw order without mutating the visual snapshot',()=>{
   const frame={spriteId:1,frameIndex:0,frameWord:0x4000,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:1};
   const a={slot:0,type:0,position:20,screenX:2,screenY:10,frame,renderFlags:0};
   const view:OriginalBattleVisualFrame={actors:[a,{...a,slot:1},{...a,slot:2,screenX:400},{...a,slot:3,frame:{...frame,frameWord:0x4400}}],camera:{x:0,y:0},fills:[],sounds:[],rowPhase:2};
   const prior=structuredClone(view);
   expect(advanceBattleRowPhase(view,{wave,frameInfo:()=>f},2)).toBe(0);
   expect(view).toEqual(prior);
 });
});
