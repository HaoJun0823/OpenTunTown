import {describe,it,expect} from 'vitest';
import {createTravelPlayback,advanceTravelPlayback,fadeTravelRgba,advanceDefeatFade} from '../src/core/graphics/OriginalTravelPlayback.js';
const timing={fadeStep:5,fadeWaitTicks:10,blackWaitTicks:700};
describe('Original PDA map travel presentation',()=>{
 it('subtracts five DAC units per paint and waits only after black',()=>{
  let s=createTravelPlayback();const source={...s};
  for(let i=1;i<=13;i++){
   const prev=s;s=advanceTravelPlayback(s,timing);
   expect(s.subtracted).toBe(Math.min(i*5,63));
   expect(prev.subtracted).toBe((i-1)*5);
   expect(s.phase).toBe(i===13?'black':'fade');
  }
  expect(s.remaining).toBe(700);
  expect(source).toEqual(createTravelPlayback());
  for(let i=1;i<=24;i++){
   s=advanceTravelPlayback(s,timing);
   expect(s.remaining).toBe(Math.max(700-30*i,0));
   expect(s.phase).toBe(i===24?'done':'black');
  }
  expect(s.frames).toBe(37);
  expect(advanceTravelPlayback(s,timing)).toBe(s);
 });
 it('accelerates only the black wait and retains every fade step',()=>{
  let s=createTravelPlayback();for(let i=0;i<13;i++)s=advanceTravelPlayback(s,timing,true);
  expect(s.phase).toBe('black');expect(s.remaining).toBe(700);
  for(let i=0;i<3;i++)s=advanceTravelPlayback(s,timing,true);
  expect(s.phase).toBe('done');expect(s.frames).toBe(16);
 });
 it('matches six-bit saturating subtraction for all 64 source values',()=>{
  const bytes=new Uint8ClampedArray(256000);
  for(let i=0;i<bytes.length;i+=4){
   for(let j=0;j<3;j++)bytes[i+j]=Math.round((((i>>2)+j)%64)*255/63);
   bytes[i+3]=255;
  }
  const original=bytes.slice();
  for(const amount of [0,1,5,10,30,60,63]){
   const result=fadeTravelRgba(bytes,amount);
   for(let i=0;i<bytes.length;i+=4){
    for(let j=0;j<3;j++)if(result[i+j]!==Math.round(Math.max(0,((i>>2)+j)%64-amount)*255/63))throw Error('DAC mismatch');
    if(result[i+3]!==255)throw Error('Alpha changed');
   }
  }
  expect(bytes).toEqual(original);
 });
 it('preserves initial composited frame and does not mutate input',()=>{
  const bytes=new Uint8ClampedArray(256000);bytes[0]=123;bytes[3]=255;
  expect(fadeTravelRgba(bytes,0)).toEqual(bytes);
  expect(fadeTravelRgba(bytes,63)[0]).toBe(0);expect(bytes[0]).toBe(123);
 });
 it('defeat 25 uses the same fade decrement, without the PDA black hold',()=>{
  let amount=0;const samples:number[]=[];
  while(amount<63){amount=advanceDefeatFade(amount,timing);samples.push(amount);}
  expect(samples).toEqual([5,10,15,20,25,30,35,40,45,50,55,60,63]);
  expect(advanceDefeatFade(63,timing)).toBe(63);
  expect(()=>advanceDefeatFade(-1,timing)).toThrow();
 });
 it('rejects invalid frame and timing inputs',()=>{
  for(const n of [-1,64,1.5,NaN])expect(()=>fadeTravelRgba(new Uint8ClampedArray(256000),n)).toThrow();
  expect(()=>fadeTravelRgba(new Uint8ClampedArray(4),1)).toThrow();
  expect(()=>advanceTravelPlayback(createTravelPlayback(),{...timing,fadeStep:0})).toThrow();
 });
});
