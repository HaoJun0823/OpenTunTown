import {describe,it,expect} from 'vitest';
import {createResultPlayback,advanceResultPlayback,skipResultPlayback,creativeResultGlyphs,enteredGrowthPage,type ResultPlaybackState} from '../src/core/graphics/OriginalResultPlayback.js';
const advance=(s:ResultPlaybackState,n:number)=>{
 const events:string[]=[];
 for(let i=0;i<n;i++){const q=advanceResultPlayback(s);s=q.state;events.push(...q.events);}
 return {state:s,events};
};
describe('Bounded original result preview playback',()=>{
 it('retains the original reward hold, individual CP increments and final hold',()=>{
  const s=createResultPlayback(557,10,1);
  const a=advance(s,33);expect(a.state.phase).toBe('reward-hold');expect(a.state.remaining).toBe(1);
  const b=advance(a.state,1);expect(b.events).toEqual(['creative-start']);expect(b.state.counted).toBe(0);
  const c=advance(b.state,9);expect(c.state.phase).toBe('creative-count');expect(c.state.counted).toBe(9);
  const d=advance(c.state,1);expect(d.events).toEqual(['creative-stop']);expect(d.state.counted).toBe(10);
  expect(d.state.phase).toBe('reward-rest');expect(d.state.remaining).toBe(50);
  expect(advance(d.state,50).state.phase).toBe('done');expect(s).toEqual(createResultPlayback(557,10,1));
 });
 it('does not start a sample for zero CP and waits on each growth page',()=>{
  const s=createResultPlayback(0,0,3),a=advance(s,84);
  expect(a.events).toEqual([]);expect(a.state.phase).toBe('growth-hold');expect(a.state.page).toBe(1);
  const b=advance(a.state,67);expect(b.state.page).toBe(2);expect(b.events).toEqual([]);
  expect(advance(b.state,67).state.phase).toBe('done');
 });
 it('skip before, during and after count is idempotent and never repeats a release',()=>{
  const s=createResultPlayback(10,3,2),a=advance(s,35).state;
  const before=skipResultPlayback(s);expect(before.events).toEqual([]);expect(before.state.counted).toBe(3);
  const q=skipResultPlayback(a);expect(q.events).toEqual(['creative-stop']);expect(q.state.counted).toBe(3);
  expect(skipResultPlayback(q.state).events).toEqual([]);expect(advanceResultPlayback(q.state,8).state).toEqual(q.state);
  const after=advance(a,2).state;expect(skipResultPlayback(after).events).toEqual([]);
 });
 it('batching steps has the same transitions as individual ticks',()=>{
  let a=createResultPlayback(100,5,2),b={...a};
  for(let i=0;i<30;i++){const q=advanceResultPlayback(a,8),r=advance(b,8);expect(q.state).toEqual(r.state);expect(q.events).toEqual(r.events);a=q.state;b=r.state;}
 });
 it('projects changed odd/even CP art and right-aligned original digits',()=>{
  const s=createResultPlayback(557,10,1),pos={x:274,y:0};
  expect(creativeResultGlyphs(s,pos)).toEqual([]);
  expect(creativeResultGlyphs({...s,counted:1},pos)).toEqual([{frameIndex:327,x:274,y:0},{frameIndex:311,x:296,y:9},{frameIndex:311,x:300,y:9},{frameIndex:314,x:304,y:9}]);
  expect(creativeResultGlyphs({...s,counted:2},pos)[0].frameIndex).toBe(328);
  expect(creativeResultGlyphs(skipResultPlayback(s).state,pos).at(-1)?.frameIndex).toBe(313);
 });
 it('requests growth music only on entry to each growth page',()=>{
  let s=createResultPlayback(0,0,3);const pages:number[]=[];
  while(s.phase!=='done'){
   const next=advanceResultPlayback(s).state;
   if(enteredGrowthPage(s,next))pages.push(next.page);
   s=next;
  }
  expect(pages).toEqual([1,2]);
  expect(enteredGrowthPage(s,s)).toBe(false);
  const initial=createResultPlayback(0,10,1);
  expect(enteredGrowthPage(initial,skipResultPlayback(initial).state)).toBe(false);
 });
 it('guards bounds and invalid step counts',()=>{
  for(const args of [[-1,1,1],[0,10000,1],[9999999,1,1],[1,1,65],[1,1,0],[1,1.2,1],[NaN,1,1]])expect(()=>createResultPlayback(args[0],args[1],args[2])).toThrow();
  const s=createResultPlayback(0,1,1);
  for(const n of [0,9,-1,NaN,1.5])expect(()=>advanceResultPlayback(s,n)).toThrow();
  expect(()=>creativeResultGlyphs({...s,counted:1},{x:310,y:0})).toThrow();
 });
});
