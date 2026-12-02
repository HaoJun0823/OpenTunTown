import {describe,it,expect} from 'vitest';
import {originalMainDispatch,originalDispatchOffset} from '../src/core/battle/OriginalDispatchLatch.js';
describe('Native 31CC0 dispatch register',()=>{
 it('uses the physical dword byte offset rather than ORC binding order',()=>{
   expect(originalMainDispatch(123,5)).toEqual({slot:123,phase:5});
   expect(originalDispatchOffset(123)).toBe(492);
   expect(originalDispatchOffset(0)).toBe(0);
 });
 it('rejects phase zero and nonphysical slot offsets as main dispatch evidence',()=>{
   for(const slot of [-1,200,2.5,NaN])expect(()=>originalDispatchOffset(slot)).toThrow();
   for(const phase of [0,-1,65536,1.5])expect(()=>originalMainDispatch(2,phase)).toThrow();
 });
});
