import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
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

const seedArg=process.argv[3];
let b=seedArg==='diagnostic'?res.diagnosticRoom(306):seedArg.startsWith('diagnostic:')?res.diagnosticRoom(Number(seedArg.slice(11))):res.restoreCheckpoint(fs.readFileSync(seedArg,'utf8'));
const moves=[],scripts=[],battles=[],resultDraws=[],initial=b.frameCount,output=process.argv[4];
assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8)??'houses';
assert(['houses','pigs','museum','capture','reward','museum-direct','room-direct','museum-return','guess'].includes(stage));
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
 log('battle',battles.at(-1));b.resumeBattle();
}
function drain(choice=0){
 const kinds={};
 for(let i=0;b.phase==='script'&&i<10000;i++){
   const ev=b.event;assert(ev);kinds[ev.kind]=(kinds[ev.kind]??0)+1;
   if(ev.kind==='battle')settle();
   else{
     if(ev.kind==='wait'&&b.resultBattleFrame){
       const view=b.resultBattleFrame;
       if(!resultDraws.length){
         const image=renderOriginalBattleFrame(res,b.displayWorld,view,b.screenText);
         assert.equal(image.rgba.length,320*200*4);
       }
       resultDraws.push({actors:view.actors.length,positions:view.actors.filter(a=>a.slot>=5).map(a=>({slot:a.slot,x:a.screenX,y:a.screenY}))});
     }
     let selected;
    if(ev.kind==='choice'){
      if(Array.isArray(choice)){assert(choice.length,'Missing explicit choice');selected=choice.shift();}
      else selected=choice;
      assert(Number.isInteger(selected)&&selected>=0&&selected<ev.options.length);
      log('choice',{index:selected,count:ev.options.length,target:ev.options[selected].target});
    }
    b.advance(selected);
   }
 }
 assert.equal(b.phase,'field',b.reason??'script budget');return kinds;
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
  },true);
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
  const dirs=bfs(q=>Math.abs(q.x-a.p.x)<=3&&Math.abs(q.y-a.p.y)<=3,true);
  if(!dirs?.length){input(undefined);continue;}
  for(const d of dirs.slice(0,8))input(d);
 }
 throw Error('Actor navigation budget '+id);
}

function portal(target){
 const from=point().scene;go('portal',target);assert.equal(point().scene,target,'Portal from '+from);save('scene'+target);
}
function status(){const s=state(),party=current().w.chnaParty;return {...s,equipment:party.slots[4].equipment,calculated:party.slots[4].calculated,action:party.slots[4].actionId,cp:party.creativePoints};}

function report(error){
 const result={batch:165,scope:'Independent original-resource diagnostic task chain or its genuine checkpoint, no injected flag, item, position or result. Not the Batch163 natural campaign.',phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,resultDraws};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}

function finish(label){save(label);phase=label;report();}
try{
 if(stage==='houses'){
   phase='old-man-home';assert.equal(point().scene,306);
   portal(312);portal(320);talkTo(534);assert(b.committedScript.flags.includes(913));save('old-man');
   portal(322);portal(318);
   phase='couple-home';portal(309);talkTo(1037);talkTo(1038);
   assert(b.committedScript.flags.includes(892));assert(b.committedScript.flags.includes(895));save('couple');
   portal(317);phase='hansen-home';portal(311);portal(314);
   talkTo(49);assert(b.committedScript.flags.includes(885));portal(315);portal(361);
   talkTo(1034);talkTo(1035);assert(b.committedScript.flags.includes(907));assert(b.committedScript.flags.includes(911));
   save('hansen');portal(362);portal(313);finish('houses-complete');
 }else if(stage==='pigs'){
   phase='pig-house';assert.equal(point().scene,313);
   portal(310);talkTo(442);talkTo(442);
   assert(b.committedScript.flags.includes(800));assert(b.committedScript.flags.includes(801));
   save('pigs-talked');portal(316);finish('pigs-complete');
 }else if(stage==='museum'||stage==='museum-direct'){
   phase='museum';
   if(stage==='museum'){assert.equal(point().scene,316);portal(308);portal(305);portal(329);}
   else assert.equal(point().scene,329);
   talkTo(370);talkTo(1039,1);talkTo(7114,0);
   assert(b.committedScript.flags.includes(713));assert(b.committedScript.recordIds.includes(125));
   save('quest');portal(331);portal(328);finish('quest-accepted');
 }else if(stage==='capture'){
   phase='capture';assert.equal(point().scene,328);
   portal(306);talkTo(438);assert(b.committedScript.flags.includes(703));
   assert(b.committedScript.inventory.some(x=>x.id===120));assert(b.committedScript.recordIds.includes(126));
   finish('captured');
 }else if(stage==='museum-return'){
   phase='leave-museum';assert.equal(point().scene,329);assert(b.committedScript.flags.includes(713));
   portal(331);portal(328);finish('quest-accepted');
 }else if(stage==='room-direct'){
   phase='isolated-interior';
   const id=point().scene,first={320:534,309:1037,314:49,361:1034,310:442}[id];assert(first);
   talkTo(first);
   if(id===309)talkTo(1038);if(id===361)talkTo(1035);if(id===310)talkTo(442);
   finish('interior-dialogue');
 }else if(stage==='guess'){
   phase='guess';assert(b.committedScript.inventory.some(x=>x.id===123));
   const itinerary=[329,331,328,307,340,353],from=itinerary.indexOf(point().scene);assert(from>=0||point().scene===354);
   if(from>=0)for(const target of itinerary.slice(from+1)){
     // Residents follow original MAPW schedules. Use the live
     // actor record in the hall if it is already present there.
     if(point().scene===340&&current().e.entities.records.some(r=>r.field00===93&&r.field08!==3))break;
     portal(target);
   }
   if(point().scene===353&&!current().e.entities.records.some(r=>r.field00===93&&r.field08!==3))portal(354);
   talkTo(93,[0,0,1,2,0,3,7,0]);
   assert(b.committedScript.flags.includes(901));
   assert(b.committedScript.inventory.some(x=>x.id===122));
   finish('guessed');
 }else{
   phase='reward';const route=[306,308,305,329],from=route.indexOf(point().scene);assert(from>=0);
   for(const target of route.slice(from+1))portal(target);
   const audio=b.committedScript.audio;
   assert.deepEqual(audio.current,audio.saved);
   talkTo(7114);assert(b.committedScript.inventory.some(x=>x.id===123));
   assert(!b.committedScript.inventory.some(x=>x.id===120));assert(!b.committedScript.recordIds.includes(126));
   assert.deepEqual(b.committedScript.audio,audio);finish('rewarded');
 }
}catch(e){report(String(e));if(b.checkpointAvailable)save('partial');console.error(e.stack);process.exitCode=1;}
