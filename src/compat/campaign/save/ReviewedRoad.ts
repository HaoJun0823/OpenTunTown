import {resolveScriptId} from '../../../core/script/ChapterScripts.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot,SceneCaption} from '../../../core/scene/SceneWorld.js';
import type {ScriptState,ScriptTrace} from '../../../core/script/ScriptVM.js';
import {cloneScriptState} from '../../../core/script/ScriptVM.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {TriggerRegion} from '../../../core/scene/SceneTriggers.js';
import {readSceneTriggers} from '../../../core/scene/SceneTriggers.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import type {PathDirection,PathPoint} from '../../../core/scene/CinematicPath.js';
import {CampaignScriptSession} from './CampaignScriptSession.js';
import {labEntered} from './LabRoute.js';
import {RiceBehaviorRehearsal} from '../scene/RiceBehaviorRehearsal.js';
import {transferCampaignParty} from './CampaignExploration.js';
import {restoreCameraAt} from '../../../core/save/BattleRestoreMap.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const DIRECTIONS={0:[0,-1],2:[0,1],4:[-1,0],6:[1,0]} as const;
type Edit={actor:number;field:'field08'|'field11'|'field12'|'field16';value:number;all?:true};
interface RegionRule{
 reference:number;entry:number;end:number;endChapter?:number;endWhenUnset?:number;whenSet?:number;
 flags?:readonly [number,boolean];whenUnset?:number;requiresUnset?:number;requiresAllUnset?:readonly number[];
 edits?:readonly Edit[];caption?:{actor:number;show:boolean};
 cameraY?:number;
}
export interface ReviewedRoadPolicy{
 scene:number;header:number;hiddenParty?:true;
 bounds:{left:number;right:number;top:number;bottom:number};
 regions:readonly RegionRule[];
 portals:readonly {region:number;destination:number}[];
}
/** Only source-reviewed regions and explicit original portals may run.
 * New roads add data policies, not new walk/route/dispatch implementations.
 * Unreviewed event regions and dynamic actors still block continuation. */
