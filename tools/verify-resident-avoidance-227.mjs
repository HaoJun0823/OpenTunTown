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
import {probeOriginalField,increasingResidentOverlap} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const text=fs.readFileSync(process.argv[3],'utf8'),s=res.restoreCheckpoint(text),out=process.argv[4],moves=[];
function candidate(){
 const w=s.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e),p=offsetToTile(g,w.leader.offset);
 if(w.chnaControls.control&8)return undefined;
 for(const [dir,dx,dy] of [[6,1,0],[4,-1,0],[0,0,-1],[2,0,1]]){
  const x=p.x+dx,y=p.y+dy,slot=increasingResidentOverlap(g,e.entities,w.leader,x,y);
  if(slot!==undefined&&probeOriginalField(g,x,y,w.leader.width,w.leader.height,false).allowed)return {dir,slot,p,x,y,id:e.entities.records[slot].field00};
 }
}
function route(){
 const w=s.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e),p=offsetToTile(g,w.leader.offset);
 if(w.chnaControls.control&8)return;
 const queue=[{...p,dirs:[]}],seen=new Set([p.x+','+p.y]);
 for(let i=0;i<queue.length&&i<5000;i++){
  const a=queue[i],lead={...w.leader,offset:g.dataOffset+4*(a.y*g.width+a.x)};
  for(const [dir,dx,dy] of [[6,1,0],[4,-1,0],[0,0,-1],[2,0,1]]){
   const x=a.x+dx,y=a.y+dy,k=x+','+y,q=probeOriginalField(g,x,y,lead.width,lead.height,false);
   if(!q.allowed)continue;
   if(increasingResidentOverlap(g,e.entities,lead,x,y)!==undefined)return a.dirs;
   if(seen.has(k)||q.flags&0x02000000)continue;
   // Do not plan through any original region trigger.
   if(Array.from({length:lead.width},(_,j)=>g.cells[y*g.width+x+j]).some(c=>c&0x10000000))continue;
   seen.add(k);queue.push({x,y,dirs:[...a.dirs,dir]});
  }
 }
}
const scene=s.committedWorld.entryId;
let hit;
for(let i=0;i<80;i++){
 hit=candidate();if(hit)break;
 const dirs=route();if(!dirs?.length)break;
 s.tick(dirs[0]);moves.push(dirs[0]);
 if(s.phase!=='field'||s.committedWorld.entryId!==scene)break;
}
assert(hit,'No actual reachable soft contact witness');
const saved=s.exportCheckpoint(),a=res.restoreCheckpoint(saved),b=res.restoreCheckpoint(saved),old=a.committedWorld.leader.offset;
a.tick(hit.dir);b.tick(hit.dir,true);
assert.equal(a.phase,'field',a.reason);assert.equal(b.phase,'field',b.reason);
assert.notEqual(a.committedWorld.leader.offset,old);
assert.equal(b.committedWorld.leader.offset,old);
const reverse={0:2,2:0,4:6,6:4}[hit.dir],entered=a.committedWorld.leader.offset;
a.tick(reverse,true);assert.equal(a.phase,'field',a.reason);
assert.notEqual(a.committedWorld.leader.offset,entered);
const report={scope:'Actual original live resident soft occupancy and optional modern player guard; no injected actors or modified map bits.',scene,approach:moves,contact:hit,from:old,native:a.phase,entered,guarded:b.committedWorld.leader.offset,escape:a.committedWorld.leader.offset,checkpoint:hash(saved)};
fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
if(process.argv.includes('--export-local-checkpoint')||process.argv.includes('--private-checkpoint'))fs.writeFileSync(out+'.checkpoint',saved);
