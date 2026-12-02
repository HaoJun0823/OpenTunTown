import {describe,it,expect} from 'vitest';
import {originalHitBarInputs,originalHitBarGlyphs,originalStatusInputs,originalStatusGlyphs} from '../src/core/battle/OriginalBattleHud.js';
import {advanceOriginalHitDisplay} from '../src/core/battle/OriginalHitDisplay.js';
import {blitIndexedFrame,decodeSpriteFrame} from '../src/core/graphics/SpriteArchive.js';
import type {HitActor} from '../src/core/battle/PhysicalHit.js';
import type {BattleActionActor} from '../src/core/battle/OriginalBattleAction.js';
const actor={slot:4,type:0,screenX:100,screenY:80,frame:{offsetX:-6,offsetY:-20}} as BattleActionActor;
const h={hp:80,previousHp:100,shownHp:80,maxHp:100,hpDisplayWord:8<<16,flags:8,statusBits:0x801} as HitActor;
describe('Native hit HUD read-only projection',()=>{
 it('uses the same pre-increment HP register and original bar flash/clip limits',()=>{
   const [p]=originalHitBarInputs([actor],[{slot:4,actor:h}],'bars');
   expect(p).toEqual({slot:4,x:94,y:60,timer:8<<16,hp:80,previousHp:100,maxHp:100});
   expect(originalHitBarGlyphs(p)).toEqual([{frameIndex:132,x:94,y:60},{frameIndex:130,x:95,y:61,right:125},{frameIndex:129,x:95,y:61,right:119}]);
   expect(originalHitBarGlyphs({...p,timer:(2<<16)|0xfffd})[0]).toEqual({frameIndex:131,x:94,y:57});
   expect(originalHitBarGlyphs({...p,timer:9<<16})[0].frameIndex).toBe(131);
   const q=advanceOriginalHitDisplay(h,'bars');expect(q.previousHp).toBe(97);expect(h.previousHp).toBe(100);
 });
 it('skips the bar branch for numbers/recovery/hidden slots',()=>{
   expect(originalHitBarInputs([actor],[{slot:4,actor:h}],'numbers')).toEqual([]);
   expect(originalHitBarInputs([actor],[{slot:4,actor:{...h,flags:24}}],'bars')).toEqual([]);
   expect(originalHitBarInputs([{...actor,type:3}],[{slot:4,actor:h}],'bars')).toEqual([]);
 });
 it('retains native unsigned clipping guard and zero divisor behavior',()=>{
   const [p]=originalHitBarInputs([actor],[{slot:4,actor:h}],'bars');
   expect(originalHitBarGlyphs({...p,x:309})).toEqual([{frameIndex:132,x:309,y:60}]);
   expect(originalHitBarGlyphs({...p,x:-40})).toEqual([{frameIndex:132,x:-40,y:60}]);
   expect(originalHitBarGlyphs({...p,hp:0,previousHp:0,maxHp:0}).slice(1).map(g=>g.right)).toEqual([95,95]);
 });
 it('clips stale native HP columns above a reduced maximum rather than rejecting the frame',()=>{
   expect(originalHitBarGlyphs({slot:6,x:94,y:60,timer:8<<16,hp:5,previousHp:36896,maxHp:5})).toEqual([{frameIndex:132,x:94,y:60},{frameIndex:129,x:95,y:61,right:125}]);
 });
 it('selects status bits in ascending order, advancing only for set bits',()=>{
   expect(originalStatusInputs([{slot:4,actor:h},{slot:1,actor:{...h,statusBits:0}},{slot:2,actor:{...h,statusBits:4}}]))
    .toEqual([{slot:2,bits:4},{slot:4,bits:2049}]);
   expect(originalStatusGlyphs(0x805,94,60)).toEqual([{frameIndex:388,x:114,y:60},{frameIndex:390,x:122,y:60},{frameIndex:399,x:130,y:60}]);
   expect(originalStatusGlyphs(0x80000000,0,0)).toEqual([{frameIndex:419,x:20,y:0}]);
 });
 it('clips the actual sprite strip without scaling or altering its source',()=>{
   const f=decodeSpriteFrame(Uint8Array.from([1,0,4,0,77,84,132,3,4,5,6,255])),dst=new Uint8Array(6).fill(9);
   blitIndexedFrame(dst,6,1,f,-1,0,undefined,false,2);
   expect([...dst]).toEqual([4,5,9,9,9,9]);expect([...f.indices]).toEqual([3,4,5,6]);
 });
});
