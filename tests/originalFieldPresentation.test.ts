import {describe,it,expect} from 'vitest';
import {originalFieldRecoveryCue} from '../src/core/scene/OriginalAudio.js';
// Minimal synthetic LE header with 83 mapped pages and a data
// object. Only the four cue words are populated; no game data.
function fixture(id:number,loops:number){
 const a=new Uint8Array(4096+83*4096),v=new DataView(a.buffer),le=64,obj=le+0x90,map=le+0xd0;
 v.setUint16(0,0x5a4d,true);v.setUint32(0x3c,le,true);
 v.setUint16(le,0x454c,true);
 for(const [off,value] of [[0x28,4096],[0x44,2],[0x14,83],[0x40,0x90],[0x48,0xd0],[0x80,4096]])v.setUint32(le+off,value,true);
 v.setUint32(obj+4,0x10000,true);v.setUint32(obj+24,32*4096,true);v.setUint32(obj+28,0x50000,true);
 v.setUint32(obj+36,52,true);v.setUint32(obj+40,32,true);
 for(let i=0;i<83;i++)a[map+i*4+2]=i+1;
 const offset=4096+51*4096+0x4d29;
 v.setUint16(offset,id,true);v.setUint16(offset+2,loops,true);
 return a;
}
describe('Native field recovery cue resource projection',()=>{
 it('reads the two words from the mapped LE data object rather than a hardcoded sample number',()=>{
  expect(originalFieldRecoveryCue(fixture(7,1))).toEqual({kind:'sample-play',id:7,loops:1});
  expect(originalFieldRecoveryCue(fixture(9,1))).toEqual({kind:'sample-play',id:9,loops:1});
 });
 it('rejects missing sample IDs or non-one-shot original words',()=>{
  expect(()=>originalFieldRecoveryCue(fixture(0,1))).toThrow();
  expect(()=>originalFieldRecoveryCue(fixture(7,0))).toThrow();
  expect(()=>originalFieldRecoveryCue(fixture(7,2))).toThrow();
 });
 it('rejects unsupported or truncated LE data rather than inventing a sound',()=>{
  expect(()=>originalFieldRecoveryCue(new Uint8Array(64))).toThrow();
  expect(()=>originalFieldRecoveryCue(fixture(7,1).subarray(0,8192))).toThrow();
 });
});
