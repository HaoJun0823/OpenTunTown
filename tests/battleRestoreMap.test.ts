import {describe,it,expect} from 'vitest';
import {restoreCameraAt,retreatRowTarget,restorePartyOccupancy,projectRestoreEntryCoordinates} from '../src/core/save/BattleRestoreMap.js';
import {SM_BASE,SM_LENGTH} from '../src/core/save/DosSave.js';
import {recomputeRestoredEquipment} from '../src/core/save/RestoreEquipment.js';
import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import type {TileGrid} from '../src/core/graphics/MapGraphics.js';
const grid=(w=234,h=30,base=20):TileGrid=>({width:w,height:h,dataOffset:base,cells:new Uint32Array(w*h)});
const off=(g:TileGrid,x:number,y:number)=>g.dataOffset+4*(g.width*y+x);
const get=(b:Uint8Array,a:number)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(a-SM_BASE,true);
const set=(b:Uint8Array,a:number,n:number)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(a-SM_BASE,n,true);
function sm(g:TileGrid){
 const b=new Uint8Array(SM_LENGTH);set(b,0x6e141,0x24242424);set(b,0x5a73d,1);set(b,0x5ac3a,g.dataOffset);
 set(b,0x5ac6d,g.width);set(b,0x5ac71,g.width*4);set(b,0x5ac75,g.height);
 for(let i=0;i<5;i++)set(b,0x5cef9+4*i,3);
 return b;
}
describe('Original retreat row and camera coordinate projection',()=>{
 it('uses the lead row rather than the ORC anchor row',()=>{
   const g=grid(),r=retreatRowTarget(g,22708,23728);
   expect(r.source).toEqual({x:56,y:24});expect(r.tile).toEqual({x:77,y:24});expect(r.targetOffset).toBe(22792);
   expect(retreatRowTarget(g,18960,23728).tile).toEqual({x:77,y:20});
 });
 it('projects the original camera offset and relative pixels',()=>{
   const g=grid(),r=restoreCameraAt(g,22792);
   expect(r.camera).toEqual({x:59,y:5});expect(r.scrollOffset).toBe(4936);expect(r.screen).toEqual({x:144,y:152});
 });
 it('clamps left/right/top/bottom using the original 40x25 viewport',()=>{
   const g=grid(80,60);
   for(const [x,y,cx,cy] of [[0,0,0,0],[79,59,40,35],[18,12,0,0],[19,13,1,1],[58,47,40,35],[59,48,40,35]]){
     expect(restoreCameraAt(g,off(g,x,y)).camera).toEqual({x:cx,y:cy});
   }
   const exact=grid(40,25);expect(restoreCameraAt(exact,off(exact,39,24)).camera).toEqual({x:0,y:0});
 });
 it('rejects misaligned/out-of-grid input and raw remainder crossing',()=>{
   const g=grid();expect(()=>restoreCameraAt(g,21)).toThrow();
   expect(()=>restoreCameraAt(grid(39,30),20)).toThrow();
   expect(()=>retreatRowTarget(g,off(g,1,1),off(g,233,2))).toThrow();
 });
 it('uses post-47 slot4 and writes numeric fields only without changing input',()=>{
   const g=grid(),b=sm(g);set(b,0x5bc49,22792);set(b,0x5a8c1,22708);set(b,0x5b609,6);
   const before=b.slice(),r=projectRestoreEntryCoordinates(b,g);
   expect(r.report.leadSourceAddress).toBe(0x5bc49);expect(r.report.direction).toBe(6);
   expect(get(r.bytes,0x5a8c1)).toBe(22792);expect(get(r.bytes,0x5ac36)).toBe(4936);
   expect(get(r.bytes,0x5ac79)).toBe(59);expect(get(r.bytes,0x5ac7d)).toBe(5);
   expect(b).toEqual(before);expect(r.report.complete).toBe(false);
   set(b,0x5cef9,17);expect(()=>projectRestoreEntryCoordinates(b,g)).toThrow();
 });
});
describe('Original party footprint bit29',()=>{
 it('clears and marks rectangles without touching collision/event/tile words',()=>{
   const g=grid(40,25);g.cells[41]=0xa8001234;g.cells[42]=0x30005678;g.cells[43]=0x02000000;
   const before=g.cells.slice(),r=restorePartyOccupancy(g,[{positionOffset:off(g,1,1),width:2,height:1}],
    [{positionOffset:off(g,2,1),width:2,height:1}]);
   expect(r.grid.cells[41]).toBe(0x88001234);expect(r.grid.cells[42]).toBe(0x30005678);expect(r.grid.cells[43]).toBe(0x22000000);
   expect(r.clearedCells).toEqual([41,42]);expect(r.markedCells).toEqual([42,43]);expect(g.cells).toEqual(before);
 });
 it('skips absent previous location and rejects partial-zero or out-of-map footprints',()=>{
   const g=grid(40,25);expect(restorePartyOccupancy(g,[{positionOffset:0,width:3,height:1}],[]).clearedCells).toEqual([]);
   expect(()=>restorePartyOccupancy(g,[],[{positionOffset:off(g,39,24),width:2,height:1}])).toThrow();
   expect(()=>restorePartyOccupancy(g,[],[{positionOffset:20,width:1,height:0}])).toThrow();
 });
});
describe('Original restore equipment column writes',()=>{
 it('recomputes five equipment rows without touching HP or source bytes',()=>{
   const b=sm(grid()),fields=Array<number>(13).fill(0);fields[6]=3;fields[7]=65534;fields[5]=8;fields[11]=13;
   const items={definition:(id:number)=>({fields:id===151?fields:Array<number>(13).fill(0)})} as unknown as ItemCatalog;
   set(b,0x6d8d5,8);set(b,0x6d8e9,6);set(b,0x6d8fd,25);set(b,0x6d94d,151);set(b,0x61d19,0);
   const before=b.slice(),r=recomputeRestoredEquipment(b,items);
   expect(r.slots[0].stats).toEqual([11,4,25]);expect(get(r.bytes,0x6d911)).toBe(11);
   expect(get(r.bytes,0x6d925)).toBe(4);expect(get(r.bytes,0x6d885)).toBe(13);expect(get(r.bytes,0x65559)).toBe(8);
   expect(get(r.bytes,0x61d19)).toBe(0);expect(b).toEqual(before);
 });
 it('rejects malformed SM or item lookup failure atomically',()=>{
   const b=sm(grid()),items={definition:()=>{throw new Error('unknown item');}} as unknown as ItemCatalog;
   const before=b.slice();expect(()=>recomputeRestoredEquipment(b,items)).toThrow();expect(b).toEqual(before);
   expect(()=>recomputeRestoredEquipment(b.slice(0,10),items)).toThrow();
 });
});
