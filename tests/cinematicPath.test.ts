import {describe,it,expect} from 'vitest';
import {decodeScriptPathTarget,scriptFootprintAllowed,planStraightScriptPath,nextScriptPathCell} from '../src/core/scene/CinematicPath.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid=()=>({width:12,height:6,dataOffset:20,cells:new Uint32Array(72)}) as TileGrid;
const pos=(x:number,y:number)=>20+4*(y*12+x);
describe('Scripted NPC path subset',()=>{
  it('decodes absolute grid byte addresses and sign-extended lead-relative words',()=>{
    expect(decodeScriptPathTarget(0x620c,0,0x6208)).toBe(0x620c);
    expect(decodeScriptPathTarget(0xffff,0xffec,0x6208)).toBe(0x61f4);
    expect(decodeScriptPathTarget(0xffff,20,100)).toBe(120);
    expect(decodeScriptPathTarget(0x1234,0x5678,0)).toBe(0x56781234);
    expect(()=>decodeScriptPathTarget(65536,0,0)).toThrow();
    expect(()=>decodeScriptPathTarget(65535,65535,0)).toThrow();
  });
  it('creates exact monotonic paths in all four axis directions',()=>{
    const g=grid();
    for(const [sx,sy,tx,ty,direction] of [[1,2,7,2,6],[7,2,1,2,4],[1,1,1,4,2],[1,4,1,1,0]]){
      const p=planStraightScriptPath(g,pos(sx,sy),pos(tx,ty),1,1);
      expect(p.direction).toBe(direction);expect(p.cells.length).toBe(Math.abs(tx-sx)+Math.abs(ty-sy));
      expect(p.cells[p.cells.length-1]).toBe(pos(tx,ty));expect(p.index).toBe(0);
    }
  });
  it('uses explicit NPC bit31 rule rather than ordinary player bit25/27 collision',()=>{
    const g=grid();g.cells[2*12+4]=0x0a000000;
    expect(scriptFootprintAllowed(g,pos(3,2),3,1)).toBe(true);
    g.cells[2*12+5]=0x80000000;
    expect(scriptFootprintAllowed(g,pos(3,2),3,1)).toBe(false);
    expect(scriptFootprintAllowed(g,pos(11,2),2,1)).toBe(false);
    expect(scriptFootprintAllowed(g,21,1,1)).toBe(false);
  });
  it('refuses blocked or non-axis routes without synthesizing a detour',()=>{
    const g=grid();g.cells[2*12+5]=0x80000000;
    expect(()=>planStraightScriptPath(g,pos(1,2),pos(8,2),1,1)).toThrow();
    expect(()=>planStraightScriptPath(g,pos(1,1),pos(4,3),1,1)).toThrow();
    expect(()=>planStraightScriptPath(g,pos(1,2),pos(12,5),1,1)).toThrow();
  });
  it('advances immutable path snapshots and reaches exact target only after all steps',()=>{
    const g=grid(),initial=planStraightScriptPath(g,pos(1,2),pos(3,2),2,1);
    const a=nextScriptPathCell(initial,pos(1,2));expect(a.arrived).toBe(false);
    const b=nextScriptPathCell(a.path,a.offset);expect(b.arrived).toBe(true);
    expect(b.offset).toBe(pos(3,2));expect(initial.index).toBe(0);expect(a.path.index).toBe(1);
    expect(()=>nextScriptPathCell(initial,pos(2,2))).toThrow();
    b.path.cells[0]=0;expect(initial.cells[0]).toBe(pos(2,2));
  });
});

describe('Explicitly scoped non-solid animation footprint',()=>{
  it('keeps empty footprints rejected by default and accepts only opted-in 0x0 anchors',()=>{
    const g=grid();
    expect(scriptFootprintAllowed(g,pos(4,2),0,0)).toBe(false);
    expect(scriptFootprintAllowed(g,pos(4,2),0,0,true)).toBe(true);
    expect(scriptFootprintAllowed(g,pos(4,2),0,1,true)).toBe(false);
    expect(scriptFootprintAllowed(g,21,0,0,true)).toBe(false);
  });
  it('checks conservative hard occupancy and every cell of a non-solid scripted route',()=>{
    const g=grid();
    expect(planStraightScriptPath(g,pos(1,2),pos(5,2),0,0,true).cells).toEqual([2,3,4,5].map(x=>pos(x,2)));
    expect(()=>planStraightScriptPath(g,pos(1,2),pos(5,2),0,0)).toThrow();
    g.cells[2*12+3]=0x80000000;
    expect(()=>planStraightScriptPath(g,pos(1,2),pos(5,2),0,0,true)).toThrow();
  });
});
