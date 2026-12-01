import {describe,it,expect} from 'vitest';
import {checkOriginalCd,originalMediaBranch} from '../src/core/script/OriginalCdMedia.js';
const s={mode:1,currentCode:55,acceptedCode:55};
describe('Original CD TOC and fallback',()=>{
 it('retains register dwords on absent drive and follows fallback even when cached count matches',()=>{
   expect(checkOriginalCd(s,55,9,{kind:'no-drive'})).toEqual({state:s,accepted:false,fallback:9});
 });
 it('updates current track count on a completed mismatch but retains accepted disc',()=>{
   const r=checkOriginalCd(s,69,9,{kind:'toc',trackCount:55});
   expect(r).toEqual({state:s,accepted:false,fallback:9});
   const q=checkOriginalCd(s,55,9,{kind:'toc',trackCount:69});
   expect(q.state).toEqual({mode:1,currentCode:69,acceptedCode:55});expect(q.fallback).toBe(9);
   expect(originalMediaBranch(q.state,0x76,[3,4])).toBe(3);
 });
 it('accepts only a successfully probed matching count and propagates second-disc identity',()=>{
   const q=checkOriginalCd(s,69,9,{kind:'toc',trackCount:69});
   expect(q).toEqual({state:{mode:1,currentCode:69,acceptedCode:69},accepted:true});
   expect(originalMediaBranch(q.state,0x76,[3,4])).toBe(undefined);
   expect(originalMediaBranch({...q.state,currentCode:55},0x76,[3,4])).toBe(4);
   expect(s.acceptedCode).toBe(55);
 });
 it('mode zero and two bypass original CD-only instructions',()=>{
   for(const mode of [0,2]){
     expect(originalMediaBranch({...s,mode},0x75,[9])).toBe(9);
     expect(originalMediaBranch({...s,mode,currentCode:0},0x76,[3,4])).toBe(undefined);
   }
   expect(originalMediaBranch(s,0x75,[9])).toBe(undefined);
 });
 it('rejects malformed probe and register operands',()=>{
   expect(()=>checkOriginalCd(s,55,9,{kind:'toc',trackCount:0})).toThrow();
   expect(()=>checkOriginalCd(s,-1,9,{kind:'no-drive'})).toThrow();
   expect(()=>originalMediaBranch(s,0x76,[9])).toThrow();
 });
});
