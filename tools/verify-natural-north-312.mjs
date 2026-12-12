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
import {probeOriginalField,scanOriginalFieldContact,originalContactSlot} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';

const seedArg=process.argv[3];
const seedText=fs.readFileSync(seedArg,'utf8');
const b=res.restoreCheckpoint(seedText);
const checkpoints=[],contacts=[],talks=[],regionWrites=[],partyChanges=[],scriptEvents={},faWitnesses=[];
const originalStep=res.animations.step;
res.animations.step=function(...args){
 const q=originalStep.apply(this,args),prior=args[0];
 if(args[3]===true&&!prior.party&&!args[1]&&q.commands.includes(0xfa)){
   const row={hostFrame:b.frameCount,committedScene:b.committedWorld.entryId,id:prior.id,direction:prior.direction,
     before:prior.frame,after:q.cursor.frame,flagsBefore:prior.flags,flagsAfter:q.cursor.flags,commands:q.commands.slice()};
   assert(q.cursor.flags&0x20000000,'GF FA must set marker');
   faWitnesses.push(row);
 }
 return q;
};
let restoreOwner;
assert(b.committedScript.flags.includes(524),'Expected the committed training/campaign checkpoint');
const moves=[],scripts=[],battles=[],resultDraws=[],zeroPowerWitnesses=[],initial=b.frameCount,output=process.argv[4];
assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8);
assert(['white','reunion','assembly','north-road','north-battles','hunt','scene105'].includes(stage),'Unknown stage');
assert(output&&!fs.existsSync(output),'Output report must be new');
assert.equal(b.phase,'field');
assert.equal(b.committedWorld.entryId,({white:306,reunion:480,assembly:477,'north-road':344,'north-battles':366,hunt:366,scene105:366})[stage]);
if(stage==='white'){
 const index=JSON.parse(fs.readFileSync(new URL('../docs/validation/natural-current-continuation-311.json',import.meta.url),'utf8'));
 const expected=index.checkpoints.find(c=>c.stage==='orc6/orc6-victory');
 assert(expected);assert.equal(sha256(seedText),expected.checkpointSha256,'Expected frozen Batch311 seed');
}
const initialParty=b.committedWorld.chnaParty.count;
let snapshot;
function invalidate(){snapshot=undefined;}

