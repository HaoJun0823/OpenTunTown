import {describe,it,expect} from 'vitest';
import {initialOriginalTurnSelection,acquireOriginalTurns,releaseOriginalTurn,cycleOriginalParty,type OriginalTurnRow} from '../src/core/battle/OriginalTurnSelection.js';
const row=(offset:number,gauge=999,flags=0x80000000,type=0,bound=true):OriginalTurnRow=>({key:'slot'+offset,offset,type,flags,gauge,bound});
describe('Original independent selection registers',()=>{
 it('acquires party by round-robin offset and enemy by actual binding order',()=>{
   const initial=initialOriginalTurnSelection();
   expect(acquireOriginalTurns({...initial,cursor:12},[row(0),row(8),row(16)],[row(124),row(40)])).toEqual({party:16,cursor:12,enemy:124});
   expect(initial).toEqual({party:255,cursor:0,enemy:255});
 });
 it('retains selected slots when a gauge drops rather than silently reselecting',()=>{
   const s={party:8,cursor:0,enemy:124};
   expect(acquireOriginalTurns(s,[row(0),row(8,0)],[row(40),row(124,0)])).toEqual(s);
 });
 it('does not select defeated, exiting, hidden, unbound or unready rows',()=>{
   expect(acquireOriginalTurns(initialOriginalTurnSelection(),[row(0,999,0x80000004),row(4,999,0x80200000),row(8,999,0x80000000,3),row(12,999,0,0,false),row(16,998)],[row(40,998)])).toEqual(initialOriginalTurnSelection());
 });
 it('release updates only the selected side; selected party advances modulo five',()=>{
   const s={party:16,cursor:8,enemy:44};
   expect(releaseOriginalTurn(s,'party')).toEqual({party:255,cursor:0,enemy:44});
   expect(releaseOriginalTurn(s,'enemy')).toEqual({party:16,cursor:8,enemy:255});
   expect(releaseOriginalTurn(initialOriginalTurnSelection(),'party')).toEqual(initialOriginalTurnSelection());
 });
 it('clears a defeated selected party and reacquires at the next offset, not the old cursor',()=>{
   expect(acquireOriginalTurns({party:8,cursor:0,enemy:44},[row(0),row(8,0,0x80000004),row(12)],[row(44,0,0x80000004),row(80)])).toEqual({party:12,cursor:12,enemy:80});
 });
 it('forward cycle changes selection without consuming gauge or cursor',()=>{
   const s={party:16,cursor:8,enemy:44},party=[row(0),row(8,998),row(16)];
   const a=cycleOriginalParty(s,party);expect(a).toEqual({party:0,cursor:8,enemy:44});
   expect(cycleOriginalParty(a,party)).toEqual(s);
   expect(cycleOriginalParty(s,[row(16)])).toEqual(s);
 });
 it('rejects invalid byte offsets, duplicate scene bindings and invalid gauges',()=>{
   expect(()=>acquireOriginalTurns({party:255,cursor:3,enemy:255},[],[])).toThrow();
   expect(()=>acquireOriginalTurns(initialOriginalTurnSelection(),[],[row(40),row(40)])).toThrow();
   expect(()=>acquireOriginalTurns(initialOriginalTurnSelection(),[row(0,-1)],[])).toThrow();
 });
});
