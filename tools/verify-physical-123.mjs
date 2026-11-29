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
import {readPartyBattleAnimations} from '../.lsk-check/src/core/battle/PartyBattleAnimations.js';
resources.partyBattleAnimations=readPartyBattleAnimations(read('TunTown.EXE'));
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

import {resolveStockHit} from '../.lsk-check/src/core/battle/PhysicalHit.js';
const originalParty=readPartyRegisters(sm,[recruitmentCatalog.profile(435).skills,[],[],[],readEmptyHeroSkillSlots(sm)]);
const high=structuredClone(originalParty);
for(const index of [0,4]){
 const s=high.slots[index],rows=bc.growth().rows(s.id),r=rows[7];
 Object.assign(s,{level:r.level,experience:r.experience,hp:r.hp,maxHp:r.hp,mp:r.mp,maxMp:r.mp,base:[r.attack,r.defense,r.rate]});
 for(const row of rows.slice(0,8))if(row.learnItem!==6&&row.learnItem!==0)s.skills=insertSkillSlot(s.skills,row.learnItem);
 const calc=calculateEquipment(items,s.base,s.equipment.slice(0,4));s.calculated=calc.stats;s.actionId=calc.actionId;s.effectMask=calc.effectMask;
}
function start(offset){
 const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
 const f=seed(e,slot,offset),request=f.s.pendingScript;delete f.s.pendingScript;
 const a=rt.activateParty(f.s,high,f.player);assert.equal(a.kind,'advanced',a.reason);
 a.state.pendingScript=request;a.state.activeChapter=2;f.s=a.state;
 const initial=createScriptState(1000),m=session(f,high,initial);
 assert.equal(m.run().kind,'battle');
 const b=m.beginBattle(resources);return {m,b,world:packed(m.worldDraft),initial:m.scriptDraft};
}


import {resolvePreparedPhysicalHit,preparePhysicalAttack} from '../.lsk-check/src/core/battle/PhysicalHit.js';
const results=[],battles=[],blocks=[];
const equipment=process.argv.includes('--equipment'),continuous=process.argv.includes('--continuous');
const trials=equipment?Array.from({length:items.count},(_,id)=>items.definition(id))
 .filter(d=>d.kind==='definition'&&[13,20,40].includes(d.fields[11]))
 .filter((d,i,all)=>all.findIndex(a=>a.fields[11]===d.fields[11])===i).map(d=>({offset:0x5225,item:d})):
 [0x384a,0x4c61,0x5225].map(offset=>({offset}));