export const FIELD_ROAD_POLICIES:readonly ReviewedRoadPolicy[]=[
 {scene:222,header:67828,bounds:{left:0,right:63,top:21,bottom:28},regions:[
   {reference:216,entry:0xeb0,end:0xeb4,cameraY:0},
   {reference:217,entry:0xeb6,end:0xeba,cameraY:5},
   {reference:258,entry:0x7dd0,end:0x7de0,requiresUnset:540,edits:[{actor:545,field:'field16',value:361}]},
   {reference:346,entry:0xf0f6,end:0xf124,whenUnset:724,flags:[724,true],edits:[{actor:315,field:'field08',value:5,all:true}],caption:{actor:315,show:true}},
   {reference:347,entry:0xf126,end:0xf136,flags:[724,false],edits:[{actor:315,field:'field08',value:3,all:true}],caption:{actor:315,show:false}}
 ],portals:[{region:10,destination:300}]},
 {scene:300,header:115382,bounds:{left:178,right:197,top:17,bottom:22},regions:[
   {reference:342,entry:0xf05c,end:0xf0a0,whenUnset:724,flags:[724,true],edits:[{actor:316,field:'field08',value:5,all:true}],caption:{actor:316,show:true}},
   {reference:343,entry:0xf0a2,end:0xf0b2,flags:[724,false],edits:[{actor:316,field:'field08',value:3,all:true}],caption:{actor:316,show:false}}
 ],portals:[]}
];
// Batch62 extends only the reviewed 419 branch (CHNA4 -> CHNAD).
export const FIELD_WEST_POLICIES:readonly ReviewedRoadPolicy[]=FIELD_ROAD_POLICIES.map(p=>p.scene===300?{
 ...p,bounds:{...p.bounds,left:53,top:15},
 regions:[...p.regions,{reference:419,entry:0x1e3a,end:0xd50,endChapter:13,requiresUnset:574}]
}:p);
export const FIELD_FAR_WEST_POLICIES:readonly ReviewedRoadPolicy[]=FIELD_WEST_POLICIES.map(p=>p.scene===300?{
 ...p,bounds:{...p.bounds,left:19},
 regions:[...p.regions,
  {reference:322,entry:0xad6d,end:0xd48,requiresUnset:535},
  {reference:908,entry:0x115c,end:0x117c,endChapter:9,whenUnset:319,flags:[319,true],
   edits:[{actor:6007,field:'field12',value:445},{actor:6007,field:'field11',value:2}]},
  {reference:909,entry:0x117e,end:0x11a0,endChapter:9,whenSet:319,endWhenUnset:0x1184,flags:[319,false],
   edits:[{actor:6007,field:'field12',value:10},{actor:6007,field:'field11',value:5}]}
 ]
}:p);
export const FIELD_EXIT_POLICIES:readonly ReviewedRoadPolicy[]=FIELD_FAR_WEST_POLICIES.map(p=>p.scene===300?{
 ...p,bounds:{...p.bounds,left:0,top:17,bottom:23},
 regions:[...p.regions,
  {reference:302,entry:0x89f5,end:0x8a3d,whenUnset:701,flags:[701,true],
   edits:[{actor:315,field:'field08',value:5,all:true}],caption:{actor:315,show:true}},
  {reference:303,entry:0x8a3f,end:0x8a4f,flags:[701,false],
   edits:[{actor:315,field:'field08',value:3,all:true}],caption:{actor:315,show:false}},
  {reference:304,entry:0x8a51,end:0x8a6f,requiresUnset:711,flags:[701,true]}
 ],portals:[{region:9,destination:306}]
}:p);
// Ordinary eastern pavement only. Other type0 NPC schedules, house
// portals and the hidden ORC18 group are not activated by this policy.
export const EAST_ROAD_POLICIES:readonly ReviewedRoadPolicy[]=[{
 scene:306,header:117892,bounds:{left:128,right:146,top:20,bottom:21},
 regions:[
  {reference:305,entry:0x8d2f,end:0x8d5d,whenUnset:701,flags:[701,true],edits:[{actor:316,field:'field08',value:5}],caption:{actor:316,show:true}},
  {reference:306,entry:0x8d5f,end:0x8d6f,flags:[701,false],edits:[{actor:316,field:'field08',value:3}],caption:{actor:316,show:false}},
  {reference:311,entry:0x8dd7,end:0x8ddd,flags:[702,true]}
 ],portals:[]
}];
export const EAST_CONTACT_ROAD_POLICIES:readonly ReviewedRoadPolicy[]=EAST_ROAD_POLICIES.map(p=>({
 ...p,bounds:{left:25,right:146,top:19,bottom:23},
 regions:[...p.regions,{reference:312,entry:0x8ddf,end:0x8de5,flags:[702,false]},
 {reference:325,entry:0xb2c7,end:0xd48,requiresAllUnset:[0,1598,536]}]
}));
// Post-ORC18 reviewed western pavement. No invented western exit:
 // original region300 dialogue and residential portals remain closed.
