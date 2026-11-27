import {describe,it,expect} from 'vitest';
import {GUESS_POLICIES,CHICK_POLICIES,MUSEUM_POLICIES,EAST_POINTER_POLICIES,EAST_RESIDENT_RUNTIME_POLICIES,EAST_HANSEN_POLICIES,EAST_NEIGHBOR_POLICIES,EAST_RESIDENCE_POLICIES,FIELD_ROAD_POLICIES,roadHitsAllowed,roadPosition,roadPolicy} from '../src/compat/campaign/save/ReviewedRoad.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
import type {TriggerRegion} from '../src/core/scene/SceneTriggers.js';
import type {SceneScriptSnapshot} from '../src/core/scene/SceneWorld.js';
const hit=(index:number,action:TriggerRegion['action']):TriggerRegion=>({index,left:0,top:0,right:0,bottom:0,word:0,action});
const [road,field]=FIELD_ROAD_POLICIES;
describe('Reviewed road policy',()=>{
 it('requires exact source portal region and destination, with reviewed scripts only',()=>{
   const sign=hit(9,{kind:'script',scriptId:347}),gate=hit(10,{kind:'portal',entryId:300});
   expect(roadHitsAllowed(road,[sign,gate])).toBe(true);
   expect(roadHitsAllowed(road,[hit(9,{kind:'portal',entryId:300})])).toBe(false);
   expect(roadHitsAllowed(road,[hit(10,{kind:'portal',entryId:306})])).toBe(false);
   expect(roadHitsAllowed(road,[gate,gate])).toBe(false);
   expect(roadHitsAllowed(road,[hit(0,{kind:'script',scriptId:250})])).toBe(false);
   expect(roadHitsAllowed(road,[hit(0,{kind:'actor',entityIndex:34})])).toBe(false);
   expect(roadHitsAllowed(field,[gate])).toBe(false);
 });
 it('requires the complete three-cell lead footprint in reviewed bounds',()=>{
   const g={width:200,height:25,cells:new Uint32Array(5000),dataOffset:16} as TileGrid;
   expect(roadPosition(field,g,{x:197,y:20})).toBe(true);
   expect(roadPosition(field,g,{x:198,y:20})).toBe(false);
   expect(roadPosition(field,g,{x:177,y:20})).toBe(false);
   expect(roadPosition(field,g,{x:178.2,y:20})).toBe(false);
   expect(roadPosition(field,{...g,width:180},{x:178,y:20})).toBe(false);
 });
 it('binds policy to the actual original scene header, not arbitrary caller labels',()=>{
   const s={entryId:300,world:{entry:()=>({headerOffset:115382})}} as unknown as SceneScriptSnapshot;
   expect(roadPolicy(s)).toBe(field);
   expect(()=>roadPolicy({...s,entryId:306})).toThrow();
   expect(()=>roadPolicy({...s,world:{entry:()=>({headerOffset:67828})} as unknown as SceneScriptSnapshot['world']})).toThrow();
 });
});

describe('Original residential portal policies',()=>{
 const policy=(scene:number)=>EAST_RESIDENCE_POLICIES.find(p=>p.scene===scene)!;
 it('retains the source room header across entry aliases and hides the party only indoors',()=>{
   expect([312,321,322].map(n=>policy(n).header)).toEqual([122296,122296,122296]);
   expect([306,318].map(n=>policy(n).header)).toEqual([117892,117892]);
   expect([312,319,320,321,322].every(n=>policy(n).hiddenParty===true)).toBe(true);
   expect(policy(318).hiddenParty).toBe(undefined);
 });
 it('requires original portal index and destination for the old man house',()=>{
   expect(roadHitsAllowed(policy(306),[hit(5,{kind:'portal',entryId:312})])).toBe(true);
   expect(roadHitsAllowed(policy(306),[hit(2,{kind:'portal',entryId:309})])).toBe(false);
   expect(roadHitsAllowed(policy(312),[hit(2,{kind:'portal',entryId:320})])).toBe(true);
   expect(roadHitsAllowed(policy(320),[hit(0,{kind:'portal',entryId:322})])).toBe(true);
   expect(roadHitsAllowed(policy(322),[hit(0,{kind:'portal',entryId:318})])).toBe(true);
   expect(roadHitsAllowed(policy(322),[hit(0,{kind:'portal',entryId:306})])).toBe(false);
 });
});