function check(before,after,a,sw,b){
 const bank=[...before.party,...before.enemies],src=bank.find(x=>x.key===a.source),dst=bank.find(x=>x.key===a.target),
   phase=a.phase15,p=phase.physical;
 assert.equal(phase.phase,1);assert.deepEqual(p.phases,[1,2,3,0]);assert.equal(p.home,src.positionOffset);assert.equal(p.returnPosition,p.home);
 assert.equal(phase.state.numeric.hits.length,1);assert.equal(after.actions,before.actions+1);
 assert.equal(after.rngCursor,phase.state.numeric.rngCursor);assert.equal(b.mapActorSweeps.length-sw,phase.state.frameUpdates);
 assert.equal(after.party.concat(after.enemies).find(x=>x.key===dst.key).shownHp,a.result.target.shownHp);
 const prep=preparePhysicalAttack(src,bc.action(src.actionId),new OriginalRandom(randomStream,p.preparation.random[0]?.cursor??p.preparation.nextCursor),
  before.counters,src.side==='party'?'party':'direct',before.party.filter(x=>x.active&&x.slot!==2).length,true);
 // Use actual prep cursor; party followers are seed.count, not
 // the number of currently undefeated front-row actors.
 assert.equal(prep.power,p.preparation.power);assert.equal(prep.doubled,p.preparation.doubled);
 assert.deepEqual(prep.random,p.preparation.random);
 const front=side=>bank.some(x=>x.side===side&&alive(x)&&!x.formationBack);
 const hit=resolvePreparedPhysicalHit(prep.source,dst,bc.action(src.actionId),new OriginalRandom(randomStream,p.hitCursor),prep.counters,prep,
  {sourceProtected:!!src.formationBack&&front(src.side),targetProtected:!!dst.formationBack&&front(dst.side)},true);
 assert.equal(hit.amount,a.result.amount);assert.deepEqual(hit.random,a.result.random);
 assert.equal(hit.target.shownHp,a.result.target.shownHp);assert.deepEqual(hit.counters,after.counters);
 results.push({encounter:before.encounterId,source:a.source,entityId:src.entityId,target:a.target,action:src.actionId,
   callbacks:phase.callbacks,frames:phase.frames.length,...p,result:{kind:a.result.kind,amount:a.result.amount},rngBefore:before.rngCursor,rngAfter:after.rngCursor});
}
for(const {offset,item} of trials){
 if(item){
   const lead=high.slots[4];lead.equipment[0]=item.id;
   const calc=calculateEquipment(items,lead.base,lead.equipment.slice(0,4));
   lead.calculated=calc.stats;lead.actionId=calc.actionId;lead.effectMask=calc.effectMask;
   assert.equal(lead.actionId,item.fields[11]);
 }
 const {m,b,world,initial}=start(offset);
 if(continuous)b.enableNativeFrames();
 let physical=0,ordinary=0;
 for(let n=0;n<100&&!b.snapshot.outcome;n++){
   b.advance(10000);const before=b.snapshot,sw=b.mapActorSweeps.length,prior=b.nativeFrameSnapshot;
   if(continuous)assert.equal(prior.idleUpdates,before.ticks);
   if(before.outcome)break;
   let a;
   if(before.ready.party){
     const target=before.enemies.find(alive);assert(target);
     try{a=b.scriptedAttack(target.key);}
     catch(e){assert.deepEqual(b.snapshot,before);assert.equal(b.mapActorSweeps.length,sw);
       blocks.push({offset,actor:before.ready.party,reason:String(e),source:before.party.find(x=>x.key===before.ready.party),target});break;}
   }else if(before.ready.enemy){
     const q=b.scriptedEnemy(true,true);
     if(q.kind==='blocked'){blocks.push({offset,actor:before.ready.enemy,reason:q.blocked.reason});break;}
     a=q.action;
   }else break;
   if(a.phase15?.phase===1){check(before,b.snapshot,a,sw,b);physical++;}
   else ordinary++;
   if(continuous){
     assert(a.phase15);
     const next=b.nativeFrameSnapshot;
     assert.deepEqual(next.actors,a.phase15.state.actors);
     assert.equal(next.actionUpdates-prior.actionUpdates,a.phase15.state.frameUpdates??0);
     assert.equal(next.idleUpdates,prior.idleUpdates);
     assert.equal(next.actionDraws-prior.actionDraws,a.phase15.frames.length);
   }
   b.complete();
 }
 const outcome=b.snapshot.outcome;let commit=false;
 if(outcome){const q=advanceScript(m,m.resumeBattle());if(q.kind==='end')commit=m.finish().world.kind==='advanced';}
 battles.push({offset,item:item?.id,encounter:b.snapshot.encounterId,outcome,commit,physical,ordinary,...(continuous?{clock:{...b.nativeFrameSnapshot,actors:undefined,sounds:undefined}}:{})});
}
const totals={actions:results.length,party:results.filter(x=>x.source[0]==='P').length,enemy:results.filter(x=>x.source[0]==='E').length,
 frames:results.reduce((n,r)=>n+r.frames,0),callbacks:results.reduce((n,r)=>n+r.callbacks,0)};
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Actual original CHNA battle requests, level8 fixture, native phase1/2/3 GF and shared FA hit kernel. Explicit serial route, not continuous DOS scheduler.',totals,results,battles,blocks},null,2)+'\n');
console.log(JSON.stringify({totals,battles,blocks},null,2));assert(results.length>0);