export const EAST_AMBIENT_ROAD_POLICIES:readonly ReviewedRoadPolicy[]=EAST_CONTACT_ROAD_POLICIES.map(p=>({
 ...p,bounds:{left:1,right:146,top:19,bottom:23},
 regions:[...p.regions,{reference:301,entry:0x89ed,end:0x89f3,flags:[700,false]}]
}));
// Original house portals, with header bit 8000 hiding the carried roster.
const hermitHall=(scene:number):ReviewedRoadPolicy=>({
 scene,header:122296,hiddenParty:true,bounds:{left:1,right:37,top:17,bottom:23},regions:[],
 portals:[{region:0,destination:318},{region:1,destination:319},{region:2,destination:320}]
});
export const EAST_RESIDENCE_POLICIES:readonly ReviewedRoadPolicy[]=[
 ...[306,318].map(scene=>({...EAST_AMBIENT_ROAD_POLICIES[0],scene,bounds:{left:1,right:34,top:16,bottom:23},
   portals:[{region:5,destination:312}]})),
 ...[312,321,322].map(hermitHall),
 {scene:319,header:122634,hiddenParty:true,bounds:{left:1,right:37,top:17,bottom:24},regions:[],portals:[{region:0,destination:321}]},
 {scene:320,header:122920,hiddenParty:true,bounds:{left:1,right:37,top:19,bottom:23},regions:[],portals:[{region:0,destination:322}]}
];
// Batch67 extends the same shared eastern road and hidden-party
// machinery to the reviewed farmer's house. Other doors stay closed.
export const EAST_STREET_ENTRIES=[306,318,317] as const;
export const EAST_NEIGHBOR_POLICIES:readonly ReviewedRoadPolicy[]=[
 ...EAST_STREET_ENTRIES.map(scene=>({...EAST_AMBIENT_ROAD_POLICIES[0],scene,bounds:{left:1,right:146,top:16,bottom:23},
   portals:[{region:5,destination:312},{region:2,destination:309}]})),
 ...EAST_RESIDENCE_POLICIES.filter(p=>p.hiddenParty),
 {scene:309,header:121882,hiddenParty:true,bounds:{left:1,right:35,top:17,bottom:24},regions:[],portals:[{region:0,destination:317}]}
];
// Batch68: shared hall headers, original room aliases, and only the
// observed exits. The pig shed and other street events remain closed.
const hansenHall=(scene:number):ReviewedRoadPolicy=>({
 scene,header:120752,hiddenParty:true,bounds:{left:1,right:37,top:8,bottom:24},regions:[],
 portals:[{region:0,destination:313},{region:1,destination:361},{region:2,destination:314}]
});
export const EAST_HANSEN_POLICIES:readonly ReviewedRoadPolicy[]=[
 ...[306,318,317,313].map(scene=>({...EAST_NEIGHBOR_POLICIES[0],scene,portals:[
   {region:5,destination:312},{region:2,destination:309},{region:4,destination:311}]})),
 ...EAST_RESIDENCE_POLICIES.filter(p=>p.hiddenParty),
 ...[309,360].map(scene=>({scene,header:121882,hiddenParty:true as const,bounds:{left:1,right:37,top:17,bottom:24},regions:[],
   portals:[{region:0,destination:317},{region:1,destination:359}]})),
 {scene:359,header:130500,hiddenParty:true,bounds:{left:0,right:37,top:17,bottom:24},regions:[],portals:[{region:0,destination:360}]},
 ...[311,315,362].map(hansenHall),
 {scene:314,header:121168,hiddenParty:true,bounds:{left:0,right:37,top:17,bottom:23},regions:[],portals:[{region:0,destination:315}]},
 {scene:361,header:130838,hiddenParty:true,bounds:{left:1,right:37,top:18,bottom:23},regions:[],portals:[{region:0,destination:362}]}
];
export const EAST_RESIDENT_RUNTIME_POLICIES:readonly ReviewedRoadPolicy[]=[
 ...EAST_HANSEN_POLICIES.map(p=>p.header===117892?{...p,portals:[...p.portals,{region:3,destination:310}]}:p),
 {...EAST_HANSEN_POLICIES.find(p=>p.scene===313)!,scene:316,portals:[...EAST_HANSEN_POLICIES.find(p=>p.scene===313)!.portals,{region:3,destination:310}]},
 {scene:310,header:121506,hiddenParty:true,bounds:{left:1,right:37,top:17,bottom:24},regions:[],portals:[{region:0,destination:316}]}
];
// Post-pig conversation: actual eastern-road exit to the shared
// field header, then only its western, previously defeated segment.
// Museum entry305 is a new verified original doorway, not a shortcut.
export const EAST_POINTER_POLICIES:readonly ReviewedRoadPolicy[]=[
 ...EAST_RESIDENT_RUNTIME_POLICIES.map(p=>p.header===117892?{...p,bounds:{...p.bounds,right:147},
   regions:[...p.regions,{reference:307,entry:0x8d71,end:0x8d81,flags:[701,false] as const,edits:[{actor:316,field:'field08' as const,value:3}],caption:{actor:316,show:false}}],
   portals:[...p.portals,{region:1,destination:308}]}:p),
 {...FIELD_EXIT_POLICIES.find(p=>p.scene===300)!,scene:308,bounds:{left:1,right:52,top:15,bottom:23},
   portals:[{region:7,destination:305}]},
 {scene:305,header:124540,hiddenParty:true,bounds:{left:1,right:37,top:17,bottom:23},regions:[],portals:[]}
];
// Original museum room graph, including the rear room 263 and
// its actual asymmetric 264 hall return.
const museumHall=(scene:number):ReviewedRoadPolicy=>({scene,header:124540,hiddenParty:true,
 bounds:{left:0,right:37,top:17,bottom:24},regions:[],
 portals:[{region:0,destination:328},{region:1,destination:329},{region:2,destination:330},{region:3,destination:263}]});
