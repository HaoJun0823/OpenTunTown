import {ScriptVM,cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {resolveScriptId,type ChapterScripts} from '../../../core/script/ChapterScripts.js';
import type {SceneScriptContext,SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {RiceBehaviorRehearsal} from './RiceBehaviorRehearsal.js';
import type {AnimationCatalog,AnimationFrame,AnimationCursor} from '../../../core/scene/Animation.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {WalkCell} from './HouseExitPath.js';
import {readSceneTriggers,enteredTriggers} from '../../../core/scene/SceneTriggers.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {continuousPartySeed} from '../battle/ContinuousPartySeed.js';
import type {GrowthCatalog} from '../../../core/battle/GrowthCatalog.js';
import type {ItemCatalog} from '../../../core/item/ItemCatalog.js';
const expected=[200,201,359,358,731,358,359,1483];
/** Controlled walk from the actual completed MAPW381 cycle.
 * Explicitly choose a corridor that permits the original clear
 * two-axis path subset for both actors. A full follower cycle after
 * selected lead steps is a Web pacing policy, not DOS timing. */
export class RiceBattleJourney{
 private seed:ScriptState;
 private route:WalkCell[];
 private steps=0;
 private ready=false;
 private trace:{id:number;trace:unknown[]}[]=[];
 constructor(private readonly follower:RiceBehaviorRehearsal,private readonly grid:TileGrid,
   private readonly animations:AnimationCatalog,private readonly validateFrame:(f:AnimationFrame)=>void,
   private readonly chapters:ReadonlyMap<number,ChapterScripts>){
   const snap=follower.sceneSnapshot;
   if(snap.entryId!==202||snap.preludePhase!=='return-recruitment'||!snap.recruitedFollower||
     ![50,141,154,309,310,311,315,1078].every(n=>follower.state.flags.includes(n))||
     follower.state.flags.includes(525)||follower.state.battle)
     throw new Error('Battle walk requires actual continuous recruitment');
   this.seed=follower.state;this.route=[
     ...Array.from({length:5},(_,i):WalkCell=>({x:102,y:21+i,direction:2})),
     ...Array.from({length:55},(_,i):WalkCell=>({x:103+i,y:25,direction:6})),
     {x:157,y:26,direction:2},
     ...Array.from({length:28},(_,i):WalkCell=>({x:158+i,y:26,direction:6}))
   ];
   // Validate the actual whole route against the known initial map
   // before advancing; every runtime step is checked again.
   let p=snap.previewPlayerTile!;const hits:number[]=[];
   const e=snap.world.entry(202),g=markInitialOccupancy(grid,e),regions=readSceneTriggers(snap.world.catalog,e,grid);
   for(const n of this.route){
     if(Math.abs(p.x-n.x)+Math.abs(p.y-n.y)!==1||!probeFootprint(g,n.x,n.y,3,1).allowed)
       throw new Error('Original party route blocked');
     for(const r of enteredTriggers(regions,p,n)){
       if(r.action.kind!=='script')throw new Error('Unexpected portal in party route');
       hits.push(r.action.scriptId);
     }
     p=n;
   }
   if(JSON.stringify(hits)!==JSON.stringify([...expected,242]))throw new Error('Unexpected original party route region sequence');
   follower.beginBattleWalk();
 }
 get state(){return cloneScriptState(this.seed);}
 get sceneSnapshot(){return this.follower.sceneSnapshot;}
 get status(){return {steps:this.steps,remaining:this.route.length-this.steps,ready:this.ready,follower:this.follower.status,trace:structuredClone(this.trace)};}
 private event(id:number){
   if(id!==expected[this.trace.length])throw new Error('Unexpected region in party walk '+id);
   const s=this.sceneSnapshot,c=s.cinematicCamera!;
   const vm=new ScriptVM(this.chapters,resolveScriptId(id,2),this.seed,{sceneChapter:2,previewOnly:true,scene:{
     world:s.world,entryId:202,previewPlayerId:1,animations:this.animations,validateFrame:this.validateFrame,
     cinematic:{camera:c,bounds:{x:this.grid.width-40,y:this.grid.height-25},initialCursors:[]}
   }});
   const ev=vm.run(),end=vm.sceneSnapshot;
   if(ev.kind!=='end'||!end||end.entryId!==202||end.transitionCount)throw new Error('Party region needs migration '+id);
   const flags=new Set(this.seed.flags);
   if(id===1483){flags.delete(1077);flags.add(1078);}
   if(JSON.stringify(ev.state.flags)!==JSON.stringify([...flags].sort((a,b)=>a-b))||
     JSON.stringify({...ev.state,flags:[]})!==JSON.stringify({...this.seed,flags:[]}))
     throw new Error('Unexpected party region state mutation');
   this.follower.inheritWalkWorld(end);this.seed=cloneScriptState(ev.state);this.trace.push({id,trace:vm.trace});
 }
 advance(){
   if(this.ready||this.steps>=this.route.length)throw new Error('Party walk finished');
   const s=this.sceneSnapshot,n=this.route[this.steps];
   const hits=enteredTriggers(readSceneTriggers(s.world.catalog,s.world.entry(202),this.grid),s.previewPlayerTile!,n);
   this.follower.exploreCell(n);this.steps++;
   // Complete a controlled 381 loop after every fourth step and
   // vertical turn. Keep the original loop PC and countdown, even
   // for the final steps; no follower teleport or reset.
   if((this.steps%4===0||n.direction<4)&&this.steps<this.route.length-2){
     const target=this.follower.status.cycles+1;
     this.follower.advanceToCycle(target,1500);
     if(this.follower.status.cycles!==target)throw new Error('Follower loop budget');
   }else this.follower.advance();
   for(const r of hits){
     if(r.action.kind!=='script')throw new Error('Unexpected party portal');
     if(r.index===17){
       if(r.action.scriptId!==242||this.steps!==this.route.length||this.trace.length!==expected.length||
         n.x!==185||n.y!==26)throw new Error('Unexpected battle region entry');
       this.ready=true;
     }else this.event(r.action.scriptId);
   }
   return this.status;
 }
 battleContext(growth:GrowthCatalog,items:ItemCatalog){
   if(!this.ready)throw new Error('Actual region17 not entered');
   const s=this.sceneSnapshot,e=s.world.entry(202),f=s.recruitedFollower!,p=s.previewPlayerTile!,c=s.cinematicCamera!;
   const a=s.explicitFrames?.find(x=>x.target===0)?.cursor,lead=s.explicitFrames?.find(x=>x.target==='player')?.cursor;
   if(!a||!lead||f.positionOffset!==25060||a.id!==242||e.entities.records[48].field08!==2||e.entities.records[49].field08!==2)
     throw new Error('Unexpected live battle approach pose');
   const cursors=[{target:0,cursor:a,delayWord:this.follower.status.delayWord}];
   for(const target of [48,49]){
     const r=e.entities.records[target];
     const cursor=s.explicitFrames?.find(x=>x.target===target)?.cursor;
     if(!cursor)throw new Error('Missing actual recruited enemy actor frame');
     this.validateFrame(cursor.frame);cursors.push({target,cursor,delayWord:r.field11});
   }
   const {input,progress}=continuousPartySeed(f,growth,items);
   const context:SceneScriptContext={world:s.world,entryId:202,previewPlayerId:1,previewPlayerTile:p,playerDirection:lead.direction,
     playerFrame:lead.frame,playerAnimation:23,animations:this.animations,validateFrame:this.validateFrame,continuousBattle:f,
     cinematic:{camera:c,bounds:{x:this.grid.width-40,y:this.grid.height-25},initialCursors:cursors,movement:{grid:this.grid,leadOffset:this.grid.dataOffset+4*(p.y*this.grid.width+p.x)}}};
   return {context,state:{...this.state,battle:progress},input};
 }
}
