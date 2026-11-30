import {describe,it,expect} from 'vitest';
import {captureOriginalBattleView,orderBattleVisualActors,originalBattleSpriteOrigin,type OriginalBattleVisualActor} from '../src/core/battle/OriginalBattleView.js';
import type {BattleActionState,BattleActionActor} from '../src/core/battle/OriginalBattleAction.js';
const frame={spriteId:2,frameIndex:1,frameWord:0x9801,flipX:true,offsetX:-4,offsetY:7,
 tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:2};
const row=(slot:number,type:number,position:number):OriginalBattleVisualActor=>({slot,type,position,screenX:160,screenY:160,frame:{...frame},renderFlags:0});
describe('Original battle visual register consumer',()=>{
 it('uses independent screen bases and packed negative offsets instead of map pointer',()=>{
   expect(originalBattleSpriteOrigin(row(1,0,9999))).toEqual({x:28,y:39});
 });
 it('draws type12/17 once after ordinary rows, then type20, excludes type7/hidden',()=>{
   const rows=[row(8,20,20),row(5,7,20),row(4,0,44),row(2,0,20),row(3,12,12),row(1,17,12),row(9,3,20)];
   expect(orderBattleVisualActors(rows).map(a=>a.slot)).toEqual([2,4,1,3,8]);
   expect(rows.map(a=>a.slot)).toEqual([8,5,4,2,3,1,9]);
 });
 it('captures visual values without aliasing state or repeating simulation',()=>{
   const a={...row(0,0,20),id:1,animation:1,variant:2} as BattleActionActor;
   const s={actors:[a],screenOrigin:{x:3,y:4},videoFills:[{slot:0,index:15,bytes:64000}]} as BattleActionState;
   const q=captureOriginalBattleView(s,1,[{kind:'play',id:2,parameter:1}]);
   expect(q.actors[0].frame).toEqual(frame);expect(q.fills).toEqual([]);
   expect(q.sounds).toEqual([{kind:'play',id:2,parameter:1}]);
   a.frame.offsetX=20;expect(q.actors[0].frame.offsetX).toBe(-4);
   expect(q.camera).toEqual({x:3,y:4});
 });
});
