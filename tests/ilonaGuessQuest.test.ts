import {describe,it,expect} from 'vitest';
import {ilonaMenuTargets} from '../src/compat/campaign/save/IlonaGuessQuest.js';
describe('Original CHNA2/315 menu boundaries',()=>{
 it('recognizes only the reviewed yes/no menu tables',()=>{
   expect(ilonaMenuTargets(0x9137)).toEqual([0x913f,0x9163]);
   expect(ilonaMenuTargets(0x980d)).toEqual([0x953b,0x9815]);
   expect(ilonaMenuTargets(0x915f)).toEqual([]);
 });
 it('retains all nine original choice targets for each digit',()=>{
   expect(ilonaMenuTargets(0x9567)).toEqual([0x957d,0x9587,0x9591,0x959b,0x95a5,0x95af,0x95b9,0x95c3,0x95cd]);
   expect(ilonaMenuTargets(0x9601)).toEqual([0x9617,0x9621,0x962b,0x9635,0x963f,0x9649,0x9653,0x965d,0x9667]);
   expect(ilonaMenuTargets(0x96a3)).toEqual([0x96b9,0x96c3,0x96cd,0x96d7,0x96e1,0x96eb,0x96f5,0x96ff,0x9709]);
 });
});
