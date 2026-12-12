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
const moves=[],scripts=[],battles=[],resultDraws=[],unmatched=[],initial=b.frameCount,output=process.argv[4];
assert(b.committedScript.flags.includes(521));assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8)??'cats';
assert(['cats','west','grass','orphan'].includes(stage));
assert(output&&!fs.existsSync(output),'Output report must be new');
assert.equal(b.phase,'field');assert.equal(b.committedWorld.entryId,stage==='grass'?306:300);
if(stage==='cats'||stage==='orphan'){
 const ledger=JSON.parse(fs.readFileSync(new URL('../docs/validation/natural-current-continuation-308.json',import.meta.url),'utf8'));
 const expected=ledger.checkpoints.find(c=>c.stage==='field-entry/scene300');
 assert(expected);assert.equal(sha256(seedText),expected.checkpointSha256,'Expected exact frozen Batch308 scene300 seed');
}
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
     const patient=allies.find(a=>a.maxHp-a.hp>=9&&a.hp<=Math.max(12,a.maxHp*0.4));
     if(patient&&v.inventory.some(x=>x.id===331&&x.count>0))combat.scriptedStock(331,patient.key,false,true);
     else{const target=v.enemies.filter(a=>a.active&&a.hp>0&&a.entityType!==3&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];assert(target);
       const caster=v.party.find(a=>a.key===v.ready.party);
       if(caster?.skills?.includes(8)&&caster.mp>=10){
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
 const sweeps=combat.mapActorSweeps;
 const totals={count:sweeps.length,visited:0,dispatched:0,delayed:0,opcodes:{},clocks:{}};
 for(const row of sweeps){
   totals.visited+=row.visited;totals.dispatched+=row.dispatched;totals.delayed+=row.delayed;
   for(const [opcode,count] of Object.entries(row.opcodes))totals.opcodes[opcode]=(totals.opcodes[opcode]??0)+count;
   const clock=row.clock??'unspecified';totals.clocks[clock]=(totals.clocks[clock]??0)+1;
 }
 const registerWrites=sweeps.filter(x=>x.registerChanges).map(x=>({tick:x.tick,clock:x.clock,opcodes:x.opcodes,changes:x.registerChanges}));
 battles.push({encounter:req.encounterId,outcome:result.outcome,actions:result.actions,ticks:combat.snapshot.ticks,reward:result.reward,skills,mapSweep:totals,registerWrites});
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
 const pre=current(),step=delta.find(a=>a[0]===d);
 let unmatchedCell;
 if(step){
   const x=pre.p.x+step[1],y=pre.p.y+step[2];
   if(probeOriginalField(pre.g,x,y,pre.w.leader.width,pre.w.leader.height,!!(pre.w.chnaControls.control&8)).allowed){
     const cell=firstRegionCell(pre.g,x,y,pre.w.leader.width,pre.w.leader.height);
     if(cell&&!readSceneTriggers(res.catalog,pre.e,pre.g).some(r=>containsTile(r,cell.x,cell.y)))unmatchedCell=cell;
   }
 }
 b.tick(d);invalidate();const kinds=drain(),after=point(),done=b.completedScripts.slice(n);
 moves.push({d,before,after,kinds,done});scripts.push(...done);
 if(unmatchedCell&&before.scene===after.scene&&after.p.x===before.p.x+step[1]&&after.p.y===before.p.y+step[2]){
   const item={scene:after.scene,cell:unmatchedCell.offset,p:after.p,frame:after.frame};
   unmatched.push(item);log('unmatched',item);
 }
 if(Object.keys(kinds).length||before.scene!==after.scene)log('input',{d,before,after,kinds,done,flags:b.committedScript.flags.slice(-15)});
 return after;
}
function stable(){for(let i=0;!b.checkpointAvailable&&i<100;i++)input(undefined);assert(b.checkpointAvailable);}
function save(label){
 stable();const text=b.exportCheckpoint();assert.equal(res.restoreCheckpoint(text).exportCheckpoint(),text);
 const filename=output+'.'+label+'.checkpoint';
 assert(!fs.existsSync(filename),'Checkpoint already exists: '+label);
 fs.writeFileSync(filename,text,{flag:'wx'});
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
  });
  log('route',{kind,target,point:point(),steps:dirs.length});
  if(!dirs.length){input(6);continue;}
  for(const d of dirs){const a=point(),q=input(d);if(q.scene!==sc||kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;if(q.p.x===a.p.x&&q.p.y===a.p.y)break;}
 }
 throw Error('Route budget '+kind+'/'+target);
}
function portal(target){
 const from=point().scene;go('portal',target);assert.equal(point().scene,target,'Portal from '+from);save('scene'+target);
}
function status(){const s=state(),party=current().w.chnaParty;return {...s,equipment:party.slots[4].equipment,calculated:party.slots[4].calculated,action:party.slots[4].actionId,cp:party.creativePoints};}

