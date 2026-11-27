import {SceneScriptDraft,type SceneScriptContext,type SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import type {AnimationCatalog,AnimationFrame} from '../../../core/scene/Animation.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {readSceneTriggers,enteredTriggers,type TriggerRegion} from '../../../core/scene/SceneTriggers.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import type {RiceWaypointProgram} from '../../../core/scene/MapWaypointBehavior.js';
export class RicePreludeJourney{
  private readonly draft:SceneScriptDraft;
  private readonly seed:ScriptState;
  private readonly grid:TileGrid;
  private readonly regions:TriggerRegion[];
  private lead:{x:number;y:number};
  private event?:TriggerRegion;
  private steps=0;
  constructor(snapshot:SceneScriptSnapshot,state:ScriptState,grid:TileGrid,private readonly animations:AnimationCatalog,
    private readonly waypoints:RiceWaypointProgram,private readonly validateFrame:(f:AnimationFrame)=>void,
    private readonly errandMap?:SceneScriptContext['errandMap']){
    const lead=snapshot.previewPlayerTile,cam=snapshot.cinematicCamera,entry=snapshot.world.entry(snapshot.entryId);
    if(snapshot.entryId!==216||!lead||lead.x!==102||lead.y!==21||!cam||cam.x!==82||cam.y!==5||
      entry.entities.records[26]?.field00!==435||entry.entities.records[26]?.field12!==438||
      !state.flags.includes(309)||[0,310,311,315,525,642].some(n=>state.flags.includes(n))||
      !state.recordIds.includes(71)||state.recordIds.includes(61)||snapshot.recruitedFollower)
      throw new Error('Journey requires actual completed first-meeting draft');
    this.seed=cloneScriptState(state);this.grid={...grid,cells:grid.cells.slice()};this.lead={...lead};
    this.regions=readSceneTriggers(snapshot.world.catalog,entry,grid);
    this.draft=new SceneScriptDraft(this.context(snapshot,true));
  }
  private context(s:SceneScriptSnapshot,travel:boolean):SceneScriptContext{
    const cam=s.cinematicCamera!,delays=new Map((s.animationDelays??[]).map(d=>[d.target,d.word]));
    const initialCursors=(s.explicitFrames??[]).filter(e=>typeof e.target==='number'&&delays.has(e.target))
      .map(e=>({...e,delayWord:delays.get(e.target as number)!}));
    if(!initialCursors.some(c=>c.target===26))throw new Error('Missing inherited Rice animation cursor');
    return {world:s.world,entryId:s.entryId,previewPlayerId:1,playerAnimation:23,playerDirection:4,
      animations:this.animations,validateFrame:this.validateFrame,previewPlayerTile:{...this.lead},
      ...(travel?{riceIntroduction:true as const,riceWaypoints:this.waypoints,riceWaypointCursor:s.riceWaypointPC??0}:{riceErrand:true as const,riceWaypoints:this.waypoints,riceWaypointCursor:s.riceWaypointPC??0,errandMap:this.errandMap}),
      cinematic:{camera:{x:cam.x,y:cam.y},bounds:{x:this.grid.width-40,y:this.grid.height-25},initialCursors,
        movement:{grid:this.grid,leadOffset:this.grid.dataOffset+4*(this.lead.x+this.lead.y*this.grid.width)}}};
  }
  get state(){return cloneScriptState(this.seed);}
  get status(){return {steps:this.steps,lead:{...this.lead},event:this.event?structuredClone(this.event):undefined};}
  get sceneSnapshot():SceneScriptSnapshot{
    const s=this.draft.snapshot();
    return {...s,previewPlayerTile:{...this.lead},playerDirection:4,playerAnimation:23};
  }
  /** One adjacent westward cell, one explicit tracked actor update.
   * Fixed original test viewport; no general movement/portal scheduler.
   * The next event is selected by the original MAPA rectangle entry. */
  advance(){
    if(this.event||this.steps>=16)throw new Error('Journey already reached next region');
    const from=this.lead,to={x:from.x-1,y:from.y},entry=this.sceneSnapshot.world.entry(216);
    if(!probeFootprint(markInitialOccupancy(this.grid,entry),to.x,to.y,3,1).allowed)
      throw new Error('Original region16 approach is blocked');
    const hits=enteredTriggers(this.regions,from,to);
    if(hits.some(r=>r.index!==16||r.action.kind!=='script'||r.action.scriptId!==239)||hits.length>1)
      throw new Error('Unexpected original region during journey');
    // NPC movement is a separately bounded update, not a fake change
    // to the player position or a claimed original interrupt cadence.
    this.draft.cinematicCommand(0x1e,[]);
    this.lead=to;this.steps++;this.event=hits[0];
    return this.status;
  }
  errandContext():SceneScriptContext{
    if(this.event?.action.kind!=='script'||this.event.action.scriptId!==239||this.lead.x!==86||this.steps!==16)
      throw new Error('Original region16 has not been entered');
    return this.context(this.sceneSnapshot,false);
  }
}
