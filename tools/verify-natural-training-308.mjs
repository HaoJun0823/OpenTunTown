import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256,returnAvailability,restoredEvidence} from './natural-continuation-305.mjs';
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
import {probeOriginalField} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';

const seedText=fs.readFileSync(process.argv[3],'utf8');
let b=res.restoreCheckpoint(seedText);
const checkpoints=[];
let restoreOwner;
const moves=[],scripts=[],battles=[],resultDraws=[],initial=b.frameCount,output=process.argv[4];
assert(output&&!fs.existsSync(output),'Output report must be new');
assert(b.committedScript.flags.includes(517));assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8)??'training';
assert(['training','road','approach','duel','field-entry'].includes(stage));
const initialFlag=new Set(b.committedScript.flags);
assert.equal(b.phase,'field');
if(stage==='training'){
 const frozen=JSON.parse(fs.readFileSync(new URL('../docs/validation/natural-current-continuation-305.json',import.meta.url),'utf8'));
 const seed=frozen.checkpoints.find(c=>c.stage==='rematch/rematch-victory');
 assert(seed);assert.equal(sha256(seedText),seed.checkpointSha256,'Expected exact frozen Batch305 rematch checkpoint');
}
if(stage==='road')assert.equal(b.committedWorld.entryId,481);
if(['approach','duel','field-entry'].includes(stage))assert.equal(b.committedWorld.entryId,222);
if(stage==='duel')assert(!initialFlag.has(521)&&!initialFlag.has(522));
if(stage==='field-entry')assert(initialFlag.has(521)&&!initialFlag.has(522));
let snapshot;
function invalidate(){snapshot=undefined;}

