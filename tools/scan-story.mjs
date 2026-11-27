import fs from 'node:fs';
import path from 'node:path';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {classifyTrigger,readSceneTriggers} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {parseTileGrids} from '../.lsk-check/src/core/graphics/MapGraphics.js';
import {ChapterScripts,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/scan-story.mjs <TunTown-directory>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const c=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK'));
const report={entries:c.ids.length,regionLists:0,counts:{portal:0,script:0,cameraY:0,actor:0},
  distinctPortalTargets:0,missingPortalTargets:[],convertedLists:0,unsupportedLists:[],chapters:[],fontGlyphs:new ChainFont(read('CHAIN.DSK')).count};
const ids=new Set(c.ids),targets=new Set(),missing=new Set(),cache=new Map();
for(const id of c.ids){
  const e=c.entry(id),rows=c.regionWords(e);report.regionLists++;
  for(const r of rows){
    const a=classifyTrigger(r.word);report.counts[a.kind]++;
    if(a.kind==='portal'){targets.add(a.entryId);if(!ids.has(a.entryId))missing.add(a.entryId);}
  }
  try{
    if(!cache.has(e.mapBlock)){
      try{cache.set(e.mapBlock,parseTileGrids(maps.decode(e.mapBlock+1)));}catch(err){cache.set(e.mapBlock,err);}
    }
    const grids=cache.get(e.mapBlock);if(grids instanceof Error)throw grids;
    readSceneTriggers(c,e,grids[e.gridIndex]);report.convertedLists++;
  }catch(err){report.unsupportedLists.push([id,String(err)]);}
}
report.distinctPortalTargets=targets.size;report.missingPortalTargets=[...missing].sort((a,b)=>a-b);
for(const name of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).sort()){
  const ch=new ChapterScripts(read(name));const offsets=new Set(Array.from({length:1700},(_,i)=>ch.entryOffset(i)));
  let inspected=0,withDialogue=0,withChoice=0,unresolved=0,parseErrors=0;
  for(const offset of offsets){
    try{
      const result=inspectScript(ch,offset);
      inspected++;if(result.some(i=>i.kind==='dialogue'))withDialogue++;
      if(result.some(i=>i.kind==='choice'))withChoice++;
      if(result.some(i=>i.kind==='unsupported'))unresolved++;
    }catch{parseErrors++;}
  }
  report.chapters.push({name,entries:1700,uniqueOffsets:offsets.size,inspected,withDialogue,withChoice,unresolved,parseErrors});
}
console.log(JSON.stringify(report,null,2));
