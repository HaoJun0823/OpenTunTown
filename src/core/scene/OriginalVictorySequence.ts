import type {OriginalBattleVisualFrame} from '../battle/OriginalBattleView.js';
import type {BattleMapSweepSummary,MapwWorldState} from './MapwWorldRuntime.js';
import type {OriginalGameResources} from './OriginalGame.js';
import type {FieldDepthMode} from './OriginalFieldDepth.js';
import {originalAudioCue,type OriginalAudioCue} from './OriginalAudio.js';
import {renderOriginalBattleFrame,renderOriginalGameFrame} from './OriginalGameFrame.js';

export interface VictorySequenceFrame{
  phase:'return'|'restore';index:number;count:number;rgba:Uint8ClampedArray;
}
/** The native order is return -> restore -> twenty callbacks. This
 * assembles only the two already-owned projections, not a new state
 * owner. Validate and render every frame before exposing playback. */
export function assembleVictorySequence<T,U>(returning:readonly T[],restored:readonly U[],
  drawReturn:(frame:T)=>Uint8ClampedArray,drawRestored:(frame:U)=>Uint8ClampedArray):VictorySequenceFrame[]{
  if(!returning.length||restored.length!==20)throw Error('Original victory sequence requires return and twenty restore stages');
  const result:VictorySequenceFrame[]=[];
  const append=<V>(phase:VictorySequenceFrame['phase'],frames:readonly V[],draw:(frame:V)=>Uint8ClampedArray)=>{
    for(const [index,frame] of frames.entries()){
      const rgba=draw(frame);
      if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==320*200*4)throw Error('Invalid original victory sequence frame');
      result.push({phase,index,count:frames.length,rgba:rgba.slice()});
    }
  };
  append('return',returning,drawReturn);append('restore',restored,drawRestored);
  return result;
}
/** Frame snapshots are read-only. The original restore wait's map
 * is the base for the follow-camera GF view; each map view consumes
 * exactly its own post-callback draft. No clocks, audio or flags
 * are published to the real game when this sequence is painted. */
export function renderOriginalVictorySequence(resources:OriginalGameResources,source:MapwWorldState,
  returning:readonly OriginalBattleVisualFrame[],restored:readonly {state:MapwWorldState;summary:BattleMapSweepSummary}[],
  markers:'native'|'subtle'='native',depth:FieldDepthMode='legacy'){
  let rng=source.randomCursor;
  for(const [i,q] of restored.entries()){
    if(q.summary.tick!==i+1||q.state.entryId!==source.entryId||q.summary.rngBefore!==rng||q.summary.rngAfter!==q.state.randomCursor)
      throw Error('Original victory sequence restore stage ownership mismatch');
    rng=q.summary.rngAfter;
  }
  return assembleVictorySequence(returning,restored,view=>{
    const f=renderOriginalBattleFrame(resources,source,view,[]);
    if(f.partial.length)throw Error(f.partial.join('; '));return f.rgba;
  },({state})=>{
    const f=renderOriginalGameFrame(resources,state,undefined,[],true,undefined,undefined,markers,depth);
    if(f.mode!=='map'||f.fieldRasterPartial?.length||f.rejectedFrames?.length)throw Error('Post-restore map preview has unsupported raster');
    return f.rgba;
  });
}

/** Host presentation receipt for the twenty *committed* callbacks.
 * Unlike a read-only preview, sounds are owned by the exact source
 * journal; raster failure must not expose a partially rendered plan. */
export interface PostRestorePlaybackFrame{rgba:Uint8ClampedArray;cues:OriginalAudioCue[];phase?:VictorySequenceFrame['phase'];index?:number;count?:number;}
/** A validated return receipt has one preparation frame, one frame per
 * executed sweep, and a final coordinate-only frame. Audio is attached
 * to the actual sweep, not to preparation, timeout or final write. The
 * caller must prove that requests match the committed journal prefix. */
export function assembleCommittedVictoryPlayback<T>(returning:readonly T[],sweeps:number,
  requests:readonly {sweep:number;event:Extract<import('./MapwWorldRuntime.js').MapwWorldEvent,{kind:'sound'}>}[],
  restored:readonly PostRestorePlaybackFrame[],draw:(frame:T)=>Uint8ClampedArray,captureAudio:boolean):PostRestorePlaybackFrame[]{
  if(!Number.isInteger(sweeps)||sweeps<1||sweeps>501||returning.length!==sweeps+2||restored.length!==20)
    throw Error('Original committed return frame count mismatch');
  const cues:OriginalAudioCue[][]=returning.map(()=>[]);let previous=0;
  for(const {sweep,event} of requests){
    if(!Number.isInteger(sweep)||sweep<1||sweep>sweeps||sweep<previous||event.kind!=='sound')
      throw Error('Original committed return audio sweep mismatch');
    previous=sweep;
    const cue=originalAudioCue(event);if(!cue)throw Error('Original committed return audio request mismatch');
    if(captureAudio)cues[sweep].push(cue);
  }
  return [...returning.map((frame,index)=>{
    const rgba=draw(frame);if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==320*200*4)
      throw Error('Invalid original committed return raster');
    return {phase:'return' as const,index,count:returning.length,rgba:rgba.slice(),cues:structuredClone(cues[index])};
  }),...restored.map((frame,index)=>{
    if(!(frame.rgba instanceof Uint8ClampedArray)||frame.rgba.length!==320*200*4)throw Error('Invalid original committed restore raster');
    return {...frame,phase:'restore' as const,index,count:restored.length,rgba:frame.rgba.slice(),cues:structuredClone(frame.cues)};
  })];
}
export function assemblePostRestorePlayback(frames:readonly {state:MapwWorldState;summary:BattleMapSweepSummary}[],
  draw:(state:MapwWorldState)=>Uint8ClampedArray,captureAudio:boolean):PostRestorePlaybackFrame[]{
  if(frames.length!==20)throw Error('Original post-restore playback needs twenty committed stages');
  return frames.map(({state,summary},i)=>{
    if(summary.tick!==i+1)throw Error('Original post-restore playback tick mismatch');
    const rgba=draw(state);
    if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==320*200*4)throw Error('Invalid original post-restore playback raster');
    const cues=captureAudio?summary.events.flatMap(e=>e.kind==='sound'?originalAudioCue(e)??[]:[]):[];
    return {rgba:rgba.slice(),cues:structuredClone(cues)};
  });
}
/** Skip never bursts unshown plays. Preserve pending releases in order
 * so a skipped F8 can still stop a sample that is already playing. */
export function skippedPostRestoreReleases(frames:readonly PostRestorePlaybackFrame[],delivered:number):OriginalAudioCue[]{
  return frames.slice(delivered+1).flatMap(f=>f.cues.filter(c=>c.kind==='sample-release'));
}
