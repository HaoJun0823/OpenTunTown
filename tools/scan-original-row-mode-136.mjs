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

const rawRows=[],rowFrames=[],allFrames=new Set();
for(const scene of scenes.ids){
 const entry=scenes.entry(scene);
 for(const [slot,r] of entry.entities.records.entries()){
  if(!r.field00||slot<5||[3,7,8,9,10,11,13,14].includes(r.field08))continue;
  if((r.field02&0x4400)===0x4000)rawRows.push({scene,slot,spriteId:r.field00,frameIndex:r.field02&1023,frameWord:r.field02});
  if(!r.field16||![0,2,4,6].includes(r.field10))continue;
  const id=r.field16&0x7fff,direction=r.field10,key=[id,direction,r.field00].join('/');
  if(tested.has(key))continue;tested.add(key);
  const initial={spriteId:r.field00,frameIndex:r.field02&1023,frameWord:r.field02,flipX:!!(r.field02&32768),
    offsetX:r.signed05,offsetY:r.signed04,footprintWidth:r.field06>>>8,footprintHeight:r.field06&255,tileOffsetX:0,tileOffsetY:0};
  try{
   let c=animations.begin(id,direction,initial).cursor;const visited=new Set();
   for(let n=0;n<128;n++){
    const k=c.nextOffset+'/'+c.frame.spriteId;if(visited.has(k))break;visited.add(k);
    const f=c.frame;allFrames.add(f.spriteId+':'+f.frameIndex);
    if((f.frameWord&0x4400)===0x4000)rowFrames.push({scene,slot,id,direction,...f});
    c=animations.step(c).cursor;
   }
  }catch(e){blocked.push({scene,slot,id,direction,reason:String(e)});}
 }
}
const summary={scope:'Original MAPA row and bound GF scan, 128 unique cursor positions per binding, not full game or DOS execution.',bindings:tested.size,uniqueFrames:allFrames.size,rawRows,rowFrames,blocked};
fs.writeFileSync(process.argv[3],JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({bindings:tested.size,uniqueFrames:allFrames.size,rawRows:rawRows.length,rowFrames:rowFrames.length,blocked:blocked.length,examples:[...rawRows,...rowFrames].slice(0,5)}));
