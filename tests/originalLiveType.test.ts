import {describe,it,expect} from 'vitest';
import {originalChnaTypeWord,originalPackedTypeByte,originalOccupancyType,validateOriginalLiveType} from '../src/core/battle/OriginalLiveType.js';
describe('Original CEF9 live type versus packed field08',()=>{
 it('zero-extends a CHNA type word, preserving all sixteen bits',()=>{
   for(const n of [0,3,5,0x0305,0x0103,0xffff])expect(originalChnaTypeWord(n)).toBe(n);
   for(const n of [-1,0x10000,1.5,NaN])expect(()=>originalChnaTypeWord(n)).toThrow();
 });
 it('truncates only at the explicit packed serialization boundary',()=>{
   expect(originalPackedTypeByte(0x0305)).toBe(5);
   expect(originalPackedTypeByte(0x0103)).toBe(3);
   expect(originalPackedTypeByte(0xffffffff)).toBe(255);
   expect(()=>validateOriginalLiveType(0x100000000)).toThrow();
 });
 it('compares the entire dword for native occupancy classification',()=>{
   expect(originalOccupancyType(3)).toBe('none');
   expect(originalOccupancyType(0x0103)).toBe('ordinary');
   expect(originalOccupancyType(23)).toBe('hard');
   expect(originalOccupancyType(0x0117)).toBe('ordinary');
   expect(originalOccupancyType(22)).toBe('restricted');
   expect(originalOccupancyType(0x0305)).toBe('ordinary');
 });
});
