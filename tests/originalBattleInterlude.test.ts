import {describe,it,expect} from 'vitest';
import {createOriginalBattleInterlude,advanceOriginalBattleInterlude,planOriginalInterludeFreeze,finishOriginalInterlude} from '../src/core/battle/OriginalBattleInterlude.js';
describe('Original battle outer timed interlude registers',()=>{
 it('counts only supplied outer boundaries; DEC-to-one restores two for retry',()=>{
   const seed=createOriginalBattleInterlude(600,1013);
   let q=advanceOriginalBattleInterlude(seed);
   expect(q.state.counter).toBe(599);
   for(let n=1;n<598;n++)q=advanceOriginalBattleInterlude(q.state);
   expect(q.state.counter).toBe(2);expect(q.kind).toBe('countdown');
   q=advanceOriginalBattleInterlude(q.state);
   expect(q).toEqual({kind:'interlude-required',state:{counter:2,reference:1013},reference:1013});
   expect(advanceOriginalBattleInterlude(q.state)).toEqual(q);expect(seed.counter).toBe(600);
 });
 it('zero and one do not trigger a nested script',()=>{
   expect(advanceOriginalBattleInterlude({counter:1,reference:5})).toEqual({kind:'countdown',state:{counter:0,reference:5}});
   expect(advanceOriginalBattleInterlude({counter:0,reference:5})).toEqual({kind:'idle',state:{counter:0,reference:5}});
   expect(()=>createOriginalBattleInterlude(-1,5)).toThrow();
 });
 it('preserves earlier freeze writes on deferral and uses inherited EBX bit19, not row bit19',()=>{
   const rows=[{slot:0,flags:0x80000000},{slot:1,flags:0x80080000},{slot:2,flags:0x80200000},{slot:3,flags:0x80000000}];
   const p=planOriginalInterludeFreeze(rows,0);
   expect(p.kind).toBe('deferred');expect(p.marked).toEqual([0,1]);
   expect(p.rows.map(x=>x.flags)).toEqual([0x84000000,0x84080000,0x80200000,0x80000000]);
   expect(rows[0].flags).toBe(0x80000000);
   const skipped=planOriginalInterludeFreeze(rows,0x80000);
   expect(skipped.kind).toBe('script-required');expect(skipped.rows).toEqual(rows);expect(skipped.marked).toEqual([]);
 });
 it('unfreezes active slots after callback, leaves inactive flags and clears only counter',()=>{
   const p=planOriginalInterludeFreeze([{slot:0,flags:0x80000000},{slot:4,flags:0x04000000}],0);
   expect(p.kind).toBe('script-required');
   const q=finishOriginalInterlude({counter:2,reference:1013},p.rows);
   expect(q).toEqual({state:{counter:0,reference:1013},rows:[{slot:0,flags:0x80000000},{slot:4,flags:0x04000000}]});
   expect(()=>finishOriginalInterlude({counter:3,reference:1013},p.rows)).toThrow();
   expect(()=>planOriginalInterludeFreeze([{slot:1,flags:0},{slot:0,flags:0}],0)).toThrow();
 });
});
