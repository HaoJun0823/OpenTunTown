import fs from 'node:fs';
import path from 'node:path';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {parseTileSet,parseTileGrids} from '../.lsk-check/src/core/graphics/MapGraphics.js';
const root=process.argv[2];
if(!root)throw new Error('Usage: node tools/scan-graphics.mjs <TunTown-directory>');
const archive=name=>new LskArchive(fs.readFileSync(path.join(root,name)));
const result={sprites:{},map:{candidateGroups:0,matched:0,unmatched:[],palettes:0}};
for(const name of ['WSK/WSK.LSK','MVE/ITEM.LSK']){
  const a=archive(name),report={blocks:a.count,empty:0,groups:0,frames:0,mt:0,raw:0,trailingFrames:0,errors:[]};
  for(let i=0;i<a.count;i++)try{
    const b=new SpriteArchive(a.decode(i));
    if(!b.count){report.empty++;continue;}
    report.groups++;
    for(let j=0;j<b.count;j++){
      const f=b.frame(j);report.frames++;
      if(f.format==='MT')report.mt++;else report.raw++;
      if(f.trailingBytes)report.trailingFrames++;
    }
  }catch(e){report.errors.push([i,String(e)]);}
  result.sprites[name]=report;
}
const a=archive('MAP/SMMAP.LSK');
for(let i=0;i<a.count;i+=4){
  const group=i/4;result.map.candidateGroups++;
  try{
    const tiles=parseTileSet(a.decode(i));result.map.palettes++;
    const grids=parseTileGrids(a.decode(i+1));
    for(const g of grids)for(const cell of g.cells)if((cell&65535)>=tiles.count)throw new Error('Tile index outside this tile set');
    result.map.matched++;
  }catch(e){result.map.unmatched.push([group,String(e)]);}
}
console.log(JSON.stringify(result,null,2));
if(Object.values(result.sprites).some(x=>x.errors.length))process.exitCode=1;
