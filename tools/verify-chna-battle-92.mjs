import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {MapwArchive} from '../.lsk-check/src/core/scene/MapwArchive.js';
import {MapwVM} from '../.lsk-check/src/core/scene/MapwVM.js';
import {readRandomStream,OriginalRandom} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {MapwScriptSession} from '../.lsk-check/src/core/scene/MapwScriptSession.js';
import {ChapterScripts,chapterFilename,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
import {MapwWorldRuntime} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const read=n=>new Uint8Array(fs.readFileSync(path.join(process.argv[2],n)));
const catalog=new SceneCatalog(read('MAPA.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const a=new MapwArchive(read('MAPW.EXE')),b=new MapwArchive(read('MAPWA.EXE'),'MAPWA'),vm=new MapwVM(a,b),animations=new AnimationCatalog(read('MAPZ.EXE'));
const cache=new Map(),loadMap=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e));return cache.get(e.headerOffset);},loadGrid=e=>loadMap(e).grid;
const sprites=new Map(),frames=new Map(),validateFrame=f=>{const k=f.spriteId+':'+f.frameIndex;if(!frames.has(k)){if(!sprites.has(f.spriteId))sprites.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));frames.set(k,sprites.get(f.spriteId).frame(f.frameIndex));}return frames.get(k);};
const randomStream=readRandomStream(read('TunTown.EXE'));
import {RecruitmentCatalog,readPartyRegisters} from '../.lsk-check/src/core/scene/ChnaParty.js';
import {readRecruitmentRows,readEmptyHeroSkillSlots} from '../.lsk-check/src/core/battle/RecruitmentSeed.js';
import {GrowthCatalog} from '../.lsk-check/src/core/battle/GrowthCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
const sm=read('SAVE/SM0.SAV'),recruitmentCatalog=new RecruitmentCatalog(sm,new GrowthCatalog(read('ORC.EXE')),new ItemCatalog(read('MAPZ.EXE')));
const partySeed=readPartyRegisters(sm,[[],[],[],[],readEmptyHeroSkillSlots(sm)]);
partySeed.count=0;partySeed.followers=[];
const presentationSeed={defaultFrameDelay:new DataView(sm.buffer,sm.byteOffset,sm.byteLength).getUint32(4,true),frameDelay:new DataView(sm.buffer,sm.byteOffset,sm.byteLength).getUint32(4,true),fadeStep:4,cursorGuard:false,cursorEnabled:true,hudSuppressed:false,paletteCurrent:[128,128,128]};
import {WaveArchive} from '../.lsk-check/src/core/resource/WaveArchive.js';
const waves=new WaveArchive(read('WAV/WAV.LSK'));
const rt=new MapwWorldRuntime(vm,{loadGrid,sampleInfo:id=>waves.sample(id).info,loadPalette:e=>Array.from(loadMap(e).tiles.palette6),animations,validateFrame,randomStream,recruitment:(id,override)=>recruitmentCatalog.profile(id,override)});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};



