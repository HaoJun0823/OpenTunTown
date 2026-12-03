import { describe, expect, it } from 'vitest';
import { SpriteArchive, decodeSpriteFrame, blitIndexedFrame } from '../src/core/graphics/SpriteArchive.js';
import { parseTileSet, expandVgaPalette, parseTileGrids, renderTileGrid } from '../src/core/graphics/MapGraphics.js';

const bytes=(...n:number[])=>Uint8Array.from(n);
const words=(...n:number[])=>{const b=new Uint8Array(n.length*4),v=new DataView(b.buffer);n.forEach((x,i)=>v.setUint32(i*4,x,true));return b;};
const frame=bytes(1,0,6,0,0x4d,0x54,1,0xfe,1,0xfd,0x82,0xfe,0xfd,2,7,0xff);

describe('WSK / ITEM sprite format',()=>{
  it('preserves literal FE/FD, transparency and background lookup as distinct operations',()=>{
    const f=decodeSpriteFrame(frame);
    expect([f.width,f.height,f.format]).toEqual([6,1,'MT']);
    expect([...f.indices]).toEqual([0,0,254,253,7,7]);
    expect([...f.kinds]).toEqual([0,2,1,1,1,1]);
  });
  it('composites the FD run with the supplied lookup rather than treating it as a color',()=>{
    const f=decodeSpriteFrame(frame),dst=bytes(10,20,30,40,50,60);
    const lut=Uint8Array.from({length:256},(_,i)=>(i+3)&255);
    blitIndexedFrame(dst,6,1,f,0,0,lut);
    expect([...dst]).toEqual([10,23,254,253,7,7]);
  });
  it('supports clipping and horizontal flip',()=>{
    const dst=bytes(9,9,9);blitIndexedFrame(dst,3,1,decodeSpriteFrame(frame),-1,0,undefined,true);
    expect([...dst]).toEqual([7,253,254]);
  });
  it('allows reordering, sharing and gaps before the first frame',()=>{
    const b=bytes(...words(26,20,26,32),0,0,0,0,1,0,2,0,9,8,1,0,2,0,5,6,255,255,255,255);
    const a=new SpriteArchive(b);
    expect(a.count).toBe(3);
    expect([...a.frame(0).indices]).toEqual([5,6]);
    expect([...a.frame(1).indices]).toEqual([9,8]);
    expect([...a.frame(2).indices]).toEqual([5,6]);
  });
  it('supports an empty block',()=>expect(new SpriteArchive(bytes()).count).toBe(0));
  it('reports the requested resource and frame count without substituting a frame',()=>{
    const a=new SpriteArchive(bytes(...words(8,14),1,0,2,0,9,8,255,255,255,255),'WSK test');
    expect(a.count).toBe(1);
    expect(()=>a.frame(6)).toThrow('WSK test, requested 6, frame count 1');
    expect([...a.frame(0).indices]).toEqual([9,8]);
  });
  it('distinguishes raw opaque and color-key preview modes',()=>{
    const b=bytes(1,0,2,0,0xfe,0xfd);
    expect([...decodeSpriteFrame(b).kinds]).toEqual([0,1]);
    expect([...decodeSpriteFrame(b,{rawColorKey:null}).kinds]).toEqual([1,1]);
  });
  it('rejects malformed row data and missing sentinel',()=>{
    expect(()=>decodeSpriteFrame(bytes(1,0,2,0,77,84,3,1,255))).toThrow();
    expect(()=>decodeSpriteFrame(frame.subarray(0,frame.length-1))).toThrow();
    expect(()=>new SpriteArchive(bytes(1,2,3,4,5,6,7,8))).toThrow();
  });
  it('reports unparsed trailing bytes without drawing them',()=>{
    expect(decodeSpriteFrame(bytes(...frame,1,2,3)).trailingBytes).toBe(3);
  });
});
describe('SMMAP graphics',()=>{
  it('reads an 8×8 tile table and 6-bit palette',()=>{
    const b=new Uint8Array(4+128+864);b.set(words(2));b[4+128]=63;
    const t=parseTileSet(b);
    expect(t.count).toBe(2);
    expect(t.metadata.length).toBe(96);
    expect(expandVgaPalette(t.palette6)[0]).toBe(255);
  });
  it('reads row-major grid cells and applies horizontal mirroring and pass selection',()=>{
    const b=new Uint8Array(4+128+864);b.set(words(2));b[4+64]=19;b[4+64+7]=42;
    const t=parseTileSet(b);
    const g=bytes(...words(8,24,1,2,1,0x44000001),255,255,255,255,...Array(10).fill(0));
    const [grid]=parseTileGrids(g);
    const r=renderTileGrid(t,grid);
    expect([r.width,r.height]).toEqual([16,8]);
    expect([r.indices[0],r.indices[8]]).toEqual([19,42]);
    expect(renderTileGrid(t,grid,'first').kinds[8]).toBe(0);
    expect(renderTileGrid(t,grid,'second').kinds[0]).toBe(0);
  });
});
