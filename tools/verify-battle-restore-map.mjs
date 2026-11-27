import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {SM_BASE,readDosState} from '../.lsk-check/src/core/save/DosSave.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap,probeFootprint} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog,calculateEquipment} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {restoreCameraAt,retreatRowTarget,projectIdleRestore,projectRestoreEntryCoordinates} from '../.lsk-check/src/core/save/BattleRestoreMap.js';
import {projectDefeatCleanup} from '../.lsk-check/src/compat/campaign/save/DefeatRestoreCleanup.js';
import {recomputeRestoredEquipment} from '../.lsk-check/src/core/save/RestoreEquipment.js';
import {ChapterScripts,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const mapz=read('MAPZ.EXE'),catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK'));
const g=loadSceneMap(maps,catalog.entry(202)).grid,original=read('SAVE/SM0.SAV'),before=original.slice(),saved=readDosState(original);
const battle=new BattleCatalog(read('ORC.EXE')),enc=battle.encounter(2),anchor=enc.rawHeader[4];
const lead=retreatRowTarget(g,enc.partyPositions[2],anchor),rice=retreatRowTarget(g,enc.partyPositions[0],anchor);
assert.deepEqual(lead.tile,{x:77,y:24});assert.deepEqual(rice.tile,{x:77,y:20});
const expected=restoreCameraAt(g,lead.targetOffset);
assert.deepEqual(expected.camera,{x:59,y:5});assert.deepEqual(expected.screen,{x:144,y:152});
// Independently transcribe forward/backward search counters and compare
// every actual map cell against the simplified clamp implementation.
let cameraCases=0;
for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++){
 let cy=y,cx=x,found=false;
 for(let k=1;k<=12;k++)if(y+k>=g.height){cy=y-(25-k);found=true;break;}
 if(!found){let k=1;while(k<=12&&y-k>=0)k++;cy=y-(k-1);}
 found=false;
 for(let k=1;k<=21;k++)if(x+k>=g.width){cx=x-(40-k);found=true;break;}
 if(!found){let k=1;while(k<=18&&x-k>=0)k++;cx=x-(k-1);}
 const r=restoreCameraAt(g,g.dataOffset+4*(y*g.width+x));
 assert.deepEqual(r.camera,{x:cx,y:cy});cameraCases++;
}
const anim=new AnimationCatalog(mapz),wsk=new LskArchive(read('WSK/WSK.LSK'));
const seed={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
const occupied={...g,cells:g.cells.slice()},old={positionOffset:enc.partyPositions[2],width:3,height:1};
const start=(old.positionOffset-g.dataOffset)/4;
for(let i=0;i<3;i++)occupied.cells[start+i]|=0x20000000;
const frames=[];
for(const direction of [0,2,4,6]){
 const r=projectIdleRestore(occupied,lead.targetOffset,direction,anim,seed,0,[old]);
 const frame=r.cursor.frame;new SpriteArchive(wsk.decode(frame.spriteId)).frame(frame.frameIndex);
 assert.equal(r.footprint.width,3);assert.equal(r.footprint.height,1);
 for(const i of r.occupancy.clearedCells)assert.equal(r.occupancy.grid.cells[i]&0x20000000,0);
 for(const i of r.occupancy.markedCells)assert.equal(r.occupancy.grid.cells[i]&0x20000000,0x20000000);
 for(let i=0;i<g.cells.length;i++)assert.equal(r.occupancy.grid.cells[i]&0xdfffffff,occupied.cells[i]&0xdfffffff);
 frames.push({direction,frame,cleared:r.occupancy.clearedCells.length,marked:r.occupancy.markedCells.length});
}
// This is an explicit synthetic post-47 shape based on the user's SM0,
// which actually belongs to scene498, NOT a captured DOS battle2 result.
const post=original.slice(),off=a=>a-SM_BASE;
const get=(b,a)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(off(a),true);
const set=(b,a,n)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(off(a),n,true);
for(let i=0;i<5;i++)set(post,0x5cef9+4*i,3);
set(post,0x5bc49,lead.targetOffset);set(post,0x5b609,6);set(post,0x61d19,0);set(post,0x61d29,0);
const coordinates=projectRestoreEntryCoordinates(post,g);
const cleanup=projectDefeatCleanup(original,coordinates.bytes,anchor,[0,0,0,0,0]);
assert.equal(get(cleanup.bytes,0x5a8c1),lead.targetOffset);
assert.equal(get(cleanup.bytes,0x5ac36),expected.scrollOffset);
assert.equal(get(cleanup.bytes,0x5a801),6);
const items=new ItemCatalog(mapz),equipped=recomputeRestoredEquipment(cleanup.bytes,items);
for(const s of equipped.slots){
 assert.deepEqual(s.stats,calculateEquipment(items,s.base,s.equipment).stats);
 assert.equal(get(equipped.bytes,0x61d19+s.slot*4),get(cleanup.bytes,0x61d19+s.slot*4));
}
assert.equal(get(equipped.bytes,0x61d19),0);assert.equal(get(equipped.bytes,0x61d29),0);
assert.deepEqual(original,before);
const c=new ChapterScripts(read('CHNA2.EXE')),suffix=inspectScript(c,0x4f91).slice(-4);
assert.deepEqual(suffix.map(i=>i.kind==='command'?i.opcode:0x4040),[0x25,0x2a,0x0b,0x4040]);
assert.deepEqual(suffix[2].operands,[507,1]);
console.log(JSON.stringify({policy:'Real map, ORC, MAPZ, WSK, CHNA and SM0 shape. Synthetic post47 geometry from the Web battle formation; not captured DOS movement or a runnable save.',map:{width:g.width,height:g.height,offset:g.dataOffset,cameraCases},lead,rice,camera:expected,frames,coordinateTransfer:coordinates.report,
 candidateStaticFootprint:probeFootprint(g,lead.tile.x,lead.tile.y,3,1),equipment:equipped.slots,originalSavedScene:saved.sceneId,scriptSuffix:suffix.map(i=>({offset:i.offset,kind:i.kind,...(i.kind==='command'?{opcode:i.opcode,operands:i.operands}:{})})),inputUnchanged:true,complete:false},null,2));
