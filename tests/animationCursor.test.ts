import {describe,it,expect} from 'vitest';
import {AnimationCatalog,type AnimationFrame} from '../src/core/scene/Animation.js';
const initial:AnimationFrame={spriteId:1,frameIndex:0,frameWord:0,flipX:false,
  offsetX:3,offsetY:-4,tileOffsetX:0,tileOffsetY:0,footprintWidth:1,footprintHeight:2};
function catalog(body:number[],gf=false){
  const b=new Uint8Array(256),v=new DataView(b.buffer);
  v.setUint32(0,8,true);b.set([68,79,77,79],4);
  v.setUint32(8,16,true);v.setUint32(12,32,true);
  if(gf){v.setUint16(16,0x4647,true);v.setUint16(18,2,true);}
  else for(let d=0;d<4;d++)v.setUint32(16+4*d,64,true);
  for(let d=0;d<4;d++)v.setUint32(32+4*d,64,true);
  b.set(body,64);return new AnimationCatalog(b);
}
describe('Explicit original animation steps',()=>{
  it('executes one first frame, then OD continuation with inherited geometry',()=>{
    const c=catalog([0xfd,0,2,0,0,0,2,3,1,255,250,251,1,128,79,68,255,255]);
    const a=c.begin(1,2,initial),b=c.step(a.cursor);
    expect(a.cursor.steps).toBe(1);
    expect(a.cursor.frame).toEqual({spriteId:2,frameWord:0,frameIndex:0,flipX:false,footprintWidth:3,footprintHeight:2,tileOffsetX:1,tileOffsetY:-1,offsetX:-6,offsetY:-5});
    expect(b.cursor.frame).toEqual({...a.cursor.frame,frameWord:0x8001,frameIndex:1,flipX:true});
    expect(b.cursor.steps).toBe(2);expect(b.cursor.cycleEnd).toBe(true);
    expect(c.step(b.cursor).cursor.frame).toEqual(a.cursor.frame);
    expect(a.cursor.steps).toBe(1);expect(initial.spriteId).toBe(1);
  });
  it('skips noncombat FC/FB and produces exact FA/F9/F8 events in bytecode order',()=>{
    const c=catalog([252,0,1,0,251,0,2,0,250,0,249,0,12,0,1,0,248,0,12,0,1,0,79,68,255,255]);
    const a=c.begin(1,0,initial);
    expect(a.skippedBattleWords).toEqual([252,1,251,2]);
    expect(a.cursor.flags).toBe(0x20000000);
    expect(a.sounds).toEqual([{kind:'play',id:12,parameter:1},{kind:'stop',id:12}]);
    expect(()=>c.begin(1,0,initial,true)).toThrow();
  });
  it('follows ordinary GF index zero for NPC only',()=>{
    const c=catalog([253,0,2,0,5,0,79,68,255,255],true);
    expect(c.begin(1,0,initial).cursor.frame.frameIndex).toBe(5);
    expect(()=>c.begin(1,0,initial,true)).toThrow();
  });
  it('follows absolute EFFF jump without resetting inherited frame state',()=>{
    const c=catalog([253,0,2,0,255,239,76,0,0,0,0,0,9,0,79,68,255,255]);
    const r=c.begin(1,0,initial);
    expect(r.cursor.frame.spriteId).toBe(2);expect(r.cursor.frame.frameIndex).toBe(9);
  });
  it('emits owned F6/F5 presentation, clears the per-draw bit and preserves unowned rejection',()=>{
    const c=catalog([0xf6,0,71,55,63,128,128,128,0xf5,0,0xfd,0,2,0,0,0,79,68,1,0,79,68,255,255]);
    const cursor=c.startCursor(1,0,initial);
    expect(()=>c.step(cursor)).toThrow();
    const a=c.step(cursor,undefined,undefined,true);
    expect(a.fieldPresentation).toEqual({tint:[71,55,63,128,128,128],renderFlags:0x20000});
    expect(a.cursor.frame.frameWord).toBe(0);expect(a.cursor.frame.spriteId).toBe(2);
    expect(a.battleRegisters).toBe(undefined);
    const b=c.step(a.cursor,undefined,undefined,true);
    expect(b.fieldPresentation).toEqual({});expect(b.cursor.frame.frameIndex).toBe(1);
    expect(c.step(b.cursor,undefined,undefined,true).fieldPresentation).toEqual(a.fieldPresentation);
    expect(cursor.steps).toBe(0);
    expect(()=>catalog([0xf4,0,0,0,79,68]).step(c.startCursor(1,0,initial),undefined,undefined,true)).toThrow();
  });
  it('refuses unsupported instructions, linked motion and empty loops without changing prior cursor',()=>{
    const c=catalog([1,0,79,68,246,0,255,255]);
    const a=c.begin(1,0,initial);expect(()=>c.step(a.cursor)).toThrow();expect(a.cursor.nextOffset).toBe(68);
    expect(()=>catalog([0,0,1,1,0,0,0,0,243,0,0,0]).begin(1,0,initial)).toThrow();
    expect(()=>catalog([255,255]).begin(1,0,initial)).toThrow();
  });
});

describe('Saved animation cursor validation',()=>{
  const c=catalog([253,0,2,0,0,0,2,3,0,0,250,251,1,0,79,68,255,255]);
  const pose=c.begin(1,4,initial).cursor.frame;
  it('restores the exact saved next-byte offset, without advancing or replaying sound',()=>{
    const r=c.restoreSaved(1,4,4,12,pose);
    expect(r.nextOffset).toBe(76);expect(r.frame).toEqual(pose);
    expect(c.step(r).cursor.frame.frameIndex).toBe(1);
    expect(r.frame.frameIndex).toBe(0);
  });
  it('rejects different directions, mid-record positions, mismatched frame and inherited geometry',()=>{
    expect(()=>c.restoreSaved(1,4,6,12,pose)).toThrow();
    expect(()=>c.restoreSaved(1,4,4,10,pose)).toThrow();
    expect(()=>c.restoreSaved(1,4,4,12,{...pose,offsetX:5})).toThrow();
    expect(()=>c.restoreSaved(1,4,4,0,pose)).toThrow();
    expect(()=>catalog([253,0,2,0,1,0,79,68,255,255]).restoreSaved(1,4,4,8,pose)).toThrow();
  });
});

describe('Original 13670 field overlay projection',()=>{
  it('reads consecutive FE frame, signed offsets and flip from the untouched current PC',()=>{
    const c=catalog([0xfd,0,2,0,5,0,79,68,0xfe,0x87,0xf9,12,0xfe,9,20,0xfc,6,0,79,68,255,255]);
    const a=c.begin(1,0,initial),prior=structuredClone(a.cursor);
    expect(c.fieldOverlays(a.cursor)).toEqual([{frameIndex:7,flipX:true,offsetX:-7,offsetY:12},
      {frameIndex:9,flipX:false,offsetX:20,offsetY:-4}]);
    expect(a.cursor).toEqual(prior);
    const b=c.step(a.cursor);expect(b.cursor.frame.frameIndex).toBe(6);
    expect(c.fieldOverlays(b.cursor)).toEqual([]);
    expect(b.sounds).toEqual([]);
  });
});
