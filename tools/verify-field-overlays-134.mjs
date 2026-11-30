import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const read=n=>new Uint8Array(fs.readFileSync(path.join(process.argv[2],n)));
const scenes=new SceneCatalog(read('MAPA.EXE')),animations=new AnimationCatalog(read('MAPZ.EXE')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const tested=new Set(),found=[],blocked=[],sprites=new Map(),validated=new Set();
function frame(id,index){
 if(!sprites.has(id))sprites.set(id,new SpriteArchive(wsk.decode(id)));
 return sprites.get(id).frame(index);
}
for(const scene of scenes.ids){
 const entry=scenes.entry(scene);
 for(const [slot,r] of entry.entities.records.entries()){
  if(slot<5||!r.field00||!r.field16||[3,7,8,9,10,11,13,14].includes(r.field08)||![0,2,4,6].includes(r.field10))continue;
  const id=r.field16&0x7fff,direction=r.field10,key=[id,direction,r.field00].join('/');
  if(tested.has(key))continue;tested.add(key);
  const initial={spriteId:r.field00,frameIndex:r.field02&1023,frameWord:r.field02,flipX:!!(r.field02&32768),
   offsetX:r.signed05,offsetY:r.signed04,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255,tileOffsetX:0,tileOffsetY:0};
  let cursor;const visited=new Set();
  try{
   cursor=animations.begin(id,direction,initial).cursor;
   for(let n=0;n<128;n++){
    const k=cursor.nextOffset+'/'+cursor.frame.spriteId;
    if(visited.has(k))break;visited.add(k);
    const prior=structuredClone(cursor),overlays=animations.fieldOverlays(cursor);
    assert.deepEqual(cursor,prior);
    for(const o of overlays){
      const base=frame(cursor.frame.spriteId,cursor.frame.frameIndex),layer=frame(cursor.frame.spriteId,o.frameIndex);
      assert(base.width&&layer.width);
      validated.add(cursor.frame.spriteId+':'+o.frameIndex);
      found.push({scene,slot,id,direction,spriteId:cursor.frame.spriteId,frameIndex:cursor.frame.frameIndex,overlay:o});
    }
    cursor=animations.step(cursor).cursor;
   }
  }catch(e){blocked.push({scene,slot,id,direction,reason:String(e)});}
 }
}
const totals={bindings:tested.size,overlayRecords:found.length,uniqueOverlayFrames:validated.size,blocked:blocked.length,
 scenes:new Set(found.map(x=>x.scene)).size,animationIds:new Set(found.map(x=>x.id)).size};
assert(found.length>0);
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Original bound MAPA GF directions and WSK frame validation; up to 128 unique cursor positions per binding; unsupported prior GF streams explicitly counted. Not an exhaustive runtime or DOS frame differential.',totals,found,blocked},null,2)+'\n');
console.log(JSON.stringify(totals));
