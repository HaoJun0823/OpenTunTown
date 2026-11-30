import {describe,it,expect} from 'vitest';
import {openOriginalCommandMenu,advanceOriginalCommandMenu,originalCommandMenuHit,originalCommandMenuGlyphs,originalTargetAt,originalTargetBoxOrigin,type OriginalCommandMenuTables} from '../src/core/battle/OriginalCommandMenu.js';
const t:OriginalCommandMenuTables={frames:[10,20,30,40,50],opening:[[0,24,-24,0,0,16,0,0,-16,0],[0,12,-12,0,0,8,0,0,-8,0],[0,-4,4,0,0,-4,0,0,4,0]],jitter:[0,-1,1,0,0,-1,0,1,1,0]};
const s=openOriginalCommandMenu('P2',148,88);
const a={key:'E0',slot:20,screenX:100,screenY:80,offsetX:-4,offsetY:-10,frameWord:0,width:20,height:30};
describe('Original command menu layout and target bounds',()=>{
 it('clamps anchor to the original margins, rejects invalid coordinates',()=>{
   expect(openOriginalCommandMenu('P0',0,0)).toEqual({owner:'P0',x:24,y:16,frame:0,highlight:-1});
   expect(openOriginalCommandMenu('P4',319,199)).toEqual({owner:'P4',x:268,y:163,frame:0,highlight:-1});
   expect(()=>openOriginalCommandMenu('P0',320,0)).toThrow();
 });
 it('uses the opening table and original loop bounds',()=>{
   const first=originalCommandMenuGlyphs(s,t,80,4);
   expect(first.slice(1).map(g=>[g.x,g.y])).toEqual(Array(5).fill([148,88]));
   let q=s;for(let i=0;i<12;i++){expect(q.frame).toBe(i);q=advanceOriginalCommandMenu(q);}
   expect(q.frame).toBe(6);expect(s.frame).toBe(0);
   expect(originalCommandMenuGlyphs({...s,frame:9},t,80,4).slice(1).map(g=>[g.x,g.y])).toEqual([[148,71],[123,88],[173,89],[148,105],[148,88]]);
 });
 it('suppresses opening clicks and uses ordered inclusive hit boxes',()=>{
   expect(originalCommandMenuHit(s,160,78)).toBe(-1);
   const q={...s,frame:6};
   expect([[160,78],[136,100],[184,100],[160,116]].map(([x,y])=>originalCommandMenuHit(q,x,y))).toEqual([0,1,2,3]);
   expect(originalCommandMenuHit(q,148,88)).toBe(0);
   expect(originalCommandMenuHit(q,0,0)).toBe(-1);
 });
 it('draws the highlighted original pair again after the whole menu',()=>{
   const q={...s,frame:6,highlight:2},g=originalCommandMenuGlyphs(q,t,80,6);
   expect(g[0]).toEqual({frameIndex:80,x:147,y:88,flipX:true});
   expect(g.map(a=>a.frameIndex)).toEqual([80,10,20,31,40,50,31]);expect(g[3]).toEqual(g[6]);
 });
 it('uses the actual frame rectangle, not alpha or display ordering',()=>{
   expect(originalTargetAt([a],96,70)).toBe('E0');expect(originalTargetAt([a],116,100)).toBe('E0');
   expect(originalTargetAt([a],117,100)).toBe(undefined);
   expect(originalTargetAt([a,{...a,key:'E1',slot:8}],100,80)).toBe('E1');
 });
 it('preserves the narrow negative-origin clamp and packed origin flags',()=>{
   expect(originalTargetBoxOrigin({...a,screenX:2,offsetX:-5})).toEqual({x:0,y:70});
   expect(originalTargetBoxOrigin({...a,screenX:152,offsetX:0,screenY:146,offsetY:0,frameWord:0x1800})).toEqual({x:24,y:18});
   expect(originalTargetBoxOrigin({...a,frameWord:0x1800})).toEqual({x:0,y:0});
   expect(originalTargetAt([{...a,screenX:0,offsetX:-22}],0,80)).toBe(undefined);
 });
});