let phase='start';
const delta=[[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]];
function current(){if(snapshot)return snapshot;const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);return snapshot={w,e,g,p:offsetToTile(g,w.leader.offset)};}
function point(){const {w,p}=current();return {scene:w.entryId,p,frame:b.frameCount,phase:b.phase};}
function party(){const q=b.committedWorld.chnaParty;return q.slots.filter((a,i)=>i===4||i<q.count).map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,level:a.level,mp:a.mp,maxMp:a.maxMp,skills:a.skills}));}
function state(){return {point:point(),flags:b.committedScript.flags,records:b.committedScript.recordIds,variables:b.committedScript.variables,inventory:b.committedScript.inventory,money:b.committedScript.money,party:party(),elapsed:b.committedWorld.globals.elapsedTime,regionConversation:b.committedWorld.regionConversation??null,partyCount:b.committedWorld.chnaParty.count};}
function log(label,obj){console.log(label,JSON.stringify(obj));}
function settle(){
 const req=b.event;log('battle-start',{request:req,point:point()});const combat=b.beginBattle();combat.enableNativeFrames();let rounds=0;const skills=[];let specialUsed=false;
 for(;rounds<250&&!combat.snapshot.outcome;rounds++){
   if(rounds%10===0)log('battle-progress',{encounter:req.encounterId,rounds,ticks:combat.snapshot.ticks});
   combat.advance(10000);
   // Ordinary and timed presentations belong to the same live host.
   let present=0;
   while((combat.battlePresentationEvent||combat.battleCallbackPending)&&present++<2000)b.advance();
   if(combat.battlePresentationEvent||combat.battleCallbackPending)throw Error('Battle presentation budget');
   const v=combat.snapshot;if(v.blocked)throw Error(v.blocked.reason);if(v.outcome)break;
   if(v.ready.party){
     const allies=v.party.filter(a=>a.active&&a.hp>0&&a.entityType!==3).sort((a,c)=>a.hp-c.hp);
     const patient=allies.find(a=>a.maxHp-a.hp>=9&&a.hp<=Math.max(12,Math.floor(a.maxHp*.42)));
     const special=!specialUsed&&v.inventory.some(x=>x.id===124&&x.count>0)&&v.enemies.find(x=>x.entityId===560&&x.hp>0);
     if(special){
       const a=combat.scriptedStock(124,special.key,false,true),after=combat.snapshot.enemies.find(x=>x.key===special.key);
       assert.equal(special.entityId,560);assert.equal(special.maxHp,36896);
       assert.equal(a.partyItemUse.itemId,124);assert.equal(a.partyItemUse.actionId,48);
       assert.equal(a.partyItemUse.before,a.partyItemUse.after);
       assert.equal(after.effectMask>>>31,0);
       assert.deepEqual(after.stocks.filter((_,i)=>i!==3),special.stocks.filter((_,i)=>i!==3));
       assert.equal(a.phase15.phase,11);assert(a.phase15.temporary.released);assert.equal(a.phase15.state.numeric.hits.length,1);
       assert.equal(after.maxHp,5);assert.deepEqual(after.stocks[3],{itemId:0,count:0});specialUsed=true;
       const witness={kind:'item124',target:special.key,entityId:special.entityId,before:special.hp,beforeMaxHp:special.maxHp,after:after.hp,maxHp:after.maxHp,stock3Before:special.stocks[3],stock3After:after.stocks[3],otherStocksPreserved:true,phase:a.phase15.phase,numericHits:a.phase15.state.numeric.hits.length,temporaryReleased:a.phase15.temporary.released,callbacks:a.phase15.callbacks,frameUpdates:a.phase15.state.frameUpdates,amount:a.result.amount,itemUse:a.partyItemUse};skills.push(witness);log('natural-special',witness);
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

     }
   }
   else throw Error('No ready actor');
   combat.complete();
 }
 const result=combat.result();
 if(req.encounterId===4)log('native-result-bank',{actors:combat.nativeFrameSnapshot?.actors.map(a=>({slot:a.slot,id:a.id,type:a.type,hp:a.hp,phase:a.phaseWord>>>16,flags:a.flags,locks:a.targetLocks,pathSlot:a.pathSlot,position:a.position,target:a.target,animation:a.animation,variant:a.variant,frame:a.frame,screenX:a.screenX,screenY:a.screenY})),busyPaths:Object.entries(combat.nativePathPoolSnapshot??{}).filter(([k,v])=>v.busy).map(([k])=>k)});
 battles.push({encounter:req.encounterId,outcome:result.outcome,actions:result.actions,ticks:combat.snapshot.ticks,reward:result.reward,skills,finalParty:combat.snapshot.party.filter(a=>a.active&&a.entityType!==3).map(a=>({key:a.key,entityId:a.entityId,hp:a.hp,maxHp:a.maxHp})),request:req});
 log('battle',battles.at(-1));
 assert.equal(result.outcome,2,'Natural route requires actual victory');
 assert(!restoreOwner,'Previous victory not confirmed');
 restoreOwner={encounter:req.encounterId,scene:req.sceneId,evacuatedSlots:combat.battleEntryGeometry?.evacuated.map(a=>a.slot)??[],waits:0,battle:battles.at(-1)};
 b.resumeBattle(false,false,false,true);
}
function drain(choice=0){
 const kinds={};
 for(let i=0;b.phase==='script'&&i<10000;i++){
   const ev=b.event;assert(ev);kinds[ev.kind]=(kinds[ev.kind]??0)+1;scriptEvents[ev.kind]=(scriptEvents[ev.kind]??0)+1;
   if(ev.kind==='dialogue'&&process.argv.includes('--dialogue-log'))log('dialogue',ev.text);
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
 assert.equal(b.phase,'field',b.reason??'script budget');
 if(restoreOwner){restoreOwner.battle.currentRestore=restoredEvidence(b,restoreOwner);log('formal restore',restoreOwner.battle.currentRestore);restoreOwner=undefined;}
 return kinds;
}
function transactionState(){
 const w=b.committedWorld,q=w.chnaParty;
 return {regionConversation:w.regionConversation??null,party:q.slots.flatMap((a,i)=>i===4||i<q.count?[{slot:i,id:a.id}]:[])};
}
function observe(before,after,done,kinds){
 if(before.regionConversation!==after.regionConversation){
   const row={point:point(),before:before.regionConversation,after:after.regionConversation,done};
   regionWrites.push(row);log('region-register',row);
 }
 if(JSON.stringify(before.party)!==JSON.stringify(after.party)){
   const row={point:point(),before:before.party,after:after.party,done,kinds};
   partyChanges.push(row);log('party-change',row);
 }
}
function input(d){
 const before=point(),n=b.completedScripts.length,prior=transactionState();
 b.tick(d);invalidate();const kinds=drain(),after=point(),done=b.completedScripts.slice(n);
 moves.push({d,before,after,kinds,done});scripts.push(...done);observe(prior,transactionState(),done,kinds);
 if(Object.keys(kinds).length||before.scene!==after.scene)log('input',{d,before,after,kinds,done,flags:b.committedScript.flags.slice(-15)});
 return after;
}
function stable(){for(let i=0;!b.checkpointAvailable&&i<100;i++)input(undefined);assert(b.checkpointAvailable);}
function save(label){
 stable();const text=b.exportCheckpoint();assert.equal(res.restoreCheckpoint(text).exportCheckpoint(),text);
 fs.writeFileSync(output+'.'+label+'.checkpoint',text,{flag:'wx'});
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
      if(q?.slot===a.slot){const before=point(),n0=b.completedScripts.length,prior=transactionState();b.interact(xx,yy);invalidate();const kinds=drain(choice),done=b.completedScripts.slice(n0);scripts.push(...done);observe(prior,transactionState(),done,kinds);const witness={id,slot:a.slot,x:xx,y:yy,before,after:point(),kinds,done};talks.push(witness);log('talk',witness);return;}
    }
  }
  const dirs=bfs(q=>Math.abs(q.x-a.p.x)<=(stage==='north-road'||stage==='north-battles'||stage==='hunt'?10:3)&&Math.abs(q.y-a.p.y)<=3,true);
  if(!dirs?.length){input(undefined);continue;}
  for(const d of dirs.slice(0,8))input(d);
 }
 throw Error('Actor navigation budget '+id);
}

