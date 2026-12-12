import {describe,it,expect} from 'vitest';
import {fieldSystemSettings,setFieldSystemControl,heldFieldMovement,vitalBarPixels} from '../src/core/scene/FieldSystemSettings.js';
describe('Original field system control settings',()=>{
 it('preserves all other bits for every original control byte',()=>{
  for(let c=0;c<256;c++)for(const enabled of [false,true]){
   const run=setFieldSystemControl(c,'running',enabled),hp=setFieldSystemControl(c,'vitalNumbers',enabled);
   expect(run&0xfd).toBe(c&0xfd);expect(hp&0x7f).toBe(c&0x7f);
   expect(fieldSystemSettings(run).running).toBe(enabled);
   expect(fieldSystemSettings(hp).vitalNumbers).toBe(enabled);
  }
 });
 it('keeps the baseline byte and opposite setting unchanged',()=>{
  expect(fieldSystemSettings(52)).toEqual({running:false,vitalNumbers:true});
  expect(setFieldSystemControl(52,'running',true)).toBe(54);
  expect(setFieldSystemControl(54,'vitalNumbers',false)).toBe(182);
  expect(setFieldSystemControl(182,'running',false)).toBe(180);
  expect(setFieldSystemControl(180,'vitalNumbers',true)).toBe(52);
 });
 it('rejects invalid control bytes and setting values',()=>{
  for(const n of [-1,256,1.5,NaN])expect(()=>fieldSystemSettings(n)).toThrow();
  expect(()=>setFieldSystemControl(52,'unknown' as never,true)).toThrow();
  expect(()=>setFieldSystemControl(52,'running',1 as never)).toThrow();
 });
 it('samples held directions on alternate host frames when walking and every frame when running, except idle GF23',()=>{
  const frames=Array.from({length:20},(_,i)=>i);
  expect(frames.filter(n=>heldFieldMovement(52,1,n)).length).toBe(10);
  expect(frames.filter(n=>heldFieldMovement(54,22,n)).length).toBe(20);
  expect(frames.filter(n=>heldFieldMovement(54,23,n)).length).toBe(10);
 });
 it('quantizes the original 30-unit bar and handles empty maximum',()=>{
  expect(vitalBarPixels(75,107)).toBe(21);expect(vitalBarPixels(107,107)).toBe(30);
  expect(vitalBarPixels(0,0)).toBe(0);expect(vitalBarPixels(1,100)).toBe(0);
  expect(vitalBarPixels(500,100)).toBe(30);
  expect(()=>vitalBarPixels(-1,100)).toThrow();
 });
});
