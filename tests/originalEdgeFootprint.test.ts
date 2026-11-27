import {describe,it,expect} from 'vitest';
import {probeOriginalLinearFootprint} from '../src/core/scene/OriginalEdgeFootprint.js';
import {probeFootprint} from '../src/core/scene/SceneGraphics.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
import {campaignPosition,regionSupported,portalTarget} from '../src/compat/campaign/save/CampaignExploration.js';
const grid=():TileGrid=>({width:8,height:5,dataOffset:20,cells:new Uint32Array(40)});
describe('Original bounded linear footprint',()=>{
 it('allows the original contiguous memory probe while retaining strict ordinary collision',()=>{
   const g=grid(),before=g.cells.slice();
   expect(probeOriginalLinearFootprint(g,7,2,3,1)).toBe(true);
   expect(probeFootprint(g,7,2,3,1).allowed).toBe(false);
   expect(g.cells).toEqual(before);
 });
 it('checks collision in every contiguous dword, including next row',()=>{
   const g=grid();
   for(const flag of [0x80000000,0x08000000,0x02000000]){
     g.cells[24]=flag;
     expect(probeOriginalLinearFootprint(g,7,2,3,1)).toBe(false);
   }
   g.cells[24]=0;
   expect(probeOriginalLinearFootprint(g,7,2,3,1)).toBe(true);
 });
 it('rejects invalid dimensions and out-of-buffer scans',()=>{
   const g=grid();
   expect(probeOriginalLinearFootprint(g,7,4,3,1)).toBe(false);
   expect(probeOriginalLinearFootprint(g,8,2,1,1)).toBe(false);
   expect(probeOriginalLinearFootprint(g,-1,2,3,1)).toBe(false);
   expect(probeOriginalLinearFootprint(g,7,2,3,0)).toBe(false);
   expect(probeOriginalLinearFootprint(g,7,2,3,3)).toBe(false);
 });
});
describe('V36 base approach policy',()=>{
 it('opens only the stable new street and John Road anchors',()=>{
   expect(campaignPosition(498,{x:218,y:26},true,true,true)).toBe(true);
   expect(campaignPosition(498,{x:219,y:26},true,true,true)).toBe(false);
   expect(campaignPosition(498,{x:216,y:26},true,true)).toBe(false);
   expect(campaignPosition(201,{x:60,y:26},true,true,true)).toBe(true);
   expect(campaignPosition(201,{x:61,y:26},true,true,true)).toBe(false);
   expect(campaignPosition(201,{x:60,y:26},true,true)).toBe(false);
   expect(campaignPosition(201,{x:180,y:26},true)).toBe(false);
 });
 it('authorizes only the verified original sign/road scripts, not the next quest',()=>{
   expect(regionSupported(498,262,true,true,true)).toBe(true);
   expect(regionSupported(498,262,true,true)).toBe(false);
   expect(regionSupported(201,138,true,true,true)).toBe(true);
   expect(regionSupported(201,197,true,true,true)).toBe(false);
   expect(portalTarget(498,1,201,true,true)).toBe(false);
   expect(portalTarget(201,5,202,true,true)).toBe(false);
 });
});
