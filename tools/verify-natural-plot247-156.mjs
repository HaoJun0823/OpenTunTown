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


assert.equal(b.committedWorld.entryId,202);
const stage=process.argv.includes('--plot247')?'plot247':'street13';
assert.equal(initial,stage==='plot247'?2031:1939);
assert.deepEqual(b.committedScript.inventory,[{id:331,count:stage==='plot247'?18:4}]);
assert(!b.committedScript.flags.includes(506));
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

const battles=[];let entryEvidence,restoreEvidence;
const currentRestore=process.argv.includes('--current-restore-302');
function supply(n){b.openFieldItems('manufacture');b.manufactureDevelopment(2,n);b.closeFieldItems();}
function fight(){
 assert.equal(b.event?.kind,'battle');
 console.log('battle entry',JSON.stringify({request:b.event,source:b.committedWorld.pendingScript,point:point(),inventory:b.committedScript.inventory}));
   const request=b.event;
 const source=b.committedWorld.pendingScript,w=b.displayWorld,entry=w.world.entry(w.entryId);
 assert.equal(request.encounterId,stage==='plot247'?2:13);
 const roster=w.chnaParty.slots.filter((a,i)=>i===4||i<w.chnaParty.count);
 const sourceTypes=entry.entities.records.slice(0,w.chnaParty.count).map(r=>r.field08);
 if(stage==='plot247'){assert.equal(source.reference,247);assert.deepEqual(sourceTypes,[2]);}
 const combat=b.beginBattle();combat.enableNativeFrames();
 entryEvidence={source,sourceTypes,numericTypes:combat.snapshot.party.filter(a=>a.active).map(a=>({sourceSlot:a.sourceSlot,type:a.entityType})),
   levels:roster.map(a=>a.level),hp:roster.map(a=>a.hp),rng:combat.snapshot.rngCursor};
 assert.equal(entryEvidence.numericTypes[0].type,stage==='plot247'?2:17);
   const initialInventory=b.committedScript.inventory;
   const actions=[],typeTransitions=[];
   for(let i=0;i<300&&!combat.snapshot.outcome;i++){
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
     combat.complete();
     for(const a of combat.snapshot.party.filter(a=>a.active)){
       const old=v.party.find(x=>x.key===a.key);
       if(old.entityType!==a.entityType)typeTransitions.push({key:a.key,from:old.entityType,to:a.entityType});
     }
     actions.push({source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount,item:a.partyItemUse?.itemId});
     if(i%10===0)console.log('combat',i,combat.snapshot.ticks,JSON.stringify(combat.snapshot.party.map(x=>[x.key,x.hp])));
   }
   const settlement=combat.result();

 console.log('settlement',JSON.stringify({encounter:request.encounterId,outcome:settlement.outcome,ticks:combat.snapshot.ticks,actions:settlement.actions,inventory:settlement.inventoryAfter,reward:settlement.reward}));
 const evacuatedSlots=combat.battleEntryGeometry?.evacuated.map(a=>a.slot)??[];
 b.resumeBattle(false,false,false,currentRestore);
 let restoredWaits=0,returnInfo;
 for(let i=0;b.phase==='script'&&i<8000;i++){
   const e=b.event;
   if(e.kind==='battle'){console.log('nested next battle');break;}
   if(e.kind==='wait'&&e.resultMapRestored){
     restoredWaits++;assert(!b.checkpointAvailable);
     if(currentRestore&&request.encounterId===2){
       const q=b.victoryReturnPreview,p=q?.preview;
       returnInfo={evacuatedSlots,hasPreview:!!p,stages:p?.stages.length??0,frames:p?.frames.length??0,
         ...(q?.reason?{previewReason:q.reason}:{}),...(p?.compoundReason?{compoundReason:p.compoundReason}:{}),
         ...(p?.compound?.restorationReason?{restorationReason:p.compound.restorationReason}:{}),hasRestoration:!!p?.compound?.restoration};
       console.log('return availability',JSON.stringify(returnInfo));
       assert(!returnInfo.hasRestoration,'Expected no eligible ORC2 return candidate');
     }
   }
   b.advance(e.kind==='choice'?0:undefined);
 }
 assert(b.phase!=='stopped',b.reason);
 if(currentRestore)restoreEvidence=naturalRestoreEvidence(b,restoredWaits,request.encounterId,returnInfo);
 if(b.phase==='field'&&!b.checkpointAvailable)action(undefined);
 const summary={encounter:request.encounterId,outcome:settlement.outcome,ticks:combat.snapshot.ticks,actions:settlement.actions,heals:actions.filter(a=>a.kind==='heal').length,reward:settlement.reward,typeTransitions,inventory:b.committedScript.inventory,point:point(),records:b.committedScript.recordIds};
 battles.push(summary);
 if(b.checkpointAvailable){
   const checkpoint=b.exportCheckpoint();
   assert.equal(res.restoreCheckpoint(checkpoint).exportCheckpoint(),checkpoint);
   if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(process.argv[4]+'.checkpoint',checkpoint);
 }
 console.log('committed',JSON.stringify(summary));
}
supply(20);
go('script',247);
assert.equal(b.event?.kind,'battle',b.reason);
fight();
assert.equal(b.phase,'field',b.reason);
assert(b.checkpointAvailable);
const [r]=battles;
assert.equal(r.outcome,2);assert.equal(r.actions,stage==='plot247'?54:70);
assert.equal(r.ticks,stage==='plot247'?3471:3457);
assert.deepEqual(r.inventory,[{id:331,count:stage==='plot247'?33:18}]);
assert.deepEqual(point().p,stage==='plot247'?{x:56,y:24}:{x:94,y:24});
assert.equal(b.frameCount,stage==='plot247'?2068:2031);
assert.equal(b.committedScript.flags.includes(506),stage==='plot247');
const cp=b.exportCheckpoint(),development=JSON.parse(cp).payload.development;
assert.deepEqual(development.groups,developmentBefore.groups);
assert.deepEqual(development.produced,developmentBefore.produced);
assert.equal(development.repeats.find(r=>r.row===2).count,developmentBefore.repeats.find(r=>r.row===2).count+20);
const report={batch:156,stage,scope:'Real natural checkpoint, legal original supplies, ordinary field input and original native battle actions; not DOS differential.',
 startFrame:initial,entryEvidence,steps:moves.length,frames:b.frameCount-initial,completedFieldScripts:scripts.length,
 plotEvents:moves.find(m=>m.kinds.battle)?.kinds,result:r,flag506:b.committedScript.flags.includes(506),
 checkpointRoundtrip:true,developmentPreserved:true,money:b.committedScript.money,creativePoints:b.committedWorld.chnaParty.creativePoints,
 actualParty:b.committedWorld.chnaParty.slots.filter((a,i)=>i===4||i<b.committedWorld.chnaParty.count).map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,level:a.level,experience:a.experience})),
 rngCursor:b.committedWorld.randomCursor,...(currentRestore?{currentRestore:restoreEvidence}:{})};
fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
