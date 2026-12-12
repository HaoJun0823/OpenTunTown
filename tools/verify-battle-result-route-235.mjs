import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {probeOriginalField,scanOriginalFieldContact,originalContactSlot} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';

const seedArg=process.argv[3];
const seedText=fs.readFileSync(seedArg,'utf8'),inputSha256=createHash('sha256').update(seedText).digest('hex');
const b=res.restoreCheckpoint(seedText);

const moves=[],scripts=[],battles=[],resultDraws=[],zeroPowerWitnesses=[],menuOperations=[],initial=b.frameCount,output=process.argv[4];
const eventCounts={};
assert(b.checkpointAvailable);
const stage=process.argv[5],journal=[];assert(['growth','defeat'].includes(stage));
let snapshot;
function invalidate(){snapshot=undefined;}

let phase='start';
const delta=[[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]];
function current(){if(snapshot)return snapshot;const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);return snapshot={w,e,g,p:offsetToTile(g,w.leader.offset)};}
function point(){const {w,p}=current();return {scene:w.entryId,p,frame:b.frameCount,phase:b.phase};}
function party(){const q=b.committedWorld.chnaParty;return q.slots.filter((a,i)=>i===4||i<q.count).map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,level:a.level,mp:a.mp,maxMp:a.maxMp,skills:a.skills}));}
function state(){return {point:point(),flags:b.committedScript.flags,records:b.committedScript.recordIds,variables:b.committedScript.variables,inventory:b.committedScript.inventory,money:b.committedScript.money,party:party(),elapsed:b.committedWorld.globals.elapsedTime};}
function log(label,obj){console.log(label,JSON.stringify(obj));}

