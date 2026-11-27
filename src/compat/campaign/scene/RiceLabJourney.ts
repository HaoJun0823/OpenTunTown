import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import type {SceneScriptContext,SceneScriptSnapshot,SceneWorld} from '../../../core/scene/SceneWorld.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {SceneEntry} from '../../../core/scene/SceneCatalog.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {readSceneTriggers,enteredTriggers,type TriggerRegion} from '../../../core/scene/SceneTriggers.js';
/** Original completed errand -> adjacent laboratory exit -> original
 * corridor trigger107. No injected task flags, portal teleport only when
 * the actual original rectangle is entered. This is not general roaming
 * or the original DOS clock/actor scheduler. */
export class RiceLabJourney{
 private readonly world:SceneWorld;
 private readonly seed:ScriptState;
 private entry:SceneEntry;
 private grid:TileGrid;
 private lead:{x:number;y:number};
 private direction:number;
 private cursor:AnimationCursor;
 private transitions:number;
 private steps=0;
 private event?:TriggerRegion;
 constructor(snapshot:SceneScriptSnapshot,state:ScriptState,private readonly map:(e:SceneEntry)=>TileGrid,
  private readonly animations:AnimationCatalog,private readonly validateFrame:(f:AnimationFrame)=>void){
  const p=snapshot.previewPlayerTile,cursor=snapshot.explicitFrames?.find(f=>f.target==='player')?.cursor;
  if(snapshot.preludePhase!=='errand'||snapshot.entryId!==506||snapshot.transitionCount!==2||
    snapshot.temporaryLead||snapshot.paletteSubtract!==0||p?.x!==22||p.y!==20||!cursor||
    cursor.id!==23||![50,154,309,310].every(n=>state.flags.includes(n))||
    [141,311,315].some(n=>state.flags.includes(n))||!state.recordIds.includes(71))
    throw new Error('Lab journey requires the actual completed laboratory draft');
  this.world=snapshot.world.fork();this.seed=cloneScriptState(state);
  this.entry=this.world.entry(506);this.grid=this.map(this.entry);this.lead={...p};
  this.direction=cursor.direction;this.cursor=structuredClone(cursor);this.transitions=snapshot.transitionCount;
 }
 get state(){return cloneScriptState(this.seed);}
 get status(){return {steps:this.steps,entryId:this.entry.id,lead:{...this.lead},event:this.event?structuredClone(this.event):undefined};}
 private camera(){const b={x:this.grid.width-40,y:this.grid.height-25};return {x:Math.max(0,Math.min(b.x,this.lead.x-20)),y:Math.max(0,Math.min(b.y,this.lead.y-12))};}
 get sceneSnapshot():SceneScriptSnapshot{
  const c=this.camera();
  return {world:this.world.fork(),entryId:this.entry.id,transitionCount:this.transitions,previewPlayerTile:{...this.lead},
   playerDirection:this.direction,playerAnimation:this.cursor.id,explicitFrames:[{target:'player',cursor:structuredClone(this.cursor)}],
   cinematicCamera:{...c,targetX:c.x,targetY:c.y,frame:0},preludePhase:'laboratory-walk'};
 }
 advance(){
  if(this.event||this.steps>=27)throw new Error('Lab journey already entered corridor event');
  const from=this.lead,to={x:from.x-1,y:from.y};
  const step=this.cursor.id===1&&this.cursor.direction===4?this.animations.step(this.cursor):this.animations.begin(1,4,this.cursor.frame,true);
  const f=step.cursor.frame;
  if(f.tileOffsetX||f.tileOffsetY||!probeFootprint(markInitialOccupancy(this.grid,this.entry),to.x,to.y,f.footprintWidth,f.footprintHeight).allowed)
    throw new Error('Laboratory westward approach is blocked');
  this.validateFrame(f);
  const hits=enteredTriggers(readSceneTriggers(this.world.catalog,this.entry,this.grid),from,to);
  if(hits.length>1)throw new Error('Overlapping laboratory triggers not migrated');
  const hit=hits[0];
  if(hit&&this.entry.id===506){
    if(hit.index!==0||hit.action.kind!=='portal'||hit.action.entryId!==495||this.steps!==20)
      throw new Error('Unexpected laboratory exit');
    const entry=this.world.entry(hit.action.entryId),grid=this.map(entry),spawn=offsetToTile(grid,entry.spawnOffset);
    if(entry.headerOffset!==267546||entry.direction!==4||spawn.x!==114||spawn.y!==15||
      !probeFootprint(markInitialOccupancy(grid,entry),spawn.x,spawn.y,3,1).allowed)
      throw new Error('Unexpected original corridor spawn');
    const pose=this.animations.begin(23,entry.direction,f,true).cursor;
    this.validateFrame(pose.frame);
    this.entry=entry;this.grid=grid;this.lead=spawn;this.direction=entry.direction;this.cursor=pose;this.transitions++;this.steps++;
    this.seed.audio={current:[...entry.musicIds,...entry.musicParameters],saved:this.seed.audio?.saved?.slice()};
  }else{
    if(hit&&(this.entry.id!==495||hit.index!==6||hit.action.kind!=='script'||hit.action.scriptId!==107||this.steps!==26))
      throw new Error('Unexpected corridor event');
    this.lead=to;this.direction=4;this.cursor=step.cursor;this.steps++;this.event=hit;
  }
  return this.status;
 }
 corridorContext():SceneScriptContext{
  if(this.entry.id!==495||this.steps!==27||this.event?.action.kind!=='script'||this.event.action.scriptId!==107||
    this.lead.x!==108||this.lead.y!==15)throw new Error('Original corridor trigger not entered');
  const r=this.entry.entities.records[13];
  if(r.field00!==395||r.field08!==3||r.field12!==0)throw new Error('Original corridor actor mismatch');
  const initial:AnimationFrame={spriteId:r.field00,frameWord:r.field02,frameIndex:r.field02&1023,flipX:!!(r.field02&32768),
    offsetX:r.signed05,offsetY:r.signed04,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255,tileOffsetX:0,tileOffsetY:0};
  const cursor=this.animations.begin(r.field16,r.field10,initial).cursor;
  this.validateFrame(cursor.frame);
  return {world:this.world.fork(),entryId:495,previewPlayerId:1,playerAnimation:23,playerDirection:4,
    previewPlayerTile:{...this.lead},playerFrame:this.cursor.frame,animations:this.animations,validateFrame:this.validateFrame,
    riceCorridor:true,cinematic:{camera:this.camera(),bounds:{x:this.grid.width-40,y:this.grid.height-25},
      initialCursors:[{target:13,cursor,delayWord:r.field11}],movement:{grid:this.grid,leadOffset:this.grid.dataOffset+4*(this.lead.y*this.grid.width+this.lead.x)}}};
 }
}
