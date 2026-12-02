import {describe,it,expect} from 'vitest';
import {planHouseWalk} from '../src/compat/campaign/scene/HouseExitPath.js';
import {GhostBehaviorProgram} from '../src/compat/campaign/scene/GhostFollow445.js';
import {readSceneTriggers,containsTile,type TriggerRegion} from '../src/core/scene/SceneTriggers.js';
import type {SceneCatalog,SceneEntry} from '../src/core/scene/SceneCatalog.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid=():TileGrid=>({width:8,height:5,dataOffset:20,cells:new Uint32Array(40)});
const region=(index:number,x:number,top:number,bottom:number):TriggerRegion=>({index,left:x,right:x,top,bottom,word:0,action:{kind:'script',scriptId:index}});
function behavior(){
 const b=new Uint8Array(512+0x8218),v=new DataView(b.buffer);
 v.setUint16(0,0x5a4d,true);v.setUint16(514,8,true);
 v.setUint16(512+8+444*2,0x8206,true);v.setUint16(512+8+445*2,0x8218,true);
 [19,65535,16,28,19,65535,65516,28,0].forEach((n,i)=>v.setUint16(512+0x8206+2*i,n,true));
 return {b,v};
}
describe('Bounded original-region route projection',()=>{
 it('uses adjacent clear cells and rejects undeclared region intersections',()=>{
   const g=grid();g.cells[2*8+3]=0x80000000;
   const route=planHouseWalk(g,[region(1,0,1,3),region(2,2,2,2)],{x:6,y:2},1,[],1,1);
   let p={x:6,y:2};for(const n of route){expect(Math.abs(n.x-p.x)+Math.abs(n.y-p.y)).toBe(1);expect(n.x===3&&n.y===2).toBe(false);expect(n.x===2&&n.y===2).toBe(false);p=n;}
   expect(p.x).toBe(0);
 });
 it('requires explicit permission for an overlapping script at the portal',()=>{
   const g=grid(),regions=[region(1,0,0,4),region(2,0,0,4)];
   expect(()=>planHouseWalk(g,regions,{x:5,y:2},2,[],1,1)).toThrow();
   expect(planHouseWalk(g,regions,{x:5,y:2},2,[1],1,1).length).toBe(5);
 });
 it('rejects blocked starting footprint and unreachable goals',()=>{
   const g=grid();g.cells[2*8+5]=0x80000000;
   expect(()=>planHouseWalk(g,[region(0,0,0,4)],{x:5,y:2},0,[],1,1)).toThrow();
   expect(()=>planHouseWalk(g,[],{x:6,y:2},0,[],1,1)).toThrow();
 });
 it('converts halfword region endpoints inward, without relaxing entity positions',()=>{
   const g=grid(),cat={regionWords:()=>[{startOffset:20+4*10+2,endOffset:20+4*14+2,word:0x08000001}]} as unknown as SceneCatalog;
   const r=readSceneTriggers(cat,{} as SceneEntry,g)[0];
   expect([r.left,r.right,r.top,r.bottom]).toEqual([3,6,1,1]);
 });
 it('preserves reversed native bounds as empty rows instead of normalizing or rejecting them',()=>{
   const g=grid(),at=(x:number,y:number)=>g.dataOffset+4*(y*g.width+x);
   const cat={regionWords:()=>[
     {startOffset:at(5,1),endOffset:at(2,3),word:0x08000001},
     {startOffset:at(1,3),endOffset:at(6,1),word:0x08000002},
     {startOffset:at(1,1),endOffset:at(2,2),word:0x08000003}
   ]} as unknown as SceneCatalog;
   const r=readSceneTriggers(cat,{} as SceneEntry,g);
   expect(r.map(a=>a.index)).toEqual([0,1,2]);
   expect([r[0].left,r[0].right,r[1].top,r[1].bottom]).toEqual([5,2,3,1]);
   for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++){
     expect(containsTile(r[0],x,y)).toBe(false);expect(containsTile(r[1],x,y)).toBe(false);
   }
   expect(containsTile(r[2],2,2)).toBe(true);
 });

});
describe('Original MAPW445 directory and relative loop',()=>{
 it('reads both original signed relative targets and exact path/loop boundaries',()=>{
   const p=new GhostBehaviorProgram(behavior().b);
   expect(p.instructions.map(c=>[c.pc,c.opcode,c.next,c.displacement])).toEqual([[0,19,6,16],[6,28,8,undefined],[8,19,14,-20],[14,28,16,undefined],[16,0,0,undefined]]);
   expect(()=>p.instruction(2)).toThrow();
 });
 it('rejects wrong offset, displacement, or loop terminator',()=>{
   const f=behavior();f.v.setUint16(512+8+444*2,0x8208,true);expect(()=>new GhostBehaviorProgram(f.b)).toThrow();
   const a=behavior();a.v.setUint16(512+0x820a,20,true);expect(()=>new GhostBehaviorProgram(a.b)).toThrow();
   const b=behavior();b.v.setUint16(512+0x8216,1,true);expect(()=>new GhostBehaviorProgram(b.b)).toThrow();
 });
});

describe('Verified entry cell within an existing trigger rectangle',()=>{
 it('routes to the selected cell without crossing another cell of the same trigger',()=>{
   const g=grid(),regions=[region(1,0,0,4)];
   const route=planHouseWalk(g,regions,{x:5,y:3},1,[],1,1,p=>p.x===0&&p.y===1);
   expect(route.length).toBe(7);
   expect(route.at(-1)).toEqual({x:0,y:1,direction:4});
   expect(route.slice(0,-1).every(p=>p.x!==0)).toBe(true);
 });
 it('refuses to enter the wrong cell even if the rectangle has other clear entries',()=>{
   const g=grid();g.cells[8]=0x80000000;
   expect(()=>planHouseWalk(g,[region(1,0,0,4)],{x:5,y:3},1,[],1,1,p=>p.y===1)).toThrow();
 });
});
