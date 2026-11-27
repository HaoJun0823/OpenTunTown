import {POST_BATTLE_TWO_SOURCE} from '../../../core/battle/WebBattleProgress.js';
import {planOriginalMarkedPath} from '../../../core/scene/OriginalMarkedPath.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame,AnimationStep} from '../../../core/scene/Animation.js';
import {RiceBehaviorProgram} from './MapBehavior.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {readSceneTriggers,enteredTriggers} from '../../../core/scene/SceneTriggers.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {planStraightScriptPath,nextScriptPathCell,scriptFootprintAllowed,type ScriptPath} from '../../../core/scene/CinematicPath.js';
import {planClearLeadPath,nextLeadStep,type LeadPath} from '../../../core/scene/ErrandLeadPath.js';
import type {WalkCell} from './HouseExitPath.js';
import {cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';

export interface RiceBehaviorStatus {
  tick:number;pc:number;delayWord:number;animation:number;positionOffset:number;direction:number;
  lead:{x:number;y:number};last:string;cycles:number;path?:ScriptPath;
  markedSearches?:number;backtracks?:number;shortcuts?:number;failedPaths?:number;
}
/** Continue the result of a successful isolated 238/502 recruitment.
 * This is a deterministic Web projection of the original MAPW command
 * scheduler, not an implementation of all world actors or a DOS clock.
 * The only path implementation remains the verified straight subset.
 */
export class RiceBehaviorRehearsal{
  private readonly draft:SceneScriptSnapshot;
  private readonly grid:TileGrid;
  private readonly flags:ScriptState;
  private cursor:AnimationCursor;
  private data:RiceBehaviorStatus;
  private restart=false;
  private exploration=false;
  private campaignMode=false;
  private clearPath?:LeadPath;
  private noPathSlot=false;
  private leadCursor?:AnimationCursor;
  private occupancyCache?:TileGrid;
  private readonly reviewedRoad:boolean;
  constructor(snapshot:SceneScriptSnapshot,state:ScriptState,private readonly program:RiceBehaviorProgram,
    grid:TileGrid,private readonly animations:AnimationCatalog,private readonly validateFrame:(f:AnimationFrame)=>void,postVictory=false,private readonly markedSearch=false,private readonly labRoute=false){
    const f=snapshot.recruitedFollower,lead=snapshot.previewPlayerTile,cam=snapshot.cinematicCamera;
    const actor=snapshot.explicitFrames?.find(e=>e.target===0)?.cursor;
    const entry=snapshot.world.entry(snapshot.entryId);
    const lab=labRoute&&state.battle?.source===POST_BATTLE_TWO_SOURCE&&[202,223,201,476,478,480,484,493,495,485,481,479,477,222].includes(snapshot.entryId)&&
      state.flags.includes(524)&&state.flags.includes(510)&&state.recordIds.includes(68)&&
      (state.recordIds.includes(64)||state.recordIds.includes(67)||state.flags.includes(516));
    this.reviewedRoad=state.battle?.source===POST_BATTLE_TWO_SOURCE&&
      ['202/1,202/2,202/2@517,222/4','202/1,202/2,202/2@517,222/4,300/15','202/1,202/2,202/2@517,222/4,300/15,300/16','202/1,202/2,202/2@517,222/4,300/15,300/16,300/17','202/1,202/2,202/2@517,222/4,300/15,300/16,300/17,306/18'].includes(state.battle.completed.join(','))&&state.flags.includes(521)&&state.recordIds.includes(63)&&
      ((snapshot.entryId===222&&entry.headerOffset===67828)||([300,308,328,333].includes(snapshot.entryId)&&entry.headerOffset===115382||[306,318,317,313,316].includes(snapshot.entryId)&&entry.headerOffset===117892&&['300/17','306/18'].includes(state.battle.completed.at(-1)??'')||[307,341].includes(snapshot.entryId)&&entry.headerOffset===119428&&state.flags.includes(703)));
    if(labRoute&&!lab)throw new Error('Laboratory follower scope mismatch');
    const afterBase=postVictory&&markedSearch&&snapshot.preludePhase==='campaign'&&
      ([511,481,479,477,202].includes(snapshot.entryId)||
       state.battle?.source===POST_BATTLE_TWO_SOURCE&&[222,223].includes(snapshot.entryId)||lab||this.reviewedRoad)&&state.flags.includes(504)&&!state.flags.includes(525)&&(state.recordIds.includes(63)||state.battle?.source===POST_BATTLE_TWO_SOURCE&&state.flags.includes(510)&&state.flags.includes(524)&&state.recordIds.includes(64)&&state.recordIds.includes(68)||lab);
    if((snapshot.entryId!==216&&!((snapshot.entryId===202&&snapshot.preludePhase==='return-recruitment'||postVictory&&[202,498,262,208,201].includes(snapshot.entryId)&&snapshot.preludePhase==='campaign'||afterBase)))||!f||!lead||!cam||!actor||f.entityId!==435||f.slot!==0||f.sourceIndex!==26||
      f.behavior!==381||entry.entities.records[0].field00!==435||entry.entities.records[0].field08!==17||
      snapshot.world.entry(202).entities.records[26].field08!==3||entry.entities.prefixValues[0]!==f.positionOffset||
      !state.flags.includes(311)||(!postVictory&&!state.flags.includes(315))||
      (postVictory&&(state.flags.includes(315)||(!state.flags.includes(525)&&!afterBase)||!(state.battle?.source==='continuous-campaign-v30'||afterBase&&state.battle?.source===POST_BATTLE_TWO_SOURCE&&state.flags.includes(506)&&!state.flags.includes(507))||
        state.battle.completed[0]!=='202/1'||snapshot.cinematicPaths?.length))||(!state.recordIds.includes(62)&&!afterBase)||state.recordIds.includes(71))
      throw new Error('Follower continuation requires the completed original recruitment rehearsal');
    if(markedSearch&&!postVictory)throw new Error('Marked search is currently scoped to committed exploration');
    this.draft={...structuredClone({...snapshot,world:undefined}),world:snapshot.world.fork()};
    this.grid={...grid,cells:grid.cells.slice()};this.flags=cloneScriptState(state);
    this.cursor=structuredClone(actor);
    this.data={tick:0,pc:0,delayWord:f.delayWord,animation:f.animation,positionOffset:f.positionOffset,
      direction:actor.direction,lead:{...lead},last:'Original MAPW 381 · ready',cycles:0};
    if(postVictory){
      const initial:AnimationFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,
        footprintWidth:3,footprintHeight:1,tileOffsetX:0,tileOffsetY:0};
      this.leadCursor=this.animations.begin(23,snapshot.playerDirection??6,initial,true).cursor;
      this.validateFrame(this.leadCursor.frame);this.exploration=true;this.campaignMode=true;
    }
  }
  get state(){return cloneScriptState(this.flags);}
  get status():RiceBehaviorStatus{return structuredClone(this.data);}
  get sceneSnapshot():SceneScriptSnapshot{
    const d=this.draft,entry=d.world.entry(d.entryId),world=d.world.fork();
    const r=world.editHeader(entry.headerOffset).records[0],f=this.cursor.frame;
    Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field06:(f.footprintWidth<<8)|f.footprintHeight,
      field10:this.data.direction,field11:this.data.delayWord&255,field16:this.data.animation});
    world.editHeader(entry.headerOffset).prefixValues[0]=this.data.positionOffset;
    const frames=(d.explicitFrames??[]).filter(e=>e.target!==0&&e.target!=='player');
    if(this.exploration&&this.leadCursor)frames.push({target:'player',cursor:structuredClone(this.leadCursor)});
    return {...structuredClone({...d,world:undefined}),world,previewPlayerTile:{...this.data.lead},playerAnimation:this.leadCursor?.id??23,playerDirection:this.leadCursor?.direction??d.playerDirection,
      explicitFrames:[...structuredClone(frames),{target:0,cursor:structuredClone(this.cursor)}],
      recruitedFollower:{...structuredClone(d.recruitedFollower!),positionOffset:this.data.positionOffset,
        animation:this.data.animation,delayWord:this.data.delayWord},
      ...(this.exploration?{preludePhase:this.campaignMode?'campaign' as const:'battle-walk' as const}:{}),
      sounds:[],audioCues:[],captions:[],cinematicPaths:this.data.path?[{target:0,path:structuredClone(this.data.path)}]:[]};
  }
  private offset(x:number,y:number){return this.grid.dataOffset+4*(y*this.grid.width+x);}
  // All callers treat the returned grid as read-only. The draft world
  // changes only at inheritWalkWorld; the first five party slots are
  // excluded by markInitialOccupancy, so actor0 motion cannot stale it.
  private occupancy(){return this.occupancyCache??=markInitialOccupancy(this.grid,this.draft.world.entry(this.draft.entryId));}
  /** Lead motion is an explicit Web test input, one adjacent horizontal
   * cell only, no teleport and no ignored script/portal entry. */
  moveLead(dx:-1|1){
    if(dx!==-1&&dx!==1)throw new Error('Only adjacent horizontal test movement is enabled');
    const p=this.data.lead,cam=this.draft.cinematicCamera!,x=p.x+dx;
    if(x<cam.x+3||x>cam.x+35||!probeFootprint(this.occupancy(),x,p.y,3,1).allowed)
      throw new Error('Lead movement outside the tested clear viewport');
    // This experiment intentionally keeps the lead in the already visited
    // recruitment neighborhood. Crossing into another event is not yet allowed.
    if(x<100||x>110)throw new Error('Lead movement outside the isolated rehearsal range');
    const entry=this.draft.world.entry(this.draft.entryId);
    if(enteredTriggers(readSceneTriggers(this.draft.world.catalog,entry,this.grid),p,{x,y:p.y}).length)
      throw new Error('Lead would enter another original region; cross-event dispatch is not enabled here');
    this.data.lead={x,y:p.y};
  }
  /** Explicit controlled exploration, enabled only at the actual
   * joined scene202 and a completed original behavior cycle. */
  beginBattleWalk(){
    if(this.exploration||this.draft.entryId!==202||this.draft.preludePhase!=='return-recruitment'||
      this.data.cycles!==1||this.data.pc!==0||this.data.path||this.data.lead.x!==102||this.data.lead.y!==20)
      throw new Error('Battle walk requires completed continuous recruitment and first MAPW381 cycle');
    const f=this.draft.explicitFrames?.find(e=>e.target==='player')?.cursor.frame;
    if(!f)throw new Error('Missing actual lead animation');
    this.leadCursor=this.animations.begin(23,this.draft.playerDirection??6,f,true).cursor;
    this.validateFrame(this.leadCursor.frame);this.exploration=true;
  }
  exploreCell(n:WalkCell){
    if(!this.exploration||!this.leadCursor||Math.abs(n.x-this.data.lead.x)+Math.abs(n.y-this.data.lead.y)!==1)
      throw new Error('Invalid adjacent party walk');
    const p=this.data.lead,dir=n.x>p.x?6:n.x<p.x?4:n.y>p.y?2:0;
    if(dir!==n.direction)throw new Error('Party direction mismatch');
    const step=this.leadCursor.id===1&&dir===this.leadCursor.direction?this.animations.step(this.leadCursor):
      this.animations.begin(1,dir,this.leadCursor.frame,true),f=step.cursor.frame;
    if(f.tileOffsetX||f.tileOffsetY||!probeFootprint(this.occupancy(),n.x,n.y,f.footprintWidth,f.footprintHeight).allowed)
      throw new Error('Party lead path blocked');
    this.validateFrame(f);this.leadCursor=step.cursor;this.data.lead={x:n.x,y:n.y};
    const c=this.draft.cinematicCamera!;
    c.x=c.targetX=Math.max(0,Math.min(this.grid.width-40,n.x-20));
    c.y+=Math.sign(c.targetY-c.y);c.frame++;
  }
  /** Apply only the successfully executed region script's world and
   * camera target, keeping the follower runtime cursor and actor. */
  inheritWalkWorld(snapshot:SceneScriptSnapshot){
    if(!this.exploration||snapshot.entryId!==202||snapshot.transitionCount||
      snapshot.world.entry(202).entities.records[0].field00!==435||
      snapshot.world.entry(202).entities.prefixValues[0]!==this.data.positionOffset)
      throw new Error('Region script altered active follower unexpectedly');
    this.draft.world=snapshot.world.fork();this.occupancyCache=undefined;
    if(snapshot.cinematicCamera)this.draft.cinematicCamera!.targetY=snapshot.cinematicCamera.targetY;
  }
  private image(action:number,direction:number,cursor:AnimationCursor,restart:boolean):AnimationStep{
    const step=restart||cursor.id!==action||cursor.direction!==direction?
      this.animations.begin(action,direction,cursor.frame):this.animations.step(cursor);
    if(![435,674,678].includes(step.cursor.frame.spriteId)||step.cursor.frame.tileOffsetX||step.cursor.frame.tileOffsetY)
      throw new Error('Unverified behavior animation resource or anchor change');
    if(step.sounds.length||step.cursor.flags)throw new Error('Behavior animation has unhandled audio or runtime flags');
    this.validateFrame(step.cursor.frame);return step;
  }
  /** @1CEA2 checks AH, decrements if nonzero. Otherwise AH=AL,
   * then @1CFB5 consumes precisely one MAPW instruction. An action
   * write resets the image cursor but does not immediately draw.
   * @1D847 keeps its PC while a path slot exists; the final FF path
   * terminator releases the slot on a subsequent eligible update. */
  advance():RiceBehaviorStatus{this.advanceOne();return this.status;}
  /** Identical cycle/tick boundary to repeated advance(). Only passive
   * AH countdown ticks are coalesced; instruction, collision, image
   * validation, path, and RNG semantics are not bypassed. */
  advanceToCycle(target:number,maxTicks:number):RiceBehaviorStatus{
    if(!Number.isSafeInteger(target)||target<0||!Number.isSafeInteger(maxTicks)||maxTicks<0||maxTicks>65536)
      throw new Error('Invalid follower cycle budget');
    const limit=this.exploration?65536:4096;
    let used=0;
    while(used<maxTicks&&this.data.cycles<target){
      const passive=Math.min(this.data.delayWord>>>8,maxTicks-used,limit-this.data.tick);
      if(passive>0){
        this.data={...this.data,tick:this.data.tick+passive,delayWord:this.data.delayWord-passive*256,last:'Animation countdown'};
        used+=passive;
      }else{this.advanceOne();used++;}
    }
    return this.status;
  }
  private advanceOne():void{
    if(this.data.tick>=(this.exploration?65536:4096))throw new Error('Behavior rehearsal tick budget exceeded');
    const d=structuredClone(this.data);let cursor=structuredClone(this.cursor),restart=this.restart,clearPath=this.clearPath?structuredClone(this.clearPath):undefined,noPathSlot=this.noPathSlot;
    d.tick++;
    if(d.delayWord>>>8){d.delayWord-=256;d.last='Animation countdown';this.data=d;return;}
    const period=d.delayWord&255;d.delayWord=period|(period<<8);
    const c=this.program.instruction(d.pc);d.pc=c.next;
    if(c.opcode===0){d.cycles++;d.last='00 · restart original behavior';}
    else if(c.opcode===11){
      if(c.field===16){d.animation=c.value;restart=true;d.last='0B · animation '+c.value+' (cursor reset)';}
      else{d.delayWord=c.value;d.last='0B · delay '+c.value;}
    }else if(c.opcode===2){
      cursor=this.image(d.animation,c.direction,cursor,restart).cursor;restart=false;d.direction=c.direction;
      const f=cursor.frame;
      if(!scriptFootprintAllowed(this.occupancy(),d.positionOffset,f.footprintWidth,f.footprintHeight))throw new Error('Behavior direction footprint blocked');
      d.last='02 · direction '+c.direction;
    }else if(c.opcode===19){
      if(d.path||noPathSlot)throw new Error('Original path request already active');
      let x=d.lead.x+c.displacement/4;
      // @1D71D: unsigned greater-than leaves the original lead
      // address unchanged (negative remainders also compare above).
      // Equality can cross rows; this unverified branch stays rejected.
      if(this.campaignMode&&(x<0||x>this.grid.width))x=d.lead.x;
      if(x<0||x>=this.grid.width&&!((this.labRoute||this.reviewedRoad)&&x===this.grid.width&&d.lead.y+1<this.grid.height))throw new Error('Behavior relative target crosses original row boundary');
      const target=this.offset(x,d.lead.y),f=cursor.frame;
      if(this.exploration){
        const grid=this.occupancy();
        try{clearPath=planClearLeadPath(grid,d.positionOffset,target,f.footprintWidth,f.footprintHeight);}
        catch(e){
          if(!this.markedSearch)throw e;
          const result=planOriginalMarkedPath(grid,d.positionOffset,target,f.footprintWidth,f.footprintHeight);
          d.markedSearches=(d.markedSearches??0)+1;d.backtracks=(d.backtracks??0)+result.backtracks;d.shortcuts=(d.shortcuts??0)+result.shortcuts;
          clearPath=result.path;
          if(!clearPath){d.failedPaths=(d.failedPaths??0)+1;noPathSlot=true;}
        }
        if(clearPath)d.path={start:clearPath.start,target:clearPath.target,cells:clearPath.steps.map(s=>s.offset),index:0,direction:clearPath.steps[0]?.direction??d.direction as 0|2|4|6};
      }else d.path=planStraightScriptPath(this.occupancy(),d.positionOffset,target,f.footprintWidth,f.footprintHeight);
      d.last='13 · lead-relative target '+target;
    }else{
      if(!d.path){
        if(!this.markedSearch||!noPathSlot)throw new Error('No initialized original behavior path');
        noPathSlot=false;
        // @1E432 frees the path slot, @1D10F returns immediately
        // for AH=0, and @1D847 advances when no path remains.
        d.last='1C · no original path slot (search failed)';
      }else if(d.path.index===d.path.cells.length){d.path=undefined;clearPath=undefined;d.last='1C · original path terminator releases slot';}
      else{
        const next=nextScriptPathCell(d.path,d.positionOffset),clear=clearPath&&nextLeadStep(clearPath,d.positionOffset),direction=clear?.direction??d.path.direction,cam=this.draft.cinematicCamera!;
        if(clearPath&&(!clear||clear.offset!==next.offset))throw new Error('Clear path cursor mismatch');
        const xy=offsetToTile(this.grid,next.offset),screenX=(xy.x-cam.x)*8;
        if((screenX<=-80||screenX>400)&&!this.labRoute&&!this.reviewedRoad)throw new Error('Offscreen multi-step behavior not migrated');
        const f=cursor.frame,grid=this.occupancy();
        if(!(clear?.cells??[next.offset]).every(p=>scriptFootprintAllowed(grid,p,f.footprintWidth,f.footprintHeight)))throw new Error('Behavior path became blocked');
        cursor=this.image(d.animation,direction,cursor,restart).cursor;restart=false;
        const pose=cursor.frame;
        if(!scriptFootprintAllowed(grid,next.offset,pose.footprintWidth,pose.footprintHeight))throw new Error('Behavior new image footprint blocked');
        d.direction=direction;d.positionOffset=next.offset;d.path=next.path;d.pc=c.offset;if(clearPath)clearPath.index++;
        d.last='1C · step '+d.path.index+'/'+d.path.cells.length;
      }
    }
    this.cursor=cursor;this.restart=restart;this.clearPath=clearPath;this.noPathSlot=noPathSlot;this.data=d;
  }
}
