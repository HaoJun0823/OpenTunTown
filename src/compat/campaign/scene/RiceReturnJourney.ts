import {ScriptVM,cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {resolveScriptId,type ChapterScripts} from '../../../core/script/ChapterScripts.js';
import type {SceneScriptContext,SceneScriptSnapshot,SceneWorld,SceneCaption} from '../../../core/scene/SceneWorld.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import type {RecruitmentContext} from '../../../core/scene/RecruitmentPreview.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {readSceneTriggers,enteredTriggers} from '../../../core/scene/SceneTriggers.js';
import {planHouseWalk,type WalkCell} from './HouseExitPath.js';
const regionIDs=[4,5,17,21,22,25,26,27,28,29,30,31,32,33] as const;
const scripts=[262,263,1483,1482,242,1483,359,358,731,358,359,201,200];
/** Return from the actual house-exit snapshot, not the pre-join
 * reconstruction. Only the verified clear route and original region
 * branches are supported. Choose y20 to keep the original approach
 * of actor435 a straight same-row path; do not relocate him. */
export class RiceReturnJourney{
 private world:SceneWorld;
 private seed:ScriptState;
 private lead:{x:number;y:number};
 private cursor:AnimationCursor;
 private rice:AnimationCursor;
 private riceDelay=6;
 private sign?:AnimationCursor;
 private signDelay=1;
 private captions:SceneCaption[]=[];
 private route:WalkCell[];
 private index=0;
 private targetY=5;
 private cameraY=5;
 private trace:{id:number;trace:unknown[]}[]=[];
 private ready=false;
 constructor(snapshot:SceneScriptSnapshot,state:ScriptState,private readonly grid:TileGrid,
   private readonly recruitment:RecruitmentContext,private readonly animations:AnimationCatalog,
   private readonly validateFrame:(f:AnimationFrame)=>void,private readonly chapters:ReadonlyMap<number,ChapterScripts>){
   const e=snapshot.world.entry(202),r=e.entities.records[26],p=snapshot.previewPlayerTile,lead=snapshot.explicitFrames?.find(f=>f.target==='player')?.cursor;
   if(snapshot.entryId!==202||snapshot.preludePhase!=='house-walk'||p?.x!==230||p.y!==26||!lead||
     e.headerOffset!==58358||e.headerByte14!==2||e.headerOffset!==snapshot.world.entry(216).headerOffset||
     r.field00!==435||r.field08!==2||r.field16!==229||r.field12!==0||r.field11!==6||e.entities.prefixValues[26]!==19088||
     ![50,141,154,309,310,727].every(n=>state.flags.includes(n))||[0,311,315,525].some(n=>state.flags.includes(n))||
     !state.recordIds.includes(71)||state.recordIds.includes(61)||state.battle)
     throw new Error('Return to Rice requires the actual completed house exit');
   this.world=snapshot.world.fork();this.seed=cloneScriptState(state);this.lead={...p};this.cursor=structuredClone(lead);
   this.rice=this.initial(26);this.validateRice(this.rice.frame);
   this.route=planHouseWalk(markInitialOccupancy(grid,e),readSceneTriggers(this.world.catalog,e,grid),p,15,regionIDs,3,1,p=>p.x===102&&p.y===20);
   if(this.route.length!==134)throw new Error('Unverified return route length');
 }
 private initial(i:number){
   const r=this.world.entry(202).entities.records[i];
   const initial:AnimationFrame={spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&32768),
    offsetX:r.signed05,offsetY:r.signed04,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255,tileOffsetX:0,tileOffsetY:0};
   const s=this.animations.begin(r.field16,r.field10,initial);this.validateFrame(s.cursor.frame);
   if(s.sounds.length||s.cursor.frame.tileOffsetX||s.cursor.frame.tileOffsetY)throw new Error('Unexpected restored street animation');
   return s.cursor;
 }
 private validateRice(f:AnimationFrame){
   if(f.spriteId!==731||f.tileOffsetX||f.tileOffsetY||f.footprintWidth!==4||f.footprintHeight!==1||f.frameIndex>1)
     throw new Error('Unexpected actual post-errand animation229');
   this.validateFrame(f);
 }
 private camera(){return {x:Math.max(0,Math.min(this.grid.width-40,this.lead.x-20)),y:this.cameraY};}
 private animationTick(){
   const r=this.world.entry(202).entities.records[26];if(r.field08!==2||r.field16!==229)throw new Error('Rice changed during return');
   if(this.riceDelay>>>8)this.riceDelay-=256;
   else{
     const s=this.animations.step(this.rice);this.validateRice(s.cursor.frame);
     if(s.sounds.length)throw new Error('Unverified animation229 sound');
     this.rice=s.cursor;this.riceDelay=6|(6<<8);
   }
   if(this.sign&&this.world.entry(202).entities.records[87].field08===5){
     if(this.signDelay>>>8)this.signDelay-=256;
     else{
       const s=this.animations.step(this.sign),f=s.cursor.frame;
       if(s.sounds.length||f.tileOffsetX||f.tileOffsetY)throw new Error('Unverified sign frame');
       this.validateFrame(f);this.sign=s.cursor;this.signDelay=1|(1<<8);
     }
   }
 }
 get state(){return cloneScriptState(this.seed);}
 get status(){return {steps:this.index,remaining:this.route.length-this.index,lead:{...this.lead},ready:this.ready,trace:structuredClone(this.trace),riceSteps:this.rice.steps,ricePosition:this.world.entry(202).entities.prefixValues[26]};}
 get sceneSnapshot():SceneScriptSnapshot{
   const c=this.camera(),explicitFrames:NonNullable<SceneScriptSnapshot['explicitFrames']>=[{target:'player',cursor:structuredClone(this.cursor)},{target:26,cursor:structuredClone(this.rice)}];
   if(this.sign&&this.world.entry(202).entities.records[87].field08===5)explicitFrames.push({target:87,cursor:structuredClone(this.sign)});
   return {world:this.world.fork(),entryId:202,transitionCount:0,previewPlayerTile:{...this.lead},playerAnimation:this.cursor.id,
    playerDirection:this.cursor.direction,explicitFrames,captions:structuredClone(this.captions),
    cinematicCamera:{...c,targetX:c.x,targetY:this.targetY,frame:this.index},preludePhase:'return-walk'};
 }
 private event(id:number){
   if(id!==scripts[this.trace.length])throw new Error('Unexpected original return-region event '+id);
   const e=this.world.entry(202),c=this.camera();
   const vm=new ScriptVM(this.chapters,resolveScriptId(id,2),this.seed,{sceneChapter:2,previewOnly:true,scene:{
     world:this.world,entryId:202,previewPlayerId:1,playerDirection:this.cursor.direction,playerFrame:this.cursor.frame,
     animations:this.animations,validateFrame:this.validateFrame,cinematic:{camera:c,bounds:{x:this.grid.width-40,y:this.grid.height-25},initialCursors:[]}
   }});
   const ev=vm.run(),snap=vm.sceneSnapshot;
   if(ev.kind!=='end'||!snap||snap.entryId!==202||snap.transitionCount)
     throw new Error('Return region script stopped '+id+': '+(ev.kind==='stopped'?ev.reason:ev.kind));
   // Allowed original flag changes only, and no inventory, money,
   // journal or party alterations until the actual recruitment.
   const flags=new Set(this.seed.flags);
   if(id===263)flags.delete(727);
   if(id===1483){flags.delete(1077);flags.add(1078);}
   if(id===1482)flags.add(1077);
   if(JSON.stringify(ev.state.flags)!==JSON.stringify([...flags].sort((a,b)=>a-b))||
     JSON.stringify({...ev.state,flags:[]})!==JSON.stringify({...this.seed,flags:[]}))
     throw new Error('Unexpected return-region state change '+id);
   this.seed=cloneScriptState(ev.state);this.world=snap.world.fork();
   const next=this.world.entry(202);
   if(next.entities.prefixValues[26]!==19088||next.entities.records[26].field16!==229)
     throw new Error('Return script moved Rice unexpectedly');
   if(id===1482){this.sign=this.initial(87);this.signDelay=1;}
   if(id===1483){this.sign=undefined;this.captions=[];}
   if(id===1482||id===242)this.captions=structuredClone(snap.captions??[]);
   if(id===200||id===201)this.targetY=snap.cinematicCamera!.targetY;
   this.trace.push({id,trace:vm.trace});
 }
 advance(){
   if(this.ready||this.index>=this.route.length)throw new Error('Return route already completed');
   const n=this.route[this.index],before=this.lead;
   if(Math.abs(n.x-before.x)+Math.abs(n.y-before.y)!==1)throw new Error('Nonadjacent return step');
   const step=this.cursor.id===1&&this.cursor.direction===n.direction?this.animations.step(this.cursor):
     this.animations.begin(1,n.direction,this.cursor.frame,true),f=step.cursor.frame;
   if(f.tileOffsetX||f.tileOffsetY||!probeFootprint(markInitialOccupancy(this.grid,this.world.entry(202)),n.x,n.y,f.footprintWidth,f.footprintHeight).allowed)
     throw new Error('Return movement became blocked');
   this.validateFrame(f);
   const hits=enteredTriggers(readSceneTriggers(this.world.catalog,this.world.entry(202),this.grid),before,n);
   this.lead={x:n.x,y:n.y};this.cursor=step.cursor;this.index++;this.cameraY+=Math.sign(this.targetY-this.cameraY);
   this.animationTick();
   for(const hit of hits){
     if(hit.action.kind!=='script')throw new Error('Unexpected return portal');
     if(hit.index===15){
       if(hit.action.scriptId!==238||this.index!==this.route.length||n.x!==102||n.y!==20||this.trace.length!==scripts.length)
         throw new Error('Unverified recruitment trigger');
       this.ready=true;
     }else{
       if(!(regionIDs as readonly number[]).includes(hit.index))throw new Error('Unexpected return trigger');
       this.event(hit.action.scriptId);
     }
   }
   return this.status;
 }
 recruitmentContext():SceneScriptContext{
   if(!this.ready||this.lead.x!==102||this.lead.y!==20||this.seed.flags.includes(315))
     throw new Error('Actual recruitment region not entered');
   const e=this.world.entry(202),initialCursors=[{target:26,cursor:structuredClone(this.rice),delayWord:this.riceDelay},
     ...[48,49].map(target=>({target,cursor:this.initial(target),delayWord:e.entities.records[target].field11}))];
   return {world:this.world.fork(),entryId:202,previewPlayerId:1,playerDirection:this.cursor.direction,playerAnimation:23,playerFrame:this.cursor.frame,
     previewPlayerTile:{...this.lead},animations:this.animations,validateFrame:this.validateFrame,
     recruitment:structuredClone(this.recruitment),riceReturnRecruitment:true,
     cinematic:{camera:this.camera(),bounds:{x:this.grid.width-40,y:this.grid.height-25},initialCursors,
       movement:{grid:this.grid,leadOffset:this.grid.dataOffset+4*(this.lead.y*this.grid.width+this.lead.x)}}};
 }
}
