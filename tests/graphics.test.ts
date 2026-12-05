import { describe, expect, it } from 'vitest';
import { SpriteArchive, decodeSpriteFrame, blitIndexedFrame } from '../src/core/graphics/SpriteArchive.js';
import { parseTileSet, expandVgaPalette, parseTileGrids, renderTileGrid } from '../src/core/graphics/MapGraphics.js';
import {originalFieldOffsetDiagnosticValues,paintOriginalFieldOffsetDiagnostic} from '../src/core/graphics/OriginalDiagnosticDigits.js';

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
  it('identifies the native offset diagnostic without weakening strict frame decoding',()=>{
    // The first two DWORDs form the table; index 3 reads pixel bytes.
    const a=new SpriteArchive(bytes(...words(8,20),1,0,8,0,...words(0xfe30fffe,0x00030000),255,255,255,255));
    expect(a.nativeFieldDrawRejection(3)).toEqual({offset:0xfe30fffe,entry:0x21541});
    expect(a.nativeFieldDrawRejection(4)).toBe(undefined);
    expect(a.nativeFieldDrawRejection(5)).toEqual({offset:0xffffffff,entry:0x21541});
    expect(a.nativeFieldDrawRejection(6)).toBe(undefined);
    expect(a.nativeFieldDrawRejection(0)).toBe(undefined);
    expect(()=>a.frame(3)).toThrow('Frame index out of range');
    expect(a.frame(0).width).toBe(8);
  });
  it('preserves height-before-width rejection without treating missing words as diagnostics',()=>{
    const a=new SpriteArchive(bytes(...words(8,12),201,0,65,1,255,255,255,255));
    expect(a.nativeFieldDrawRejection(0)).toEqual({offset:8,entry:0x215e6,height:201});
    expect(()=>a.frame(0)).toThrow('Unsupported frame dimensions');
    const b=new SpriteArchive(bytes(...words(8,12),200,0,65,1,255,255,255,255));
    expect(b.nativeFieldDrawRejection(0)).toEqual({offset:8,entry:0x215e6,height:200,width:321});
    expect(()=>b.frame(0)).toThrow('Unsupported frame dimensions');
    const c=new SpriteArchive(bytes(...words(8,12),1,0,1,0,255,255,255,255));
    expect(c.nativeFieldDrawRejection(0)).toBe(undefined);
    expect(c.nativeFieldDrawRejection(9)).toBe(undefined);
  });
  it('reads native pointer header words independently of pixel decoding and draw bounds',()=>{
    const a=new SpriteArchive(bytes(...words(8,12),201,0,65,1,255,255,255,255));
    expect(a.nativePointerExtent(0)).toEqual({height:201,width:321});
    expect(a.nativeFieldDrawRejection(0)?.entry).toBe(0x215e6);
    expect(()=>a.frame(0)).toThrow();
    // Pointer reads sentinel DWORD as two WORDs; raster still rejects index1.
    expect(a.nativePointerExtent(1)).toEqual({height:65535,width:65535});
    expect(()=>a.frame(1)).toThrow();
    expect(()=>a.nativePointerExtent(3)).toThrow('outside decoded block');
    expect(()=>a.nativePointerExtent(4)).toThrow('DWORD unavailable');
    const truncated=new SpriteArchive(bytes(...words(8,12),1,0,4,0,255,255,255,255));
    expect(truncated.nativePointerExtent(0)).toEqual({height:1,width:4});
    expect(()=>truncated.frame(0)).toThrow('Truncated raw pixels');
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

describe('Original numeric diagnostic raster',()=>{
 it('uses actor ID, masked GF and the two native EBX stores',()=>{
   expect(originalFieldOffsetDiagnosticValues(10,0x8009,7)).toEqual([10,9,0,28]);
   expect(()=>originalFieldOffsetDiagnosticValues(10,9,190)).toThrow();
 });
 it('paints ten MSB-first digits at all four origins with native overlap and host clipping',()=>{
   const rows=new Uint8Array(110);
   rows.fill(0x80,0,11);rows.fill(0x40,11,22);rows.fill(0x01,90+9,110);
   const p=new Uint8Array(320*200).fill(99);
   paintOriginalFieldOffsetDiagnostic(p,{rows,ink:15,background:0},[1,9,0,1]);
   const at=(x:number,y:number)=>p[y*320+x];
   expect(at(99,150)).toBe(99);expect(at(100,150)).toBe(15);expect(at(101,150)).toBe(0);
   expect(at(172,150)).toBe(0);expect(at(173,150)).toBe(15);
   expect(at(179,160)).toBe(15);expect(at(173,160)).toBe(0);expect(at(100,175)).toBe(99);
   expect(at(100,180)).toBe(15);expect(at(173,199)).toBe(15);expect(at(180,199)).toBe(99);
   expect(p.length).toBe(64000);
   expect(()=>paintOriginalFieldOffsetDiagnostic(p,{rows,ink:15,background:0},[1,2,3,-1])).toThrow();
 });
});
