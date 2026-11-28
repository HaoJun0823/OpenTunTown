import {describe,it,expect} from 'vitest';
import {originalInputBranch,setOriginalInputMode} from '../src/core/scene/OriginalInputRegisters.js';
import {removeSkillSlot} from '../src/core/battle/SkillSlots.js';
describe('Original input and skill register extensions',()=>{
 it('branches on either native input latch or BIOS button register, not the mode bit',()=>{
   for(const menuLatch of [0,1,255])for(const mouseButtons of [0,1,2,4,0xffffffff]){
     const seed={menuLatch,mouseButtons,modeBits:2,cursorMode:1};
     expect(originalInputBranch(seed)).toBe(!!(menuLatch||mouseButtons));
   }
 });
 it('sets and clears only the input mode bit, retaining independent registers',()=>{
   const seed={menuLatch:1,mouseButtons:4,modeBits:0xa5,cursorMode:0};
   const on=setOriginalInputMode(seed,true);expect(on).toEqual({...seed,modeBits:0xa7,cursorMode:1});
   const off=setOriginalInputMode(on,false);expect(off).toEqual(seed);
   expect(seed.modeBits).toBe(0xa5);
   expect(()=>originalInputBranch({...seed,menuLatch:256})).toThrow();
 });
 it('removes the first matching skill, stopping shifts at 0 or 6 with fixed row size',()=>{
   for(const sentinel of [0,6]){
     const source=[11,16,12,16,sentinel,29,0];
     expect(removeSkillSlot(source,16)).toEqual([11,12,16,0,sentinel,29,0]);
     expect(source).toEqual([11,16,12,16,sentinel,29,0]);
     expect(removeSkillSlot([16,sentinel,29],16)).toEqual([0,sentinel,29]);
   }
 });
 it('stops explicitly on missing ID or unbounded row shift',()=>{
   for(const row of [[11,0,6],[11,16,12]])expect(()=>removeSkillSlot(row,16)).toThrow();
   expect(()=>removeSkillSlot([6,0],6)).toThrow();
 });
});