import {ChnaWorldSession,CHNA_SHARED_OPS} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>({entryId:s.entryId,leader:s.leader,globals:s.globals,actors:s.actors,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,chnaLoads:s.chnaLoads,chnaLeadHidden:s.chnaLeadHidden,packedSweeps:s.packedSweeps,chnaControls:s.chnaControls,elapsedSubtick:s.elapsedSubtick,worldSubtick:s.worldSubtick,chnaPalette:s.chnaPalette,chnaParty:s.chnaParty,chnaAudio:s.chnaAudio,chnaPresentation:s.chnaPresentation,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}

import {BattleCatalog,matchEncounter} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {readOrdinaryBattleRegisters} from '../.lsk-check/src/core/scene/ChnaBattleSession.js';
import {alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {insertSkillSlot} from '../.lsk-check/src/core/battle/SkillSlots.js';
import {calculateEquipment} from '../.lsk-check/src/core/item/ItemCatalog.js';
const bc=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE')),
 resources={catalog:bc,items,registers:readOrdinaryBattleRegisters(sm)};
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-world-91.json',import.meta.url),'utf8'));
function session(f,party=partySeed,initial=createScriptState(1000)){
 return new ChnaWorldSession(rt,f.s,chapters,{...initial,audio:{current:[...catalog.entry(f.s.entryId).musicIds,...catalog.entry(f.s.entryId).musicParameters]}},
  {player:f.player,camera:f.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,
   paletteEffects:true,party,presentation:presentationSeed});
}
function advanceScript(m,event,max=128){
 let n=0;
 while(n++<max&&['dialogue','choice','wait'].includes(event.kind)){
  if(event.kind==='choice')event=m.choose(0);
  else if(event.kind==='wait'&&event.requiresWorldUpdate)event=m.advanceWorldFrame();
  else event=m.advance();
 }
 return event;
}
function combat(m,{useStock=false}={}){
 const e=m.event;
 assert.equal(e.kind,'battle');
 const entryBefore=m.worldDraft.world.entry(e.sceneId),before=packed(m.worldDraft),initial=m.scriptDraft;
 const out={request:{...e},startTrace:m.trace.length};
 let b;
 try{b=m.beginBattle(resources);}catch(error){return {...out,entry:'blocked',reason:String(error)};}
 const first=b.snapshot,enc=bc.encounter(e.encounterId);
 assert.deepEqual(first.party.map(x=>x.sourceSlot),[0,1,4,2,3]);
 assert.deepEqual(first.enemies.map(x=>x.entityId),enc.bindings.map(x=>x.entityId));
 assert.deepEqual(first.enemies.map(x=>x.positionOffset),enc.bindings.map(x=>x.targetOffset));
 assert.equal(b.initialization.length,5+enc.bindings.length);
 assert.deepEqual(packed(m.worldDraft),before);
 assert.throws(()=>m.beginBattle(resources));
 assert.throws(()=>m.resumeBattle());
 assert.deepEqual(packed(m.worldDraft),before);
 assert.deepEqual(m.scriptDraft,initial);
 const history=[];let error;
 try{
  for(let n=0;n<500&&!b.snapshot.outcome&&!b.snapshot.blocked;n++){
   b.advance(10000);const s=b.snapshot;if(s.outcome)break;
   let action;
   if(s.ready.party){
    const actor=s.party.find(x=>x.key===s.ready.party);
    const enemy=s.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0];
    assert(enemy);
    if(useStock&&actor.hp<actor.maxHp&&s.inventory?.some(x=>x.id===331)&&!history.some(x=>x.item)){
     action=b.item(331,actor.key);
    }else if(useStock&&actor.skills?.includes(10)&&actor.mp>=12&&!history.some(x=>x.skill===10)){
     action=b.skill(10,'FALL');
    }else if(useStock&&actor.skills?.includes(11)&&actor.mp>=5&&!history.some(x=>x.skill===11)){
     action=b.skill(11,enemy.key);
    }else action=b.attack(enemy.key);
   }else if(s.ready.enemy){
    const turn=b.enemy();if(turn.kind==='blocked')break;
    action=turn.action;
   }else{error='No ready actor within bounded tick budget';break;}
   b.complete();
   history.push({source:action.source,target:action.target,kind:action.result.kind,amount:action.result.amount,
    item:action.partyItemUse?.itemId,skill:action.sharedSkillUse?.skillId,status:action.result.status,area:action.areaHits?.map(h=>({target:h.target,amount:h.result.amount,status:h.result.status})),
    decision:action.decision?.kind,rng:b.snapshot.rngCursor});
  }
 }catch(e){error=String(e);}
 const final=b.snapshot;
 assert.deepEqual(packed(m.worldDraft),before);
 assert.deepEqual(m.scriptDraft,initial);
 const base={...out,entry:'advanced',initialization:b.initialization,party:first.party.map(x=>({key:x.key,id:x.entityId,sourceSlot:x.sourceSlot,active:x.active,hp:x.hp,mp:x.mp})),
  enemies:first.enemies.map(x=>({id:x.entityId,slot:x.sceneEntityIndex,hp:x.hp,back:!!x.formationBack})),
  actions:final.actions,ticks:final.ticks,rng:final.rngCursor,outcome:final.outcome,history,error,blocked:final.blocked,statusEffects:final.statusEffects,statusEvents:final.statusEvents};
 if(!final.outcome||final.pending||final.blocked)return base;
 const settlement=b.result();let resumed,commit=false,reason,finalWorld,finalScript,finalEntry;
 try{
  resumed=m.resumeBattle();
  resumed=advanceScript(m,resumed);
  if(resumed.kind==='end'){
   const q=m.finish();commit=q.world.kind!=='blocked';
   if(commit){finalWorld=packed(q.world.state);finalScript=q.script;finalEntry=q.world.state.world.entry(e.sceneId);}
   else reason=q.world.reason;
  }else if(resumed.kind==='stopped')reason=resumed.reason;
 }catch(e){reason=String(e);}
 const trace=m.trace.slice(out.startTrace);
 const battleEvents=m.events.filter(e=>e.kind==='battle-result');
 const mapActors=b.mapPresentationRestores().map(f=>({slot:f.slot,id:f.id,preserved:f.preserve,
   before:entryBefore.entities.records[f.slot],battle:f.record,after:finalEntry?.entities.records[f.slot]}));
 if(commit){
  assert(battleEvents.some(e=>e.phase==='restored'));
  const plan=settlement.outcome===2?b.victoryPlan():b.defeatPlan(loadGrid(m.worldDraft.world.entry(e.sceneId)));
  assert.equal(finalScript.money,initial.money+(settlement.reward?.money??0));
  assert.equal(finalWorld.randomCursor,settlement.rngCursor);
  assert.equal(finalWorld.leader.offset,plan.positions[4]);
  assert.equal(finalWorld.chnaControls.control&0x14,plan.capturedControl&0x14);
  if(!m.trace.slice(out.startTrace).some(t=>[0x54,0x61,0x6a,0x6b,0x43].includes(t.opcode))){
   assert.deepEqual(finalWorld.chnaParty,plan.party);
   assert.deepEqual(finalScript.inventory,settlement.inventoryAfter);
  }
  if(b.battleEntryGeometry?.evacuated.length){
   for(const a of b.battleEntryGeometry.evacuated){
    assert.equal(finalEntry.entities.prefixValues[a.slot],a.from);
   }
  }
  if(settlement.outcome===1){
   assert(!settlement.reward);assert(m.events.some(x=>x.kind==='battle-retreat'));
  }
 }
 return {...base,settlement,resume:resumed?.kind,commit,reason,trace:trace.map(x=>({chapter:x.chapter,offset:x.offset,opcode:x.opcode,detail:x.detail})),
  battleEvents,entryGeometry:b.battleEntryGeometry,mapReturn:m.events.filter(e=>e.kind==='battle-map-return'),mapActors,mapPresentation:m.events.filter(e=>e.kind==='battle-presentation'&&e.mapFrame),mapRestore:m.events.filter(e=>e.kind==='battle-map-restore'),retreat:m.events.filter(e=>e.kind==='battle-retreat'),sampleRequests:m.events.filter(e=>e.kind==='presentation-request'&&e.service==='sample-play'),...(commit?{finalParty:finalWorld.chnaParty,finalMoney:finalScript.money,finalLead:finalWorld.leader,finalInventory:finalScript.inventory,finalFlags:finalScript.flags,finalControls:finalWorld.chnaControls}:{})};
}
const fixed=[];
for(const row of old.details.filter(r=>r.shared.result==='battle')){
 const f=seed(catalog.entry(row.scene),row.slot,row.reference),before=packed(f.s);
 const m=session(f),event=advanceScript(m,m.run());
 assert.equal(event.kind,'battle');assert.equal(event.encounterId,row.shared.encounter);
 const q=combat(m);assert.deepEqual(packed(f.s),before);
 fixed.push({scene:row.scene,slot:row.slot,reference:row.reference,...q});
 console.log(JSON.stringify({scene:row.scene,enc:event.encounterId,entry:q.entry,outcome:q.outcome,actions:q.actions,blocked:q.blocked?.reason,reason:q.reason,error:q.error,commit:q.commit}));
}
const noncombat=fixed.find(r=>r.scene===513);
assert(noncombat.commit);
assert.equal(noncombat.mapActors.length,1);
assert.equal(noncombat.mapActors[0].id,7001);
assert.equal(noncombat.mapActors[0].preserved,false);
assert.equal(noncombat.mapActors[0].battle.field16,35095);
assert.equal(noncombat.mapActors[0].after.field16,2328);
assert.equal(noncombat.mapActors[0].after.field10,6);
assert.deepEqual(noncombat.mapRestore,[{kind:'battle-map-restore',slot:23,id:7001,animation:35095,preserved:false}]);
const direct=[];
const originalParty=readPartyRegisters(sm,[recruitmentCatalog.profile(435).skills,[],[],[],readEmptyHeroSkillSlots(sm)]);
for(const [scene,chapter,offset] of [[202,2,0x384a],[202,2,0x4c61],[202,2,0x5225]]){
 const e=catalog.entry(scene),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
 const f=seed(e,slot,offset),request=f.s.pendingScript;delete f.s.pendingScript;
 const a=rt.activateParty(f.s,originalParty,f.player);assert.equal(a.kind,'advanced',a.reason);
 a.state.pendingScript=request;a.state.activeChapter=chapter;f.s=a.state;
 const before=packed(f.s),m=session(f,originalParty);
 assert.equal(m.run().kind,'battle');
 const q=combat(m);assert.deepEqual(packed(f.s),before);
 direct.push({scene,chapter,offset,...q});
 console.log(JSON.stringify({direct:offset,enc:q.request.encounterId,entry:q.entry,outcome:q.outcome,actions:q.actions,commit:q.commit,reason:q.reason,blocked:q.blocked?.reason,error:q.error}));
}
// Separate original-resource fixtures, not natural levelling.
// Near-threshold level1 experience3 proves actual learn on reward.
const growthProbes=[];
const gp=structuredClone(originalParty);gp.slots[0].experience=3;gp.slots[4].experience=3;
const high=structuredClone(originalParty);
for(const index of [0,4]){
 const s=high.slots[index],rows=bc.growth().rows(s.id),r=rows[7];
 Object.assign(s,{level:r.level,experience:r.experience,hp:r.hp,maxHp:r.hp,mp:r.mp,maxMp:r.mp,base:[r.attack,r.defense,r.rate]});
 for(const row of rows.slice(0,8))if(row.learnItem!==6&&row.learnItem!==0)s.skills=insertSkillSlot(s.skills,row.learnItem);
 const calc=calculateEquipment(items,s.base,s.equipment.slice(0,4));
 s.calculated=calc.stats;s.actionId=calc.actionId;s.effectMask=calc.effectMask;
}
// Deliberate lower HP on the strong fixture to exercise item use.
high.slots[0].hp-=4;high.slots[4].hp-=4;
for(const [label,offset,party,useStock] of [['level-up',0x384a,gp,false],['original-level8',0x5225,high,true]]){
 const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
 const f=seed(e,slot,offset),request=f.s.pendingScript;delete f.s.pendingScript;
 const a=rt.activateParty(f.s,party,f.player);assert.equal(a.kind,'advanced',a.reason);
 a.state.pendingScript=request;a.state.activeChapter=2;f.s=a.state;
 const before=packed(f.s),initial=createScriptState(1000);
 if(useStock)initial.inventory=[{id:331,count:2}];
 const m=session(f,party,initial);assert.equal(m.run().kind,'battle');
 const q=combat(m,{useStock});assert.deepEqual(packed(f.s),before);
 growthProbes.push({label,scene:202,chapter:2,offset,...q});
 console.log(JSON.stringify({label,entry:q.entry,outcome:q.outcome,actions:q.actions,commit:q.commit,reason:q.reason,blocked:q.blocked?.reason,error:q.error,items:q.history?.filter(x=>x.item||x.skill)}));
}
// Use real level8 ORC profiles on one member and explicitly low HP
// on the other. These are isolated original resource probes, not
// a naturally progressed save. Actual RNG/AI decides who survives.
const mixedProbes=[];
for(const weakSlot of [0,4]){
 const mixed=structuredClone(high),other=weakSlot===0?4:0;
 mixed.slots[weakSlot]=structuredClone(originalParty.slots[weakSlot]);mixed.slots[weakSlot].hp=1;
 mixed.slots[other].hp=mixed.slots[other].maxHp;
 const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
 const f=seed(e,slot,0x5225),request=f.s.pendingScript;delete f.s.pendingScript;
 const a=rt.activateParty(f.s,mixed,f.player);assert.equal(a.kind,'advanced',a.reason);
 a.state.pendingScript=request;a.state.activeChapter=2;f.s=a.state;
 const before=packed(f.s),m=session(f,mixed);assert.equal(m.run().kind,'battle');
 const q=combat(m);assert.deepEqual(packed(f.s),before);
 mixedProbes.push({weakSlot,...q});
 console.log(JSON.stringify({weakSlot,outcome:q.outcome,actions:q.actions,commit:q.commit,reason:q.reason,survivors:q.settlement?.reward?.survivors,party:q.finalParty?.slots.map(s=>[s.id,s.hp,s.experience])}));
}
const report={waveArchive:{count:waves.count,sample224:waves.sample(224).info},scope:'Fixed 47 original CHNA requests with prior 415-reference test seeds; isolated direct original battle opcodes with original SM resident roster. Explicit serial numeric policy: lowest current enemy HP, original enemy AI, action completion callback. Not DOS differential or natural campaign.',fixed,direct,growthProbes,mixedProbes};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
