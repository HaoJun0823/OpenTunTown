import {renderOriginalVictorySequence} from '../.lsk-check/src/core/scene/OriginalVictorySequence.js';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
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
import {readPartyBattleAnimations} from '../.lsk-check/src/core/battle/PartyBattleAnimations.js';
const native=!process.argv.includes('--numeric');
const sha=v=>createHash('sha256').update(v).digest('hex');
const exe=read('TunTown.EXE');assert.equal(sha(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const contracts=[[0x2fe7d,'e88dd2feff83bb79f4000000'],[0x2fe8f,'c78339ee000000000000e8b8c8feff'],[0x2fea4,'e818fdffff813ded750000b0040000770e'],[0x2fee0,'e81ecefeff5e8b83b9fa0000898339bc0000']];
for(const [a,h] of contracts)assert.equal(Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+h.length/2)).toString('hex'),h);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(process.argv[2]).map(p=>({path:path.relative(process.argv[2],p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const previews=[];const sequences=[];
const bc=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE')),
 resources={catalog:bc,items,registers:readOrdinaryBattleRegisters(sm),partyBattleAnimations:readPartyBattleAnimations(read('TunTown.EXE'))};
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
 try{b=m.beginBattle(resources);if(native)b.enableNativeFrames(true);}catch(error){return {...out,entry:'blocked',reason:String(error)};}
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
    }else action=native?b.scriptedAttack(enemy.key):b.attack(enemy.key);
   }else if(s.ready.enemy){
    const turn=native?b.scriptedEnemy(true,true):b.enemy();if(turn.kind==='blocked')break;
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
  resumed=m.resumeBattle(false,false,true,true);
  for(let i=0;i<128&&resumed.kind!=='stopped'&&resumed.kind!=='end'&&!resumed.resultMapRestored;i++){
   if(resumed.kind==='choice')resumed=m.choose(0);
   else if(resumed.kind==='wait'&&resumed.requiresWorldUpdate)resumed=m.advanceWorldFrame();
   else resumed=m.advance();
  }
  assert(resumed.resultMapRestored,JSON.stringify(resumed));
  const actual=m.restoredVictory,samples=actual.returnSamples,q=m.victoryReturnPreview;
  assert(q.preview,q.reason);const {stages,frames}=q.preview;
  const before=packed(m.worldDraft),script=m.scriptDraft,trace=m.trace,events=m.events;
  assert.equal(stages.length,samples.length);assert.equal(frames.length,native?stages.length:0);
  const hashes=[],partial=new Set();
  for(const [i,stage] of stages.entries()){
   assert.equal(stage.phase,samples[i].phase);assert.equal(stage.sweep,samples[i].sweep);
   for(const [j,a] of stage.actors.entries()){
    assert.equal(a.position,samples[i].actors[j].position);assert.equal(a.id,samples[i].actors[j].id);validateFrame(a.frame);
    if(native){const draw=frames[i].actors.find(x=>x.slot===a.slot);assert(draw);assert.equal(draw.position,a.position);assert.deepEqual(draw.frame,a.frame);}
   }
   if(native){const f=renderOriginalBattleFrame(res,m.worldDraft,frames[i],[]);assert.equal(f.rgba.length,320*200*4);hashes.push(sha(f.rgba));f.partial.forEach(x=>partial.add(x));}
  }
  if(native){assert(new Set(hashes).size>1);assert.equal(partial.size,0);}
  if(native){
   assert(m.postRestoreUpdatesAvailable,'Return GF should make the twenty callback projection available');
   const post=m.projectPostRestoreUpdates(),seq=renderOriginalVictorySequence(res,m.worldDraft,frames,post,'subtle','enhanced');
   assert.equal(post.length,20);assert.equal(seq.length,frames.length+20);
   assert.deepEqual(seq.slice(0,frames.length).map(f=>sha(f.rgba)),hashes);
   assert(seq.slice(0,frames.length).every((f,i)=>f.phase==='return'&&f.index===i&&f.count===frames.length));
   assert(seq.slice(frames.length).every((f,i)=>f.phase==='restore'&&f.index===i&&f.count===20));
   assert.equal(post[19].state.chnaCamera.frame,before.chnaCamera.frame+20);
   assert(post.every((f,i)=>f.summary.tick===i+1&&f.summary.rngBefore===before.randomCursor&&f.summary.rngAfter===before.randomCursor));
   assert(post.every(f=>JSON.stringify(f.state.globals)===JSON.stringify(before.globals)));
   const mapHashes=seq.slice(frames.length).map(f=>sha(f.rgba));
   assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,script);assert.deepEqual(m.trace,trace);assert.deepEqual(m.events,events);assert.equal(m.event,resumed);
   if(process.env.OTT_SEQUENCE_FIXTURE&&e.sceneId===157){const {world,...state}=m.worldDraft;
     fs.writeFileSync(process.env.OTT_SEQUENCE_FIXTURE,JSON.stringify({scene:e.sceneId,encounter:e.encounterId,state,edits:world.exportEdits(),music:world.exportHuntMusic(),preview:q.preview,hashes:seq.map(f=>sha(f.rgba))}));}
   sequences.push({scene:e.sceneId,encounter:e.encounterId,returnFrames:frames.length,restoreFrames:20,totalFrames:seq.length,
      callbackActors:post.reduce((n,f)=>n+f.summary.visited,0),distinctRestoreRgba:new Set(mapHashes).size,rng:before.randomCursor,readOnly:true,returnPixelMatch:true});
  }
  const draws=stages.flatMap(s=>s.actors).reduce((r,a)=>(r[a.draw]++,r),{none:0,move:0,release:0});
  assert.equal(draws.release,stages[0].actors.length);
  assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,script);assert.deepEqual(m.trace,trace);assert.deepEqual(m.events,events);assert.equal(m.event,resumed);
  const copy=m.victoryReturnPreview;copy.preview.stages[0].actors[0].position=-1;
  assert.deepEqual(m.victoryReturnPreview,q);
  if(process.env.OTT_RETURN_FIXTURE&&e.sceneId===157)fs.writeFileSync(process.env.OTT_RETURN_FIXTURE,JSON.stringify({scene:e.sceneId,preview:q.preview}));
  previews.push({scene:e.sceneId,encounter:e.encounterId,stages:stages.length,draws,frames:frames.length,distinctRgba:new Set(hashes).size,partial:[...partial],first:stages[0],last:stages.at(-1),readOnly:true,restoredWait:true});
  console.log('GF PREVIEW',JSON.stringify(previews.at(-1)));
  resumed=advanceScript(m,m.advance());assert.equal(m.victoryReturnPreview,undefined);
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
    assert.deepEqual(finalEntry.entities.records[a.slot],entryBefore.entities.records[a.slot]);
   }
  }
  if(settlement.outcome===1){
   assert(!settlement.reward);assert(m.events.some(x=>x.kind==='battle-retreat'));
  }
 }
 return {...base,settlement,resume:resumed?.kind,commit,reason,trace:trace.map(x=>({chapter:x.chapter,offset:x.offset,opcode:x.opcode,detail:x.detail})),
  battleEvents,entryGeometry:b.battleEntryGeometry,mapReturn:m.events.filter(e=>e.kind==='battle-map-return'),mapActors,mapPresentation:m.events.filter(e=>e.kind==='battle-presentation'&&e.mapFrame),mapRestore:m.events.filter(e=>e.kind==='battle-map-restore'),retreat:m.events.filter(e=>e.kind==='battle-retreat'),sampleRequests:m.events.filter(e=>e.kind==='presentation-request'&&e.service==='sample-play'),...(commit?{finalParty:finalWorld.chnaParty,finalMoney:finalScript.money,finalLead:finalWorld.leader,finalInventory:finalScript.inventory,finalFlags:finalScript.flags,finalControls:finalWorld.chnaControls}:{})};
}