describe('Reviewed neighbor residence expansion',()=>{
 it('uses original road aliases and blocks every unreviewed door',()=>{
   const road=EAST_NEIGHBOR_POLICIES.find(p=>p.scene===318)!;
   expect(road.header).toBe(117892);
   expect(roadHitsAllowed(road,[hit(2,{kind:'portal',entryId:309})])).toBe(true);
   expect(roadHitsAllowed(road,[hit(4,{kind:'portal',entryId:311})])).toBe(false);
   expect(roadHitsAllowed(road,[hit(3,{kind:'portal',entryId:310})])).toBe(false);
   const house=EAST_NEIGHBOR_POLICIES.find(p=>p.scene===309)!;
   expect(house.hiddenParty).toBe(true);expect(house.header).toBe(121882);
   expect(roadHitsAllowed(house,[hit(0,{kind:'portal',entryId:317})])).toBe(true);
   expect(roadHitsAllowed(house,[hit(1,{kind:'portal',entryId:359})])).toBe(false);
 });
});

describe('Original farmer and Hansen room expansion',()=>{
 const p=(scene:number)=>EAST_HANSEN_POLICIES.find(q=>q.scene===scene)!;
 it('retains the actual shared headers and asymmetric return entries',()=>{
   expect([311,315,362].map(n=>p(n).header)).toEqual([120752,120752,120752]);
   expect([309,360].map(n=>p(n).header)).toEqual([121882,121882]);
   expect(p(359).header).toBe(130500);expect(p(361).header).toBe(130838);
   expect(p(314).header).toBe(121168);
   expect([311,314,315,359,360,361,362].every(n=>p(n).hiddenParty===true)).toBe(true);
   expect(p(313).hiddenParty).toBe(undefined);
 });
 it('checks exact entrance and return portal pairs without opening the pig shed',()=>{
   expect(roadHitsAllowed(p(317),[hit(4,{kind:'portal',entryId:311})])).toBe(true);
   expect(roadHitsAllowed(p(317),[hit(3,{kind:'portal',entryId:310})])).toBe(false);
   expect(roadHitsAllowed(p(309),[hit(1,{kind:'portal',entryId:359})])).toBe(true);
   expect(roadHitsAllowed(p(359),[hit(0,{kind:'portal',entryId:360})])).toBe(true);
   expect(roadHitsAllowed(p(311),[hit(2,{kind:'portal',entryId:314})])).toBe(true);
   expect(roadHitsAllowed(p(314),[hit(0,{kind:'portal',entryId:315})])).toBe(true);
   expect(roadHitsAllowed(p(315),[hit(1,{kind:'portal',entryId:361})])).toBe(true);
   expect(roadHitsAllowed(p(361),[hit(0,{kind:'portal',entryId:362})])).toBe(true);
   expect(roadHitsAllowed(p(362),[hit(0,{kind:'portal',entryId:313})])).toBe(true);
   expect(roadHitsAllowed(p(362),[hit(0,{kind:'portal',entryId:317})])).toBe(false);
 });
});

describe('Original pig shed entrance and return',()=>{
 it('opens only the original 310 door and 316 return in the new scope',()=>{
   const road=EAST_RESIDENT_RUNTIME_POLICIES.find(p=>p.scene===313)!;
   const shed=EAST_RESIDENT_RUNTIME_POLICIES.find(p=>p.scene===310)!;
   const returned=EAST_RESIDENT_RUNTIME_POLICIES.find(p=>p.scene===316)!;
   expect(roadHitsAllowed(road,[hit(3,{kind:'portal',entryId:310})])).toBe(true);
   expect(shed.header).toBe(121506);expect(shed.hiddenParty).toBe(true);
   expect(roadHitsAllowed(shed,[hit(0,{kind:'portal',entryId:316})])).toBe(true);
   expect(roadHitsAllowed(shed,[hit(0,{kind:'portal',entryId:313})])).toBe(false);
   expect(returned.header).toBe(117892);
   expect(roadHitsAllowed(EAST_HANSEN_POLICIES.find(p=>p.scene===313)!,[hit(3,{kind:'portal',entryId:310})])).toBe(false);
 });
});

describe('Post-pig actual field return and museum entry',()=>{
 it('opens the original paired return only in the new policy',()=>{
   const road=EAST_POINTER_POLICIES.find(p=>p.scene===316)!;
   expect(roadHitsAllowed(road,[hit(0,{kind:'script',scriptId:307}),hit(1,{kind:'portal',entryId:308})])).toBe(true);
   expect(roadHitsAllowed(EAST_RESIDENT_RUNTIME_POLICIES.find(p=>p.scene===316)!,[hit(1,{kind:'portal',entryId:308})])).toBe(false);
   const field=EAST_POINTER_POLICIES.find(p=>p.scene===308)!;
   expect(field.header).toBe(115382);expect(roadHitsAllowed(field,[hit(7,{kind:'portal',entryId:305})])).toBe(true);
   expect(roadHitsAllowed(field,[hit(6,{kind:'portal',entryId:304})])).toBe(false);
   expect(EAST_POINTER_POLICIES.find(p=>p.scene===305)!.hiddenParty).toBe(true);
 });
});

