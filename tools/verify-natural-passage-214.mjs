import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {originalFieldMarkerCursor} from '../.lsk-check/src/core/scene/OriginalFieldMarker.js';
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
assert(b.committedScript.flags.includes(524),'Expected the committed training/campaign checkpoint');
const moves=[],scripts=[],battles=[],resultDraws=[],zeroPowerWitnesses=[],menuOperations=[],initial=b.frameCount,output=process.argv[4];
const eventCounts={};
assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8)??'inspect';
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
 const req=b.event;log('battle-start',{encounter:req.encounterId,point:point()});const combat=b.beginBattle();combat.enableNativeFrames();let rounds=0;const skills=[];let specialUsed=false,musicBoxUsed=false;
 const roundBudget=Number(process.argv.find(a=>a.startsWith('--battle-budget='))?.slice(16)??250);
 assert(Number.isSafeInteger(roundBudget)&&roundBudget>=1&&roundBudget<=5000,'Invalid battle iteration budget');
 for(;rounds<roundBudget&&!combat.snapshot.outcome;rounds++){
   if(process.argv.includes('--battle-status')&&rounds%25===0)log('battle-status',{rounds,ticks:combat.snapshot.ticks,party:combat.snapshot.party.map(a=>({id:a.entityId,hp:a.hp,mp:a.mp})),enemies:combat.snapshot.enemies.map(a=>({id:a.entityId,hp:a.hp,maxHp:a.maxHp,flags:a.flags})),stock:combat.snapshot.inventory.filter(a=>[331,351].includes(a.id))});
   if(process.argv.includes('--progress')&&rounds%5===0)log('battle-progress',{rounds,ticks:combat.snapshot.ticks});
   const advanced=combat.advance(10000);
   // Ordinary and timed presentations belong to the same live host.
   let present=0;
   while((combat.battlePresentationEvent||combat.battleCallbackPending)&&present++<2000){
     if(combat.timedCallbackEvent&&process.argv.includes('--progress')&&present===1)log('timed-callback',{ticks:combat.snapshot.ticks,status:combat.timedBattleStatus});
     b.advance();if(b.phase==='stopped')throw Error(b.reason);
   }
   if(present&&combat.timedBattleStatus)log('timed-resume',{ticks:combat.snapshot.ticks,status:combat.timedBattleStatus});
   if(combat.battlePresentationEvent||combat.battleCallbackPending)throw Error('Battle presentation budget');
   const v=combat.snapshot;if(v.blocked)throw Error(v.blocked.reason);if(v.outcome)break;
   if(v.ready.party&&process.argv.includes('--developed-stock')){
     const choices=combat.phase15StockChoices(true),caster=v.party.find(a=>a.key===v.ready.party);
     const alive=a=>a.active&&a.entityType!==3&&!(a.flags&0x200004);
     const allies=v.party.filter(alive),enemies=v.enemies.filter(alive).sort((a,c)=>a.hp-c.hp);
     const target=enemies[0],available=(id,key,skill=false)=>choices.find(c=>c.id===id&&c.target===key&&c.skill===skill);
     const lead=allies.find(a=>a.entityId===1),revival=v.party.filter(a=>a.active&&(a.flags&4)&&available(351,a.key)).sort((a,c)=>c.defense-a.defense)[0];
     const critical=allies.filter(a=>a.maxHp-a.hp>=20&&a.hp<=Math.max(45,a.maxHp*.63)&&available(238,a.key)).sort((a,c)=>a.hp-c.hp)[0];
     const healLead=lead&&lead.hp<=75&&lead.maxHp-lead.hp>=30?available(238,lead.key):undefined;
     const attack=available(277,target.key),mode=process.argv.find(a=>a.startsWith('--developed-mode='))?.slice(17)??'balanced';
     let selected;
     if(revival?.entityId===1)selected=available(351,revival.key);
     else if(healLead&&lead.hp<=45)selected=healLead;
     else if(mode==='aggressive'&&attack&&target.hp<=110)selected=attack;
     else if(critical&&critical.hp<=25)selected=available(238,critical.key);
     else if(revival&&allies.length===1&&mode!=='aggressive')selected=available(351,revival.key);
     else if(healLead)selected=healLead;
     else if(attack)selected=attack;
     else if(critical)selected=available(238,critical.key);
     else if(revival)selected=available(351,revival.key);
     const action=selected?combat.scriptedStock(selected.id,selected.target,false,true):combat.scriptedAttack(target.key);
     if(selected)skills.push({kind:'developed-item',id:selected.id,source:caster.key,target:selected.target,use:action.partyItemUse,amount:action.result.amount,result:action.result.kind});
     if(process.argv.includes('--action-log'))log('developed-action',{rounds,source:action.source,target:action.target,id:selected?.id,kind:action.result.kind,amount:action.result.amount,party:combat.snapshot.party.map(a=>[a.entityId,a.hp,a.shownHp,a.mp,a.flags]),enemies:combat.snapshot.enemies.map(a=>[a.entityId,a.hp,a.shownHp,a.flags])});
   }else if(v.ready.party&&process.argv.includes('--sustain-stock')){
     const choices=combat.phase15StockChoices(true),caster=v.party.find(a=>a.key===v.ready.party);
     const alive=a=>a.active&&a.entityType!==3&&!(a.flags&0x200004);
     const allies=v.party.filter(alive),enemies=v.enemies.filter(alive);
     const target=enemies.slice().sort((a,c)=>a.hp-c.hp)[0],lead=allies.find(a=>a.entityId===1)??allies.slice().sort((a,c)=>c.defense-a.defense)[0];
     const available=(id,key,skill)=>choices.find(c=>c.id===id&&c.target===key&&c.skill===skill);
     const mode=process.argv.find(a=>a.startsWith('--sustain-mode='))?.slice(15)??'balanced';
     const injury=a=>a.maxHp-a.hp;
     const leadHeal=lead&&injury(lead)>=25&&lead.hp<=Math.max(40,lead.maxHp*0.64)?available(331,lead.key,false):undefined;
     const patient=allies.filter(a=>injury(a)>=25&&a.hp<=a.maxHp*(mode==='offense'?0.38:0.6)&&available(331,a.key,false)).sort((a,c)=>a.hp-c.hp)[0];
     const revival=v.party.filter(a=>a.active&&(a.flags&4)&&available(351,a.key,false)).sort((a,c)=>c.defense-a.defense)[0];
     const heals=allies.filter(a=>injury(a)>=25).length;
     const groupHeal=heals>=2?available(135,'ABCD',true)??available(15,'ABCD',true):undefined;
     const mpPatient=lead&&lead.mp<=lead.maxMp-20&&(lead.mp<25||caster.key!==lead.key&&lead.mp<=35)?available(21,lead.key,false):undefined;
     const offensive=choices.filter(c=>c.skill&&[8,9,12,13,14,16,17,18,20,129,131,159].includes(c.id)&&(c.target===target.key||c.target==='FALL')).sort((a,c)=>{
       const score=x=>res.battleResources.catalog.action(x.actionId).basePower*(x.target==='FALL'?enemies.length*0.85:1);
       return score(c)-score(a);
     })[0];
     let selected;
     if(mode==='lead-offense'||mode==='focus-fast'||mode==='group-sustain'){
       const leadDead=v.party.find(a=>a.active&&a.entityId===1&&(a.flags&4)&&available(351,a.key,false));
       const leadStock=lead&&lead.mp<25?(available(329,lead.key,false)??available(21,lead.key,false)):undefined;
       const leadCritical=lead&&lead.hp<=65&&injury(lead)>=25?available(331,lead.key,false):undefined;
       const petCritical=allies.filter(a=>a!==lead&&a.hp<35&&available(331,a.key,false)).sort((a,c)=>a.hp-c.hp)[0];
       if(leadDead)selected=available(351,leadDead.key,false);
       else if(leadCritical&&lead.hp<=40)selected=groupHeal??leadCritical;
       else if(caster.key===lead?.key){
         if(mode==='group-sustain'&&groupHeal&&heals>=2)selected=groupHeal;
         else if(leadCritical&&lead.hp<=55)selected=leadCritical;
         else if(offensive)selected=offensive;
         else if(leadStock)selected=leadStock;
         else if(leadCritical)selected=leadCritical;
       }else{
         if(leadCritical)selected=leadCritical;
         else if(leadStock)selected=leadStock;
         else if(mode==='group-sustain'&&petCritical)selected=available(331,petCritical.key,false);
         else if(revival&&mode!=='focus-fast'&&lead.hp>=85)selected=available(351,revival.key,false);
         else if(offensive)selected=offensive;
         else if(petCritical&&mode!=='focus-fast')selected=available(331,petCritical.key,false);
         else if(revival&&mode==='lead-offense')selected=available(351,revival.key,false);
       }
     }else{
     if(leadHeal&&lead.hp<55)selected=groupHeal??leadHeal;
     else if(revival&&revival.entityId===1)selected=available(351,revival.key,false);
     else if(groupHeal&&(mode!=='offense'||allies.some(a=>a.hp<25)))selected=groupHeal;
     else if(caster.key!==lead?.key&&mpPatient)selected=mpPatient;
     else if(caster.key!==lead?.key&&leadHeal)selected=leadHeal;
     else if(mode!=='offense'&&patient)selected=available(331,patient.key,false);
     else if(revival&&lead&&lead.hp>=70&&mode!=='solo')selected=available(351,revival.key,false);
     else if(offensive)selected=offensive;
     else if(mpPatient)selected=mpPatient;
     else if(leadHeal)selected=leadHeal;
     else if(patient)selected=available(331,patient.key,false);
     else if(revival&&mode!=='solo')selected=available(351,revival.key,false);
     }
     const act=selected?combat.scriptedStock(selected.id,selected.target,selected.skill,true):combat.scriptedAttack(target.key);
     if(selected)skills.push({kind:selected.skill?'learned-skill':'item',id:selected.id,source:caster.key,target:selected.target,use:selected.skill?act.sharedSkillUse:act.partyItemUse});
     if(process.argv.includes('--action-log'))log('tactical-action',{rounds,source:act.source,target:act.target,id:selected?.id,kind:act.result.kind,amount:act.result.amount,party:combat.snapshot.party.map(a=>[a.entityId,a.hp,a.shownHp,a.mp,a.flags]),enemies:combat.snapshot.enemies.map(a=>[a.entityId,a.hp,a.shownHp,a.flags])});
   }else if(v.ready.party){

     const allies=v.party.filter(a=>a.active&&a.hp>0&&a.entityType!==3).sort((a,c)=>a.hp-c.hp);
     const tactical=process.argv.includes('--tactical-stock');
     const patient=allies.find(a=>a.maxHp-a.hp>=(tactical?20:9)&&a.hp<=Math.max(12,Math.floor(a.maxHp*(tactical?0.68:0.42))));
     const choices=tactical?combat.phase15StockChoices(true):[];
     const advancedStock=process.argv.includes('--advanced-stock');
     const caster=v.party.find(a=>a.key===v.ready.party);
     const healGroup=advancedStock&&allies.filter(a=>a.maxHp-a.hp>=25).length>=2?choices.find(c=>c.skill&&[135,15].includes(c.id)&&c.target==='ABCD'):undefined;
     const mpPatient=advancedStock?allies.filter(a=>a.maxMp-a.mp>=20&&a.mp<20).sort((a,b)=>(b.entityId===1?1:0)-(a.entityId===1?1:0))[0]:undefined;
     const mpItem=mpPatient?choices.find(c=>!c.skill&&c.id===21&&c.target===mpPatient.key):undefined;
     if(advancedStock&&rounds<8)log('advanced-choice-candidates',{source:v.ready.party,choices,actors:v.enemies.map(a=>({id:a.entityId,key:a.key,hp:a.hp,attack:a.attack,defense:a.defense,flags:a.flags}))});
     const revival=tactical?v.party.find(a=>a.active&&a.hp===0&&choices.some(c=>c.id===351&&!c.skill&&c.target===a.key)):undefined;
     const special=!specialUsed&&v.inventory.some(x=>x.id===124&&x.count>0)&&v.enemies.find(x=>x.entityId===560&&x.hp>0);
     if(revival){
       const a=combat.scriptedStock(351,revival.key,false,true);skills.push({kind:'revival',target:revival.key,use:a.partyItemUse});
       log('tactical-revival',skills.at(-1));
     }else if(process.argv.includes('--use-music-box')&&!musicBoxUsed&&v.inventory.some(x=>x.id===305&&x.count>0)){
       const before=v.enemies.map(e=>({id:e.entityId,hp:e.hp,maxHp:e.maxHp,attack:e.attack,defense:e.defense,gaugeRate:e.gaugeRate,flags:e.flags}));
       const target=v.enemies.find(e=>e.active&&e.hp>0&&e.entityType!==3&&!(e.flags&0x200004));assert(target);
       const a=combat.scriptedStock(305,target.key,false,true);musicBoxUsed=true;
       const witness={kind:'music-box',itemUse:a.partyItemUse,before,after:combat.snapshot.enemies.map(e=>({id:e.entityId,hp:e.hp,maxHp:e.maxHp,attack:e.attack,defense:e.defense,gaugeRate:e.gaugeRate,flags:e.flags})),stock:combat.snapshot.inventory.find(x=>x.id===305)};
       skills.push(witness);log('music-box',witness);
     }else if(special){
       const a=combat.scriptedStock(124,special.key,false,true),after=combat.snapshot.enemies.find(x=>x.key===special.key);
       assert.equal(after.maxHp,5);assert.deepEqual(after.stocks[3],{itemId:0,count:0});specialUsed=true;
       const witness={kind:'item124',target:special.key,before:special.hp,after:after.hp,maxHp:after.maxHp,amount:a.result.amount,itemUse:a.partyItemUse};skills.push(witness);log('natural-special',witness);
     }else if(healGroup){
       const a=combat.scriptedStock(healGroup.id,healGroup.target,true,true);skills.push({kind:'learned-skill',id:healGroup.id,source:caster?.key,target:healGroup.target,use:a.sharedSkillUse});
     }else if(patient&&v.inventory.some(x=>x.id===331&&x.count>0)&&(!advancedStock||choices.some(c=>!c.skill&&c.id===331&&c.target===patient.key)))combat.scriptedStock(331,patient.key,false,true);
     else if(mpItem){
       const a=combat.scriptedStock(mpItem.id,mpItem.target,false,true);skills.push({kind:'mp-recovery',target:mpItem.target,use:a.partyItemUse});
     }
     else{const target=v.enemies.filter(a=>a.active&&a.hp>0&&a.entityType!==3&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];assert(target);
       const caster=v.party.find(a=>a.key===v.ready.party);
       if(req.encounterId===4&&caster?.skills?.includes(8)&&caster.mp>=10){
         const a=combat.scriptedStock(8,target.key,true,true);
         assert.equal(a.sharedSkillUse?.skillId,8);assert.equal(a.sharedSkillUse.mpBefore-a.sharedSkillUse.mpAfter,10);
         skills.push({source:caster.key,target:target.key,use:a.sharedSkillUse,kind:a.result.kind,amount:a.result.amount});
         log('learned-skill',skills.at(-1));
       }else{
         const selected=tactical?choices.filter(c=>c.skill&&(c.target===target.key||advancedStock&&c.target==='FALL')&&([9,12,14,17,112,118,119,188].includes(c.id)||process.argv.includes('--mountain-stock')&&[115,197].includes(c.id)||advancedStock&&[8,13,16,18,20,129,131,159].includes(c.id)))
           .sort((a,c)=>res.battleResources.catalog.action(c.actionId).basePower-res.battleResources.catalog.action(a.actionId).basePower)[0]:undefined;
         if(selected){
           const a=combat.scriptedStock(selected.id,selected.target,true,true);
           skills.push({kind:'learned-skill',id:selected.id,source:caster?.key,target:selected.target,use:a.sharedSkillUse});
         }else combat.scriptedAttack(target.key);
       }}
   }else if(v.ready.enemy){
     const turn=combat.scriptedEnemy(true,true);
     if(turn.kind!=='action')log('blocked-turn',{turn,ready:v.ready,enemies:v.enemies,rounds});
     assert.equal(turn.kind,'action',turn.blocked?.reason);
     const a=turn.action;
     if(process.argv.includes('--action-log'))log('enemy-action',{rounds,source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount,stock:a.stockUse,party:combat.snapshot.party.map(a=>[a.entityId,a.hp,a.shownHp,a.mp,a.flags])});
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
         fs.writeFileSync(output,JSON.stringify({batch:214,scope:'Natural checkpoint, actual enemy decision and zero-power script completion. Battle not settled.',request:req,witness,after:{actions:combat.snapshot.actions,ticks:combat.snapshot.ticks}},null,2)+'\n');
         console.log('Zero-power witness complete; deliberately stop without assigning a battle outcome.');
         process.exit(0);
       }
     }
   }
   else if(advanced>0||present>0)continue;
   else throw Error('No advancing battle');
   combat.complete();
 }
 if(!combat.snapshot.outcome)throw Error(`Battle iteration budget exhausted: ${req.encounterId} after ${rounds} iterations / ${combat.snapshot.ticks} scans`);
 const result=combat.result();
 if(req.encounterId===4||process.argv.includes('--result-bank'))log('native-result-bank',{actors:combat.nativeFrameSnapshot?.actors.map(a=>({slot:a.slot,id:a.id,type:a.type,hp:a.hp,phase:a.phaseWord>>>16,flags:a.flags,locks:a.targetLocks,pathSlot:a.pathSlot,position:a.position,target:a.target,animation:a.animation,variant:a.variant,frame:a.frame,screenX:a.screenX,screenY:a.screenY})),busyPaths:Object.entries(combat.nativePathPoolSnapshot??{}).filter(([k,v])=>v.busy).map(([k])=>k)});
 battles.push({encounter:req.encounterId,outcome:result.outcome,actions:result.actions,ticks:combat.snapshot.ticks,reward:result.reward,skills,...(combat.timedBattleStatus?{timed:combat.timedBattleStatus}:{})});
 log('battle',battles.at(-1));b.resumeBattle(process.argv.includes('--prepared-victory'),false,process.argv.includes('--reward-application'),process.argv.includes('--restore-boundary'));
 if(process.argv.includes('--require-victory')&&result.outcome!==2)
   throw Error('Natural victory-only route lost encounter '+req.encounterId+' (actual outcome '+result.outcome+')');
}
const preparedVictoryWitnesses=[];
const rewardApplicationWitnesses=[],restoreWitnesses=[];
function drain(choice=0){
 const kinds={};
 for(let i=0;b.phase==='script'&&i<10000;i++){
   const ev=b.event;assert(ev);if(process.argv.includes('--progress'))log('script-progress',{i,kind:ev.kind,trace:b.trace.slice(-1)});kinds[ev.kind]=(kinds[ev.kind]??0)+1;eventCounts[ev.kind]=(eventCounts[ev.kind]??0)+1;
   if(ev.kind==='dialogue'&&process.argv.includes('--dialogue-log'))log('dialogue',ev.text);
   if(ev.kind==='wait'&&ev.resultPresentation===0x46){
     const p=b.preparedVictory;
     assert(p&&p.plan.settlement.outcome===2&&p.plan.settlement.reward);
     assert.equal(b.trace.at(-1).opcode,0x46);
     assert(!b.checkpointAvailable);
     const before={money:b.displayScript.money,creative:b.displayWorld.chnaParty.creativePoints,rng:b.displayWorld.randomCursor,trace:b.trace};
     assert.throws(()=>b.resumeBattle(true));
     assert.throws(()=>b.exportCheckpoint());
     assert.deepEqual({money:b.displayScript.money,creative:b.displayWorld.chnaParty.creativePoints,rng:b.displayWorld.randomCursor,trace:b.trace},before);
     preparedVictoryWitnesses.push({encounter:p.plan.encounterId,reward:p.plan.settlement.reward,money:before.money,creative:before.creative,trace:before.trace.slice(-3),checkpointBlocked:true,duplicateResumeBlocked:true});
   }

   if(ev.kind==='wait'&&ev.resultPresentation===0x48){
     const p=b.preparedVictory,q=p?.progress,r=p?.plan.settlement.reward;
     assert(p&&p.opcode===0x48&&q&&r);
     assert.equal(q.money,b.displayScript.money);assert.equal(q.money,b.committedScript.money+r.money);
     assert.equal(q.base,b.displayWorld.chnaParty.creativePoints);assert.equal(q.counted,0);
     assert.equal(q.award,r.creativePoints);assert.equal(b.trace.at(-1).opcode,0x48);
     assert(!b.checkpointAvailable);assert.throws(()=>b.exportCheckpoint());assert.throws(()=>b.resumeBattle(false,false,true));
     const before={money:b.committedScript.money,party:b.committedWorld.chnaParty,trace:b.trace,rng:b.displayWorld.randomCursor};
     if(process.argv.includes('--growth-stages')&&q.award)assert.throws(()=>b.beginVictoryGrowth());
     const originalSlots=structuredClone(b.displayWorld.chnaParty.slots);
     const points=[q.base];
     for(let n=1;n<=q.award;n++){
       assert.equal(b.advanceVictoryCreative(),n);points.push(b.displayWorld.chnaParty.creativePoints);
       assert.equal(points.at(-1),q.base+n);assert.equal(b.preparedVictory.progress.counted,n);
     }
     assert.throws(()=>b.advanceVictoryCreative());
     assert.equal(b.advanceVictoryCreative(true),q.award);
     let growthStages;
     if(process.argv.includes('--growth-stages')){
       assert.equal(b.preparedVictory.growth.experienceApplied,false);
       b.beginVictoryGrowth();
       const experience=structuredClone(b.displayWorld.chnaParty.slots),steps=[];
       for(const slot of p.plan.settlement.party){
         const i=slot.sourceSlot,g=slot.growth;
         assert.equal(experience[i].level,originalSlots[i].level);
         assert.equal(experience[i].experience,g?.experienceAfter??originalSlots[i].experience);
       }
       b.beginVictoryGrowth();assert.deepEqual(b.displayWorld.chnaParty.slots,experience);
       while(!b.preparedVictory.growth.complete){
         const ev=b.advanceVictoryGrowth(),after=b.displayWorld.chnaParty.slots[ev.slot];
         assert.equal(after.level,ev.to);assert.equal(ev.to,ev.from+1);assert.equal(after.id,ev.id);
         assert.equal(after.hp,after.maxHp);assert.equal(after.mp,after.maxMp);
         steps.push({...ev,hp:after.hp,mp:after.mp,base:after.base,skills:after.skills});
       }
       assert.throws(()=>b.advanceVictoryGrowth());
       b.finishVictoryGrowth();
       const final=structuredClone(b.displayWorld.chnaParty.slots);
       for(let i=0;i<5;i++){
         const e=p.plan.party.slots[i],a=final[i];
         assert.deepEqual({...a,experience:a.experience&65535,calculated:e.calculated,actionId:e.actionId,effectMask:e.effectMask},e);
       }
       growthStages={experience:experience.map((a,i)=>({slot:i,id:a.id,level:a.level,before:originalSlots[i].experience,after:a.experience})),
         steps,completed:b.preparedVictory.growth,final:final.map((a,i)=>({slot:i,id:a.id,level:a.level,experience:a.experience,hp:a.hp,mp:a.mp})),duplicateRejected:true};
     }
     assert.deepEqual({money:b.committedScript.money,party:b.committedWorld.chnaParty,trace:b.trace,rng:b.displayWorld.randomCursor},before);
     rewardApplicationWitnesses.push({encounter:p.plan.encounterId,opcode:0x48,moneyBefore:before.money,draftMoney:q.money,
       base:q.base,award:q.award,points,checkpointBlocked:true,duplicateResumeBlocked:true,overflowRejected:true,committedUnchanged:true,
       trace:before.trace.slice(-4),...(growthStages?{growthStages}:{})});
   }
   if(ev.kind==='wait'&&ev.resultMapRestored){
     const r=b.restoredVictory;
     assert(r&&r.events.filter(x=>x.kind==='battle-result'&&x.phase==='restored').length===1);
     assert.equal(r.events.filter(x=>x.kind==='presentation-request'&&x.service==='map-restore').length,1);
     const ret=r.events.find(x=>x.kind==='battle-map-return');
     if(ret){
       const samples=r.returnSamples,g=ret.geometry;
       assert.equal(samples.length,g.sweeps+2);assert.equal(samples[0].phase,'prepared');
       assert.equal(samples.at(-1).phase,'final');
       assert.deepEqual(samples.slice(1,-1).map(x=>x.sweep),Array.from({length:g.sweeps},(_,i)=>i+1));
       for(const a of g.actors){
         const first=samples[0].actors.find(x=>x.slot===a.slot),last=samples.at(-1).actors.find(x=>x.slot===a.slot);
         assert.equal(first.position,a.from);assert.equal(last.position,a.target);assert.equal(last.moves,a.moves);
         assert.equal(last.active,false);assert.equal(last.found,a.found);
         const entry=b.displayWorld.world.entry(r.scene);
         assert.equal(entry.entities.records[a.slot].field00,a.id);
         assert.equal(entry.entities.prefixValues[a.slot],a.target);
       }
     }else assert.deepEqual(r.returnSamples,[]);
     assert(!b.preparedVictory);assert(!b.battle);assert(!b.resultBattleFrame);
     assert.equal(b.trace.at(-1).opcode,0x48);
     assert(!b.checkpointAvailable);assert.throws(()=>b.exportCheckpoint());
     assert.throws(()=>b.resumeBattle(false,false,true,true));
     const before={money:b.committedScript.money,party:b.committedWorld.chnaParty,rng:b.displayWorld.randomCursor,trace:b.trace};
     assert.throws(()=>b.beginVictoryGrowth());
     assert.deepEqual({money:b.committedScript.money,party:b.committedWorld.chnaParty,rng:b.displayWorld.randomCursor,trace:b.trace},before);
     restoreWitnesses.push({restore:r,committedMoney:before.money,draftMoney:b.displayScript.money,
       slots:b.displayWorld.chnaParty.slots.map(x=>({id:x.id,level:x.level,experience:x.experience,hp:x.hp,mp:x.mp})),
       trace:before.trace.slice(-4),checkpointBlocked:true,duplicateRewardBlocked:true});
   }
   if(ev.kind==='battle')settle();
   else{
     if(ev.kind==='wait'&&b.resultBattleFrame){
       const view=b.resultBattleFrame;
       if(!resultDraws.length){
         const image=renderOriginalBattleFrame(res,b.displayWorld,view,b.screenText);
         assert.equal(image.rgba.length,320*200*4);
       }
       resultDraws.push({actors:view.actors.length,...(view.palette?{paletteMax:Math.max(...view.palette.current),paletteSum:view.palette.current.reduce((a,b)=>a+b,0)}:{}),positions:view.actors.filter(a=>a.slot>=5).map(a=>({slot:a.slot,x:a.screenX,y:a.screenY}))});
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
// Anonymous material marker: the physical slot identifies the expected
// native hit only; actual action is always an in-viewport pointer click.
function pickMarker(slot,reference){
 for(let n=0;n<100;n++){
  stable();const {w,e,g}=current(),r=e.entities.records[slot];
  assert(r&&r.field00===0&&r.field08===7&&(r.field14&0x7fff)===reference,'Missing original material marker');
  const c=w.chnaCamera,cur=originalFieldMarkerCursor(r,res.animations),f=cur.frame;
  const p=offsetToTile(g,e.entities.prefixValues[slot]),size=res.frame(f.spriteId,f.frameIndex),x=(p.x-c.x)*8+f.offsetX,y=(p.y-c.y)*8+f.offsetY;
  for(let yy=Math.max(0,y);yy<Math.min(200,y+size.height);yy+=2)for(let xx=Math.max(0,x);xx<Math.min(320,x+size.width);xx+=2){
   if(b.pointerTarget(xx,yy)?.slot!==slot)continue;
   const before=status(),n0=b.completedScripts.length;
   b.interact(xx,yy);invalidate();const kinds=drain(),done=b.completedScripts.slice(n0);scripts.push(...done);
   assert(done.some(q=>q.reference===reference&&q.cause==='interaction'));
   const after=status();assert.equal(current().e.entities.records[slot].field08,3,'Original pickup did not hide marker');
   menuOperations.push({kind:'pickup',slot,reference,before,after});log('pickup',{slot,reference,x:xx,y:yy,before:before.point,after:after.point,inventory:after.inventory,kinds});return;
  }
  const dirs=bfs(q=>Math.abs(q.x-p.x)<=10&&Math.abs(q.y-p.y)<=8,true,readSceneTriggers(res.catalog,e,g).filter(r=>r.action.kind==='portal'));
  if(!dirs?.length){input(undefined);continue;}
  for(const d of dirs.slice(0,8))input(d);
 }
 throw Error('Marker pointer navigation budget '+slot);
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
  const dirs=bfs(q=>Math.abs(q.x-a.p.x)<=10&&Math.abs(q.y-a.p.y)<=3,true);
  if(!dirs?.length){input(undefined);continue;}
  for(const d of dirs.slice(0,8))input(d);
 }
 throw Error('Actor navigation budget '+id);
}

// Find an ordinary blocked step whose native contact scan selects the
// requested actor. The actual input and script dispatch remain in the engine.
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
function portal(target){
 const from=point().scene;go('portal',target);assert.equal(point().scene,target,'Portal from '+from);save('scene'+target);
}
function status(){const s=state(),party=current().w.chnaParty;return {...s,equipment:party.slots[4].equipment,calculated:party.slots[4].calculated,action:party.slots[4].actionId,cp:party.creativePoints};}

function report(error){
 const result={batch:214,inputSha256,stage,scope:'Continuation of the new-game natural campaign checkpoint, ordinary movement, original contacts and combat inputs; no injected flags, items, position or result.',phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,resultDraws,zeroPowerWitnesses,menuOperations,eventCounts,...(process.argv.includes('--prepared-victory')?{preparedVictoryWitnesses}: {}),...(process.argv.includes('--reward-application')?{rewardApplicationWitnesses}:{}),...(process.argv.includes('--restore-boundary')?{restoreWitnesses}:{})};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}

function finish(label){save(label);phase=label;report();}
function inspect(){
 const {w,e,g,p}=current();
 const triggers=readSceneTriggers(res.catalog,e,g).map(r=>({...r,name:r.action.kind==='portal'?res.catalog.entry(r.action.entryId).name:undefined}));
 console.log(JSON.stringify({scene:e.id,name:e.name,p,flags:b.committedScript.flags,records:b.committedScript.recordIds,triggers,actors:e.entities.records.map((r,i)=>({slot:i,id:r.field00,type:r.field08,script:r.field14,behavior:r.field12,gf:r.field16,contact:r.field18,foot:r.field06,liveContact:w.actors[i]?.contactWord,position:((off)=>{try{return offsetToTile(g,off)}catch{return null}})(e.entities.prefixValues[i])})).filter(a=>a.id&&a.slot>=5)},null,2));
}
try{
 phase=stage;
 if(stage==='inspect'){inspect();}
 else if(stage==='routes'){const {w,e,g}=current(); for(const r of readSceneTriggers(res.catalog,e,g).filter(r=>r.action.kind==='portal')){const d=bfs((a,w,e,g)=>{const c=firstRegionCell(g,a.x,a.y,w.leader.width,w.leader.height);return c&&containsTile(r,c.x,c.y)},true); console.log('reachable',r.action.entryId,d?.length??null)} console.log('leader',w.leader);}
 else {
  for(const operation of stage.split(',')){
   const [kind,value,...args]=operation.split(':');
   if(kind==='p')portal(Number(value));
   else if(kind==='s')go('script',Number(value));
   else if(kind==='b')bump(Number(value));
   else if(kind==='c')bump(Number(value),true);
   else if(kind==='t')talkTo(Number(value),args.length?args.map(Number):0);
   else if(kind==='pick')pickMarker(Number(value),Number(args[0]));
   else if(kind==='equip'||kind==='combine'){
     stable();const mode=kind==='equip'?'equipment':'combination';const before=status();
     b.openFieldItems(mode);drain();
     const result=kind==='equip'?b.equipFieldItem(Number(value),Number(args[0]),Number(args[1])):b.combineFieldItems(Number(value),Number(args[0]));
     b.closeFieldItems();invalidate();const after=status();assert.equal(before.point.frame,after.point.frame);
     menuOperations.push({kind,value:Number(value),args:args.map(Number),result,before,after});log('field-menu',{kind,value,args,money:after.money,inventory:after.inventory});
   }
   else if(kind==='dev'||kind==='make'){
     stable();const mode=kind==='dev'?'development':'manufacture';const before=status();b.openFieldItems(mode);drain();
     const result=kind==='dev'?b.allocateDevelopment(Number(value),Number(args[0])):b.manufactureDevelopment(Number(value),Number(args[0]));
     b.closeFieldItems();invalidate();const after=status();assert.equal(before.point.frame,after.point.frame);
     const event={kind,value:Number(value),amount:Number(args[0]),result,before,after};menuOperations.push(event);log('field-menu',{kind,value,amount:args[0],money:after.money,cp:after.cp,inventory:after.inventory});
   }
   else if(kind==='move'){
     const d=Number(value),count=Number(args[0]??1);
     assert([0,2,4,6].includes(d)&&Number.isSafeInteger(count)&&count>0&&count<=10000,'Invalid cardinal input budget');
     for(let i=0;i<count;i++)input(d);
   }
   else if(kind==='wait')for(let i=0;i<Number(value);i++)input(undefined);
   else if(kind==='inspect')inspect();
   else throw Error('Unknown route step '+operation);
  }
  finish('continued');
 }
}catch(e){report(String(e));if(b.checkpointAvailable)save('partial');console.error(e.stack);process.exitCode=1;}
