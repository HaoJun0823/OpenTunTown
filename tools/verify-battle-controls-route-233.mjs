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


import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {probeOriginalField} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';
const s=res.restoreCheckpoint(fs.readFileSync(process.argv[3],'utf8')),steps=[];
assert.equal(s.committedWorld.entryId,307);
for(let i=0;i<250&&s.phase==='field';i++){
 const w=s.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);
 const region=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind==='script'&&r.action.scriptId===320);
 assert(region);
 const pos=offsetToTile(g,w.leader.offset),queue=[{...pos,dirs:[]}],seen=new Set([pos.x+','+pos.y]);let route;
 for(let j=0;j<queue.length;j++){
  const q=queue[j],c=firstRegionCell(g,q.x,q.y,w.leader.width,w.leader.height);
  if(c&&containsTile(region,c.x,c.y)){route=q.dirs;break;}
  for(const [d,dx,dy] of [[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]]){
   const x=q.x+dx,y=q.y+dy,k=x+','+y;
   if(seen.has(k)||!probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8)).allowed)continue;
   seen.add(k);queue.push({x,y,dirs:[...q.dirs,d]});
  }
 }
 assert(route);const d=route[0]??6;s.tick(d);steps.push(d);
}
assert.equal(s.phase,'script');const events=[];
for(let i=0;i<500&&s.event?.kind!=='battle';i++){
 const e=s.event;assert(e);
 events.push(e.kind);
 if(e.kind==='choice')s.choose(0);else s.advance();
 assert.notEqual(s.phase,'stopped',s.reason);
}
assert.equal(s.event.kind,'battle');assert.equal(s.event.encounterId,55);
const b=s.beginBattle();b.enableNativeFrames(true);
for(let i=0;i<3000&&!b.snapshot.ready.party;i++){
 if(b.snapshot.ready.enemy){
  // Route is stopped before a user action; no injected stats.
  throw Error('Enemy ready before party: choose a different natural witness');
 }
 b.advance(5);
}
assert(b.snapshot.ready.party);
const report={scope:'Genuine natural scene307 region320 to ORC55 ready-party boundary; no battle action or state injection.',steps,events,encounter:55,ready:b.snapshot.ready.party,party:b.snapshot.party.map(x=>({key:x.key,id:x.entityId,hp:x.hp,mp:x.mp})),ticks:b.snapshot.ticks};
fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