describe('Original museum room graph',()=>{
 const p=(scene:number)=>MUSEUM_POLICIES.find(q=>q.scene===scene)!;
 it('retains all four original hall aliases, hidden rooms, and the asymmetric return',()=>{
   expect([305,331,332,264].map(n=>p(n).header)).toEqual([124540,124540,124540,124540]);
   expect([305,329,330,331,332,263,264].every(n=>p(n).hiddenParty===true)).toBe(true);
   expect(p(329).header).toBe(124956);expect(p(330).header).toBe(125294);
   expect(p(263).header).toBe(131332);expect(p(328).header).toBe(115382);
   expect(p(328).hiddenParty).toBe(undefined);
 });
 it('checks exact original doors and avoids an invented rear-room shortcut',()=>{
   expect(roadHitsAllowed(p(305),[hit(1,{kind:'portal',entryId:329})])).toBe(true);
   expect(roadHitsAllowed(p(305),[hit(2,{kind:'portal',entryId:330})])).toBe(true);
   expect(roadHitsAllowed(p(331),[hit(3,{kind:'portal',entryId:263})])).toBe(true);
   expect(roadHitsAllowed(p(263),[hit(0,{kind:'portal',entryId:264})])).toBe(true);
   expect(roadHitsAllowed(p(263),[hit(0,{kind:'portal',entryId:328})])).toBe(false);
   expect(roadHitsAllowed(p(264),[hit(0,{kind:'portal',entryId:328})])).toBe(true);
   expect(roadHitsAllowed(EAST_POINTER_POLICIES.find(q=>q.scene===305)!,[hit(1,{kind:'portal',entryId:329})])).toBe(false);
 });
});

describe('Original lost chick return route',()=>{
 it('retains the actual field region304 and portal9 to eastern road',()=>{
   const p=CHICK_POLICIES.find(q=>q.scene===328)!;
   expect(p.bounds.left).toBe(0);
   expect(roadHitsAllowed(p,[hit(8,{kind:'script',scriptId:304}),hit(9,{kind:'portal',entryId:306})])).toBe(true);
   expect(roadHitsAllowed(p,[hit(11,{kind:'portal',entryId:307})])).toBe(false);
   expect(roadHitsAllowed(MUSEUM_POLICIES.find(q=>q.scene===328)!,[hit(9,{kind:'portal',entryId:306})])).toBe(false);
 });
});

describe('Original grass road and Sam house guess route',()=>{
 const p=(scene:number)=>GUESS_POLICIES.find(q=>q.scene===scene)!;
 it('opens the distinct original southern field portal only in the new scope',()=>{
   expect(roadHitsAllowed(p(328),[hit(10,{kind:'script',scriptId:304}),hit(11,{kind:'portal',entryId:307})])).toBe(true);
   expect(roadHitsAllowed(CHICK_POLICIES.find(q=>q.scene===328)!,[hit(11,{kind:'portal',entryId:307})])).toBe(false);
   expect(p(333).header).toBe(115382);
 });
 it('preserves shared hall headers and exact asymmetric doorway returns',()=>{
   expect([307,341].map(n=>p(n).header)).toEqual([119428,119428]);
   expect([340,354].map(n=>p(n).header)).toEqual([127110,127110]);
   expect(p(353).header).toBe(129356);
   expect(p(353).hiddenParty).toBe(true);
   expect(roadHitsAllowed(p(307),[hit(6,{kind:'portal',entryId:340})])).toBe(true);
   expect(roadHitsAllowed(p(340),[hit(1,{kind:'portal',entryId:353})])).toBe(true);
   expect(roadHitsAllowed(p(353),[hit(0,{kind:'portal',entryId:354})])).toBe(true);
   expect(roadHitsAllowed(p(354),[hit(0,{kind:'portal',entryId:341})])).toBe(true);
   expect(roadHitsAllowed(p(353),[hit(0,{kind:'portal',entryId:341})])).toBe(false);
   expect(roadHitsAllowed(p(340),[hit(2,{kind:'portal',entryId:355})])).toBe(false);
   expect(roadHitsAllowed(p(307),[hit(10,{kind:'script',scriptId:320})])).toBe(false);
 });
});
