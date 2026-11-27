import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {containsTile,readSceneTriggers,type TriggerRegion} from '../../../core/scene/SceneTriggers.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import type {PathDirection,PathPoint} from '../../../core/scene/CinematicPath.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {CampaignScriptSession,type CampaignScriptResources} from './CampaignScriptSession.js';
import {runCampaignRegion} from './CampaignRegionEvent.js';
import {cloneScriptState,ScriptVM,type ScriptState} from '../../../core/script/ScriptVM.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export const LAB_SCENES=[202,223,201,476,478,480,484,493,495,485,481,479,477] as const;
const destinations:Readonly<Record<number,number>>={202:201,223:201,201:476,476:478,478:480,480:484,484:493};
const scripts:Readonly<Record<number,readonly number[]>>={
 202:[200,201,230,232,238,239,247,242,262,263,264,358,359,731,1482,1483],
 223:[200,201,230,232,238,239,247,242,262,263,264,358,359,731,1482,1483],
 201:[300,101,197,135,138,139,719,725],476:[],478:[113],480:[721,111],484:[107],493:[],495:[107],485:[721,111,758],481:[113,110],479:[136],477:[300,101,197,135,138,139,140,719,725]};
export const labPortal=(from:number,to:number)=>destinations[from]===to;
const returnDest:Readonly<Record<number,number>>={493:495,495:485,485:481,481:479,479:477,477:202};
export const labReturnPortal=(from:number,to:number)=>returnDest[from]===to;
export function labPosition(id:number,g:TileGrid,p:PathPoint,returning=false){
 return LAB_SCENES.some(s=>s===id)&&p.x>=(returning&&[495,485,481,479,477].includes(id)?0:1)&&p.x+3<=g.width&&p.y>=1&&p.y<=g.height-2;
}
export function labHitAllowed(id:number,h:TriggerRegion,returning=false){
 return h.action.kind==='portal'?(returning?labReturnPortal(id,h.action.entryId):labPortal(id,h.action.entryId)):
   h.action.kind==='script'&&!!scripts[id]?.includes(h.action.scriptId);
}
/** @21DDB..21E2B scans the lead footprint in row-major order for
 * bit28, calling @1525C with the FIRST event cell (not lead anchor).
 * Rectangles are processed in original order. This Web walk dispatches
 * on newly entered regions to avoid repeating stationary cutscenes. */
export function footprintRegions(grid:TileGrid,regions:readonly TriggerRegion[],p:PathPoint,width:number,height:number):TriggerRegion[]{
 if(p.x<0||p.y<0||p.x+width>grid.width||p.y+height>grid.height)return [];
 for(let y=p.y;y<p.y+height;y++)for(let x=p.x;x<p.x+width;x++)
   if(grid.cells[y*grid.width+x]&0x10000000)return regions.filter(r=>containsTile(r,x,y));
 return [];
}
export function labEntered(grid:TileGrid,regions:readonly TriggerRegion[],p:PathPoint,n:PathPoint,width=3,height=1){
 const old=footprintRegions(grid,regions,p,width,height);
 return footprintRegions(grid,regions,n,width,height).filter(r=>!old.some(q=>q.index===r.index));
}
/** Door 636 (slot15) has explicit conversation field14=0x8077,
 * field18=0, unlike the automatic pig capture. @1EDD0/@1EF55
 * dispatches the original manual interaction; @27DD5 identifies the
 * blocking actor. The original 119 script removes the door if154 is set. */
