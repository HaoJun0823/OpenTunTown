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

function session(f,initial=createScriptState(1000)){
 return new ChnaWorldSession(rt,f.s,chapters,{...initial,flags:f.s.globals.flags.slice(),variables:f.s.globals.variables.slice(),
  audio:{current:[...catalog.entry(f.s.entryId).musicIds,...catalog.entry(f.s.entryId).musicParameters]}},
  {player:f.player,camera:f.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,
   paletteEffects:true,party:partySeed,presentation:presentationSeed});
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
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
const flaggedIds=new Set(),seen=new Set(),directReferences=[];
for(const scene of [200,300])for(const r of catalog.entry(scene).entities.records.slice(5))
 if(r.field09&2&&r.field12)flaggedIds.add(r.field00);
for(const [chapter,ch] of chapters){
 for(const offset of new Set(Array.from({length:1700},(_,i)=>ch.entryOffset(i)))){
  if(seen.has(chapter+'/'+offset))continue;
  const graph=scanChna(chapters,{chapter,sceneChapter:chapter,offset},raw=>catalog.entry(raw/2).headerByte14,8192);
  for(const n of graph.nodes){
   const key=n.chapter+'/'+n.offset;if(seen.has(key))continue;seen.add(key);
   if(n.opcode!==0x1c&&n.opcode!==0x56)continue;
   const i=inspectScript(chapters.get(n.chapter),n.offset,1)[0];
   if(flaggedIds.has(i.operands[0]))directReferences.push({chapter:n.chapter,offset:n.offset,opcode:n.opcode,args:i.operands});
  }
 }
}
assert.equal(seen.size,58006);assert.deepEqual(directReferences,[]);
const rows=[];
for(const [scene,slot,encounter] of [[200,66,14],[300,59,16]]){
 const e=catalog.entry(scene),f=seed(e,slot,e.entities.records[slot].field14);
 // Isolated activation of the original hidden MAPW9 contact
 // template, as in Batch78. Keep original map programs and words.
 const section=f.s.world.editHeader(e.headerOffset);section.records[slot].field08=0;
 const req=f.s.pendingScript;delete f.s.pendingScript;
 f.s.leader.offset=section.prefixValues[slot];
 // GF23 has width3; original contact region can find it there.
 const g=loadGrid(e),tile=offsetToTile(g,f.s.leader.offset);
 f.camera={x:Math.max(0,Math.min(g.width-40,tile.x-20)),y:Math.max(0,Math.min(g.height-25,tile.y-12))};
 f.s.viewportX=f.camera.x*8;
 const activation=[];
 for(let n=0;n<40&&!f.s.pendingScript;n++){
  const q=rt.tick(f.s,slot);assert.notEqual(q.kind,'blocked',q.reason);
  if(q.opcode!==undefined)activation.push(q.opcode);
  f.s=q.state;
 }
 assert.deepEqual(activation,[29,30,31]);assert.equal(f.s.pendingScript.reference,req.reference);
 const original=packed(f.s),m=session(f),ev=advanceScript(m,m.run());
 assert.equal(ev.kind,'battle');assert.equal(ev.encounterId,encounter);
 const before=packed(m.worldDraft),battleEntry=m.worldDraft.world.entry(scene),beforeScript=m.scriptDraft;
 const b=m.beginBattle(resources),initial=b.snapshot,history=[];
 for(let n=0;n<500&&!b.snapshot.outcome;n++){
  b.advance(10000);const s=b.snapshot;
  if(s.outcome)break;
  let a;
  if(s.ready.party)a=b.attack(s.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0].key);
  else if(s.ready.enemy){const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;}
  else throw new Error('No ready original actor');
  b.complete();history.push({source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount,rng:b.snapshot.rngCursor});
 }
 const final=b.snapshot,settlement=b.result(),preCommands=b.mapActorOverlays(),sweeps=b.mapActorSweeps;
 // Use the actual result-phase session owner. Construct explicit
 // handler operands from original live IDs and original GF words.
 // No CHNA reference to these exact IDs was found by the scan.
 const explicit=[],decoded=()=>{throw new Error('Owned actor fell through to detached GF decoder');};
 const invariant=(before,after)=>{
  for(const key of ['slot','id','header','position'])assert.equal(after[key],before[key]);
  for(const key of ['field00','field08','field09','field10','field11','field12','field14','field18','field20'])assert.equal(after.record[key],before.record[key]);
  for(const key of ['remainingDelay','path','pathSlot','target'])assert.deepEqual(after.actor[key],before.actor[key]);
 };
 for(const id of new Set(preCommands.map(x=>x.id))){
  const o=preCommands.find(x=>x.id===id),slot=battleEntry.entities.records.findIndex(r=>r.field00===id);
  assert.equal(slot,o.slot);
  const prior=b.mapActorOverlays().find(x=>x.slot===slot);
  const step=b.presentation(0x56,[id],0,decoded);
  assert(step.mapFrame);assert.equal(step.mapFrame.slot,slot);
  assert.equal(step.mapFrame.actor.cursor.steps,prior.actor.cursor.steps+1);invariant(prior,step.mapFrame);
  const reset=b.presentation(0x1c,[id,prior.record.field16],0,decoded);
  assert(reset.mapFrame);assert.equal(reset.mapFrame.actor.cursor.steps,1);invariant(prior,reset.mapFrame);
  assert.equal(reset.mapFrame.actor.battleMapPhase2,undefined);
  const advance=b.presentation(0x56,[id],0,decoded);
  assert.equal(advance.mapFrame.actor.cursor.steps,2);invariant(prior,advance.mapFrame);
  explicit.push({slot,id,gf:prior.record.field16,method:'first-ID',prior,step:step.mapFrame,reset:reset.mapFrame,advance:advance.mapFrame});
 }
 // Native FFFF current slot selects duplicates that ID lookup
 // would not reach. 56 on FFFF is a lookup miss, not current slot.
 for(const prior of preCommands.filter(x=>!explicit.some(y=>y.slot===x.slot))){
  const reset=b.presentation(0x1c,[65535,prior.record.field16],prior.slot,decoded);
  assert(reset.mapFrame);assert.equal(reset.mapFrame.slot,prior.slot);
  assert.equal(reset.mapFrame.actor.cursor.steps,1);invariant(prior,reset.mapFrame);
  assert.equal(b.presentation(0x56,[65535],prior.slot,decoded),undefined);
  explicit.push({slot:prior.slot,id:prior.id,gf:prior.record.field16,method:'FFFF-current',prior,reset:reset.mapFrame});
 }
 assert.equal(explicit.length,preCommands.length);assert.deepEqual(b.mapPresentationRestores(),[]);
 assert.deepEqual(b.snapshot,final);
 const overlays=b.mapActorOverlays();
 for(const o of overlays){
  const q=explicit.find(x=>x.slot===o.slot);invariant(q.prior,o);
  assert.deepEqual(o.actor.cursor,(q.advance??q.reset).actor.cursor);
  assert.equal(o.actor.battleMapPhase2,undefined);
 }
 const unchanged=b.mapActorOverlays();
 assert.throws(()=>b.presentation(0x1c,[explicit[0].id,0],0,decoded));
 assert.deepEqual(b.mapActorOverlays(),unchanged);

 assert([1,2].includes(final.outcome));assert.equal(sweeps.length,final.ticks);
 assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,beforeScript);
 const slots=battleEntry.entities.records.flatMap((r,i)=>i>=5&&(r.field09&2)&&r.field12?[i]:[]);
 assert.deepEqual(overlays.map(o=>o.slot),slots);
 const bySlot=new Map(overlays.map(o=>[o.slot,{slot:o.slot,id:o.id,program:battleEntry.entities.records[o.slot].field12,
  initial:battleEntry.entities.prefixValues[o.slot],position:o.position,delay:o.actor.remainingDelay,pc:o.record.field20,
  path:o.actor.path?{slot:o.actor.pathSlot,index:o.actor.path.index,length:o.actor.path.steps.length}:undefined,
  moves:0,draws:0,searches:0}]));
 const stats={sweeps:sweeps.length,visited:0,dispatched:0,delayed:0,opcodes:{},moves:0,frames:0,draws:0,searches:0};
 const randoms=[];
 for(const sweep of sweeps){
  stats.visited+=sweep.visited;stats.dispatched+=sweep.dispatched;stats.delayed+=sweep.delayed;
  for(const [op,count] of Object.entries(sweep.opcodes))stats.opcodes[op]=(stats.opcodes[op]??0)+count;
  for(const ev of sweep.events){
   if(ev.kind==='move'){stats.moves++;bySlot.get(ev.slot).moves++;}
   if(ev.kind==='frame')stats.frames++;
   if(ev.kind==='random'){stats.draws++;bySlot.get(ev.slot).draws++;randoms.push(ev.draw);}
   if(ev.kind==='path-search'){stats.searches++;bySlot.get(ev.slot).searches++;}
  }
 }
 assert.equal(stats.visited,stats.dispatched+stats.delayed);
 assert.equal(stats.visited,sweeps.length*slots.length);
 assert.equal(Object.values(stats.opcodes).reduce((a,b)=>a+b,0),stats.dispatched);
 assert(stats.moves>0&&stats.frames>0);
 if(scene===300){assert(stats.draws>0&&stats.searches>0);}
 else assert.equal(stats.draws,0);
 for(const d of randoms){const expected=new OriginalRandom(randomStream,d.cursor).draw(d.divisor);assert.deepEqual(d,expected);}
 const resumed=advanceScript(m,m.resumeBattle());assert.equal(resumed.kind,'end',resumed.reason);
 const q=m.finish();assert.equal(q.world.kind,'advanced',q.world.reason);
 const end=q.world.state,entry=end.world.entry(scene),preserved=[],resumedMapw=[];
 for(const o of overlays){
  const r=entry.entities.records[o.slot],a=end.actors[o.slot];
  assert.equal(entry.entities.prefixValues[o.slot],o.position);
  assert.equal(r.field00,o.id);assert.equal(r.field09,o.record.field09);
  assert.equal(r.field20,(o.record.field20+(o.actor.path?2:0))&65535);
  assert.equal(a.path,undefined);assert.equal(a.pathSlot,undefined);
  if(o.actor.path)assert.equal(a.target,undefined);
  assert.deepEqual(a.pose,o.actor.pose);assert.deepEqual(a.cursor,o.actor.cursor);assert.equal(a.remainingDelay,o.actor.remainingDelay);
  assert.equal(a.battleMapPhase2,undefined);
  preserved.push({...bySlot.get(o.slot),restoredPC:r.field20,pathReleased:!!o.actor.path});
  if(o.actor.path){
    // Continue from the actual committed exploration state. The
    // next instruction must be the original successor, not old path7.
    let current=end,steps=0,next;
    for(;steps<256;steps++){
      next=rt.tick(current,o.slot);assert.notEqual(next.kind,'blocked',next.reason);current=next.state;
      if(next.opcode!==undefined)break;
    }
    const pr=r.field12,ins=a=>vm.archive(pr).instruction(pr,a);
    const expected=ins(vm.archive(pr).start(pr)+((r.field20<<16)>>16));
    assert.equal(next.opcode,expected.opcode);assert.equal(next.address,expected.address);
    assert.equal(current.actors[o.slot].path,undefined);assert.equal(end.actors[o.slot].path,undefined);
    resumedMapw.push({slot:o.slot,program:pr,restoredPC:r.field20,dispatchAfter:steps+1,opcode:next.opcode,address:next.address,
      from:o.position,to:current.world.entry(scene).entities.prefixValues[o.slot]});
  }
 }
 assert.deepEqual(packed(f.s),original);
 assert.equal(end.randomCursor,settlement.rngCursor);
 assert.deepEqual(q.script.flags,end.globals.flags);assert.deepEqual(q.script.variables,end.globals.variables);
 assert.equal(m.events.filter(e=>e.kind==='battle-map-restore'&&e.preserved).length,slots.length);
 rows.push({scene,slot,reference:req.reference,activation,encounter,outcome:final.outcome,actions:final.actions,
  stats,explicit,preserved,resumedMapw,history,randoms,initialRng:initial.rngCursor,finalRng:final.rngCursor,
  commit:true,flags:q.script.flags,trace:m.trace.map(x=>({chapter:x.chapter,offset:x.offset,opcode:x.opcode,detail:x.detail}))});
 console.log(JSON.stringify({scene,encounter,activation,outcome:final.outcome,actions:final.actions,stats,
  preserved:slots.length,activePaths:preserved.filter(x=>x.pathReleased).length,commit:true}));
}
const report={scope:'Original MAPW9 activation, CHNA9 result branches, ORC14/16, original flagged programs, WSK/GF and RNG. Explicit 1C/56 probes inserted at resolved battle boundary from original live words; no natural script reference claimed. Native shared live cursor/path projection, not complete animation timing.',staticScan:{nodes:seen.size,ids:[...flaggedIds],directReferences},rows};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
