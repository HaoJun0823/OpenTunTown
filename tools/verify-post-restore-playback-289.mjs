import {createHash} from 'node:crypto';
import {OriginalGameResources,OriginalGameSession} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {originalAudioCue} from '../.lsk-check/src/core/scene/OriginalAudio.js';
import {saveEngineCheckpoint,encodeEngineCheckpoint} from '../.lsk-check/src/core/save/EngineCheckpoint.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile,findDomo} from '../.lsk-check/src/core/scene/SceneCatalog.js';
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



import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>{const {world,...rest}=s;return structuredClone({...rest,edits:world.exportEdits(),music:world.exportHuntMusic()});};
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 // Seed ordinary input/lookup registers from the original executable.
 const i=res.initialRegisters();
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052,
 activeChapter:e.headerByte14,lookupScratch:i.lookupScratch,chnaInput:i.chnaInput,savedInteractionDirection:i.savedInteractionDirection});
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
const exe=read('TunTown.EXE'),sha=v=>createHash('sha256').update(v).digest('hex');
assert.equal(sha(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const contracts=[[0x341c5,'b91400000051e8f1b9ffff59e2f7c3'],[0x345b1,'c6058a89000000'],[0x3466d,'c705eb5b000002000000'],[0x1dbd9,'f6058a89000001909090740990909090ba00000000'],[0x2fbc1,'e861000000e87b000000c3'],[0x2fc27,'e8e11efeffe89bffffffe84e22feff'],[0x2fc03,'fecc898339d50000'],[0x2fc10,'8ae0898339d500005153e896d3feff']];
for(const [a,h] of contracts)assert.equal(Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+h.length/2)).toString('hex'),h);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(process.argv[2]).map(p=>({path:path.relative(process.argv[2],p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
// Real MAPZ GF1057 direction 0: independently inspect the actual
// little-endian operands and validate every selected WSK / PCM resource.
// These events are injected only at the diagnostic publication boundary;
// ORC16's original preserved actors do not naturally run this GF sequence.
const gfBytes=findDomo(read('MAPZ.EXE'),4),gfView=new DataView(gfBytes.buffer,gfBytes.byteOffset,gfBytes.byteLength);
const gfEvents=[];let gfCursor=animations.startCursor(1057,0,initialFrame);
for(let tick=1;tick<=7;tick++){
 const at=gfCursor.nextOffset,step=animations.step(gfCursor,undefined,undefined,true);gfCursor=step.cursor;validateFrame(gfCursor.frame);
 if(step.sounds.length){
  let p=at;
  for(const sound of step.sounds){
   const op=gfView.getUint16(p,true),id=gfView.getUint16(p+2,true);assert.equal(id,sound.id);
   assert.equal(op,sound.kind==='play'?0xf9:0xf8);
   if(sound.kind==='play'){assert.equal(gfView.getUint16(p+4,true),sound.parameter);p+=6;}else p+=4;
   const info=waves.sample(id).info;assert(info.dataBytes>0);gfEvents.push({tick,at,opcode:op,sound,pcmBytes:info.dataBytes});
  }
 }
}
assert.deepEqual(gfEvents.map(e=>[e.tick,e.sound]),[[2,{kind:'play',id:140,parameter:1}],[7,{kind:'play',id:138,parameter:1}],[7,{kind:'stop',id:140}]]);
const rows=[];
for(const route of ['timed','late-fault']){
 const [scene,slot,encounter]=[300,59,16];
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
 if(route==='timed'&&process.env.OTT_HOST_FIXTURE){const {world,...state}=f.s;
  fs.writeFileSync(process.env.OTT_HOST_FIXTURE,JSON.stringify({scene,state,edits:world.exportEdits(),music:world.exportHuntMusic(),player:f.player,camera:f.camera,party:partySeed,presentation:presentationSeed}));}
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
 const final=b.snapshot,settlement=b.result(),overlays=b.mapActorOverlays(),sweeps=b.mapActorSweeps;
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
 // Test-only attachment of the genuine diagnostic battle to the actual host.
 // The real public resumeBattle and advance methods own all restoration/commit.
 const host=new OriginalGameSession(res,'diagnostic',scene,true,{mode:'diagnostic',world:f.s,script:beforeScript,frames:0,completed:[]});
 host.chna=m;host.combat=b;host.phaseValue='script';host.chnaAudioCursor=m.events.length;
 host.drainAudio();const art=route==='reward-art',legacy=route==='legacy';
 host.resumeBattle(false,false,art,!legacy);
 let loops=0;
 while(host.phase==='script'&&host.event?.kind==='wait'&&!host.event.resultMapRestored&&loops++<128)host.advance();
 if(legacy){
  while(host.phase==='script'&&loops++<128){assert(!['battle','choice'].includes(host.event?.kind));host.advance();}
  assert.equal(host.phase,'field',host.reason);assert.equal(host.postRestoreUpdateResult,undefined);
  assert.equal(host.events.filter(e=>e.kind==='post-restore-map-sweep').length,0);
  assert(host.checkpointAvailable);const text=host.exportCheckpoint();
  rows.push({route,actions:final.actions,money:host.committedScript.money,rng:host.committedWorld.randomCursor,camera:host.committedWorld.chnaCamera.frame,checkpoint:sha(text),status:'legacy',sweeps:0});continue;
 }
 const restored=host.event;assert(restored?.resultMapRestored,JSON.stringify(restored));
 const prior=packed(host.displayWorld),script=host.displayScript,events=m.events,trace=m.trace;
 assert.equal(host.completedScripts.length,0);assert.equal(host.committedScript.money,beforeScript.money);host.drainAudio();
 const frames=host.projectPostRestoreUpdates();assert.equal(frames.length,20);
 const expected=packed(frames.at(-1).state),expectedSummaries=frames.map(f=>f.summary);
 assert.deepEqual(packed(host.displayWorld),prior);assert.deepEqual(m.events,events);assert.deepEqual(m.trace,trace);assert.deepEqual(host.drainAudio(),[]);
 assert.equal(host.event,restored);assert.equal(host.postRestoreUpdateResult,undefined);
 const sourceProjection=rt.projectPostRestoreUpdates.bind(rt),slotOwner=overlays[0].slot;
 // True GF bytes, injected only at the diagnostic callback boundary.
 const inject=q=>{for(const {tick,sound} of gfEvents)q[tick-1].summary.events.push({kind:'sound',slot:slotOwner,sound:{...sound}});return q;};
 const expectedCues=gfEvents.map(({sound})=>originalAudioCue({kind:'sound',slot:slotOwner,sound}));
 let attempts=0,playbackEvidence;
 try{
  rt.projectPostRestoreUpdates=state=>{attempts++;const q=inject(sourceProjection(state));
   if(route==='late-fault')q[19].summary.events.push({kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'});return q;};
  const playback=host.beginPostRestorePlayback();
  if(route==='timed'){
   assert.equal(playback.kind,'playback',playback.reason);assert.equal(playback.frames.length,20);
   assert.equal(host.event,restored);assert.equal(host.completedScripts.length,0);assert(!host.checkpointAvailable);
   assert.equal(host.postRestoreUpdateResult.kind,'applied');assert.deepEqual(host.drainAudio(),[]);
   assert.throws(()=>host.beginPostRestorePlayback(),/No fresh/);
   const actualCues=playback.frames.flatMap((f,i)=>f.cues.map(cue=>({tick:i+1,cue})));
   assert.deepEqual(actualCues,gfEvents.map(({tick,sound})=>({tick,cue:originalAudioCue({kind:'sound',slot:slotOwner,sound})})));
   const hashes=playback.frames.map(f=>sha(f.rgba));
   const referenceHashes=frames.map(({state})=>sha(renderOriginalGameFrame(res,state,undefined,[],true,undefined,undefined,'native','legacy').rgba));
   assert.deepEqual(hashes,referenceHashes);
   playbackEvidence={frameCount:20,distinctRgba:new Set(hashes).size,hashes,actualCues,waitingUntilFinish:true,queueTransferred:true,duplicateRejected:true};
   host.advance();
  }else{assert.equal(playback.kind,'continued');assert.equal(host.phase,'field');}
 }finally{rt.projectPostRestoreUpdates=sourceProjection;}
 const cues=host.drainAudio();assert.deepEqual(host.drainAudio(),[]);
 assert.equal(attempts,1);assert.equal(host.phase,'field',host.reason);assert.equal(host.completedScripts.length,1);
 assert.equal(host.committedScript.money,script.money);assert.deepEqual(host.committedScript.inventory,script.inventory);
 assert.deepEqual(host.committedWorld.chnaParty,prior.chnaParty);assert.deepEqual(packed(f.s),original);
 const fallback=route==='late-fault',result=host.postRestoreUpdateResult,after=packed(host.committedWorld);
 assert.equal(result.kind,fallback?'fallback':'applied');assert.equal(result.scene,scene);assert.equal(result.encounter,encounter);
 if(fallback)assert.match(result.reason,/tick 20/);
 const target=fallback?prior:expected;
 assert.deepEqual(after.actors,target.actors);assert.deepEqual(after.chnaCamera,target.chnaCamera);
 assert.equal(after.randomCursor,target.randomCursor);assert.deepEqual(after.globals.flags,target.globals.flags);assert.deepEqual(after.globals.variables,target.globals.variables);
 const postEvents=host.events.filter(e=>e.kind==='post-restore-map-sweep');assert.equal(postEvents.length,fallback?0:20);
 assert.deepEqual(cues,[]);
 assert.throws(()=>host.advance(),/No active/);assert.deepEqual(host.drainAudio(),[]);
 assert(host.checkpointAvailable);const text=host.exportCheckpoint(),loaded=res.restoreCheckpoint(text,true);
 assert.equal(loaded.exportCheckpoint(),text);assert.deepEqual(JSON.parse(JSON.stringify(packed(loaded.committedWorld))),JSON.parse(JSON.stringify(after)));
 assert(loaded.drainAudio().every(e=>e.kind==='configure'));
 const pixel=sha(renderOriginalGameFrame(res,host.displayWorld).rgba);
 assert.equal(sha(renderOriginalGameFrame(res,loaded.displayWorld).rgba),pixel);
 let comparisons=0;
 for(let i=0;i<8;i++){
  host.tick();loaded.tick();assert.equal(host.phase,'field',host.reason);assert.equal(loaded.phase,'field',loaded.reason);
  assert.equal(loaded.exportCheckpoint(),host.exportCheckpoint());assert.deepEqual(loaded.drainAudio(),host.drainAudio());comparisons++;
 }
 const counts={visits:expectedSummaries.reduce((a,s)=>a+s.visited,0),dispatches:expectedSummaries.reduce((a,s)=>a+s.dispatched,0),moves:expectedSummaries.flatMap(s=>s.events).filter(e=>e.kind==='move').length,draws:expectedSummaries.flatMap(s=>s.events).filter(e=>e.kind==='frame').length};
 rows.push({route,scene,encounter,actions:final.actions,money:script.money,rng:after.randomCursor,camera:after.chnaCamera.frame,checkpoint:sha(text),rgba:pixel,status:result.kind,reason:result.reason,sweeps:postEvents.length,counts,actorCount:overlays.length,cues,playbackEvidence,previewReadOnly:true,exactProjection:true,replayComparisons:comparisons});
 if(route==='timed'&&process.env.OTT_HOST_CHECKPOINT)fs.writeFileSync(process.env.OTT_HOST_CHECKPOINT,text);
 if(fallback&&process.env.OTT_HOST_FALLBACK_CHECKPOINT)fs.writeFileSync(process.env.OTT_HOST_FALLBACK_CHECKPOINT,text);
 console.log('HOST RESTORE',JSON.stringify(rows.at(-1)));
}
const [timed,fallback]=rows;
const old=JSON.parse(fs.readFileSync(new URL('../docs/validation/post-restore-host-288.json',import.meta.url),'utf8'));
assert.equal(timed.checkpoint,old.rows[0].checkpoint);assert.equal(fallback.checkpoint,old.rows[2].checkpoint);
const report={scope:'Real ORC16 isolated diagnostic victory, committed playback receipt from public host, original GF1057 requests injected at validated callback boundary, not naturally triggered audio.',contracts,gfEvents,rows,successMatches288:true,fallbackMatches288:true};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
