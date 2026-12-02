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
const b=res.restoreCheckpoint(fs.readFileSync(seedArg,'utf8'));
assert(b.committedScript.flags.includes(524),'Expected the committed training/campaign checkpoint');
const moves=[],scripts=[],battles=[],resultDraws=[],zeroPowerWitnesses=[],initial=b.frameCount,output=process.argv[4];
assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8)??'grass';
assert(['grass','dogs','materials','capture','reward','guess','combine','rematch'].includes(stage));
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
 const req=b.event,combat=b.beginBattle();combat.enableNativeFrames();let rounds=0;const skills=[];let specialUsed=false;
 for(;rounds<250&&!combat.snapshot.outcome;rounds++){
   combat.advance(10000);
   // Ordinary and timed presentations belong to the same live host.
   let present=0;
   while((combat.battlePresentationEvent||combat.battleCallbackPending)&&present++<2000)b.advance();
   if(combat.battlePresentationEvent||combat.battleCallbackPending)throw Error('Battle presentation budget');
   const v=combat.snapshot;if(v.blocked)throw Error(v.blocked.reason);if(v.outcome)break;
   if(v.ready.party){
     const allies=v.party.filter(a=>a.active&&a.hp>0&&a.entityType!==3).sort((a,c)=>a.hp-c.hp);
     const patient=allies.find(a=>a.maxHp-a.hp>=9&&a.hp<=Math.max(12,Math.floor(a.maxHp*.42)));
     const special=req.encounterId===5&&!specialUsed&&v.inventory.some(x=>x.id===124&&x.count>0)&&v.enemies.find(x=>x.entityId===560&&x.hp>0);
     if(special){
       const a=combat.scriptedStock(124,special.key,false,true),after=combat.snapshot.enemies.find(x=>x.key===special.key);
       assert.equal(after.maxHp,5);assert.deepEqual(after.stocks[3],{itemId:0,count:0});specialUsed=true;
       const witness={kind:'item124',target:special.key,before:special.hp,after:after.hp,maxHp:after.maxHp,amount:a.result.amount,itemUse:a.partyItemUse};skills.push(witness);log('natural-special',witness);
     }else if(patient&&v.inventory.some(x=>x.id===331&&x.count>0))combat.scriptedStock(331,patient.key,false,true);
     else{const target=v.enemies.filter(a=>a.active&&a.hp>0&&a.entityType!==3&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];assert(target);
       const caster=v.party.find(a=>a.key===v.ready.party);
       if(req.encounterId===4&&caster?.skills?.includes(8)&&caster.mp>=10){
         const a=combat.scriptedStock(8,target.key,true,true);
         assert.equal(a.sharedSkillUse?.skillId,8);assert.equal(a.sharedSkillUse.mpBefore-a.sharedSkillUse.mpAfter,10);
         skills.push({source:caster.key,target:target.key,use:a.sharedSkillUse,kind:a.result.kind,amount:a.result.amount});
         log('learned-skill',skills.at(-1));
       }else combat.scriptedAttack(target.key);}
   }else if(v.ready.enemy){
     const turn=combat.scriptedEnemy(true,true);
     if(turn.kind!=='action')log('blocked-turn',{turn,ready:v.ready,enemies:v.enemies,rounds});
     assert.equal(turn.kind,'action',turn.blocked?.reason);
     const a=turn.action;
     if(a.stockUse&&a.result.kind==='noop'&&a.phase15?.state.numeric?.hits.length===0){
       const prior=v.enemies.find(x=>x.key===a.source),after=combat.snapshot.enemies.find(x=>x.key===a.source);
       assert(prior&&after);const index=a.decision.index;
       assert.equal(prior.stocks[index].count,a.stockUse.before);
       assert.equal(after.stocks[index].count,a.stockUse.after);
       assert.equal(a.stockUse.before-a.stockUse.after,1);
       const witness={source:a.source,entityId:prior.entityId,target:a.target,itemId:a.stockUse.itemId,actionId:a.stockUse.actionId,
         stockBefore:a.stockUse.before,stockAfter:a.stockUse.after,callbacks:a.phase15.callbacks,
         globalUpdates:a.phase15.state.frameUpdates,numericHits:a.phase15.state.numeric.hits.length,amount:a.result.amount,
         round:rounds,ticks:combat.snapshot.ticks,rngBefore:v.rngCursor,rngAfter:combat.snapshot.rngCursor};
       zeroPowerWitnesses.push(witness);log('zero-power-action',witness);
       if(process.argv.includes('--witness-zero-power')){
         combat.complete();assert(!combat.snapshot.pending&&!combat.snapshot.blocked);
         assert(a.phase15.state.actors.every(x=>!(x.flags&0x14000000)));
         fs.writeFileSync(output,JSON.stringify({batch:171,scope:'Natural checkpoint, actual enemy decision and zero-power script completion. Battle not settled.',request:req,witness,after:{actions:combat.snapshot.actions,ticks:combat.snapshot.ticks}},null,2)+'\n');
         console.log('Zero-power witness complete; deliberately stop without assigning a battle outcome.');
         process.exit(0);
       }
     }
   }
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
 const result={batch:171,scope:'Continuation of the new-game natural campaign checkpoint, ordinary movement, original contacts and combat inputs; no injected flags, items, position or result.',phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,resultDraws,zeroPowerWitnesses};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}