export const MUSEUM_POLICIES:readonly ReviewedRoadPolicy[]=[
 ...EAST_POINTER_POLICIES.filter(p=>p.scene!==305),
 ...[305,331,332,264].map(museumHall),
 {scene:329,header:124956,hiddenParty:true,bounds:{left:1,right:37,top:17,bottom:24},regions:[],portals:[{region:0,destination:331}]},
 {scene:330,header:125294,hiddenParty:true,bounds:{left:1,right:37,top:17,bottom:24},regions:[],portals:[{region:0,destination:332}]},
 {scene:263,header:131332,hiddenParty:true,bounds:{left:1,right:37,top:17,bottom:24},regions:[],portals:[{region:0,destination:264}]},
 {...EAST_POINTER_POLICIES.find(p=>p.scene===308)!,scene:328}
];
// Lost-chick quest: re-open the previously reviewed field west exit,
 // retaining the museum doors and shared east-road header.
export const CHICK_POLICIES:readonly ReviewedRoadPolicy[]=MUSEUM_POLICIES.map(p=>p.scene===328||p.scene===308?{
 ...p,bounds:{...p.bounds,left:0},portals:[...p.portals,{region:9,destination:306}]
}:p);
// 猜数字任务：田野路南侧原出口，青草公路东段和山姆家的原门户。
const samHall=(scene:number):ReviewedRoadPolicy=>({scene,header:127110,hiddenParty:true,
 bounds:{left:1,right:37,top:17,bottom:24},regions:[],
 portals:[{region:0,destination:341},{region:1,destination:353}]});
const grassRoad=(scene:number):ReviewedRoadPolicy=>({scene,header:119428,
 bounds:{left:119,right:147,top:17,bottom:24},regions:[
  {reference:308,entry:0x8d83,end:0x8db1,endWhenUnset:0x8d5d,whenUnset:701,flags:[701,true],edits:[{actor:316,field:'field08',value:5}],caption:{actor:316,show:true}},
  {reference:309,entry:0x8db3,end:0x8dc3,flags:[701,false],edits:[{actor:316,field:'field08',value:3}],caption:{actor:316,show:false}},
  {reference:310,entry:0x8dc5,end:0x8dd5,flags:[701,false],edits:[{actor:316,field:'field08',value:3}],caption:{actor:316,show:false}}
 ],portals:[{region:1,destination:333},{region:6,destination:340}]});
