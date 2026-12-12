import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256,returnAvailability,restoredEvidence} from './natural-continuation-305.mjs';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};


import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {probeOriginalField,scanOriginalFieldContact,originalContactSlot} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';

const seedText=fs.readFileSync(process.argv[3],'utf8');
let b=res.restoreCheckpoint(seedText);
const currentRestore=process.argv.includes('--current-restore-305'),checkpoints=[];
let restoreOwner;
const moves=[],scripts=[],battles=[],initial=b.frameCount,output=process.argv[4];
assert(b.committedScript.flags.includes(524));assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8)??'lab';
assert(['lab','return','rematch'].includes(stage));
let snapshot;
function invalidate(){snapshot=undefined;}

let phase='start';
const delta=[[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]];
function current(){if(snapshot)return snapshot;const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);return snapshot={w,e,g,p:offsetToTile(g,w.leader.offset)};}
function point(){const {w,p}=current();return {scene:w.entryId,p,frame:b.frameCount,phase:b.phase};}
function party(){const q=b.committedWorld.chnaParty;return q.slots.filter((a,i)=>i===4||i<q.count).map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,level:a.level}));}
function state(){return {point:point(),flags:b.committedScript.flags,records:b.committedScript.recordIds,variables:b.committedScript.variables,inventory:b.committedScript.inventory,money:b.committedScript.money,party:party(),elapsed:b.committedWorld.globals.elapsedTime};}
function log(label,obj){console.log(label,JSON.stringify(obj));}
function settle(){
 const req=b.event,combat=b.beginBattle();combat.enableNativeFrames();let rounds=0;
 for(;rounds<250&&!combat.snapshot.outcome;rounds++){
   combat.advance(10000);
   // Ordinary and timed presentations belong to the same live host.
   let present=0;
   while((combat.battlePresentationEvent||combat.battleCallbackPending)&&present++<2000)b.advance();
   if(combat.battlePresentationEvent||combat.battleCallbackPending)throw Error('Battle presentation budget');
   const v=combat.snapshot;if(v.blocked)throw Error(v.blocked.reason);if(v.outcome)break;
   if(v.ready.party){
     const allies=v.party.filter(a=>a.active&&a.hp>0&&a.entityType!==3).sort((a,c)=>a.hp-c.hp);
     const patient=allies.find(a=>a.maxHp-a.hp>=9&&a.hp<=12);
     if(patient&&v.inventory.some(x=>x.id===331&&x.count>0))combat.scriptedStock(331,patient.key,false,true);
     else{const target=v.enemies.filter(a=>a.active&&a.hp>0&&a.entityType!==3&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];assert(target);combat.scriptedAttack(target.key);}
   }else if(v.ready.enemy){const turn=combat.scriptedEnemy(true,true);assert.equal(turn.kind,'action',turn.blocked?.reason);}
   else throw Error('No ready actor');
   combat.complete();
 }
 const result=combat.result();
 battles.push({encounter:req.encounterId,outcome:result.outcome,actions:result.actions,ticks:combat.snapshot.ticks,reward:result.reward});
 log('battle',battles.at(-1));
 if(currentRestore){
  assert.equal(result.outcome,2,'Natural route requires victory');assert(!restoreOwner,'Previous victory not confirmed');
  restoreOwner={encounter:req.encounterId,scene:req.sceneId,evacuatedSlots:combat.battleEntryGeometry?.evacuated.map(a=>a.slot)??[],waits:0,battle:battles.at(-1)};
 }
 b.resumeBattle(false,false,false,currentRestore);
}
function drain(choice=0){
 const kinds={};
 for(let i=0;b.phase==='script'&&i<10000;i++){
   const ev=b.event;assert(ev);kinds[ev.kind]=(kinds[ev.kind]??0)+1;
   if(ev.kind==='battle')settle();
   else {
     if(currentRestore&&ev.kind==='wait'&&ev.resultMapRestored){
       assert(restoreOwner,'Restore without victory owner');assert(!b.checkpointAvailable);
       restoreOwner.waits++;restoreOwner.returnInfo=returnAvailability(b,restoreOwner.evacuatedSlots);
     }
     b.advance(ev.kind==='choice'?choice:undefined);
   }
 }
 assert.equal(b.phase,'field',b.reason??'script budget');
 if(restoreOwner){restoreOwner.battle.currentRestore=restoredEvidence(b,restoreOwner);log('formal restore',restoreOwner.battle.currentRestore);restoreOwner=undefined;}
 return kinds;
}
function input(d){
 const before=point(),n=b.completedScripts.length;
 b.tick(d);invalidate();const kinds=drain(),after=point(),done=b.completedScripts.slice(n);
 moves.push({d,before,after,kinds,done});scripts.push(...done);
 if(Object.keys(kinds).length||before.scene!==after.scene)log('input',{d,before,after,kinds,done,flags:b.committedScript.flags.slice(-15)});
 return after;
}
function stable(){for(let i=0;!b.checkpointAvailable&&i<100;i++)input(undefined);assert(b.checkpointAvailable);}
function save(label){
 stable();const text=b.exportCheckpoint();assert.equal(res.restoreCheckpoint(text).exportCheckpoint(),text);
 fs.writeFileSync(output+'.'+label+'.checkpoint',text);
 if(currentRestore)checkpoints.push({label,sha256:sha256(text),...status()});
 log('checkpoint',{label,...state()});
}
function bfs(goal,optional=false){
 const {w,e,g,p}=current(),q=[{...p,dirs:[]}],seen=new Set([p.x+','+p.y]);
 for(let i=0;i<q.length;i++){
  const a=q[i];if(goal(a,w,e,g))return a.dirs;
  for(const [d,dx,dy] of delta){
   const x=a.x+dx,y=a.y+dy,k=x+','+y;
   if(seen.has(k)||!probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8)).allowed)continue;
   seen.add(k);q.push({x,y,dirs:[...a.dirs,d]});
  }
 }
 if(optional)return undefined;throw Error('No route '+JSON.stringify(point()));
}
function go(kind,target){
 const start=point(),sc=start.scene,n=scripts.length;
 for(let tries=0;tries<150;tries++){
  if(kind==='portal'&&point().scene!==sc)return;
  if(kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;
  const {e,g}=current(),region=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind===kind&&(kind==='portal'?r.action.entryId:r.action.scriptId)===target);
  assert(region,'Missing original region '+target);
  const dirs=bfs((a,w,e,g)=>{
   const cell=firstRegionCell(g,a.x,a.y,w.leader.width,w.leader.height);return cell&&containsTile(region,cell.x,cell.y);
  });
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
function talkTo(id,choice=0){
 for(let n=0;n<100;n++){
  stable();const a=actor(id),c=a.w.chnaCamera,f=a.w.actors[a.slot].pose;
  if(f){
    const size=res.frame(f.spriteId,f.frameIndex),x=(a.p.x-c.x)*8+f.offsetX,y=(a.p.y-c.y)*8+f.offsetY;
    // Only normal in-viewport pointer interactions; check the engine
    // target before sending the actual click. No direct script request.
    for(let yy=Math.max(0,y);yy<Math.min(200,y+size.height);yy+=3)for(let xx=Math.max(0,x);xx<Math.min(320,x+size.width);xx+=3){
      const q=b.pointerTarget(xx,yy);
      if(q?.slot===a.slot){const before=point(),n0=b.completedScripts.length;b.interact(xx,yy);invalidate();const kinds=drain(choice),done=b.completedScripts.slice(n0);scripts.push(...done);log('talk',{id,slot:a.slot,x:xx,y:yy,before,after:point(),kinds,done});return;}
    }
  }
  const dirs=bfs(q=>Math.abs(q.x-a.p.x)<=3&&Math.abs(q.y-a.p.y)<=3);
  assert(dirs.length,'No visible click target '+id);
  for(const d of dirs.slice(0,8))input(d);
 }
 throw Error('Actor navigation budget '+id);
}

function door(id,ref){
 const a=actor(id);if(a.r.field08===3)return;
 for(let n=0;n<80;n++){
  stable();
  const {w,e,g}=current();const target=actor(id).slot,word=i=>w.actors[i]?.contactWord??e.entities.records[i].field18;
  let face;
  const dirs=bfs((a,w,e,g)=>{
   for(const [d,dx,dy] of delta){
    const q=probeOriginalField(g,a.x+dx,a.y+dy,w.leader.width,w.leader.height,!!(w.chnaControls.control&8));
    if(q.allowed)continue;
    const lead={...w.leader,offset:g.dataOffset+4*(a.y*g.width+a.x)};
    const hit=scanOriginalFieldContact(g,lead,d,!!(w.chnaControls.control&8));
    if(hit&&originalContactSlot(g,e.entities,hit.cell,word)===target){face=d;return true;}
   }return false;
  });
  if(dirs.length){for(const d of dirs.slice(0,12))input(d);continue;}
  const start=scripts.length;input(face);
  if(scripts.slice(start).some(q=>q.reference===ref))return;
  stable();const n0=b.completedScripts.length;b.talk();invalidate();const kinds=drain(),done=b.completedScripts.slice(n0);scripts.push(...done);
  log('door',{id,ref,kinds,done,point:point()});
  if(done.some(q=>q.reference===ref))return;
 }
 throw Error('Door approach budget');
}
function portal(target){
 const from=point().scene;go('portal',target);assert.equal(point().scene,target,'Portal from '+from);save('scene'+target);
}
function status(){const s=state(),party=current().w.chnaParty;return {...s,equipment:party.slots[4].equipment,calculated:party.slots[4].calculated,action:party.slots[4].actionId,cp:party.creativePoints};}
function report(error){
 const result={batch:161,scope:currentRestore?'Natural continuation from a current-policy checkpoint identified by seedSha256; ordinary field input, actual interactions, and ordinary world frames for waiting. No injected actor, state, item or result.':'Actual continuation from the natural Batch160 radio checkpoint. Navigation only issues ordinary field input and actual interactions; waiting advances ordinary world frames. No injected actor, state, item or result.',phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,...(currentRestore?{currentPolicy:305,seedSha256:sha256(seedText),checkpoints}: {})};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}
try{
 if(stage==='lab'){
  const itinerary=[222,223,201,476,478,480,484,493];
  const from=itinerary.indexOf(point().scene);assert(from>=0);
  phase='lab-journey';
  for(const target of itinerary.slice(from+1)){
   if(target===493){
    const {e}=current();if(e.entities.records.some(r=>r.field00===636&&r.field08!==3))door(636,119);
   }
   portal(target);
  }
  if(!b.committedScript.flags.includes(514)){
   phase='upgrade-request';
   const before=status();assert(before.inventory.some(x=>x.id===92));assert(before.equipment.includes(151));
   talkTo(10);stable();const after=status();
   assert(after.flags.includes(514));assert(after.records.includes(67));assert(!after.inventory.some(x=>x.id===92));assert(!after.equipment.includes(151));save('upgrade-start');
  }
  phase='upgrade-wait';
  if(!b.committedScript.flags.includes(516)){
   const t=current().w.globals.elapsedTime;
   if(t.hours<1){
    talkTo(10);stable();assert(!b.committedScript.flags.includes(516));save('upgrade-early');
   }
   // The timer advances only via the real field frame owner; never assign time.
   let i=0;
   for(;i<2200&&current().w.globals.elapsedTime.hours<1;i++){
    input(undefined);
    if(i%100===0)log('wait',{i,frame:b.frameCount,elapsed:current().w.globals.elapsedTime});
   }
   assert(current().w.globals.elapsedTime.hours>=1,'Elapsed clock budget');
   save('upgrade-ready');phase='upgrade-collect';
   talkTo(10);stable();
   assert(b.committedScript.flags.includes(516));assert(b.committedScript.inventory.some(x=>x.id===155));save('upgrade-reward');
  }
  phase='equip-upgrade';
  if(!status().equipment.includes(155)){
   b.openFieldItems('equipment');invalidate();if(b.phase==='script')drain();
   b.equipFieldItem(4,0,155);b.closeFieldItems();invalidate();
  }
  assert.equal(status().equipment[0],155);assert(!status().inventory.some(x=>x.id===155));save('equipped');
  phase='lab-complete';report();
 }else if(stage==='return'){
  phase='return-journey';
  const itinerary=[493,495,485,481,479,477,202];
  const from=itinerary.indexOf(point().scene);assert(from>=0);
  for(const target of itinerary.slice(from+1)){
   if(target===479){go('script',110);assert.equal(point().scene,479);save('scene479');}
   else portal(target);
  }
  phase='return-complete';report();
 }else{
  phase='rematch';
  assert.equal(point().scene,202);assert(b.committedScript.flags.includes(516));assert(!b.committedScript.flags.includes(517));
  assert.equal(status().equipment[0],155);
  b.openFieldItems('manufacture');b.manufactureDevelopment(2,20);b.closeFieldItems();invalidate();
  go('script',247);
  stable();assert(b.committedScript.flags.includes(517),'Rematch not won');
  assert(battles.some(r=>r.encounter===2&&r.outcome===2));
  const followup=b.committedWorld.world.entry(476).entities.records[8];
  assert.equal(followup.field00,10);assert.equal(followup.field08,16);assert.equal(followup.field14,196);
  save('rematch-victory');
  phase='rematch-complete';report();
 }
}catch(e){report(String(e));if(b.checkpointAvailable)save('partial');console.error(e.stack);process.exitCode=1;}
