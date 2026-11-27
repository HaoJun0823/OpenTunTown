import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {readDosState,SM_BASE} from '../.lsk-check/src/core/save/DosSave.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {projectRestoredEntity,projectNpcOccupancy} from '../.lsk-check/src/core/save/RestoreEntityGeometry.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const bytes=read('SAVE/SM0.SAV'),before=bytes.slice(),s=readDosState(bytes),map=new SceneCatalog(read('MAPA.EXE')),
 grid=loadSceneMap(new LskArchive(read('MAP/SMMAP.LSK')),map.entry(s.sceneId)).grid,
 anim=new AnimationCatalog(read('MAPZ.EXE')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),get=(a,i)=>v.getUint32(a-SM_BASE+4*i,true);
const verified=[],unsupported=[];
for(const i of [52,53]){
 const a=s.entities[i];
 try{
   assert.equal(a.pendingAnimation,0);assert.equal(get(0x5de99,i),0);assert.equal(get(0x5d859,i),0);assert.equal(a.resourceWord&65535,0);
   const f={spriteId:a.resourceWord>>>16,frameWord:a.frameWord,frameIndex:a.frameWord&1023,flipX:!!(a.frameWord&0x8000),
     offsetX:a.offsetX,offsetY:a.offsetY,tileOffsetX:0,tileOffsetY:0,footprintWidth:a.footprint>>>8,footprintHeight:a.footprint&255};
   const cursor=anim.restoreSaved(a.animation,a.direction,a.previousDirection,a.animationCursor&65535,f);
   const r=projectRestoredEntity(grid,a.positionOffset,s.camera,cursor,anim,i,a.type);
   new SpriteArchive(wsk.decode(r.cursor.frame.spriteId)).frame(r.cursor.frame.frameIndex);
   const q=projectNpcOccupancy(grid,[],[r.footprint]);
   for(const n of q.marked)assert.equal(q.grid.cells[n]&0x02000000,0x02000000);
   verified.push({slot:i,entityId:a.id,oldFrame:f.frameWord,newFrame:r.cursor.frame.frameWord,
     position:r.tile,screen:r.screen,footprint:r.footprint,marked:q.marked.length});
 }catch(e){unsupported.push({slot:i,reason:String(e)});}
}
assert(verified.length>0,'No actual saved cursor supported');
assert.deepEqual(bytes,before);
console.log(JSON.stringify({policy:'Actual SM0 saved scene and ordinary cursor subset. Not a battle2 post-47 memory capture.',scene:s.sceneId,verified,unsupported,inputUnchanged:true},null,2));