function report(error){
 const result={batch:309,currentPolicy:309,stage,seedSha256:sha256(seedText),scope:'Natural continuation from verified current-policy map300 checkpoints via ordinary movement, live MAPW contacts, actual player combat intents and original script settlement. No injected attributes, flags, items, positions or battle results.',phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,resultDraws,unmatched,checkpoints};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}

function liveEnemies(){
 const {w,e,g}=current();
 return e.entities.records.flatMap((r,slot)=>r.field08===22?[{slot,id:r.field00,ref:r.field14,behavior:r.field12,pc:r.field20,delay:w.actors[slot].remainingDelay,p:offsetToTile(g,e.entities.prefixValues[slot]),footprint:r.field06,pose:w.actors[slot].pose?{width:w.actors[slot].pose.footprintWidth,height:w.actors[slot].pose.footprintHeight}:null}]:[]);
}
let lastSave=0;
try{
 if(stage==='cats'){
   assert.equal(point().scene,300);phase='field-encounters';
   log('initial-enemies',liveEnemies());
   for(let n=0;n<500;n++){
     const es=liveEnemies();
     if(!es.length)break;
     const {p}=current();
     es.sort((a,c)=>Math.abs(a.p.x-p.x)+Math.abs(a.p.y-p.y)-Math.abs(c.p.x-p.x)-Math.abs(c.p.y-p.y));
     const a=es[0];
     if(n%8===0)log('chase',{n,point:point(),enemy:a,battles:battles.length});
     const dirs=bfs(q=>Math.abs(q.x-a.p.x)<=1&&Math.abs(q.y-a.p.y)<=1,true);
     if(dirs?.length){
       input(dirs[0]);
     }else{
       // A normal move toward the live contact actor, including a
       // legitimate bump if the target occupies the next tile.
       const dx=a.p.x-p.x,dy=a.p.y-p.y;
       const d=Math.abs(dx)>=Math.abs(dy)&&dx?dx<0?4:6:dy?dy<0?0:2:undefined;
       input(n%3===0?undefined:d);
     }
     stable();
     if(battles.length&&(battles.length!==lastSave)){
       const last=battles.at(-1);
       assert.equal(last.outcome,2,'Encounter lost; retain honest result');
       save('victory'+last.encounter);lastSave=battles.length;
     }
   }
   assert(!liveEnemies().length,'Remaining natural encounter actors');
   assert.deepEqual(battles.map(x=>x.encounter).sort((a,b)=>a-b),[15,16,17],'Expected exactly three original encounters');
   assert(battles.every(x=>x.outcome===2&&x.currentRestore),'Victory recovery incomplete');
   // This original route witnesses both directions of the shared MAPW flag
   // register. No fixture writes or forced result are used to satisfy it.
   assert(battles.some(b=>b.registerWrites.some(r=>r.changes.addedFlags.includes(704))),'Missing actual shared flag 704 addition');
   assert(battles.some(b=>b.registerWrites.some(r=>r.changes.removedFlags.includes(704))),'Missing actual shared flag 704 removal');
   save('cats-complete');phase='cats-complete';report();
 }else if(stage==='west'){
   phase='west-portal';
   assert.equal(point().scene,300);
   assert(!liveEnemies().length,'West route must start after all natural encounters');
   portal(306);assert(b.committedScript.flags.includes(701));
   phase='highway-entry';report();
 }else if(stage==='grass'){
   phase='grass-road';
   assert(b.committedScript.flags.includes(701));
   portal(308);portal(307);
   phase='grass-road-complete';report();
 }else if(stage==='orphan'){
   phase='unmatched-region-replay';assert.equal(point().scene,300);
   for(let n=0;n<240;n++){
     const {p}=current();input(4);
     if(unmatched.some(x=>x.cell===16168))break;
     if(point().scene!==300)break;
     if(point().p.x===p.x&&point().p.y===p.y){input(undefined);if(n%4===0)input(n%8===0?0:2);}
   }
   assert(unmatched.some(x=>x.cell===16168),'No exact prior unmatched cell reached');
   save('unmatched-passed');phase='unmatched-passed';report();

 }
}catch(e){if(b.checkpointAvailable)save('partial');report(String(e));console.error(e.stack);process.exitCode=1;}
