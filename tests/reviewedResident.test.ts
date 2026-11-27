import {describe,it,expect} from 'vitest';
import {HANSEN_RESIDENTS,REVIEWED_RESIDENTS,residentAllowed} from '../src/compat/campaign/save/ReviewedResident.js';
import type {SceneScriptSnapshot} from '../src/core/scene/SceneWorld.js';
import type {ScriptState} from '../src/core/script/ScriptVM.js';
const s=(entryId:number)=>({entryId}) as SceneScriptSnapshot;
const st=(flags:number[])=>({flags}) as ScriptState;
describe('Original resident branch gates',()=>{
 it('requires actual first hermit conversation and no conflicting main-plot flags',()=>{
   const r=REVIEWED_RESIDENTS.find(q=>q.key==='hermit')!;
   expect(residentAllowed(s(320),st([913]),r)).toBe(true);
   expect(residentAllowed(s(320),st([]),r)).toBe(false);
   expect(residentAllowed(s(320),st([913,23]),r)).toBe(false);
   expect(residentAllowed(s(319),st([913]),r)).toBe(false);
 });
 it('binds first farmer branches and their exact flag preconditions',()=>{
   const farmer=REVIEWED_RESIDENTS.find(q=>q.key==='farmer')!,wife=REVIEWED_RESIDENTS.find(q=>q.key==='wife')!;
   expect(residentAllowed(s(309),st([]),farmer)).toBe(true);
   expect(residentAllowed(s(309),st([892]),farmer)).toBe(false);
   expect(residentAllowed(s(309),st([892,948]),wife)).toBe(true);
   expect(residentAllowed(s(309),st([403]),wife)).toBe(false);
   expect(residentAllowed(s(317),st([]),wife)).toBe(false);
 });
});

describe('Hansen house first conversation guards',()=>{
 it('binds three original actor scripts and independent first-talk flags',()=>{
   const a=HANSEN_RESIDENTS.find(q=>q.key==='hansen')!,b=HANSEN_RESIDENTS.find(q=>q.key==='linda')!,c=HANSEN_RESIDENTS.find(q=>q.key==='silent')!;
   expect([a.slot,a.id,a.reference,b.slot,b.id,b.reference,c.slot,c.id,c.reference]).toEqual([9,1034,470,10,1035,471,8,49,472]);
   expect(residentAllowed(s(361),st([]),a)).toBe(true);
   expect(residentAllowed(s(361),st([907]),a)).toBe(false);
   expect(residentAllowed(s(361),st([907]),b)).toBe(true);
   expect(residentAllowed(s(361),st([911]),b)).toBe(false);
   expect(residentAllowed(s(314),st([]),c)).toBe(true);
   expect(residentAllowed(s(314),st([13]),c)).toBe(false);
   expect(residentAllowed(s(314),st([23]),c)).toBe(false);
   expect(residentAllowed(s(314),st([885]),c)).toBe(false);
   expect(residentAllowed(s(315),st([]),c)).toBe(false);
 });
});
