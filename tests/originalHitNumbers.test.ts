import {describe,it,expect} from 'vitest';
import {originalHitGlyphs,originalHitNumberInputs} from '../src/core/battle/OriginalHitNumbers.js';
import type {BattleActionActor} from '../src/core/battle/OriginalBattleAction.js';
import type {HitActor} from '../src/core/battle/PhysicalHit.js';
const offsets=[0,-10,-16,-18,-14,4,-5,2,0,1,0,0,0,0,0];
const input={slot:4,screenX:100,screenY:80,offsetX:-6,timer:4<<16,amount:7,marker:0};
describe('Original MENU.WSK number projection',()=>{
 it('staggers three glyphs using pre-increment timer, leading blanks and real relative offsets',()=>{
   expect(originalHitGlyphs(input,offsets)).toEqual([{slot:4,frameIndex:35,x:108,y:64},{slot:4,frameIndex:35,x:116,y:70},{slot:4,frameIndex:267,x:124,y:80}]);
   expect(originalHitGlyphs({...input,timer:0},offsets)).toEqual([{slot:4,frameIndex:35,x:108,y:80}]);
   expect(originalHitGlyphs({...input,timer:30<<16},offsets)).toEqual([]);
 });
 it('selects HP recovery, MP recovery and miss banks in original flag priority',()=>{
   const ids=(marker:number)=>originalHitGlyphs({...input,amount:123,marker},offsets).map(g=>g.frameIndex);
   expect(ids(0x80000000)).toEqual([271,272,273]);
   expect(ids(0x40000000)).toEqual([281,282,283]);
   expect(ids(0xe0000000)).toEqual([293,35,35]);
   expect(()=>originalHitGlyphs({...input,amount:1000},offsets)).toThrow();
 });
 it('does not advance HP/timer, does not show ordinary numbers in bar mode',()=>{
   const p={slot:4,type:0,screenX:100,screenY:80,frame:{offsetX:-6}} as BattleActionActor;
   const a={flags:8,hpDisplayWord:4<<16,hitDisplayAmount:7,effectMarker:0} as HitActor;
   const prior={...a},profiles=[{slot:4,actor:a}];
   expect(originalHitNumberInputs([p],profiles,'numbers')).toEqual([input]);
   expect(originalHitNumberInputs([p],profiles,'bars')).toEqual([]);
   expect(a).toEqual(prior);
   a.flags=24;expect(originalHitNumberInputs([p],profiles,'bars')).toEqual([input]);
 });
});
