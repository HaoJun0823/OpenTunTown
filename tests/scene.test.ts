import {describe,expect,it} from 'vitest';
import {parseTileGrids,type TileGrid,type TileSet} from '../src/core/graphics/MapGraphics.js';
import {offsetToTile,SceneCatalog} from '../src/core/scene/SceneCatalog.js';
import {AnimationCatalog} from '../src/core/scene/Animation.js';
import {parseOverlays,composeScene,probeFootprint,type SceneMap} from '../src/core/scene/SceneGraphics.js';
const bytes=(...n:number[])=>Uint8Array.from(n);
const words=(...n:number[])=>{const b=new Uint8Array(n.length*4),v=new DataView(b.buffer);n.forEach((x,i)=>v.setUint32(i*4,x,true));return b;};
const grid=(width:number,height:number,...cells:number[]):TileGrid=>({width,height,cells:Uint32Array.from(cells),dataOffset:20});
const tiles:TileSet={count:3,pixels:new Uint8Array(192),palette6:new Uint8Array(768),metadata:new Uint8Array(96)};
tiles.pixels.fill(1,64,128);tiles.pixels.fill(2,128);tiles.pixels[128]=0xfe;
describe('original scene data',()=>{
  it('preserves logical grid ordering when storage order is reversed',()=>{
    const b=bytes(...words(24,12,36,1,1,1,1,1,2),255,255,255,255,...Array(10).fill(0));
    const g=parseTileGrids(b);
    expect(g.map(x=>x.cells[0])).toEqual([2,1]);
    expect(g.map(x=>x.dataOffset)).toEqual([32,20]);
  });
  it('converts original byte offsets into tile coordinates',()=>{
    const g=grid(3,2,0,0,0,0,0,0);
    expect(offsetToTile(g,36)).toEqual({x:1,y:1});
    expect(()=>offsetToTile(g,21)).toThrow();
  });
  it('parses overlays by the selected logical grid',()=>{
    const b=bytes(...words(8,20,1),2,0,3,0,...words(0x20000001,0));
    expect(parseOverlays(b,0)).toEqual([{x:2,y:3,word:0x20000001}]);
    expect(parseOverlays(b,1)).toEqual([]);
  });
  it('reads a small DOMO directory and 38-byte scene header',()=>{
    const b=new Uint8Array(100),v=new DataView(b.buffer);
    v.setUint32(0,96,true);v.setUint32(96,65535,true);
    b.set(bytes(68,79,77,79),12);v.setUint32(16,20,true);
    v.setUint32(20,28,true);v.setUint32(24,6,true);b.set(bytes(65),28);
    v.setUint32(42,46,true);v.setUint16(54,8,true);
    const a=new SceneCatalog(b);
    expect(a.ids).toEqual([4]);
    expect(a.entry(4).spawnOffset).toBe(28);
    expect(a.entry(4).mapBlock).toBe(8);
    expect(a.entry(4).entities.records.length).toBe(0);
  });
  it('reads FD resource changes and DO continuation frame offsets',()=>{
    const b=new Uint8Array(80),v=new DataView(b.buffer);
    v.setUint32(0,8,true);b.set(bytes(68,79,77,79),4);
    v.setUint32(8,12,true);v.setUint32(12,28,true);
    b.set(bytes(253,0,1,0,3,0,1,3,0,0,249,203,4,128,79,68,255,255),28);
    const c=new AnimationCatalog(b).walkCycle(1,0);
    expect(c.map(f=>[f.spriteId,f.frameIndex,f.flipX,f.offsetX,f.offsetY])).toEqual([[1,3,false,-7,-53],[1,4,true,-7,-53]]);
  });
});
describe('scene compositor',()=>{
  const v={x:0,y:0,width:8,height:8};
  it('draws background, early overlay, actor, second pass and late overlay in order',()=>{
    const m:SceneMap={tiles,grid:grid(1,1,0x40000001),background:grid(1,1,2),overlays:[{x:0,y:0,word:0x20000002}],lookup:new Uint8Array(256),shiftX:3,shiftY:3};
    let before:number[]=[];
    const out=composeScene(m,v,p=>{before=[p[0],p[1]];p.fill(9);});
    expect(before).toEqual([254,2]);expect([out[0],out[1]]).toEqual([1,1]);
    m.overlays.push({x:0,y:0,word:2});
    const late=composeScene(m,v,p=>p.fill(9));expect([late[0],late[1]]).toEqual([1,2]);
  });
  it('uses a lookup row for negative overlay words',()=>{
    const lut=new Uint8Array(256*256);lut[2*256+1]=77;lut[254*256+1]=55;
    const m:SceneMap={tiles,grid:grid(1,1,1),overlays:[{x:0,y:0,word:0x80000002}],lookup:lut,shiftX:0,shiftY:0};
    const out=composeScene(m,v);
    expect([out[0],out[1]]).toEqual([55,77]);
  });
  it('checks the entire actor footprint and interaction mode',()=>{
    const g=grid(4,1,0,0x02000000,0x80000000,0x08000000);
    expect(probeFootprint(g,0,0,1,1).allowed).toBe(true);
    expect(probeFootprint(g,0,0,2,1).allowed).toBe(false);
    expect(probeFootprint(g,0,0,2,1,false)).toEqual({allowed:true,flags:0,interaction:true});
    expect(probeFootprint(g,2,0,1,1).allowed).toBe(false);
    expect(probeFootprint(g,3,0,1,1).allowed).toBe(false);
    expect(probeFootprint(g,4,0,1,1).allowed).toBe(false);
  });
});

describe('Original three-layer map layout',()=>{
  it('retains a tagged third grid in directory order despite reversed storage order',()=>{
    const b=bytes(...words(16,40,28,52,1,1,1,0x08000001,1,0x40000002,1,1,2),255,255,255,255,...Array(10).fill(0));
    const g=parseTileGrids(b);
    expect(g.map(x=>[x.width,x.height,x.cells[0],x.heightFlags])).toEqual([[1,1,1,undefined],[1,1,2,undefined],[1,1,0x40000002,0x08000000]]);
    const invalid=b.slice();new DataView(invalid.buffer).setUint32(28,0x04000001,true);
    expect(()=>parseTileGrids(invalid)).toThrow();
  });
  it('draws the independent second-pass foreground at double horizontal tile origin',()=>{
    const m:SceneMap={tiles,grid:grid(4,1,1,1,1,1),foreground:grid(5,1,0,0,0x40000002,0,0),overlays:[],foregroundOverlays:[],lookup:new Uint8Array(256),shiftX:0,shiftY:0};
    const v={x:8,y:0,width:8,height:8};
    const out=composeScene(m,v,p=>p.fill(9));
    expect([out[0],out[1]]).toEqual([254,2]);
    const base=composeScene({...m,foreground:undefined},v,p=>p.fill(9));
    expect(base[1]).toBe(9);
  });
});