export function labDoorBump(s:SceneScriptSnapshot,g:TileGrid,n:PathPoint,width=3,height=1,occ=markInitialOccupancy(g,s.world.entry(s.entryId))){
 if(s.entryId!==484||n.x<0||n.x+width>g.width||n.y<0||n.y+height>g.height)return false;
 const e=s.world.entry(484),r=e.entities.records[15];
 if(e.headerOffset!==267546||r.field00!==636||r.field08!==16||r.field14!==0x8077||r.field18!==0)return false;
 for(let y=n.y;y<n.y+height;y++)for(let x=n.x;x<n.x+width;x++){
   const w=occ.cells[y*g.width+x];if(!(w&0x8a000000))continue;
   if(!(w&0x08000000)||(w&0x82000000))return false;
   const candidates=e.entities.records.flatMap((q,i)=>{
     if(i<5||![16,19,22].includes(q.field08)||!q.field06)return [];
     const p=offsetToTile(g,e.entities.prefixValues[i]);
     return x>=p.x&&x<p.x+(q.field06>>>8)&&y>=p.y&&y<p.y+(q.field06&255)?[i]:[];
   });
   return same(candidates,[15]);
 }
 return false;
}
export function labDoorDirection(s:SceneScriptSnapshot,g:TileGrid):PathDirection|undefined{
 const p=s.previewPlayerTile!,occ=markInitialOccupancy(g,s.world.entry(s.entryId));
 for(const [dx,dy,d] of [[1,0,6],[0,-1,0],[0,1,2],[-1,0,4]] as const)
   if(labDoorBump(s,g,{x:p.x+dx,y:p.y+dy},3,1,occ))return d;
}
export function openLabDoor(s:SceneScriptSnapshot,state:ScriptState,g:TileGrid,res:CampaignScriptResources){
 if(s.entryId!==484||labDoorDirection(s,g)===undefined||!state.flags.includes(154)||!state.flags.includes(524)||res.chapters.get(1)?.entryOffset(119)!==0x72d3)
   throw new Error('Original lab door preconditions missing');
 const vm=new ScriptVM(res.chapters,{chapter:1,kind:'index',value:119},state,{
   sceneChapter:1,previewOnly:true,scene:{world:s.world,entryId:484,currentEntity:15,previewPlayerId:1}});
 const ev=vm.run(),world=s.world.fork();world.editHeader(267546).records[15].field08=3;
 if(ev.kind!=='end'||vm.trace.at(-1)?.offset!==0x72f9||!same(ev.state,state)||
   !same(vm.sceneSnapshot?.world.exportEdits(),world.exportEdits()))throw new Error('Original 119 door did not open as expected');
 return {snapshot:{...s,world:vm.sceneSnapshot!.world},state:ev.state,trace:vm.trace};
}
/** Only actual, approved region scripts. Original signs 230/232
 * use flag301, whereas earlier campaign signs use727. */
export function runLabRegion(s:SceneScriptSnapshot,state:ScriptState,id:number,g:TileGrid,res:CampaignScriptResources){
 if(!scripts[s.entryId]?.includes(id))throw new Error('Unsupported lab approach region');
 if(id===230||id===232){
   const session=new CampaignScriptSession(s,state,{kind:'region',reference:id},g,res);
   const q=id===230?session.finishSignUpdateForHuntRoad():session.finishInstant(),expected=cloneScriptState(state),w=s.world.fork();
   if(id===230&&!state.flags.includes(301)){
     expected.flags.push(301);expected.flags.sort((a,b)=>a-b);w.editHeader(58358).records[16].field08=5;
   }
   if(id===232){expected.flags=expected.flags.filter(f=>f!==301);w.editHeader(58358).records[16].field08=3;}
   if(!same(q.state,expected)||!same(q.snapshot.world.exportEdits(),w.exportEdits()))throw new Error('Unexpected original sign mutation');
   return {snapshot:{...s,world:q.snapshot.world,captions:id===230?q.snapshot.captions:[]},state:q.state,trace:q.trace};
 }
 if(id===247&&state.flags.includes(516)&&!state.flags.includes(517))throw new Error('Post-upgrade 247 requires next original plot migration');
 const q=runCampaignRegion(s,state,id,g,res,s.captions??[]);
 return {...q,snapshot:{...q.snapshot,captions:q.captions}};
}
export function labTalkApproach(s:SceneScriptSnapshot){
 if(s.entryId!==493||!s.previewPlayerTile)return false;
 const e=s.world.entry(493),r=e.entities.records[7],p=s.previewPlayerTile;
 return e.headerOffset===270052&&r.field00===10&&r.field08===2&&r.field14===199&&p.y===21&&p.x>=26&&p.x<=28;
}
export function planLabRoute(s:SceneScriptSnapshot,g:TileGrid,returning=false){
 if(!returning&&labTalkApproach(s))return [];
 const e=s.world.entry(s.entryId),occ=markInitialOccupancy(g,e),regions=readSceneTriggers(s.world.catalog,e,g),start=s.previewPlayerTile!;
 const nodes=[{...start,parent:-1,direction:6 as PathDirection}],seen=new Set([start.y*g.width+start.x]);
 for(let i=0;i<nodes.length&&i<10000;i++){
   const q=nodes[i];
   for(const [dx,dy,direction] of [[1,0,6],[0,1,2],[0,-1,0],[-1,0,4]] as const){
     const n={x:q.x+dx,y:q.y+dy,parent:i,direction},key=n.y*g.width+n.x;
     if(!labPosition(e.id,g,n,returning)||seen.has(key))continue;
     const clear=probeFootprint(occ,n.x,n.y,3,1).allowed;
     const bump=!clear&&labDoorBump(s,g,n,3,1,occ);
     if(!clear&&!bump)continue;
     const hits=clear?labEntered(occ,regions,q,n):[];
     if(hits.some(h=>!labHitAllowed(e.id,h,returning)))continue;
     const rematch=returning&&e.id===202&&hits.some(h=>h.action.kind==='script'&&h.action.scriptId===247);
     if(rematch&&(n.x!==57||n.y!==26))continue;
     const gate=returning&&e.id===481&&hits.some(h=>h.action.kind==='script'&&h.action.scriptId===110);
     if(gate&&(n.x!==0||n.y!==21))continue;
     if(bump||hits.some(h=>h.action.kind==='portal')||gate||rematch||!returning&&e.id===493&&n.x===28&&n.y===21){
       const route:PathDirection[]=bump?[]:[direction];for(let j=i;j>0;j=nodes[j].parent)route.push(nodes[j].direction);
       return route.reverse();
     }
     seen.add(key);nodes.push(n);
   }
 }
 throw new Error('No supported actual laboratory route from current position');
}