// Find an ordinary blocked step whose native contact scan selects the
// requested actor. The actual input and script dispatch remain in the engine.
function bump(id){
 for(let n=0;n<120;n++){
  const a=actor(id),{w,g,e}=current();let selected;
  function directionAt(p){
   const strict=!!(w.chnaControls.control&8),lead={...w.leader,offset:g.dataOffset+4*(p.y*g.width+p.x)};
   for(const [d,dx,dy] of delta){
    const probe=probeOriginalField(g,p.x+dx,p.y+dy,lead.width,lead.height,strict);
    if(probe.allowed||!(probe.flags&0x0a000000))continue;
    const hit=scanOriginalFieldContact(g,lead,d,strict);
    if(hit&&originalContactSlot(g,e.entities,hit.cell,i=>w.actors[i]?.contactWord??e.entities.records[i].field18)===a.slot)return d;
   }
  }
  const dirs=bfs(p=>{const d=directionAt(p);if(d===undefined)return false;selected=d;return true;},true);
  if(!dirs){input(undefined);continue;}
  if(dirs.length){for(const d of dirs.slice(0,8))input(d);continue;}
  const ref=(w.actors[a.slot]?.contactWord??a.r.field18)&0x7fff,old=scripts.length;
  input(selected);
  if(scripts.slice(old).some(q=>q.reference===ref)){const witness={id,slot:a.slot,direction:selected,ref,point:point(),done:scripts.slice(old)};contacts.push(witness);log('bump',witness);return;}
 }
 throw Error('Contact navigation budget '+id);
}
// Deliberately seek the actual original live encounter actor, rather
// than expect a battle just because an unrelated NPC was spoken to.
// Stay on the road until near the moving target, then use real field steps.
function pursueReference(reference){
 const initial=battles.length;
 for(let n=0;n<500;n++){
   if(battles.length>initial)return;
   const {w,e,g,p}=current(),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field08===22&&(r.field14&0x7fff)===reference);
   assert(slot>=5,'Original encounter actor not active: '+reference);
   const r=e.entities.records[slot],a=offsetToTile(g,e.entities.prefixValues[slot]);
   if(n%12===0)log('pursuit',{n,slot,id:r.field00,reference,behavior:r.field12,player:p,enemy:a});
   const dx=a.x-p.x,dy=a.y-p.y;
   const dirs=Math.abs(dx)>12
     ?bfs(q=>Math.abs(q.x-a.x)<=12&&q.y===p.y,true)
     :bfs(q=>Math.abs(q.x-a.x)<=1&&Math.abs(q.y-a.y)<=1,true);
   if(dirs?.length)input(dirs[0]);
   else input(n%3===0?undefined:Math.abs(dx)>=Math.abs(dy)&&dx?dx<0?4:6:dy?dy<0?0:2:undefined);
   stable();
 }
 throw Error('Natural encounter pursuit budget '+reference);
}
function portal(target){
 const from=point().scene;go('portal',target);assert.equal(point().scene,target,'Portal from '+from);save('scene'+target);
}
function status(){const s=state(),party=current().w.chnaParty;return {...s,equipment:party.slots[4].equipment,calculated:party.slots[4].calculated,action:party.slots[4].actionId,cp:party.creativePoints};}

