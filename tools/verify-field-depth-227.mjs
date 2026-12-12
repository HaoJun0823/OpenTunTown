import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);



import {composeOriginalFieldFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {probeOriginalField,increasingResidentOverlap} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {movieRgba} from '../.lsk-check/src/core/graphics/MovieArchive.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const text=fs.readFileSync(process.argv[3],'utf8'),s=res.restoreCheckpoint(text),out=process.argv[4];
const w=s.committedWorld,e=w.world.entry(w.entryId),m=res.loadMap(e),g=markInitialOccupancy(m.grid,e);
assert.equal(e.id,511);assert.equal(e.mapBlock,244);
const r=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind==='portal'&&r.action.entryId===484);
assert(r);
const start=offsetToTile(g,w.leader.offset),queue=[{...start,dirs:[]}],seen=new Set([start.x+','+start.y]);let dirs;
for(let i=0;i<queue.length;i++){
 const a=queue[i],c=firstRegionCell(g,a.x,a.y,w.leader.width,w.leader.height);
 if(c&&containsTile(r,c.x,c.y)){dirs=a.dirs;break;}
 for(const [d,dx,dy] of [[6,1,0],[4,-1,0],[0,0,-1],[2,0,1]]){
  const x=a.x+dx,y=a.y+dy,k=x+','+y;
  if(seen.has(k)||!probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8)).allowed)continue;
  seen.add(k);queue.push({x,y,dirs:[...a.dirs,d]});
 }
}
assert.equal(dirs?.length,56);
const rows=[];let best=0;
for(const [i,dir] of dirs.entries()){
 assert.equal(s.phase,'field',s.reason);s.tick(dir);assert.equal(s.phase,'field',s.reason);
 if(s.committedWorld.entryId!==511)break;
 const q=s.committedWorld,p=offsetToTile(g,q.leader.offset),saved=s.exportCheckpoint();
 const a=composeOriginalFieldFrame(res,q,true,'subtle','legacy'),
       b=composeOriginalFieldFrame(res,q,true,'subtle','native'),
       c=composeOriginalFieldFrame(res,q,true,'subtle','enhanced');
 assert.equal(s.exportCheckpoint(),saved,'Presentation must not modify state');
 const delta=c.indexed.reduce((n,v,j)=>n+Number(v!==b.indexed[j]),0);
 assert(delta<=c.railRestored);
 if(delta)assert.equal(c.fieldRasterPartial.length,0);
 rows.push({i,dir,p,frame:s.frameCount,legacy:hash(a.indexed),native:hash(b.indexed),enhanced:hash(c.indexed),railPixels:delta,restored:c.railRestored,partial:c.fieldRasterPartial});
 if(i===30&&process.argv.includes('--private-images')){
  for(const [mode,v] of [['legacy',a],['native',b],['enhanced',c]])fs.writeFileSync(out+'.mid-'+mode+'.rgba',movieRgba(v.indexed,Uint8Array.from(q.chnaPalette?.current??m.tiles.palette6)));
 }
 if(delta>best){
  best=delta;
  if(process.argv.includes('--export-local-checkpoint')||process.argv.includes('--private-images'))fs.writeFileSync(out+'.stair.checkpoint',saved);
  if(process.argv.includes('--private-images')){
    for(const [mode,v] of [['legacy',a],['native',b],['enhanced',c]])fs.writeFileSync(out+'.'+mode+'.rgba',movieRgba(v.indexed,Uint8Array.from(q.chnaPalette?.current??m.tiles.palette6)));
  }
 }
}
assert.equal(s.committedWorld.entryId,484);assert.equal(rows.length,55);assert(best>0);
const end=s.exportCheckpoint();
const replay=res.restoreCheckpoint(text);for(const dir of dirs)replay.tick(dir);
assert.equal(replay.exportCheckpoint(),end);
const report={scope:'Actual original base511 to stair portal484, read-only native scan projection and scoped authored rail mask. No gameplay edits or DOS raster oracle.',
 inputSha256:hash(text),moves:dirs.length,rows,bestRailPixels:best,changedRailFrames:rows.filter(x=>x.railPixels).length,end:{scene:s.committedWorld.entryId,frame:s.frameCount,sha256:hash(end)},repeatByteExact:true};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({moves:report.moves,end:report.end,changedRailFrames:report.changedRailFrames,bestRailPixels:best}));
