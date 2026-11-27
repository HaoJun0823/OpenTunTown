import type {SceneCatalog} from '../scene/SceneCatalog.js';
import {SceneWorld} from '../scene/SceneWorld.js';
import {cloneScriptState,type ScriptState} from '../script/ScriptVM.js';
export interface CheckpointPosition{x:number;y:number;direction:number;animation?:number}
export interface WebCheckpoint{
  format:'OpenTunTown-checkpoint';version:1|2;source:string;sceneId:number;
  player:CheckpointPosition;state:ScriptState;edits:ReturnType<SceneWorld['exportEdits']>;
}
export function fingerprint(bytes:Uint8Array):string{
  // Compatibility fingerprint, not cryptographic authentication.
  let h=2166136261;for(const n of bytes)h=Math.imul(h^n,16777619);
  return `${bytes.length.toString(16)}-${(h>>>0).toString(16).padStart(8,'0')}`;
}
function checkedPosition(p:CheckpointPosition):CheckpointPosition{
  if(!p||!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||p.x<0||p.y<0||
    ![0,2,4,6].includes(p.direction)||
    (p.animation!==undefined&&(!Number.isSafeInteger(p.animation)||p.animation<0||p.animation>65535)))
    throw new Error('Invalid checkpoint player position');
  return {x:p.x,y:p.y,direction:p.direction,animation:p.animation};
}
export function makeCheckpoint(source:string,world:SceneWorld,sceneId:number,player:CheckpointPosition,state:ScriptState):WebCheckpoint{
  if(['continuous-recruitment-v29','continuous-campaign-v30','continuous-campaign-v49'].includes(state.battle?.source??''))throw new Error('Continuous battle preview is not a persistent checkpoint');
  if(world.exportHuntMusic().length)throw new Error('Hunt header edits require V4 journal');
  world.entry(sceneId);
  return {format:'OpenTunTown-checkpoint',version:state.battle?2:1,source,sceneId,
    player:checkedPosition(player),state:cloneScriptState(state),edits:world.exportEdits()};
}
export function restoreCheckpoint(text:string,source:string,catalog:SceneCatalog){
  if(text.length>12*1024*1024)throw new Error('Checkpoint is too large');
  const c=JSON.parse(text) as WebCheckpoint;
  if(!c||c.format!=='OpenTunTown-checkpoint'||![1,2].includes(c.version))throw new Error('Unsupported Web checkpoint');
  if((c.version===2)!==!!c.state?.battle)throw new Error('Checkpoint battle progress/version mismatch');
  if(c.source!==source)throw new Error('Checkpoint resource fingerprint mismatch; load the same original files / MA save baseline');
  if(!Number.isSafeInteger(c.sceneId))throw new Error('Invalid checkpoint scene ID');
  const world=SceneWorld.fromEdits(catalog,c.edits),state=cloneScriptState(c.state),player=checkedPosition(c.player);
  if(['continuous-recruitment-v29','continuous-campaign-v30','continuous-campaign-v49'].includes(state.battle?.source??''))throw new Error('Continuous battle preview is not a persistent checkpoint');
  world.entry(c.sceneId);
  return {world,state,sceneId:c.sceneId,player};
}
