import {describe,it,expect} from 'vitest';
import {subtractVgaPalette} from '../src/core/graphics/PaletteEffect.js';
describe('Original six-bit VGA subtraction',()=>{
 it('subtracts from each DAC channel with zero saturation without mutating input',()=>{
  const palette=Uint8Array.from({length:768},(_,i)=>i%64);
  const out=subtractVgaPalette(palette,3);
  expect([...out.slice(0,7)]).toEqual([0,0,0,0,1,2,3]);
  expect(out[63]).toBe(60);expect(palette[63]).toBe(63);
 });
 it('matches cumulative subtraction and reaches fully black',()=>{
  const palette=Uint8Array.from({length:768},(_,i)=>i%64);
  expect(subtractVgaPalette(subtractVgaPalette(palette,3),3)).toEqual(subtractVgaPalette(palette,6));
  expect(subtractVgaPalette(palette,63)).toEqual(new Uint8Array(768));
 });
 it('rejects invalid size, amount and channel width',()=>{
  expect(()=>subtractVgaPalette(new Uint8Array(767),0)).toThrow();
  expect(()=>subtractVgaPalette(new Uint8Array(768),64)).toThrow();
  expect(()=>subtractVgaPalette(new Uint8Array(768).fill(64),3)).toThrow();
 });
});
