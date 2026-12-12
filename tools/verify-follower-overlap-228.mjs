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


import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {probeOriginalField} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex'),text=fs.readFileSync(process.argv[3],'utf8'),out=process.argv[4];
const s=res.restoreCheckpoint(text),w=s.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);
const r=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind==='portal'&&r.action.entryId===484);
assert.equal(e.id,511);assert(r);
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
function sample(){
 const w=s.committedWorld,e=w.world.entry(w.entryId),g=res.loadMap(e).grid,p=offsetToTile(g,w.leader.offset);
 const followers=Array.from({length:w.chnaParty.count},(_,i)=>{
  const r=e.entities.records[i],at=offsetToTile(g,e.entities.prefixValues[i]),width=r.field06>>>8,height=r.field06&255;
  const overlap=Math.max(0,Math.min(p.x+w.leader.width,at.x+width)-Math.max(p.x,at.x))*Math.max(0,Math.min(p.y+w.leader.height,at.y+height)-Math.max(p.y,at.y));
  return {slot:i,id:r.field00,type:r.field08,offset:e.entities.prefixValues[i],x:at.x,y:at.y,width,height,overlap};
 });
 return {frame:s.frameCount,scene:w.entryId,leadOffset:w.leader.offset,followers};
}
const rows=[sample()];
for(const d of dirs){assert.equal(s.phase,'field');s.tick(d);assert.equal(s.phase,'field',s.reason);rows.push(sample());}
assert.equal(s.committedWorld.entryId,484);
const transition=rows.at(-1),terminal=s.exportCheckpoint();
assert(transition.followers.length>0);
assert(transition.followers.every(f=>f.offset===transition.leadOffset));
for(let i=0;i<12&&s.phase==='field';i++){s.tick();if(s.phase==='field')rows.push(sample());}
const report={scope:'Original source party load/soft-lead contact audit using actual natural stair route. Room entry overlap is deliberately allowed by the original 148F0/1DC30 routines; no follower behavior changes or all-map parity claim.',
 inputSha256:hash(text),moves:dirs.length,transition,stairEndSha256:hash(terminal),sampleCount:rows.length,overlapFrames:rows.filter(r=>r.followers.some(f=>f.overlap>0)).length,rows,finalPhase:s.phase};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({transition,stairEndSha256:report.stairEndSha256,sampleCount:report.sampleCount,overlapFrames:report.overlapFrames,finalPhase:report.finalPhase}));
