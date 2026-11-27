import {describe,it,expect} from 'vitest';
import {postBasePosition,postBasePortal,postBaseRegion,campaignPosition,campaignDirections,isCampaignScene,portalTarget,regionSupported} from '../src/compat/campaign/save/CampaignExploration.js';
describe('Scoped campaign expansion',()=>{
 it('keeps V30 bounds for old-format checkpoints',()=>{
   expect(campaignPosition(202,{x:204,y:26},false)).toBe(true);
   expect(campaignPosition(202,{x:205,y:26},false)).toBe(false);
   expect(campaignPosition(202,{x:185,y:27},false)).toBe(false);
   expect(campaignPosition(262,{x:2,y:30},false)).toBe(false);
 });
 it('accepts only the new supported stable scene ranges',()=>{
   expect(campaignPosition(498,{x:215,y:28},true)).toBe(true);
   expect(campaignPosition(202,{x:194,y:29},true)).toBe(false);
   expect(campaignPosition(262,{x:2,y:30},true)).toBe(true);
   expect(campaignPosition(262,{x:0,y:30},true)).toBe(false);
   expect(campaignPosition(262,{x:5.5,y:29},true)).toBe(false);
   expect(isCampaignScene(201)).toBe(true);
   expect(campaignPosition(201,{x:60,y:26},true,true)).toBe(false);
 });
 it('allows only verified original directed portals and regions',()=>{
   expect(portalTarget(202,20,262)).toBe(true);
   expect(portalTarget(498,20,262)).toBe(true);
   expect(portalTarget(262,10,498)).toBe(true);
   expect(portalTarget(262,10,202)).toBe(false);
   expect(portalTarget(202,7,211)).toBe(false);
   expect(portalTarget(202,19,262)).toBe(false);
   expect(regionSupported(262,1481,true)).toBe(true);
   expect(regionSupported(262,1481,false)).toBe(false);
   expect(regionSupported(202,1482,true)).toBe(true);
   expect(regionSupported(498,200,true)).toBe(true);
   expect(regionSupported(202,262,true)).toBe(false);
 });
 it('uses four cardinal directions',()=>{
   expect([0,2,4,6].map(d=>campaignDirections[d as 0|2|4|6])).toEqual([[0,-1],[0,1],[-1,0],[1,0]]);
 });
});

describe('V32 expansion policy',()=>{
 it('keeps old area bounds while expanding supported stable positions',()=>{
   expect(campaignPosition(262,{x:20,y:21},true)).toBe(false);
   expect(campaignPosition(262,{x:20,y:21},true,true)).toBe(true);
   expect(campaignPosition(262,{x:23,y:21},true,true)).toBe(false);
   expect(campaignPosition(205,{x:18,y:23},true,true)).toBe(true);
   expect(campaignPosition(205,{x:18,y:23},true)).toBe(false);
   expect(campaignPosition(208,{x:167,y:20},true,true)).toBe(true);
 });
 it('admits only the verified new indoor portal edges',()=>{
   expect(portalTarget(498,3,205,true)).toBe(true);
   expect(portalTarget(498,3,205)).toBe(false);
   expect(portalTarget(205,0,208,true)).toBe(true);
   expect(portalTarget(205,1,257,true)).toBe(false);
   expect(portalTarget(262,1,584,true)).toBe(false);
   expect(regionSupported(262,301,true,true)).toBe(true);
   expect(regionSupported(262,301,true)).toBe(false);
 });
});

describe('Completed original base return boundary',()=>{
 it('recognizes the base entry without granting unverified free movement or portals',()=>{
   expect(isCampaignScene(511)).toBe(true);
   expect(campaignPosition(511,{x:11,y:22},true,true,true)).toBe(false);
   expect(portalTarget(201,3,511,true,true)).toBe(false);
   expect(regionSupported(511,197,true,true,true)).toBe(false);
 });
});

describe('V39 post-base walking policy',()=>{
 it('keeps the V38 and older area boundaries unchanged',()=>{
   for(const id of [511,481,479,477] as const){
     expect(campaignPosition(id,{x:10,y:21},true,true,true)).toBe(false);
     expect(regionSupported(id,110,true,true,true)).toBe(false);
   }
 });
 it('admits only supported map anchors and the next quest boundary',()=>{
   expect(postBasePosition(511,{x:10,y:22})).toBe(true);
   expect(postBasePosition(481,{x:55,y:16})).toBe(true);
   expect(postBasePosition(479,{x:62,y:21})).toBe(true);
   expect(postBasePosition(477,{x:94,y:22})).toBe(true);
   expect(postBasePosition(202,{x:58,y:26})).toBe(true);
   expect(postBasePosition(202,{x:57,y:26})).toBe(false);
   expect(postBasePosition(202,{x:58.5,y:26})).toBe(false);
   expect(postBasePosition(205,{x:18,y:22})).toBe(false);
 });
 it('keeps the actual courtyard script separate from ordinary portals',()=>{
   expect(postBasePortal(511,2,481)).toBe(true);
   expect(postBasePortal(479,1,477)).toBe(true);
   expect(postBasePortal(477,5,202)).toBe(true);
   expect(postBasePortal(481,0,479)).toBe(false);
   expect(postBaseRegion(481,110)).toBe(true);
   expect(postBasePortal(511,0,482)).toBe(false);
   expect(postBaseRegion(511,108)).toBe(false);
   expect(postBaseRegion(477,197)).toBe(true);
   expect(postBaseRegion(202,239)).toBe(true);
   expect(postBaseRegion(202,247)).toBe(false);
 });
});
