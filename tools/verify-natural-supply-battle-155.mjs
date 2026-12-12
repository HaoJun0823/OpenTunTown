import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {naturalRestoreEvidence} from './natural-restore-evidence-302.mjs';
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
import {probeOriginalField} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';
let b=res.restoreCheckpoint(fs.readFileSync(process.argv[3],'utf8'));
const moves=[],scripts=[],initial=b.frameCount;

assert.equal(b.committedWorld.entryId,511);
assert(b.committedScript.flags.includes(504));
assert.equal(initial,1637);
assert.deepEqual(b.committedScript.inventory,[{id:331,count:11}]);
const developmentBefore=JSON.parse(b.exportCheckpoint()).payload.development;
assert(developmentBefore?.produced.includes(2));
let zeroPoseFrames=0,movieFrames=0;
function current(){
 const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);
 return {w,e,g,p:offsetToTile(g,w.leader.offset)};
}
function point(){const {w,p}=current();return {scene:w.entryId,p,frame:b.frameCount,phase:b.phase,reason:b.reason};}
function action(d){
 const start=point(),n=b.completedScripts.length;
 b.tick(d);
 const kinds={};
 let count=0;
 while(b.phase==='script'&&count++<8000){
   const ev=b.event;kinds[ev.kind]=(kinds[ev.kind]??0)+1;
   if(ev.kind==='movie')movieFrames++;
   if(b.displayWorld.leader?.width===0&&b.displayWorld.leader?.height===0)zeroPoseFrames++;
   if(ev.kind==='battle')break;
   b.advance(ev.kind==='choice'?0:undefined);
 }
 const after=point(),completed=b.completedScripts.slice(n);
 moves.push({d,start,after,kinds,completed});
 if(completed.length||b.phase!=='field'||start.scene!==after.scene){
   scripts.push(...completed);
   console.log('input',JSON.stringify({d,start,after,kinds,completed,trace:b.trace.slice(-3)}));
 }
 if(b.phase==='stopped')throw Error(b.reason);
 return after;
}
function route(kind,target){
 const {w,e,g,p}=current(),regions=readSceneTriggers(res.catalog,e,g),r=regions.find(r=>r.action.kind===kind&&(kind==='portal'?r.action.entryId:r.action.scriptId)===target);
 assert(r,JSON.stringify({kind,target,scene:e.id}));
 const queue=[{...p,dirs:[]}],seen=new Set([p.x+','+p.y]);
 for(let i=0;i<queue.length;i++){
   const q=queue[i];
   const c=firstRegionCell(g,q.x,q.y,w.leader.width,w.leader.height);
   if(c&&containsTile(r,c.x,c.y))return q.dirs;
   for(const [d,dx,dy] of [[6,1,0],[4,-1,0],[0,0,-1],[2,0,1]]){
     const x=q.x+dx,y=q.y+dy,k=x+','+y;
     if(seen.has(k)||!probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8)).allowed)continue;
     seen.add(k);queue.push({x,y,dirs:[...q.dirs,d]});
   }
 }
 throw Error('No route '+JSON.stringify({point:point(),region:r,foot:[w.leader.width,w.leader.height]}));
}
function go(kind,target){
 const start=point(),sc=start.scene;
 for(let n=0;n<100;n++){
   const dirs=route(kind,target);
   console.log('route',JSON.stringify({start:point(),kind,target,length:dirs.length}));
   if(!dirs.length){action(6);return;}
   let interrupted=false;
   for(const [i,d] of dirs.entries()){
     const before=point();
    
     const q=action(d);
     if(q.scene!==sc||q.phase!=='field')return;
     if(kind==='script'&&moves.at(-1).completed.some(s=>s.reference===target))return;
     if(q.p.x===before.p.x&&q.p.y===before.p.y){interrupted=true;break;}
   }
   if(!interrupted)break;
 }
}