export const GUESS_POLICIES:readonly ReviewedRoadPolicy[]=[
 ...CHICK_POLICIES.map(p=>p.header===115382?{...p,portals:[...p.portals,{region:11,destination:307}]}:p),
 {...CHICK_POLICIES.find(p=>p.scene===328)!,scene:333,portals:[...CHICK_POLICIES.find(p=>p.scene===328)!.portals,{region:11,destination:307}]},
 grassRoad(307),grassRoad(341),samHall(340),samHall(354),
 {scene:353,header:129356,hiddenParty:true,bounds:{left:1,right:37,top:17,bottom:24},regions:[],portals:[{region:0,destination:354}]}
];
export function roadPolicy(s:SceneScriptSnapshot,policies=FIELD_ROAD_POLICIES){
 const p=policies.find(p=>p.scene===s.entryId);
 if(!p||s.world.entry(s.entryId).headerOffset!==p.header)throw new Error('No reviewed road policy for original scene header');
 return p;
}
export function roadPosition(p:ReviewedRoadPolicy,g:TileGrid,n:PathPoint){
 const b=p.bounds;
 return Number.isSafeInteger(n.x)&&Number.isSafeInteger(n.y)&&n.x>=b.left&&n.x<=b.right&&n.y>=b.top&&n.y<=b.bottom&&n.x>=0&&n.x+3<=g.width&&n.y>=0&&n.y<g.height;
}
export function roadHitsAllowed(policy:ReviewedRoadPolicy,hits:readonly TriggerRegion[]){
 return hits.filter(h=>h.action.kind==='portal').length<=1&&hits.every(h=>h.action.kind==='portal'?
   policy.portals.some(p=>p.region===h.index&&h.action.kind==='portal'&&p.destination===h.action.entryId):
   h.action.kind==='script'&&policy.regions.some(r=>h.action.kind==='script'&&r.reference===h.action.scriptId));
}
/** One shared BFS for reviewed routes. Every candidate uses the same
 * terrain and first original event-cell policy as the step executor. */
export function planReviewedRoad(s:SceneScriptSnapshot,g:TileGrid,goal?:PathPoint,policies=FIELD_ROAD_POLICIES,portalDestination?:number):PathDirection[]{
 const policy=roadPolicy(s,policies),e=s.world.entry(s.entryId),occ=markInitialOccupancy(g,e),regions=readSceneTriggers(s.world.catalog,e,g),start=s.previewPlayerTile!;
 if(goal&&!roadPosition(policy,g,goal))throw new Error('Destination outside reviewed bounds');
 const nodes=[{...start,parent:-1,direction:4 as PathDirection}],seen=new Set([start.y*g.width+start.x]);
 for(let i=0;i<nodes.length&&i<10000;i++){
   const q=nodes[i];
   if(goal&&q.x===goal.x&&q.y===goal.y){const result:PathDirection[]=[];for(let j=i;j>0;j=nodes[j].parent)result.push(nodes[j].direction);return result.reverse();}
   for(const direction of [4,2,0,6] as const){
     const [dx,dy]=DIRECTIONS[direction],n={x:q.x+dx,y:q.y+dy,parent:i,direction},key=n.y*g.width+n.x;
     if(!roadPosition(policy,g,n)||seen.has(key)||!probeFootprint(occ,n.x,n.y,3,1).allowed)continue;
     const hits=labEntered(occ,regions,q,n);
     if(!roadHitsAllowed(policy,hits))continue;
     if(hits.some(h=>h.action.kind==='portal')){
       if(goal||portalDestination!==undefined&&!hits.some(h=>h.action.kind==='portal'&&h.action.entryId===portalDestination))continue;
       const result:PathDirection[]=[direction];for(let j=i;j>0;j=nodes[j].parent)result.push(nodes[j].direction);return result.reverse();
     }
     nodes.push(n);seen.add(key);
   }
 }
 throw new Error('No route within reviewed original road policies');
}
function runReviewedRegion(s:SceneScriptSnapshot,state:ScriptState,rule:RegionRule,g:TileGrid,res:CampaignResources){
 const entry=s.world.entry(s.entryId);
 const address=resolveScriptId(rule.reference,entry.headerByte14);
 if(entry.headerByte14!==2||address.kind!=='index'||res.chapters.get(address.chapter)?.entryOffset(address.value)!==rule.entry||
    rule.requiresUnset!==undefined&&state.flags.includes(rule.requiresUnset)||rule.requiresAllUnset?.some(f=>state.flags.includes(f)))throw new Error('Unreviewed region branch');
 const q=new CampaignScriptSession(s,state,{kind:'region',reference:rule.reference},g,res).finishInstant();
 const expected=cloneScriptState(state),w=s.world.fork(),apply=(rule.whenUnset===undefined||!state.flags.includes(rule.whenUnset))&&(rule.whenSet===undefined||state.flags.includes(rule.whenSet));
 let captions:SceneCaption[]=structuredClone(s.captions??[]);
 if(apply){
   if(rule.flags){const [f,on]=rule.flags;expected.flags=expected.flags.filter(x=>x!==f);if(on)expected.flags.push(f);expected.flags.sort((a,b)=>a-b);}
   for(const edit of rule.edits??[]){
     const a=w.editHeader(entry.headerOffset).records.filter(r=>r.field00===edit.actor);
     if(!a.length)throw new Error('Reviewed actor no longer present');
     for(const r of edit.all?a:[a[0]]){r[edit.field]=edit.value;if(edit.field==='field12')r.field20=0;}
   }
   if(rule.caption){
     captions=captions.filter(c=>c.entityId!==rule.caption!.actor);
     if(rule.caption.show){
       const next=q.snapshot.captions??[];
       if(next.length!==1||next[0].entityId!==rule.caption.actor)throw new Error('Original sign caption mismatch');
       captions.push(...next);
     }else if(q.snapshot.captions?.length)throw new Error('Unexpected original caption');
   }
 }
 if(q.trace.at(-1)?.offset!==(!apply&&rule.endWhenUnset!==undefined?rule.endWhenUnset:rule.end)||rule.endChapter!==undefined&&q.trace.at(-1)?.chapter!==rule.endChapter||!same(q.state,expected)||!same(q.snapshot.world.exportEdits(),w.exportEdits())||
    !same(q.snapshot.world.exportHuntMusic(),s.world.exportHuntMusic()))throw new Error('Original region effects do not match reviewed policy '+rule.reference);
 const camera={...s.cinematicCamera!};
 if(rule.cameraY!==undefined){
   const actual=q.snapshot.cinematicCamera?.targetY;
   if(actual!==Math.max(0,Math.min(g.height-25,rule.cameraY)))throw new Error('Unexpected original camera target');
   camera.targetY=actual;
 }
 return {snapshot:{...s,world:q.snapshot.world,cinematicCamera:camera,captions},state:q.state,trace:q.trace};
}
/** Generic stable single-step transaction for reviewed road policies.
 * Never commit a partial step on an unsupported original event. */
