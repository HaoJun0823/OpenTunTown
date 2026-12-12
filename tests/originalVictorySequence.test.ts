import {describe,it,expect} from 'vitest';
import {assembleVictorySequence,assemblePostRestorePlayback,assembleCommittedVictoryPlayback,skippedPostRestoreReleases} from '../src/core/scene/OriginalVictorySequence.js';
const pixels=(value:number)=>new Uint8ClampedArray(320*200*4).fill(value);
const stages=Array.from({length:20},(_,i)=>i+1);
describe('Original two-phase victory preview',()=>{
  it('orders all return frames before the twenty restored frames with independent indices',()=>{
    const q=assembleVictorySequence([101,102,103],stages,pixels,pixels);
    expect(q.length).toBe(23);expect(q.map(f=>f.phase)).toEqual(['return','return','return',...stages.map(()=> 'restore')]);
    expect(q[2].index).toBe(2);expect(q[2].count).toBe(3);expect(q[3].index).toBe(0);expect(q[22].index).toBe(19);expect(q[22].count).toBe(20);
    expect(q.map(f=>f.rgba[0])).toEqual([101,102,103,...stages]);
  });
  it('copies frame pixels even if a renderer reuses its buffer',()=>{
    const buffer=pixels(0),draw=(v:number)=>{buffer.fill(v);return buffer;};
    const q=assembleVictorySequence([77],stages,draw,draw);buffer.fill(255);
    expect(q[0].rgba[0]).toBe(77);expect(q[1].rgba[0]).toBe(1);expect(q[20].rgba[0]).toBe(20);
  });
  it('rejects missing or partial stages before publishing a sequence',()=>{
    let draws=0;const draw=(v:number)=>{draws++;return pixels(v);};
    expect(()=>assembleVictorySequence([],stages,draw,draw)).toThrow();
    expect(()=>assembleVictorySequence([1],stages.slice(0,19),draw,draw)).toThrow();expect(draws).toBe(0);
    expect(()=>assembleVictorySequence([1],stages,draw,v=>v===20?new Uint8ClampedArray(4):draw(v))).toThrow('Invalid original victory sequence frame');
    expect(()=>assembleVictorySequence([1],stages,draw,v=>{if(v===20)throw Error('late raster rejection');return draw(v);})).toThrow('late raster rejection');
  });
});

import type {MapwWorldState,BattleMapSweepSummary,MapwWorldEvent} from '../src/core/scene/MapwWorldRuntime.js';
function restoreStages(){return stages.map(tick=>({state:{entryId:tick} as MapwWorldState,summary:{tick,events:(tick===2?[{kind:'sound',slot:6,sound:{kind:'play',id:140,parameter:1}}]:tick===7?[{kind:'sound',slot:6,sound:{kind:'play',id:138,parameter:1}},{kind:'sound',slot:6,sound:{kind:'stop',id:140}}]:[]) as MapwWorldEvent[]} as BattleMapSweepSummary}));}
describe('Committed post-restore presentation receipt',()=>{
 it('assigns only committed GF cues to their actual tick, with independent pixels and no audio in uncaptured plans',()=>{
   const input=restoreStages(),buffer=pixels(0),draw=(state:MapwWorldState)=>{buffer.fill(state.entryId);return buffer;};
   const q=assemblePostRestorePlayback(input,draw,true);buffer.fill(255);input[1].summary.events.length=0;
   expect(q.length).toBe(20);expect(q.map(f=>f.rgba[0])).toEqual(stages);
   expect(q[1].cues).toEqual([{kind:'sample-play',id:140,loops:1}]);expect(q[6].cues).toEqual([{kind:'sample-play',id:138,loops:1},{kind:'sample-release',id:140}]);
   expect(q.flatMap(f=>f.cues).length).toBe(3);expect(assemblePostRestorePlayback(restoreStages(),draw,false).flatMap(f=>f.cues)).toEqual([]);
 });
 it('skips only unshown play requests but preserves pending releases in order',()=>{
   const q=assemblePostRestorePlayback(restoreStages(),s=>pixels(s.entryId),true);
   expect(skippedPostRestoreReleases(q,-1)).toEqual([{kind:'sample-release',id:140}]);
   expect(skippedPostRestoreReleases(q,1)).toEqual([{kind:'sample-release',id:140}]);
   expect(skippedPostRestoreReleases(q,6)).toEqual([]);expect(skippedPostRestoreReleases(q,19)).toEqual([]);
 });
 it('rejects incomplete, misordered and late raster failures before returning a playback plan',()=>{
   const q=restoreStages();expect(()=>assemblePostRestorePlayback(q.slice(1),s=>pixels(s.entryId),true)).toThrow('twenty');
   expect(()=>assemblePostRestorePlayback(q,s=>s.entryId===20?new Uint8ClampedArray(4):pixels(s.entryId),true)).toThrow('raster');
   q[19].summary.tick=19;expect(()=>assemblePostRestorePlayback(q,s=>pixels(s.entryId),true)).toThrow('tick mismatch');
 });
});


describe('Committed two-phase return presentation',()=>{
 const requests=[{sweep:2,event:{kind:'sound' as const,slot:5,sound:{kind:'play' as const,id:140,parameter:1}}},
   {sweep:7,event:{kind:'sound' as const,slot:5,sound:{kind:'play' as const,id:138,parameter:1}}},
   {sweep:7,event:{kind:'sound' as const,slot:6,sound:{kind:'stop' as const,id:140}}}];
 const returning=Array.from({length:83},(_,i)=>i),restored=()=>assemblePostRestorePlayback(restoreStages(),s=>pixels(s.entryId),true);
 it('binds each committed request to the executed sweep, excluding preparation and final coordinate writes',()=>{
   const r=restored(),q=assembleCommittedVictoryPlayback(returning,81,requests,r,pixels,true);
   expect(q.length).toBe(103);expect(q[0].cues).toEqual([]);expect(q[2].cues).toEqual([{kind:'sample-play',id:140,loops:1}]);
   expect(q[7].cues).toEqual([{kind:'sample-play',id:138,loops:1},{kind:'sample-release',id:140}]);
   expect(q[82].cues).toEqual([]);expect(q[82].phase).toBe('return');expect(q[83].phase).toBe('restore');expect(q[83].index).toBe(0);expect(q[102].index).toBe(19);
   expect(q[84].cues).toEqual(r[1].cues);r[1].rgba[0]=255;r[1].cues.length=0;expect(q[84].rgba[0]).toBe(2);expect(q[84].cues.length).toBe(1);
   expect(skippedPostRestoreReleases(q,2)).toEqual([{kind:'sample-release',id:140},{kind:'sample-release',id:140}]);
   expect(assembleCommittedVictoryPlayback(returning,81,requests,assemblePostRestorePlayback(restoreStages(),s=>pixels(s.entryId),false),pixels,false).flatMap(f=>f.cues)).toEqual([]);
 });
 it('rejects unexecuted, misordered or malformed sweep bindings and late raster failures',()=>{
   const r=restored();expect(()=>assembleCommittedVictoryPlayback(returning.slice(1),81,requests,r,pixels,true)).toThrow('frame count');
   expect(()=>assembleCommittedVictoryPlayback(returning,81,[{...requests[0],sweep:82}],r,pixels,true)).toThrow('sweep mismatch');
   expect(()=>assembleCommittedVictoryPlayback(returning,81,[requests[2],requests[0]],r,pixels,true)).toThrow('sweep mismatch');
   expect(()=>assembleCommittedVictoryPlayback(returning,81,requests,r,n=>n===82?new Uint8ClampedArray(4):pixels(n),true)).toThrow('return raster');
 });
});