const previous=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-battle-91.json',import.meta.url),'utf8'));
const strong=structuredClone(partySeed),lead=strong.slots[4],growth=bc.growth().rows(lead.id);
const row=growth.find(x=>x.level===30);
assert(row,'Original growth row30 missing');
Object.assign(lead,{level:row.level,experience:row.experience,hp:row.hp,maxHp:row.hp,mp:row.mp,maxMp:row.mp,base:[row.attack,row.defense,row.rate]});
for(const r of growth.filter(x=>x.level<=30))if(r.learnItem!==6&&r.learnItem!==0)lead.skills=insertSkillSlot(lead.skills,r.learnItem);
const calc=calculateEquipment(items,lead.base,lead.equipment.slice(0,4));
lead.calculated=calc.stats;lead.actionId=calc.actionId;lead.effectMask=calc.effectMask;
const rows=[];
for(const [scene,enc] of [[157,40],[274,37]]){
 const original=previous.fixed.find(x=>x.scene===scene&&x.request.encounterId===enc);
 assert(original);
 const e=catalog.entry(scene),f=seed(e,original.slot,original.reference),before=packed(f.s);
 const m=session(f,strong),event=advanceScript(m,m.run());
 assert.equal(event.kind,'battle');assert.equal(event.encounterId,enc);
 const q=combat(m);
 assert.equal(q.outcome,2);assert.equal(q.commit,true,q.reason);
 assert.equal(q.entryGeometry.evacuated.length,1);assert.equal(q.mapReturn.length,1);
 const a=q.entryGeometry.evacuated[0],r=q.mapReturn[0].geometry.actors[0];
 assert.equal(r.slot,a.slot);assert.equal(r.id,a.id);assert.equal(r.from,a.position);
 assert.equal(r.position,a.from);assert(r.found&&!r.finalWrite);assert.equal(r.moves,a.moves);
 assert.deepEqual(packed(f.s),before);
 console.log(JSON.stringify({scene,enc,entry:q.entry,outcome:q.outcome,commit:q.commit,actions:q.actions,reason:q.reason,error:q.error,
  evac:q.entryGeometry?.evacuated,return:q.mapReturn}));
 rows.push({scene,encounter:enc,slot:original.slot,reference:original.reference,...q});
}
const report={scope:'Original ORC40/37 diagnostic victories; combined read-only GF and twenty mode-2 callback preview from real 48 restore wait; not natural progression or DOS differential.',native,sequences,contracts:contracts.map(([a,h])=>({address:'0x'+a.toString(16),hex:h})),previews,seed:{leadId:lead.id,level:lead.level,hp:lead.hp,mp:lead.mp,base:lead.base},rows};
if(process.env.OTT_RETURN_BASELINE){const baseline=JSON.parse(fs.readFileSync(process.env.OTT_RETURN_BASELINE,'utf8'));assert.deepEqual(JSON.parse(JSON.stringify(rows)),baseline.rows);assert.deepEqual(previews,baseline.previews);}
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
