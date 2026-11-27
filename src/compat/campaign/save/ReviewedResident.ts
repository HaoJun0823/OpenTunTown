import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import {CampaignScriptSession} from './CampaignScriptSession.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {planReviewedRoad,EAST_NEIGHBOR_POLICIES,EAST_HANSEN_POLICIES,type ReviewedRoadPolicy} from './ReviewedRoad.js';
import type {PathDirection} from '../../../core/scene/CinematicPath.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export interface ResidentRule{
 key:'hermit'|'farmer'|'wife'|'hansen'|'linda'|'silent';scene:number;header:number;slot:number;id:number;reference:number;behavior:number;animation:number;
 entry:number;end:number;dialogues:number;requiresSet:readonly number[];requiresUnset:readonly number[];sets:readonly number[];
}
export const REVIEWED_RESIDENTS:readonly ResidentRule[]=[
 {key:'hermit',scene:320,header:122920,slot:6,id:534,reference:469,behavior:541,animation:1273,
 entry:0x5eb3,end:0x6163,dialogues:3,requiresSet:[913],requiresUnset:[23,21,19,17,15,13,11],sets:[]},
 {key:'farmer',scene:309,header:121882,slot:8,id:1037,reference:473,behavior:544,animation:1348,
 entry:0x774d,end:0x77f7,dialogues:3,requiresSet:[],requiresUnset:[892,948],sets:[892,948]},
 {key:'wife',scene:309,header:121882,slot:9,id:1038,reference:474,behavior:545,animation:1279,
 entry:0x7f8a,end:0x8046,dialogues:3,requiresSet:[],requiresUnset:[23,403,895,298],sets:[895,298]}
];
export const HANSEN_RESIDENTS:readonly ResidentRule[]=[
 {key:'hansen',scene:361,header:130838,slot:9,id:1034,reference:470,behavior:542,animation:1274,
 entry:0x6601,end:0x669b,dialogues:3,requiresSet:[],requiresUnset:[907],sets:[907]},
 {key:'linda',scene:361,header:130838,slot:10,id:1035,reference:471,behavior:543,animation:1275,
 entry:0x6bca,end:0x6d38,dialogues:7,requiresSet:[],requiresUnset:[911],sets:[911]},
 {key:'silent',scene:314,header:121168,slot:8,id:49,reference:472,behavior:563,animation:1277,
 entry:0x6ff2,end:0x7154,dialogues:8,requiresSet:[],requiresUnset:[23,13,885],sets:[885]}
];
function bind(s:SceneScriptSnapshot,g:TileGrid,rule:ResidentRule){
 const e=s.world.entry(s.entryId),r=e.entities.records[rule.slot];
 if(e.id!==rule.scene||e.headerOffset!==rule.header||!(e.flags&0x8000)||!r||r.field00!==rule.id||
    r.field08!==0||r.field14!==rule.reference||r.field12!==rule.behavior||r.field16!==rule.animation||r.field06!==0x101)
   throw new Error('Original resident identity mismatch');
 return offsetToTile(g,e.entities.prefixValues[rule.slot]);
}
function adjacent(p:{x:number;y:number},q:{x:number;y:number}){
 return Math.max(0,q.x-(p.x+2),p.x-q.x)+Math.abs(q.y-p.y)===1;
}
export function residentAllowed(s:SceneScriptSnapshot,state:ScriptState,rule:ResidentRule){
 return s.entryId===rule.scene&&rule.requiresSet.every(f=>state.flags.includes(f))&&rule.requiresUnset.every(f=>!state.flags.includes(f));
}
export function residentAdjacent(s:SceneScriptSnapshot,g:TileGrid,rule:ResidentRule){
 return adjacent(s.previewPlayerTile!,bind(s,g,rule));
}
export function planResidentApproach(s:SceneScriptSnapshot,g:TileGrid,rule:ResidentRule,policies:readonly ReviewedRoadPolicy[]=EAST_NEIGHBOR_POLICIES):PathDirection[]{
 const q=bind(s,g,rule),p=s.previewPlayerTile!;
 if(adjacent(p,q))return [];
 const goals=[{x:q.x-3,y:q.y},{x:q.x+1,y:q.y},...[-2,-1,0].flatMap(dx=>[{x:q.x+dx,y:q.y-1},{x:q.x+dx,y:q.y+1}])];
 let best:PathDirection[]|undefined;
 for(const n of goals){
   try{const path=planReviewedRoad(s,g,n,policies);if(!best||path.length<best.length)best=path;}catch{}
 }
 if(!best)throw new Error('No original adjacent route to resident');
 return best;
}
/** Real actor script transaction. All state effects and final entity
 * records checked, not replaced. Animation is a cooperative preview;
 * only the stable end state is committed. */
export function runReviewedResident(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,res:CampaignResources,rule:ResidentRule){
 if(!residentAllowed(s,state,rule)||!residentAdjacent(s,g,rule)||res.chapters.get(4)?.entryOffset(rule.reference-400)!==rule.entry)
   throw new Error('Unreviewed resident branch or not adjacent');
 const session=new CampaignScriptSession(s,state,{kind:'actor',reference:rule.reference,slot:rule.slot},g,res);
 const lines:string[]=[];let ev=session.advance();
 while(ev.kind==='dialogue'||ev.kind==='wait'){if(ev.kind==='dialogue')lines.push(ev.text);ev=session.advance();}
 const expected=cloneScriptState(state);
 expected.flags=[...new Set([...expected.flags,...rule.sets])].sort((a,b)=>a-b);
 const actual=session.rawSnapshot;
 if(ev.kind!=='end'||session.trace.at(-1)?.chapter!==4||session.trace.at(-1)?.offset!==rule.end||
   lines.length!==rule.dialogues||!same(ev.state,expected)||
   !same(actual.world.exportEdits(),s.world.exportEdits())||!same(actual.world.exportHuntMusic(),s.world.exportHuntMusic()))
   throw new Error('Original resident end state differs from reviewed policy');
 return {state:ev.state,trace:session.trace,lines};
}