function finish(label){save(label);phase=label;report();}
try{
 if(stage==='grass'){
   phase='grass-road';
   assert.equal(point().scene,306);portal(308);portal(307);
   finish('grass-road');
 }else if(stage==='dogs'){
   assert.equal(point().scene,307);phase='dogs-first';
   save('before-dogs');go('script',320);finish('dogs-first-complete');
 }else if(stage==='materials'){
   assert.equal(point().scene,306);phase='museum';
   portal(308);portal(305);portal(329);
   // Optional resident conversations are not quest prerequisites; residents can migrate.
   talkTo(7114,0);
   assert(b.committedScript.flags.includes(713));save('quest');
   portal(331);portal(328);finish('quest-accepted');
 }else if(stage==='capture'){
   phase='capture';assert.equal(point().scene,328);
   portal(306);talkTo(438);assert(b.committedScript.flags.includes(703));
   assert(b.committedScript.inventory.some(x=>x.id===120));finish('captured');
 }else if(stage==='guess'){
   phase='guess';assert(b.committedScript.inventory.some(x=>x.id===123));
   const itinerary=[329,331,328,307,340,353],from=itinerary.indexOf(point().scene);assert(from>=0||point().scene===354);
   if(from>=0)for(const target of itinerary.slice(from+1)){
     if(point().scene===340&&current().e.entities.records.some(r=>r.field00===93&&r.field08!==3))break;
     portal(target);
   }
   if(point().scene===353&&!current().e.entities.records.some(r=>r.field00===93&&r.field08!==3))portal(354);
   talkTo(93,[0,0,1,2,0,3,7,0]);assert(b.committedScript.flags.includes(901));finish('guessed');
 }else if(stage==='combine'){
   phase='combine';assert(b.committedScript.inventory.some(x=>x.id===122)&&b.committedScript.inventory.some(x=>x.id===123));
   b.openFieldItems('combination');drain();const q=b.combineFieldItems(122,123);assert.equal(q.recipe.result,124);b.closeFieldItems();
   assert(b.committedScript.inventory.some(x=>x.id===124));finish('combined');
 }else if(stage==='rematch'){
   phase='dogs-with-materials';assert(b.committedScript.inventory.some(x=>x.id===124));
   const itinerary=[353,354,341],from=itinerary.indexOf(point().scene);assert(from>=0);
   for(const target of itinerary.slice(from+1))portal(target);
   save('before-dogs');go('script',320);assert(battles.some(x=>x.encounter===5&&x.outcome===2));finish('dogs-victory');
 }else{
   phase='reward';const route=[306,308,305,329],from=route.indexOf(point().scene);assert(from>=0);
   for(const target of route.slice(from+1))portal(target);
   talkTo(7114);assert(b.committedScript.inventory.some(x=>x.id===123));finish('rewarded');
 }
}catch(e){report(String(e));if(b.checkpointAvailable)save('partial');console.error(e.stack);process.exitCode=1;}