/** A-Ji is the original slot8 actor on bridge header264792.
 * Only his actual left-hand approach is opened, before any movie. */
export function trainingApproach(s:SceneScriptSnapshot){
 if(s.entryId!==476||!s.previewPlayerTile)return false;
 const e=s.world.entry(476),p=s.previewPlayerTile,r=e.entities.records[8];
 return e.headerOffset===264792&&e.entities.prefixValues[8]===12456&&r.field00===10&&r.field08===16&&r.field14===196&&p.y===21&&p.x>=22&&p.x<=24;
}
export function planTrainingRoute(s:SceneScriptSnapshot,g:TileGrid){
 if(trainingApproach(s))return [];
 const e=s.world.entry(s.entryId),occ=markInitialOccupancy(g,e),regions=readSceneTriggers(s.world.catalog,e,g),start=s.previewPlayerTile!;
 const nodes=[{...start,parent:-1,direction:6 as PathDirection}],seen=new Set([start.y*g.width+start.x]);
 for(let i=0;i<nodes.length&&i<10000;i++){
   const q=nodes[i];
   for(const [dx,dy,direction] of [[1,0,6],[0,1,2],[0,-1,0],[-1,0,4]] as const){
     const n={x:q.x+dx,y:q.y+dy,parent:i,direction},key=n.y*g.width+n.x;
     if(!labPosition(e.id,g,n)||seen.has(key)||!probeFootprint(occ,n.x,n.y,3,1).allowed)continue;
     const hits=labEntered(occ,regions,q,n);
     if(hits.some(h=>!labHitAllowed(e.id,h)||h.action.kind==='portal'&&!(e.id===202&&h.action.entryId===201||e.id===201&&h.action.entryId===476)))continue;
     if(hits.some(h=>h.action.kind==='portal')||e.id===476&&n.x===24&&n.y===21){
       const route:PathDirection[]=[direction];for(let j=i;j>0;j=nodes[j].parent)route.push(nodes[j].direction);
       return route.reverse();
     }
     seen.add(key);nodes.push(n);
   }
 }
 throw new Error('No supported actual A-Ji bridge route');
}

export function planDuelReturnRoute(s:SceneScriptSnapshot,g:TileGrid){
 const e=s.world.entry(s.entryId),occ=markInitialOccupancy(g,e),regions=readSceneTriggers(s.world.catalog,e,g),start=s.previewPlayerTile!;
 if(![481,479,477,202].includes(e.id))throw new Error('Original training return scope');
 if(e.id===202&&start.x===1&&start.y===25)return [];
 const nodes=[{...start,parent:-1,direction:4 as PathDirection}],seen=new Set([start.y*g.width+start.x]);
 for(let i=0;i<nodes.length&&i<10000;i++){
   const q=nodes[i];
   for(const [dx,dy,direction] of [[-1,0,4],[0,1,2],[0,-1,0],[1,0,6]] as const){
     const n={x:q.x+dx,y:q.y+dy,parent:i,direction},key=n.y*g.width+n.x;
     if(!labPosition(e.id,g,n,true)||seen.has(key)||!probeFootprint(occ,n.x,n.y,3,1).allowed)continue;
     const hits=labEntered(occ,regions,q,n);
     if(hits.some(h=>!labHitAllowed(e.id,h,true)))continue;
     const gate=e.id===481&&hits.some(h=>h.action.kind==='script'&&h.action.scriptId===110);
     if(gate&&(n.x!==0||n.y!==21))continue;
     if(gate||hits.some(h=>h.action.kind==='portal')||e.id===202&&n.x===1&&n.y===25){
       const route:PathDirection[]=[direction];for(let j=i;j>0;j=nodes[j].parent)route.push(nodes[j].direction);return route.reverse();
     }
     seen.add(key);nodes.push(n);
   }
 }
 throw new Error('No actual route to original west road approach');
}
