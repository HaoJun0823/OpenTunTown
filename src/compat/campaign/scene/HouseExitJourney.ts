import {ScriptVM,cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {resolveScriptId,type ChapterScripts} from '../../../core/script/ChapterScripts.js';
import type {SceneScriptContext,SceneScriptSnapshot,SceneWorld} from '../../../core/scene/SceneWorld.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {SceneEntry} from '../../../core/scene/SceneCatalog.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {readSceneTriggers,enteredTriggers} from '../../../core/scene/SceneTriggers.js';
import {planHouseWalk,type WalkCell} from './HouseExitPath.js';
import {GhostFollow445,type GhostBehaviorProgram} from './GhostFollow445.js';
const stages=[
 {entry:495,goal:0,allowed:[],portal:485},
 {entry:485,goal:2,allowed:[1,7],portal:481},
 {entry:481,goal:0,allowed:[],portal:undefined},
 {entry:479,goal:1,allowed:[0],portal:477},
 {entry:477,goal:5,allowed:[0,1,2,3,4,7,8,9,10,11],portal:202}
] as const;
export class HouseExitJourney{
 private world:SceneWorld;
 private seed:ScriptState;
 private entry:SceneEntry;
 private grid:TileGrid;
 private lead:{x:number;y:number};
 private cursor:AnimationCursor;
 private route:WalkCell[];
 private index=0;
 private phase=0;
 private steps=0;
 private reached=false;
 private courtyardReached=false;
 private courtyardTrace:unknown[]=[];
 private streetTrace:{id:number;trace:unknown[]}[]=[];
 private streetCameraY=0;
 private streetTargetY=0;
 private streetActor?:AnimationCursor;
 private streetDelay=10;
 private streetCaptions:NonNullable<SceneScriptSnapshot['captions']>=[];
 private readonly ghost:GhostFollow445;
 private ghostInitialComplete=false;
 private readonly passedScripts:{id:number;trace:unknown[]}[]=[];
 constructor(snapshot:SceneScriptSnapshot,state:ScriptState,private readonly map:(e:SceneEntry)=>TileGrid,
   program:GhostBehaviorProgram,private readonly animations:AnimationCatalog,
   private readonly validateFrame:(f:AnimationFrame)=>void,private readonly chapters:ReadonlyMap<number,ChapterScripts>){
   const p=snapshot.previewPlayerTile;
   if(snapshot.entryId!==495||snapshot.preludePhase!=='corridor'||p?.x!==108||p.y!==15||
     ![50,141,154,309,310].every(n=>state.flags.includes(n))||[144,311,315].some(n=>state.flags.includes(n))||
     !state.recordIds.includes(71))
     throw new Error('House exit requires the actual completed corridor107 draft');
   this.world=snapshot.world.fork();this.seed=cloneScriptState(state);
   this.entry=this.world.entry(495);this.grid=this.map(this.entry);this.lead={...p};
   this.ghost=new GhostFollow445(snapshot,this.grid,program,animations,validateFrame);
   this.cursor=animations.begin(23,snapshot.playerDirection??6,
     {spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1},true).cursor;
   this.validateFrame(this.cursor.frame);this.route=this.plan();
 }
 private camera(){return {x:Math.max(0,Math.min(this.grid.width-40,this.lead.x-20)),y:this.entry.id===477?this.streetCameraY:Math.max(0,Math.min(this.grid.height-25,this.lead.y-12))};}
 private plan(){
   const stage=stages[this.phase];
   if(stage.entry!==this.entry.id)throw new Error('Exit stage mismatch');
   return planHouseWalk(markInitialOccupancy(this.grid,this.world.entry(this.entry.id)),
     readSceneTriggers(this.world.catalog,this.entry,this.grid),this.lead,stage.goal,stage.allowed);
 }
 get state(){return cloneScriptState(this.seed);}
 get status(){return {steps:this.steps,entryId:this.entry.id,lead:{...this.lead},stage:this.phase,remaining:this.route.length-this.index,
   reached:this.reached,courtyardTrace:structuredClone(this.courtyardTrace),streetTrace:structuredClone(this.streetTrace),ghostReady:this.ghostInitialComplete,ghost:this.ghost.status,passedScripts:structuredClone(this.passedScripts)};}
 get sceneSnapshot():SceneScriptSnapshot{
   const c=this.camera(),frames:NonNullable<SceneScriptSnapshot['explicitFrames']>=[{target:'player',cursor:structuredClone(this.cursor)}];
   if(this.entry.id===495)frames.push({target:13,cursor:this.ghost.frame});
   if(this.entry.id===477&&this.streetActor&&this.world.entry(477).entities.records[16].field08!==3)
     frames.push({target:16,cursor:structuredClone(this.streetActor)});
   return {world:this.world.fork(),entryId:this.entry.id,transitionCount:this.phase,previewPlayerTile:{...this.lead},
     playerDirection:this.cursor.direction,playerAnimation:this.cursor.id,explicitFrames:frames,
     cinematicCamera:{...c,targetX:c.x,targetY:this.entry.id===477?this.streetTargetY:c.y,frame:0},preludePhase:'house-walk',
     captions:this.entry.id===477?structuredClone(this.streetCaptions):[],
     cinematicPaths:this.entry.id===495&&this.ghost.status.path?[{target:13,path:this.ghost.status.path}]:[]};
 }
 /** Explicit stationary verification of one original 445 loop before
  * the route. Subsequent corridor movement also updates this actor. */
 advanceGhost(){
   if(this.steps||this.ghostInitialComplete)throw new Error('Initial ghost loop already completed');
   const status=this.ghost.advance(this.world,this.lead,this.camera());
   this.ghostInitialComplete=status.cycles>=1;return this.status;
 }
 private noOpScript(id:number){
   if(![721,758,136].includes(id))throw new Error('Unverified overlapping script');
   const address=resolveScriptId(id,this.entry.headerByte14);
   const vm=new ScriptVM(this.chapters,address,this.seed,{sceneChapter:this.entry.headerByte14,previewOnly:true});
   const e=vm.run();
   if(e.kind!=='end'||JSON.stringify(e.state)!==JSON.stringify(this.seed))
     throw new Error('Original exit-region script needs further migration: '+id);
   this.passedScripts.push({id,trace:vm.trace});
 }
 private streetUpdate(){
   if(!this.streetActor||this.world.entry(477).entities.records[16].field08!==5)return;
   if(this.streetDelay>>>8){this.streetDelay-=256;return;}
   const period=this.streetDelay&255;
   const step=this.animations.step(this.streetActor),f=step.cursor.frame;
   if(f.spriteId!==315||f.tileOffsetX||f.tileOffsetY||f.footprintWidth||f.footprintHeight||step.sounds.length)
     throw new Error('Unverified street sign animation');
   this.validateFrame(f);this.streetActor=step.cursor;this.streetDelay=period|(period<<8);
 }
 private streetScript(id:number){
   if(![300,101,197,725,139,138,719,140].includes(id))throw new Error('Unverified John Road event '+id);
   const address=resolveScriptId(id,1),entry=this.world.entry(477),r=entry.entities.records[16];
   if(r.field00!==315||r.field12!==0||r.field16!==302)throw new Error('Street sign actor mismatch');
   if(id===138&&!this.streetActor){
     const p={spriteId:315,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&32768),
      offsetX:r.signed05,offsetY:r.signed04,footprintWidth:0,footprintHeight:0,tileOffsetX:0,tileOffsetY:0};
     this.streetActor=this.animations.begin(302,6,p).cursor;this.validateFrame(this.streetActor.frame);
   }
   const c=this.camera(),ctx:SceneScriptContext={world:this.world,entryId:477,previewPlayerId:1,
    playerDirection:this.cursor.direction,playerFrame:this.cursor.frame,animations:this.animations,validateFrame:this.validateFrame,riceStreet:true,
    cinematic:{camera:c,bounds:{x:this.grid.width-40,y:this.grid.height-25},
     initialCursors:this.streetActor?[{target:16,cursor:this.streetActor,delayWord:this.streetDelay}]:[],movement:{grid:this.grid,leadOffset:this.grid.dataOffset+4*(this.lead.y*this.grid.width+this.lead.x)}}};
   const vm=new ScriptVM(this.chapters,address,this.seed,{sceneChapter:1,scene:ctx,previewOnly:true});
   let e=vm.run(),frames=0;
   while(e.kind==='wait'&&e.frame==='update'&&frames<1&&id===138){frames++;e=vm.advance();}
   const snapshot=vm.sceneSnapshot;
   if(e.kind!=='end'||!snapshot||snapshot.entryId!==477||snapshot.transitionCount)
     throw new Error('John Road event stopped: '+id+' · '+(e.kind==='stopped'?e.reason:e.kind));
   const expected=id===138?[...this.seed.flags.filter(n=>n!==727),727].sort((a,b)=>a-b):
     id===139?this.seed.flags.filter(n=>n!==727):this.seed.flags;
   if(JSON.stringify(e.state.flags)!==JSON.stringify(expected)||
     JSON.stringify({...e.state,flags:[]})!==JSON.stringify({...this.seed,flags:[]}))
     throw new Error('Unexpected John Road state mutation');
   if([138,139,140].includes(id)){
     if(snapshot.world.entry(477).entities.records[16].field08!==(id===138?5:3))throw new Error('Street sign visibility mismatch');
     if(id===138){
       const caption=snapshot.captions?.find(c=>c.entityId===315);
       const actor=snapshot.explicitFrames?.find(f=>f.target===16)?.cursor;
       if(!caption||!actor||frames!==1)throw new Error('Street sign frame/caption missing '+JSON.stringify({caption,actor,frames,trace:vm.trace}));
       this.streetCaptions=[{...caption}];this.streetActor=structuredClone(actor);
       this.streetDelay=snapshot.animationDelays?.find(d=>d.target===16)?.word??10;
     }else this.streetCaptions=[];
   }
   if(id===300||id===101)this.streetTargetY=snapshot.cinematicCamera!.targetY;
   if(snapshot.cinematicCamera)this.streetCameraY=snapshot.cinematicCamera.y;
   this.streetTrace.push({id,trace:vm.trace});this.world=snapshot.world.fork();this.seed=cloneScriptState(e.state);
 }
 advance(){
   if(!this.ghostInitialComplete||this.reached)throw new Error('Exit route not ready');
   const n=this.route[this.index];if(!n)throw new Error('Original exit route exhausted');
   if(Math.abs(n.x-this.lead.x)+Math.abs(n.y-this.lead.y)!==1)throw new Error('Nonadjacent route cell');
   const stage=stages[this.phase],step=this.cursor.id===1&&this.cursor.direction===n.direction?
     this.animations.step(this.cursor):this.animations.begin(1,n.direction,this.cursor.frame,true),f=step.cursor.frame;
   if(f.tileOffsetX||f.tileOffsetY||!probeFootprint(markInitialOccupancy(this.grid,this.world.entry(this.entry.id)),n.x,n.y,f.footprintWidth,f.footprintHeight).allowed)
     throw new Error('Exit route became blocked');
   this.validateFrame(f);
   const hits=enteredTriggers(readSceneTriggers(this.world.catalog,this.entry,this.grid),this.lead,n);
   if(hits.some(h=>h.index!==stage.goal&&!(stage.allowed as readonly number[]).includes(h.index)))
     throw new Error('Unexpected original exit-region entry');
   this.lead={x:n.x,y:n.y};this.cursor=step.cursor;this.index++;this.steps++;
   if(this.entry.id===495)this.ghost.advance(this.world,this.lead,this.camera());
   if(this.entry.id===477){
     this.streetCameraY+=Math.sign(this.streetTargetY-this.streetCameraY);
     this.streetUpdate();
   }
   // @15337..15353 returns from a script and scans the following
   // region record using the original saved coordinates. For the two
   // verified no-op scripts, state is unchanged before portal processing.
   for(const hit of hits){
     if(hit.action.kind==='script'){
       if(this.entry.id===481&&hit.index===0&&hit.action.scriptId===110){
         this.courtyardReached=true;
         const vm=new ScriptVM(this.chapters,{chapter:1,kind:'index',value:110},this.seed,
           {sceneChapter:1,scene:this.gateContext(),previewOnly:true});
         const e=vm.run(),snapshot=vm.sceneSnapshot;
         if(e.kind!=='end'||!snapshot||snapshot.entryId!==479||vm.trace.at(-1)?.offset!==0x6a87)
           throw new Error('Original courtyard script110 stopped: '+(e.kind==='stopped'?e.reason:e.kind));
         this.courtyardTrace=vm.trace;this.world=snapshot.world.fork();this.seed=cloneScriptState(e.state);
         this.entry=this.world.entry(479);this.grid=this.map(this.entry);this.lead={...snapshot.previewPlayerTile!};
         const pose=snapshot.explicitFrames?.find(x=>x.target==='player')?.cursor;
         if(!pose)throw new Error('Missing original bridge spawn animation');
         this.cursor=structuredClone(pose);this.phase++;this.index=0;this.route=this.plan();
         return this.status;
       }
       if(this.entry.id===477)this.streetScript(hit.action.scriptId);else this.noOpScript(hit.action.scriptId);
     }else if(hit.action.kind==='portal'){
       if(hit.index!==stage.goal||hit.action.entryId!==stage.portal||this.index!==this.route.length)
         throw new Error('Unexpected portal in house exit route');
       const entry=this.world.entry(hit.action.entryId),grid=this.map(entry),spawn=offsetToTile(grid,entry.spawnOffset);
       if(!probeFootprint(markInitialOccupancy(grid,entry),spawn.x,spawn.y,3,1).allowed)
         throw new Error('Original exit portal spawn blocked');
       this.cursor=this.animations.begin(23,entry.direction,f,true).cursor;this.validateFrame(this.cursor.frame);
       this.entry=entry;this.grid=grid;this.lead=spawn;this.phase++;this.index=0;
       if(entry.id===477){
         this.streetCameraY=Math.max(0,Math.min(grid.height-25,spawn.y-12));this.streetTargetY=this.streetCameraY;
       }
       if(entry.id===202){this.route=[];this.reached=true;this.streetCaptions=[];}else this.route=this.plan();
       this.seed.audio={current:[...entry.musicIds,...entry.musicParameters],saved:this.seed.audio?.saved?.slice()};
     }else throw new Error('Unknown exit-region action');
   }
   return this.status;
 }
 gateContext():SceneScriptContext{
   if(!this.courtyardReached||this.entry.id!==481||this.lead.x!==0||this.lead.y!==21||this.seed.flags.includes(144))
     throw new Error('Original courtyard gate has not been reached');
   return {world:this.world.fork(),entryId:481,previewPlayerId:1,previewPlayerTile:{...this.lead},playerAnimation:this.cursor.id,
     playerDirection:this.cursor.direction,playerFrame:this.cursor.frame,animations:this.animations,validateFrame:this.validateFrame,
     riceExitGate:true,errandMap:this.map,cinematic:{camera:this.camera(),bounds:{x:this.grid.width-40,y:this.grid.height-25},
     initialCursors:[],movement:{grid:this.grid,leadOffset:this.grid.dataOffset+4*(this.lead.y*this.grid.width+this.lead.x)}}};
 }
}