try{
 for(const [kind,target,expected] of [['portal',481,481],['script',110,479],['portal',477,477],['portal',202,202],['script',247,202]]){
   go(kind,target);
   console.log('segment',JSON.stringify({kind,target,point:point(),event:b.event?.kind,completed:scripts.slice(-5)}));
   if(b.phase!=='field')break;
   assert.equal(b.committedWorld.entryId,expected);
   if(!b.checkpointAvailable)action(undefined);

 }
 assert.equal(b.phase,'script',b.reason);assert.equal(b.event?.kind,'battle');assert.equal(b.event.encounterId,14);
 {
   console.log('battle request',JSON.stringify(b.event),'party',JSON.stringify(b.displayWorld.chnaParty.slots.map(a=>[a.id,a.hp,a.maxHp,a.base,a.calculated,a.equipment])));
   const request=b.event,combat=b.beginBattle();combat.enableNativeFrames();
   const initialInventory=b.committedScript.inventory;
   const actions=[];
   for(let i=0;i<160&&!combat.snapshot.outcome;i++){
     combat.advance(10000);
     const v=combat.snapshot;
     if(v.outcome)break;
     if(v.blocked)throw Error(v.blocked.reason);
     let a;
     if(v.ready.party){
       const allies=v.party.filter(a=>a.active&&a.hp>0&&a.entityType!==3).sort((a,c)=>a.hp-c.hp);
       const patient=allies.find(a=>a.maxHp-a.hp>=9&&a.hp<=12);
       if(patient&&v.inventory.some(x=>x.id===331&&x.count>0)){
         a=combat.scriptedStock(331,patient.key,false,true);
       }else{
         const target=v.enemies.filter(a=>a.active&&a.hp>0&&a.entityType!==3&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];
         assert(target);a=combat.scriptedAttack(target.key);
       }
     }else if(v.ready.enemy){const turn=combat.scriptedEnemy(true,true);assert.equal(turn.kind,'action',turn.blocked?.reason);a=turn.action;}
     else throw Error('No ready actor');
     combat.complete();actions.push({source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount,item:a.partyItemUse?.id});
     if(i%10===0)console.log('combat',i,combat.snapshot.ticks,JSON.stringify(combat.snapshot.party.map(x=>[x.key,x.hp])));
   }
   const settlement=combat.result();
   assert.equal(settlement.outcome,2);assert.equal(settlement.actions,56);assert.equal(combat.snapshot.ticks,3062);
   assert.deepEqual(settlement.inventoryAfter,[{id:331,count:4}]);assert.equal(actions.filter(a=>a.kind==='heal').length,7);
   console.log('settlement',JSON.stringify({outcome:settlement.outcome,ticks:combat.snapshot.ticks,actions:settlement.actions,inventory:settlement.inventoryAfter,reward:settlement.reward}));
   const currentRestore=process.argv.includes('--current-restore-302');
   b.resumeBattle(false,false,false,currentRestore);
   let restoredWaits=0,restoreEvidence;
   for(let i=0;b.phase==='script'&&i<3200;i++){
     const e=b.event;assert.notEqual(e.kind,'battle');
     if(e.kind==='wait'&&e.resultMapRestored){restoredWaits++;assert(!b.checkpointAvailable);}
     b.advance(e.kind==='choice'?0:undefined);
   }
   assert.equal(b.phase,'field',b.reason);
   if(currentRestore)restoreEvidence=naturalRestoreEvidence(b,restoredWaits,request.encounterId);
   if(!b.checkpointAvailable)action(undefined);
   assert(b.checkpointAvailable);
   const checkpoint=b.exportCheckpoint();
   assert.equal(res.restoreCheckpoint(checkpoint).exportCheckpoint(),checkpoint);
   assert.deepEqual(JSON.parse(checkpoint).payload.development,developmentBefore);
   assert.equal(b.frameCount,1939);assert.deepEqual(point().p,{x:173,y:24});
   if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(process.argv[4]+'.checkpoint',checkpoint);
   fs.writeFileSync(process.argv[4],JSON.stringify({batch:155,scope:'Natural base checkpoint after legitimate field manufacturing -> ordinary movement -> real encounter14 victory, not mainline 247 or DOS differential.',request,initialInventory,steps:moves.length,frames:b.frameCount-initial,settlement:{outcome:settlement.outcome,actions:settlement.actions,reward:settlement.reward,inventoryAfter:settlement.inventoryAfter},point:point(),committedInventory:b.committedScript.inventory,committedFlags:b.committedScript.flags,development:JSON.parse(b.exportCheckpoint()).payload.development,...(currentRestore?{currentRestore:restoreEvidence}:{})},null,2));

 }
}catch(e){console.log('blocker',String(e),JSON.stringify({point:point(),trace:b.trace.slice(-10)}));process.exitCode=1;}
console.log('end',JSON.stringify({point:point(),frames:b.frameCount-initial,steps:moves.length,scripts:scripts.length}));
