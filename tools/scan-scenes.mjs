import fs from 'node:fs';
import path from 'node:path';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SceneCatalog,offsetToTile,entityPlacement} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {loadSceneMap,composeScene} from '../.lsk-check/src/core/scene/SceneGraphics.js';
const root=process.argv[2];
if(!root)throw new Error('Usage: node tools/scan-scenes.mjs <TunTown-directory>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const catalog=new SceneCatalog(read('MAPA.EXE'));
const animation=new AnimationCatalog(read('MAPZ.EXE'));
const maps=new LskArchive(read('MAP/SMMAP.LSK'));
const results={entries:catalog.ids.length,headers:0,parsed:0,previewable:0,unsupported:[],distinctMapBlocks:0,animationCycles:{}};
const headers=new Set(),blocks=new Set(),cache=new Map();
for(const id of catalog.ids){
  try{
    const entry=catalog.entry(id);results.parsed++;headers.add(entry.headerOffset);blocks.add(entry.mapBlock);
    const key=[entry.mapBlock,entry.gridIndex,entry.backgroundMode].join('/');
    if(!cache.has(key)){
      try{cache.set(key,loadSceneMap(maps,entry));}catch(e){cache.set(key,e);}
    }
    const map=cache.get(key);if(map instanceof Error)throw map;
    const start=offsetToTile(map.grid,entry.spawnOffset);
    // Render a reference viewport at the scene's entry, not the entire map.
    const x=8*Math.max(0,Math.min(map.grid.width-40,start.x-18));
    const y=8*Math.max(0,Math.min(map.grid.height-25,start.y-12));
    const pixels=composeScene(map,{x,y,width:320,height:200});
    if(pixels.length!==64000)throw new Error('Wrong viewport size');
    results.previewable++;
  }catch(e){results.unsupported.push([id,String(e)]);}
}
results.headers=headers.size;results.distinctMapBlocks=blocks.size;
for(const id of [1,14])for(const d of [0,2,4,6])results.animationCycles[`${id}/${d}`]=animation.walkCycle(id,d).length;
console.log(JSON.stringify(results,null,2));
