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
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8)??'accept';
assert(['accept','road','hunt','return','radio'].includes(stage));
assert(b.committedScript.flags.includes(506));assert(b.checkpointAvailable);
if(stage==='accept'){assert.equal(b.committedWorld.entryId,202);assert.equal(initial,2068);assert(!b.committedScript.flags.includes(511));}
let phase='start';
const delta=[[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]];
let snapshot;
function invalidate(){snapshot=undefined;}
function current(){if(currentRestore&&snapshot)return snapshot;const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);return snapshot={w,e,g,p:offsetToTile(g,w.leader.offset)};}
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
 if(currentRestore)checkpoints.push({label,sha256:sha256(text),...state()});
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
function hunt(){
 const captures=[];let count=b.committedScript.inventory.find(x=>x.id===90)?.count??0;
 for(let n=0;n<1000&&count<7;n++){
   const {w,e,g,p}=current();
   assert.equal(e.headerOffset,res.catalog.entry(222).headerOffset);
   const pigs=new Set(e.entities.records.flatMap((r,i)=>i>=5&&r.field08===16&&[235,454].includes((w.actors[i]?.contactWord??r.field18)&0x7fff)?[i]:[]));
   const word=i=>w.actors[i]?.contactWord??e.entities.records[i].field18;
   let bump;
   // Real current footprint scan, including original hard contact.
   const dirs=bfs((a,world,entry,grid)=>{
     for(const [d,dx,dy] of delta){
       const lead={...world.leader,offset:grid.dataOffset+4*(a.y*grid.width+a.x)};
       const q=probeOriginalField(grid,a.x+dx,a.y+dy,lead.width,lead.height,!!(world.chnaControls.control&8));
       if(q.allowed||!(q.flags&0x0a000000))continue;
       const hit=scanOriginalFieldContact(grid,lead,d,!!(world.chnaControls.control&8));
       if(hit&&pigs.has(originalContactSlot(grid,entry.entities,hit.cell,word))){bump=d;return true;}
     }return false;
   },true);
   if(dirs===undefined){for(let i=0;i<10;i++)input(undefined);}
   else if(dirs.length)input(dirs[0]);
   else input(bump);
   const next=b.committedScript.inventory.find(x=>x.id===90)?.count??0;
   if(next>count){captures.push({before:count,after:next,point:point(),elapsed:b.committedWorld.globals.elapsedTime});log('pig',captures.at(-1));count=next;}
   if(n%40===0)log('pursuit',{n,count,point:point(),active:pigs.size,elapsed:w.globals.elapsedTime});
 }
 return {count,captures};
}
function report(error){
 const result={batch:160,scope:currentRestore?'Natural continuation from a current-policy checkpoint identified by seedSha256; legal field input, normal pointer interactions, actual battle and script events. No injected flags or actor data.':'Natural continuation from actually replayed Batch156 checkpoint; legal field input, normal pointer interactions, actual battle and script events. No injected flags or actor data.',phase,error,traceTail:b.trace.slice(-12),initial,final:state(),steps:moves.length,completed:scripts.length,battles,scripts,...(currentRestore?{currentPolicy:305,seedSha256:sha256(seedText),checkpoints}: {})};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result', {...result,scripts:undefined});
}
try{
 if(stage==='accept'){
   phase='accept-hunt';talkTo(427,0);
   assert(b.committedScript.recordIds.includes(65),'Pig quest not accepted');
   save('hunt');
 }
 if(['accept','road'].includes(stage)){phase='road-entry';go('portal',222);assert.equal(point().scene,222);save('road');}
 if(['accept','road','hunt'].includes(stage)){phase='hunt-capture';const h=hunt();log('hunt-result',h);assert.equal(h.count,7,'Capture budget exhausted');save('captured');}
 if(['accept','road','hunt','return'].includes(stage)){phase='hunt-return';go('portal',223);assert.equal(point().scene,223);talkTo(427,0);assert(b.committedScript.flags.includes(511),'Wire was not granted');save('wire');}
 phase='road-radio';go('portal',222);assert.equal(point().scene,222);
 if(!b.committedScript.flags.includes(509)){go('script',248);save('plot248');}
 if(!b.committedScript.flags.includes(524))go('script',250);
 assert(b.committedScript.flags.includes(524));save('radio');
 const w=b.committedWorld,s=b.committedScript;
 assert([509,510,511,524,788].every(f=>s.flags.includes(f)));
 assert.deepEqual(s.recordIds,[64,68]);
 assert.equal(s.inventory.find(x=>x.id===92)?.count,1);
 assert.equal(w.world.entry(493).entities.records[7].field14,199);
 assert.equal(w.world.entry(222).entities.records[0].field12,381);
 assert.equal(w.world.entry(222).entities.records[4].field00,0);
 phase='radio-complete';report();
}catch(e){report(String(e));if(b.checkpointAvailable)save('partial');console.error(e.stack);process.exitCode=1;}