function drain(){
 for(let i=0;b.phase==='script'&&i<10000;i++){
  const ev=b.event;assert(ev);
  if(ev.kind==='battle')return true;
  assert(ev.kind!=='choice','Route requires explicit choice');
  journal.push({kind:'advance',event:ev.kind});b.advance();
 }
 assert.equal(b.phase,'field',b.reason??'script budget');return false;
}
function input(d){
 journal.push({kind:'tick',direction:d??null});
 b.tick(d);invalidate();
 if(drain())throw {battle:true};
 return point();
}
function bfs(goal,optional=false,avoidPortal){
 const {w,e,g,p}=current(),q=[{...p,dirs:[]}],seen=new Set([p.x+','+p.y]);
 for(let i=0;i<q.length;i++){
  const a=q[i];if(goal(a,w,e,g))return a.dirs;
  for(const [d,dx,dy] of delta){
   const x=a.x+dx,y=a.y+dy,k=x+','+y;
   if(process.argv.includes('--bounded-route')&&(x<0||y<0||x+w.leader.width>g.width||y+w.leader.height>g.height))continue;
   if(seen.has(k)||!probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8)).allowed)continue;
   if(avoidPortal){
     const cell=firstRegionCell(g,x,y,w.leader.width,w.leader.height);
     if(cell&&avoidPortal.some(r=>containsTile(r,cell.x,cell.y)))continue;
   }
   seen.add(k);q.push({x,y,dirs:[...a.dirs,d]});
  }
 }
 if(optional)return undefined;throw Error('No route '+JSON.stringify(point()));
}
function go(kind,target){
 const start=point(),sc=start.scene,n=scripts.length;
 const budget=Number(process.argv.find(a=>a.startsWith('--route-budget='))?.slice(15)??150);
 if(!Number.isSafeInteger(budget)||budget<1||budget>10000)throw Error('Invalid route budget');
 for(let tries=0;tries<budget;tries++){
  if(kind==='portal'&&point().scene!==sc)return;
  if(kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;
  const {e,g}=current(),region=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind===kind&&(kind==='portal'?r.action.entryId:r.action.scriptId)===target);
  assert(region,'Missing original region '+target);
  const dirs=bfs((a,w,e,g)=>{
   const cell=firstRegionCell(g,a.x,a.y,w.leader.width,w.leader.height);return cell&&containsTile(region,cell.x,cell.y);
  },true,process.argv.includes('--avoid-other-portals')?readSceneTriggers(res.catalog,e,g).filter(r=>r.action.kind==='portal'&&(kind!=='portal'||r.action.entryId!==target)):undefined);
  if(!dirs){input(undefined);continue;}
  log('route',{kind,target,point:point(),steps:dirs.length});
  if(!dirs.length){input(6);continue;}
  for(const d of dirs){const a=point(),q=input(d);if(q.scene!==sc||kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;if(q.p.x===a.p.x&&q.p.y===a.p.y)break;}
 }
 throw Error('Route budget '+kind+'/'+target);
}
function actor(id){
 const {w,e,g}=current(),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00===id&&r.field08!==3);
 assert(slot>=5,'Actor not active '+id);return {slot,r:e.entities.records[slot],p:offsetToTile(g,e.entities.prefixValues[slot]),w};
}
function bump(id,manual=false){
 const start=point(),first=actor(id),word=first.w.actors[first.slot]?.contactWord??first.r.field18;
 const ref=(word&0x8000?word:first.r.field14)&0x7fff,old=scripts.length;
 assert(ref,'Original contact must have a script');
 if(manual)assert(!(word&0x8000)&&first.r.field14,'Manual contact requires native conversation ownership');
 const reached=()=>scripts.slice(old).some(q=>q.scene===start.scene&&q.reference===ref&&(manual?q.cause==='interaction':['collision','proximity'].includes(q.cause)));
 const finishContact=()=>{log('bump',{id,ref,point:point()});return;};
 for(let n=0;n<120;n++){
  if(reached())return finishContact();
  assert.equal(point().scene,start.scene,'Unintended scene change during contact approach');
  const a=actor(id),{w,g,e}=current();let selected;
  function directionAt(p){
   const strict=!!(w.chnaControls.control&8),lead={...w.leader,offset:g.dataOffset+4*(p.y*g.width+p.x)};
   for(const [d,dx,dy] of delta){
    const probe=probeOriginalField(g,p.x+dx,p.y+dy,lead.width,lead.height,strict);
    if(probe.allowed||!(probe.flags&0x0a000000))continue;
    const hit=scanOriginalFieldContact(g,lead,d,strict);
    if(hit){
     const slot=originalContactSlot(g,e.entities,hit.cell,i=>w.actors[i]?.contactWord??e.entities.records[i].field18);
     if(!manual&&slot===a.slot)return d;
     if(manual&&slot!==undefined){
       const r=e.entities.records[slot],word=w.actors[slot]?.contactWord??r.field18;
       if(r.field00===id&&!(word&0x8000)&&(r.field14&0x7fff)===ref)return d;
     }
    }
   }
  }
  const dirs=bfs(p=>{const d=directionAt(p);if(d===undefined)return false;selected=d;return true;},true);
  if(!dirs){input(undefined);continue;}
  if(dirs.length){for(const d of dirs.slice(0,8)){input(d);if(reached())return finishContact();}continue;}
  input(selected);
  if(reached())return finishContact();
 }
 throw Error('Contact navigation budget '+id);
}

try{
 if(stage==='growth'){assert.equal(point().scene,519);go('script',1226);}
 else{assert.equal(point().scene,364);bump(600);}
 throw Error('No original battle reached');
}catch(e){if(!e.battle)throw e;}
const expected=stage==='growth'?60:57;
assert.equal(b.event.kind,'battle');assert.equal(b.event.encounterId,expected);
const preParty=b.displayWorld.chnaParty;
const preScript=b.displayScript;
const c=b.beginBattle();c.enableNativeFrames();
const initialRoster=c.snapshot.party.filter(a=>a.active).map(a=>({key:a.key,id:a.entityId,sourceSlot:a.sourceSlot,hp:a.hp,mp:a.mp}));
const report={scope:'Actual natural field inputs and original script acknowledgements to battle entry; no modified state or battle result.',stage,inputSha256,scene:point().scene,encounter:expected,journal,initialRoster,
 mapParty:preParty.slots.map(a=>({id:a.id,level:a.level,experience:a.experience})),money:preScript.money,creative:preParty.creativePoints};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({stage,encounter:expected,journal:journal.length,moves:journal.filter(x=>x.kind==='tick').length,events:journal.filter(x=>x.kind==='advance').length,initialRoster}));
