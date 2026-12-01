import {describe,it,expect} from 'vitest';
import {prepareOriginalStockAction,originalStockSourceIds,originalStockGroupAnchor} from '../src/core/battle/OriginalStockPreparation.js';
import {originalStockTargetEligible} from '../src/core/battle/OriginalStockMenu.js';
import type {ActionDefinition} from '../src/core/battle/BattleCatalog.js';
const action:ActionDefinition={id:1,offset:0,animation:11,basePower:20,field04:0,field06:25,flags:0xa200000a,field0e:0,field10:0,field14:0};
const row=(key:string,side:'party'|'enemy',flags=0x80000000,entityType=0,active=true)=>({key,side,flags,entityType,active});
describe('Original stock preparation',()=>{
 it('uses source mode rather than requiring a single category flag word',()=>{
   const q=prepareOriginalStockAction(0x80,action,true,10);
   expect(q).toEqual({action,requiredMp:10,debitMp:10,debitItem:0});
   expect(prepareOriginalStockAction(0x40,action,false,10).debitItem).toBe(1);
   expect(()=>prepareOriginalStockAction(0x100,action,false,10)).toThrow(/category excluded/);
 });
 it('gates carried action by raw MP then clears low word without changing ORC definition',()=>{
   expect(()=>prepareOriginalStockAction(0x80,action,false,9)).toThrow(/mp-insufficient/);
   const q=prepareOriginalStockAction(0x80,action,false,10);
   expect(q).toEqual({action:{...action,flags:0xa2000000},requiredMp:10,debitMp:0,debitItem:1});
   expect(action.flags).toBe(0xa200000a);
 });
 it('retains carried item bit4000 without consuming MP, including cross-category definitions',()=>{
   for(const flags of [0x40a0,0x4060]){
     expect(prepareOriginalStockAction(flags,action,false,10).debitItem).toBe(0);
     expect(prepareOriginalStockAction(flags,action,true,10).debitMp).toBe(10);
   }
   expect(()=>prepareOriginalStockAction(0x40a0,{...action,flags:0},false,100)).toThrow(/battle-disabled/);
 });
 it('terminates learned row at zero and skips free sentinel6',()=>{
   expect(originalStockSourceIds([6,8,6,9,0,10])).toEqual([8,9]);
 });
 it('maps either original selected side independently of damage/recovery flag',()=>{
   const roster=[row('P0','party'),row('P2','party'),row('E0','enemy')];
   const gate=(k:string,a:typeof roster[number])=>originalStockTargetEligible(k,a,action.flags);
   expect(originalStockGroupAnchor('P0',roster,'ABCD',gate)).toBe(true);
   expect(originalStockGroupAnchor('P0',roster,'FALL',gate)).toBe(true);
 });
 it('requires both a qualified selection anchor and at least one eligible FA row',()=>{
   const gate=(k:string,a:ReturnType<typeof row>)=>originalStockTargetEligible(k,a,0x80000000);
   expect(originalStockGroupAnchor('P0',[row('P0','party')],'ABCD',gate)).toBe(false);
   expect(originalStockGroupAnchor('P0',[row('P0','party'),row('P1','party',0x80000004)],'ABCD',gate)).toBe(false);
   expect(originalStockGroupAnchor('P0',[row('E0','enemy',0x80200000)],'FALL',gate)).toBe(false);
   expect(originalStockGroupAnchor('P0',[row('E0','enemy',0x80080000)],'FALL',gate)).toBe(false);
   const revival=(k:string,a:ReturnType<typeof row>)=>originalStockTargetEligible(k,a,0x80100000);
   expect(originalStockGroupAnchor('P0',[row('E0','enemy',0x80000004)],'FALL',revival)).toBe(false);
 });
});
