import {describe,it,expect} from 'vitest';
import {originalBattleOuterTail,originalOuterFlagAddress} from '../src/core/battle/OriginalBattleOuterTail.js';
import {planOriginalInterludeFreeze} from '../src/core/battle/OriginalBattleInterlude.js';
const rows=(flags:number[])=>flags.map((flags,slot)=>({slot,flags}));
describe('Native 30153/1F3CC outer tail',()=>{
 it('derives byte offset four and the MSB-first mask from flag56',()=>{
   expect(originalOuterFlagAddress(56)).toEqual({byteOffset:4,mask:128});
   expect(originalOuterFlagAddress(0)).toEqual({byteOffset:0,mask:0x80000000});
   expect(originalOuterFlagAddress(31)).toEqual({byteOffset:0,mask:1});
   expect(originalOuterFlagAddress(32)).toEqual({byteOffset:4,mask:0x80000000});
 });
 it('takes inherited FDD9 only from physical slot1, not the current dispatch actor',()=>{
   const bank=rows([0x80000000,0x00080000,0x80200000,0,0]);
   const q=originalBattleOuterTail(bank,[56],false);
   expect(q).toEqual({kind:'interlude-boundary',inheritedOffset:4,inheritedFlags:0x80000});
   if(q.kind!=='interlude-boundary')throw Error('unexpected native branch');
   expect(planOriginalInterludeFreeze(bank,q.inheritedFlags)).toEqual({kind:'script-required',rows:bank,marked:[]});
   const other=originalBattleOuterTail(rows([0x80080000,0,0x80200000,0,0]),[56],false);
   if(other.kind!=='interlude-boundary')throw Error('unexpected native branch');
   expect(planOriginalInterludeFreeze(rows([0x80080000,0,0x80200000,0,0]),other.inheritedFlags).kind).toBe('deferred');
 });
 it('does not silently skip first-time tutorial or modal branches',()=>{
   const bank=rows([0,0,0,0,0]);
   expect(originalBattleOuterTail(bank,[],true)).toEqual({kind:'tutorial-required',reference:517,flag:56,byteOffset:4,mask:128});
   expect(originalBattleOuterTail(bank,[56],true)).toEqual({kind:'modal-required'});
 });
 it('rejects incomplete or malformed physical columns',()=>{
   expect(()=>originalBattleOuterTail(rows([0,0]),[56],false)).toThrow();
   expect(()=>originalBattleOuterTail(rows([0,0,0,0,-1]),[56],false)).toThrow();
   expect(()=>originalBattleOuterTail(rows([0,0,0,0,0]),[56,56],false)).toThrow();
   expect(()=>originalOuterFlagAddress(65536)).toThrow();
 });
});