let phase='start';
const delta=[[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]];
function current(){if(snapshot)return snapshot;const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);return snapshot={w,e,g,p:offsetToTile(g,w.leader.offset)};}
function point(){const {w,p}=current();return {scene:w.entryId,p,frame:b.frameCount,phase:b.phase};}
function party(){const q=b.committedWorld.chnaParty;return q.slots.filter((a,i)=>i===4||i<q.count).map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,level:a.level,mp:a.mp,maxMp:a.maxMp,skills:a.skills}));}
function state(){return {point:point(),flags:b.committedScript.flags,records:b.committedScript.recordIds,variables:b.committedScript.variables,inventory:b.committedScript.inventory,money:b.committedScript.money,party:party(),elapsed:b.committedWorld.globals.elapsedTime};}
function log(label,obj){console.log(label,JSON.stringify(obj));}
function settle(){
 const req=b.event,combat=b.beginBattle();combat.enableNativeFrames();let rounds=0;const skills=[];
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
     else{const target=v.enemies.filter(a=>a.active&&a.hp>0&&a.entityType!==3&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];assert(target);
       const caster=v.party.find(a=>a.key===v.ready.party);
       if(req.encounterId===4&&caster?.skills?.includes(8)&&caster.mp>=10){
         const a=combat.scriptedStock(8,target.key,true,true);
         assert.equal(a.sharedSkillUse?.skillId,8);assert.equal(a.sharedSkillUse.mpBefore-a.sharedSkillUse.mpAfter,10);
         skills.push({source:caster.key,target:target.key,use:a.sharedSkillUse,kind:a.result.kind,amount:a.result.amount});
         log('learned-skill',skills.at(-1));
       }else combat.scriptedAttack(target.key);}
   }else if(v.ready.enemy){const turn=combat.scriptedEnemy(true,true);assert.equal(turn.kind,'action',turn.blocked?.reason);}
   else throw Error('No ready actor');
   combat.complete();
 }
 const result=combat.result();
 if(req.encounterId===4)log('native-result-bank',{actors:combat.nativeFrameSnapshot?.actors.map(a=>({slot:a.slot,id:a.id,type:a.type,hp:a.hp,phase:a.phaseWord>>>16,flags:a.flags,locks:a.targetLocks,pathSlot:a.pathSlot,position:a.position,target:a.target,animation:a.animation,variant:a.variant,frame:a.frame,screenX:a.screenX,screenY:a.screenY})),busyPaths:Object.entries(combat.nativePathPoolSnapshot??{}).filter(([k,v])=>v.busy).map(([k])=>k)});
 battles.push({encounter:req.encounterId,outcome:result.outcome,actions:result.actions,ticks:combat.snapshot.ticks,reward:result.reward,skills});
 log('battle',battles.at(-1));
 assert.equal(result.outcome,2,'Current natural route requires victory');
 assert(!restoreOwner,'Previous victory not confirmed');
 restoreOwner={encounter:req.encounterId,scene:req.sceneId,evacuatedSlots:combat.battleEntryGeometry?.evacuated.map(a=>a.slot)??[],waits:0,battle:battles.at(-1)};
 b.resumeBattle(false,false,false,true);
}
function drain(choice=0){
 const kinds={};
 for(let i=0;b.phase==='script'&&i<10000;i++){
   const ev=b.event;assert(ev);kinds[ev.kind]=(kinds[ev.kind]??0)+1;
   if(ev.kind==='battle')settle();
   else{
     if(ev.kind==='wait'&&ev.resultMapRestored){
       assert(restoreOwner,'Restore without victory owner');assert(!b.checkpointAvailable);
       restoreOwner.waits++;restoreOwner.returnInfo=returnAvailability(b,restoreOwner.evacuatedSlots);
     }
     if(ev.kind==='wait'&&b.resultBattleFrame){
       const view=b.resultBattleFrame;
       const image=renderOriginalBattleFrame(res,b.displayWorld,view,b.screenText);
       assert.equal(image.rgba.length,320*200*4);
       resultDraws.push({rgba:sha256(image.rgba),actors:view.actors.length,positions:view.actors.filter(a=>a.slot>=5).map(a=>({slot:a.slot,x:a.screenX,y:a.screenY}))});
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
 checkpoints.push({label,sha256:sha256(text),...status()});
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
  if(stage==='approach'&&point().p.x<=75)return;
  if(kind==='portal'&&point().scene!==sc)return;
  if(kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;
  const {e,g}=current(),region=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind===kind&&(kind==='portal'?r.action.entryId:r.action.scriptId)===target);
  assert(region,'Missing original region '+target);
  const dirs=bfs((a,w,e,g)=>{
   const cell=firstRegionCell(g,a.x,a.y,w.leader.width,w.leader.height);return cell&&containsTile(region,cell.x,cell.y);
  });
  log('route',{kind,target,point:point(),steps:dirs.length});
  if(!dirs.length){input(6);continue;}
  for(const d of dirs){const a=point(),q=input(d);if(stage==='approach'&&q.p.x<=75)return;if(q.scene!==sc||kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;if(q.p.x===a.p.x&&q.p.y===a.p.y)break;}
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

function portal(target){
 const from=point().scene;go('portal',target);assert.equal(point().scene,target,'Portal from '+from);save('scene'+target);
}
function status(){const s=state(),party=current().w.chnaParty;return {...s,equipment:party.slots[4].equipment,calculated:party.slots[4].calculated,action:party.slots[4].actionId,cp:party.creativePoints};}

function report(error){
 const result={batch:308,currentPolicy:308,seedSha256:sha256(seedText),scope:'Natural continuation from verified current-policy checkpoints; ordinary field movement, pointer interaction, original movie events and native battle actions. No injected attributes, flags, items or results.',stage,phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,resultDraws,checkpoints};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}
try{
 if(stage==='training'){
  phase='bridge-training';
  const itinerary=[202,201,476];
  const i=itinerary.indexOf(point().scene);assert(i>=0);
  for(const target of itinerary.slice(i+1))portal(target);
  const before=party().find(a=>a.id===435);assert(!before.skills.includes(8));
  talkTo(10);stable();
  assert.equal(point().scene,481);assert(party().find(a=>a.id===435).skills.includes(8));assert.equal(b.committedScript.variables[0],13);
  save('trained');phase='training-complete';report();
 }else if(stage==='road'){
  phase='duel-road';
  assert(party().find(a=>a.id===435).skills.includes(8));
  const itinerary=[481,479,477,202,222];
  const i=itinerary.indexOf(point().scene);assert(i>=0);
  for(const target of itinerary.slice(i+1)){
   if(target===479){go('script',110);assert.equal(point().scene,479);save('scene479');}
   else portal(target);
  }
  phase='road-complete';report();
 }else if(stage==='approach'){
  phase='pre-duel-approach';assert.equal(point().scene,222);go('script',250);stable();
  assert(!b.committedScript.flags.includes(521));save('near-duel');phase='approach-complete';report();
 }else if(stage==='duel'){
  phase='duel';
  assert.equal(point().scene,222);assert(party().find(a=>a.id===435).skills.includes(8));
  go('script',250);stable();
  const won=b.committedScript.flags.includes(521);const lost=b.committedScript.flags.includes(522);
  assert(battles.some(r=>r.encounter===4),'Original duel was not entered');
  assert(won&&!lost,'Original duel victory suffix did not commit');
  assert(battles.some(r=>r.encounter===4&&r.skills.some(k=>k.use.skillId===8)),'Learned skill was not actually used in duel');
  save('duel-victory');phase='duel-victory';report();
 }else{
  phase='field-entry';
  assert(b.committedScript.flags.includes(521));assert.equal(point().scene,222);
  portal(300);
  const active=current().e.entities.records.filter(r=>r.field08===22);
  assert(active.length>=4);
  phase='field-entry-complete';report();
 }
}catch(e){if(b.checkpointAvailable)save('partial');report(String(e));console.error(e.stack);process.exitCode=1;}