export function moveReviewedRoad(s:SceneScriptSnapshot,state:ScriptState,direction:PathDirection,res:CampaignResources,policies=FIELD_ROAD_POLICIES){
 if(!Object.hasOwn(DIRECTIONS,direction)||!res.loadGrid)throw new Error('Invalid reviewed road step');
 const policy=roadPolicy(s,policies),e=s.world.entry(s.entryId),g=res.loadGrid(e),p=s.previewPlayerTile!,[dx,dy]=DIRECTIONS[direction];
 const n={x:p.x+dx,y:p.y+dy,direction},occ=markInitialOccupancy(g,e);
 if(!roadPosition(policy,g,n)||!probeFootprint(occ,n.x,n.y,3,1).allowed)throw new Error('Outside reviewed road or blocked original footprint');
 const hits=labEntered(occ,readSceneTriggers(s.world.catalog,e,g),p,n);
 if(!roadHitsAllowed(policy,hits))throw new Error('Original road event not reviewed');
 const portal=hits.find(h=>h.action.kind==='portal');
 let out:SceneScriptSnapshot,ticks=0;
 if(policy.hiddenParty){
   // Original @148BB selects type3 with header bit8000;
   // @1CEAE skips type3 in the behavior scheduler. Keep the roster
   // and its transfer pose, not a visible/collidable follower.
   const follower=s.recruitedFollower;
   if(!(e.flags&0x8000)||!follower||e.entities.records[0].field00!==435||e.entities.records[0].field08!==3||
      follower.positionOffset!==e.entities.prefixValues[0])
     throw new Error('Original hidden follower state mismatch');
   const walk=res.animations.begin(1,direction,s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,true).cursor;
   res.validateFrame(walk.frame);
   if(walk.frame.tileOffsetX||walk.frame.tileOffsetY||walk.frame.footprintWidth!==3||walk.frame.footprintHeight!==1)
     throw new Error('Unreviewed indoor lead walk pose');
   out={...s,world:s.world.fork(),previewPlayerTile:{x:n.x,y:n.y},playerDirection:direction,playerAnimation:1,
      explicitFrames:[...s.explicitFrames!.filter(f=>f.target!=='player'),{target:'player',cursor:walk}]};
 }else{
   const run=new RiceBehaviorRehearsal(s,state,res.program,g,res.animations,res.validateFrame,true,true);
   run.exploreCell(n);
   if(!portal){
     const q=run.advanceToCycle(1,12000);
     if(q.cycles!==1||q.pc!==0||q.path)throw new Error('Reviewed road follower cycle incomplete');
     ticks=q.tick;
   }
   out=run.sceneSnapshot;
 }
 let st=cloneScriptState(state),trace:ScriptTrace[]=[];
 out.captions=structuredClone(s.captions??[]);
 const c=restoreCameraAt(g,g.dataOffset+4*(n.y*g.width+n.x)).camera;
 out.cinematicCamera={...out.cinematicCamera!,x:c.x,y:c.y,targetX:c.x};
 for(const h of hits){
   if(h.action.kind==='script'){
     const rule=policy.regions.find(r=>h.action.kind==='script'&&r.reference===h.action.scriptId)!;
     const q=runReviewedRegion(out,st,rule,g,res);out=q.snapshot;st=q.state;trace.push(...q.trace);
   }
 }
 if(portal&&portal.action.kind==='portal'){
   const dest=out.world.entry(portal.action.entryId),ng=res.loadGrid(dest);
   out=transferCampaignParty(out,dest,ng,res.animations,res.validateFrame,false,false,false,false,
     {from:e.id,to:dest.id,region:portal.index,grid:g,...((policies===EAST_RESIDENCE_POLICIES||policies===EAST_NEIGHBOR_POLICIES||policies===EAST_HANSEN_POLICIES||policies===EAST_RESIDENT_RUNTIME_POLICIES||policies===EAST_POINTER_POLICIES||policies===MUSEUM_POLICIES||policies===CHICK_POLICIES||policies===GUESS_POLICIES)?{previous:p}:{})});
   st=cloneScriptState({...st,audio:{current:[...dest.musicIds,...dest.musicParameters],saved:st.audio?.saved?.slice()}});
   const destinationPolicy=(policies===EAST_RESIDENCE_POLICIES||policies===EAST_NEIGHBOR_POLICIES||policies===EAST_HANSEN_POLICIES||policies===EAST_RESIDENT_RUNTIME_POLICIES||policies===EAST_POINTER_POLICIES||policies===MUSEUM_POLICIES||policies===CHICK_POLICIES||policies===GUESS_POLICIES)?roadPolicy(out,policies):undefined;
   if(destinationPolicy?.hiddenParty){
     if(!(dest.flags&0x8000)||out.world.entry(dest.id).entities.records[0].field08!==3)
       throw new Error('Invalid original hidden destination roster');
   }else{
     const next=new RiceBehaviorRehearsal(out,st,res.program,ng,res.animations,res.validateFrame,true,true);
     const q=next.advanceToCycle(1,12000);
     if(q.cycles!==1||q.pc!==0||q.path)throw new Error('Destination follower cycle incomplete');
     out=next.sceneSnapshot;ticks+=q.tick;
   }
 }
 const frame=res.animations.begin(23,out.playerDirection!,s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,true).cursor;
 res.validateFrame(frame.frame);
 if(frame.frame.tileOffsetX||frame.frame.tileOffsetY)throw new Error('Invalid reviewed road idle pose');
 out.playerAnimation=23;out.explicitFrames=[...out.explicitFrames!.filter(f=>f.target!=='player'),{target:'player',cursor:frame}];
 return {snapshot:out,state:st,trace,ticks,transfers:portal?1:0,hits:hits.map(h=>h.action)};
}
