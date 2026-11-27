import {describe,it,expect} from 'vitest';
import {CinematicCamera} from '../src/core/scene/CinematicCamera.js';
describe('Original cinematic camera target stepping',()=>{
  it('queues both axes and advances one grid unit per explicit update without overshoot',()=>{
    const c=new CinematicCamera({x:3,y:8},{x:20,y:20});
    c.target('x',6);c.target('y',7);
    expect(c.snapshot).toEqual({x:3,y:8,targetX:6,targetY:7,frame:0});
    expect(c.advance()).toEqual({x:4,y:7,targetX:6,targetY:7,frame:1});
    c.advance();c.advance();expect(c.advance()).toEqual({x:6,y:7,targetX:6,targetY:7,frame:4});
  });
  it('validates bounds and isolates camera snapshots',()=>{
    const c=new CinematicCamera({x:0,y:0},{x:2,y:2});
    expect(()=>c.target('x',3)).toThrow();expect(()=>c.target('y',-1)).toThrow();
    expect(()=>c.target('x',1.5)).toThrow();expect(()=>new CinematicCamera({x:3,y:0},{x:2,y:2})).toThrow();
    const a=c.snapshot;a.x=9;expect(c.snapshot.x).toBe(0);
  });
});

describe('Original relative camera draw command',()=>{
 it('shifts signed axes independently without advancing automatic update count',()=>{
  const c=new CinematicCamera({x:8,y:5},{x:20,y:10});
  expect(c.shift(-1,1)).toEqual({x:7,y:6,targetX:7,targetY:6,frame:0});
  expect(c.shift(13,-1)).toEqual({x:7,y:5,targetX:7,targetY:5,frame:0});
  expect(c.shift(-8,0)).toEqual({x:7,y:5,targetX:7,targetY:5,frame:0});
  expect(()=>c.shift(65535,0)).toThrow();
 });
});