function report(error){
 const result={batch:312,currentPolicy:312,stage,seedSha256:sha256(seedText),scope:'Continuation of the new-game natural campaign checkpoint, ordinary movement, original contacts and combat inputs; no injected flags, items, position or result.',phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,resultDraws,zeroPowerWitnesses,checkpoints,contacts,talks,regionWrites,partyChanges,scriptEvents,faWitnesses};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}

function finish(label){save(label);phase=label;report();}
try{
 phase=stage;
 if(stage==='white'){
   assert.equal(b.committedWorld.regionConversation,324);
   assert(b.committedScript.recordIds.includes(79));
   assert(!party().some(a=>a.id===562||a.id===563));
   portal(308);portal(301);go('script',258);
   assert.equal(point().scene,480);
   assert(party().some(a=>a.id===562));assert.equal(party().length,3);
   assert(b.committedScript.recordIds.includes(63));
   assert(faWitnesses.some(w=>w.id===1098&&w.direction===6&&w.flagsAfter&0x20000000),'Missing actual GF1098 FA witness');
   finish('white-complete');
 }else if(stage==='reunion'){
   assert(party().some(a=>a.id===562));portal(481);go('script',110);portal(477);go('script',135);
   assert.equal(point().scene,477);assert(b.committedScript.recordIds.includes(88));finish('reunion-complete');
 }else if(stage==='assembly'){
   assert(party().some(a=>a.id===562)&&!party().some(a=>a.id===563));
   portal(202);portal(222);portal(300);portal(344);go('script',330);
   assert.equal(point().scene,344);assert(party().some(a=>a.id===562)&&party().some(a=>a.id===563));assert.equal(party().length,4);
   assert(b.committedScript.recordIds.includes(89));finish('assembled');
 }else if(stage==='north-road'){
   assert(b.committedScript.recordIds.includes(89));
   portal(364);talkTo(542);save('after-542');talkTo(551,0);
   assert(b.committedScript.recordIds.includes(90));assert(b.committedScript.inventory.some(x=>x.id===125));
   save('after-551');portal(366);finish('north-ready');
 }else if(stage==='north-battles'){
   talkTo(544);assert.equal(battles.length,1);assert.equal(battles[0].encounter,7);
   assert(battles[0].currentRestore);finish('victory7');
 }else if(stage==='hunt'){
   pursueReference(917);
   assert.deepEqual(battles.map(x=>x.encounter),[31]);assert(battles[0].currentRestore);
   save('victory31');talkTo(548);finish('north-victory');
 }else if(stage==='scene105'){
   portal(105);assert.equal(party().length,4);finish('scene105-ready');
 }
}catch(e){if(b.checkpointAvailable)save('partial');report(String(e));console.error(e.stack);process.exitCode=1;}
