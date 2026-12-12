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



import {ChnaWorldSession as CandidateWorldSession,CHNA_SHARED_OPS} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {pathToFileURL} from 'node:url';
const baselinePath=process.argv[4];
const ChnaWorldSession=baselinePath?(await import(pathToFileURL(path.resolve(baselinePath)).href)).ChnaWorldSession:CandidateWorldSession;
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
const audioProof=[];
const previews=[];
const transactions=[];
const checkpoints=[];
const rows=[];
for(const [scene,slot,encounter] of [[300,59,16]]){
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
 let restored=m.resumeBattle(false,false,true,true);
 for(let i=0;i<128&&restored.kind!=='stopped'&&restored.kind!=='end'&&!restored.resultMapRestored;i++){
   if(restored.kind==='choice')restored=m.choose(0);
   else if(restored.kind==='wait'&&restored.requiresWorldUpdate)restored=m.advanceWorldFrame();
   else restored=m.advance();
 }
 assert(restored.resultMapRestored,JSON.stringify(restored));
 const prior=packed(m.worldDraft),script=m.scriptDraft,trace=m.trace,events=m.events;
 assert.equal(m.postRestoreUpdatesAvailable,true);
 const frames=m.projectPostRestoreUpdates();assert.equal(frames.length,20);
 const hashes=[],partial=new Set(),rejected=[],steps=[];
 for(const [i,{state,summary}] of frames.entries()){
   assert.equal(summary.tick,i+1);assert.equal(summary.rngBefore,i?frames[i-1].summary.rngAfter:prior.randomCursor);
   assert.deepEqual(state.pendingScript,prior.pendingScript);assert.equal(state.chnaSweepPhase,prior.chnaSweepPhase);
   assert.deepEqual(state.globals.worldTime,prior.globals.worldTime);assert.deepEqual(state.chnaParty,prior.chnaParty);
   const f=renderOriginalGameFrame(res,state,undefined,[],true,undefined,undefined,'subtle','enhanced');assert.equal(f.mode,'map');hashes.push(sha(f.rgba));
   for(const e of f.fieldRasterPartial??[])partial.add(e);rejected.push(...(f.rejectedFrames??[]));
   steps.push({tick:summary.tick,visited:summary.visited,dispatched:summary.dispatched,delayed:summary.delayed,opcodes:summary.opcodes,rngBefore:summary.rngBefore,rngAfter:summary.rngAfter,moves:summary.events.filter(e=>e.kind==='move').length,draws:summary.events.filter(e=>e.kind==='frame').length});
 }
 assert.deepEqual(packed(m.worldDraft),prior);assert.deepEqual(m.scriptDraft,script);assert.deepEqual(m.trace,trace);assert.deepEqual(m.events,events);assert.equal(m.event,restored);
 assert.equal(partial.size,0);assert.equal(rejected.length,0);assert(new Set(hashes).size>1);
 if(process.env.OTT_POST_RESTORE_FIXTURE){const {world,...state}=m.worldDraft;
   fs.writeFileSync(process.env.OTT_POST_RESTORE_FIXTURE,JSON.stringify({scene,encounter,state,edits:world.exportEdits(),music:world.exportHuntMusic(),hashes}));}
 previews.push({scene,encounter,steps,distinctRgba:new Set(hashes).size,partial:[...partial],rejected:rejected.length,readOnly:true});
 console.log('POST RESTORE',JSON.stringify(previews.at(-1)));
 // Use the real 48 wait and real core projection, never publish caller-owned frames.
 const expected=packed(frames.at(-1).state),expectedSummaries=structuredClone(frames.map(f=>f.summary));
 const sourceProjection=rt.projectPostRestoreUpdates.bind(rt);
 const unchanged=()=>{assert.deepEqual(packed(m.worldDraft),prior);assert.deepEqual(m.scriptDraft,script);assert.deepEqual(m.events,events);assert.deepEqual(m.trace,trace);assert.equal(m.event,restored);};
 // Attach the real restored owner to a test-only host audio journal.
 // This is not natural player flow, and no actual audio device is invoked.
 const journalHost=res.diagnosticRoom(scene,true);journalHost.drainAudio();
 journalHost.chna=m;journalHost.chnaAudioCursor=events.length;
 const drain=()=>{journalHost.collectScriptAudio();return journalHost.drainAudio();};
 const slotOwner=overlays[0].slot;
 const inject=(q)=>{for(const {tick,sound} of gfEvents)q[tick-1].summary.events.push({kind:'sound',slot:slotOwner,sound:{...sound}});return q;};
 const expectedCues=gfEvents.map(({sound})=>originalAudioCue({kind:'sound',slot:slotOwner,sound}));
 assert.deepEqual(drain(),[]);
 if(baselinePath){
  rt.projectPostRestoreUpdates=state=>inject(sourceProjection(state));
  assert.throws(()=>m.applyPostRestoreUpdates(),/tick 2/);unchanged();assert.deepEqual(drain(),[]);
  fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Independent Batch286 service with the same genuine ORC16 diagnostic wait and injected original GF requests',baselineRejected:true,firstRejectedTick:2,zeroCues:true,gfEvents},null,2)+'\n');
  console.log('BASELINE rejected first GF request at tick 2');process.exit(0);
 }
 for(const fault of [
  {kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'},
  {kind:'sound',slot:slotOwner,sound:{kind:'play',id:140,parameter:65536}},
  {kind:'sound',slot:99999,sound:{kind:'stop',id:140}}
 ]){
  try{
   rt.projectPostRestoreUpdates=state=>{const q=inject(sourceProjection(state));q[19].summary.events.push(fault);return q;};
   assert.throws(()=>m.applyPostRestoreUpdates(),/tick 20/);unchanged();assert.deepEqual(drain(),[]);
  }finally{rt.projectPostRestoreUpdates=sourceProjection;}
 }
 // Returned previews, even with sound-bearing frames, are not a token.
 rt.projectPostRestoreUpdates=state=>inject(sourceProjection(state));
 const audioPreview=m.projectPostRestoreUpdates();unchanged();assert.deepEqual(drain(),[]);
 audioPreview[1].summary.events.find(e=>e.kind==='sound').sound.id=1;
 audioPreview.at(-1).state.globals.variables[0]=0xffffffff;
 audioPreview.at(-1).state.actors[slotOwner].remainingDelay=255;
 unchanged();
 const expectedAudioSummaries=inject(sourceProjection(m.worldDraft)).map(f=>f.summary);
 m.applyPostRestoreUpdates();rt.projectPostRestoreUpdates=sourceProjection;
 assert.deepEqual(packed(m.worldDraft),expected);
 assert.deepEqual(m.scriptDraft,{...script,flags:expected.globals.flags,variables:expected.globals.variables});
 assert.equal(m.event,restored);assert.deepEqual(m.trace,trace);assert.equal(m.postRestoreUpdatesAvailable,false);
 const postEvents=m.events.slice(events.length).filter(e=>e.kind==='post-restore-map-sweep');
 assert.equal(postEvents.length,20);assert.deepEqual(postEvents.map(e=>e.summary),expectedAudioSummaries);
 assert.deepEqual(m.events.slice(events.length).filter(e=>e.kind==='sound'),gfEvents.map(({sound})=>({kind:'sound',slot:slotOwner,sound})));
 assert.deepEqual(drain(),expectedCues);assert.deepEqual(drain(),[]);
 assert.throws(()=>m.projectPostRestoreUpdates());assert.throws(()=>m.applyPostRestoreUpdates(),/No fresh/);assert.deepEqual(drain(),[]);
 audioProof.push({scene,encounter,slot:slotOwner,originalProjectionSounds:expectedSummaries.flatMap(f=>f.events.filter(e=>e.kind==='sound')).length,
  diagnosticInjectedRequests:gfEvents.length,cues:expectedCues,lateFaultsRejected:3,zeroCuesOnFailure:true,zeroCuesDuringPreview:true,
  copiedPreviewMutationIgnored:true,duplicateRejected:true,exactlyOnceQueueDrain:true});
 const applied=packed(m.worldDraft);
 assert.throws(()=>m.finish(),/not at fresh/);
 const resumed=advanceScript(m,m.advance());assert.equal(resumed.kind,'end',resumed.reason);
 assert.throws(()=>m.applyPostRestoreUpdates(),/No fresh/);
 const q=m.finish();assert.equal(q.world.kind,'advanced',q.world.reason);
 const end=q.world.state,entry=end.world.entry(scene);
 const actualActors=overlays.map(o=>({slot:o.slot,id:o.id,
  afterPosition:entry.entities.prefixValues[o.slot],afterPC:entry.entities.records[o.slot].field20,
  afterDelay:end.actors[o.slot].remainingDelay}));
 const appliedEntry=m.worldDraft.world.entry(scene);
 for(const o of overlays){assert.equal(entry.entities.prefixValues[o.slot],appliedEntry.entities.prefixValues[o.slot]);assert.deepEqual(end.actors[o.slot],m.worldDraft.actors[o.slot]);}
 assert.deepEqual(packed(f.s),original);assert.equal(end.randomCursor,expected.randomCursor);
 assert.deepEqual(q.script.flags,end.globals.flags);assert.deepEqual(q.script.variables,end.globals.variables);
 assert.equal(q.script.money,script.money);assert.deepEqual(q.script.inventory,script.inventory);assert.deepEqual(end.chnaParty,prior.chnaParty);
 assert.equal(end.chnaCamera.frame,prior.chnaCamera.frame+20);assert.equal(end.pendingScript,undefined);
 assert.throws(()=>m.finish(),/not at fresh/);assert.deepEqual(drain(),[]);audioProof.at(-1).noReplayAtTerminator=true;
 // The real @@ has committed. Only ordinary field checkpoints are permitted.
 const state={mode:'diagnostic',world:end,script:q.script,frames:0,completed:[{scene,reference:req.reference,cause:req.cause}]};
 const host=new OriginalGameSession(res,state.mode,scene,true,state);
 const canon=v=>JSON.parse(JSON.stringify(v));
 const snapshot=s=>canon({mode:s.mode,phase:s.phase,reason:s.reason,frames:s.frameCount,completed:s.completedScripts,script:s.committedScript,
   world:packed(s.committedWorld),rgba:sha(renderOriginalGameFrame(res,s.displayWorld,s.movieFrame,s.screenText).rgba)});
 assert(host.checkpointAvailable);
 const beforeSave=snapshot(host),text=host.exportCheckpoint();
 assert.equal(text,saveEngineCheckpoint(state,res.engineCheckpointIdentity,res));
 assert.deepEqual(snapshot(host),beforeSave);
 const loaded=res.restoreCheckpoint(text,true);
 assert.deepEqual(snapshot(loaded),beforeSave);
 assert.equal(loaded.exportCheckpoint(),text);
 const audio=loaded.drainAudio();assert(audio.length<=1&&audio.every(e=>e.kind==='configure'));host.drainAudio();audioProof.at(-1).noReplayOnCheckpoint=true;
 assert.deepEqual(canon(packed(loaded.committedWorld)),canon(packed(end)));
 const counts={ticks:0,checkpointComparisons:0};
 for(const dir of [undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined]){
  if(!host.fieldInputReady)break;
  host.tick(dir);loaded.tick(dir);counts.ticks++;
  assert.deepEqual(snapshot(loaded),snapshot(host));
  assert.deepEqual(canon(loaded.events),canon(host.events));assert.deepEqual(canon(loaded.drainAudio()),canon(host.drainAudio()));
  if(host.checkpointAvailable){assert.equal(loaded.exportCheckpoint(),host.exportCheckpoint());counts.checkpointComparisons++;}
 }
 assert(counts.checkpointComparisons>=3,JSON.stringify({counts,phase:host.phase,reason:host.reason}));
 const bad=[];const payload=JSON.parse(text).payload;
 for(const [label,mutate] of [
  ['pending owner',p=>p.state.pendingScript={scene,reference:req.reference,slot,cause:req.cause}],
  ['RNG',p=>p.state.randomCursor=1],
  ['actor delay',p=>p.state.actors[overlays[0].slot].remainingDelay=256],
  ['global variable',p=>p.state.globals.variables[0]^=1],
  ['invalid path cursor',p=>{const k=Object.keys(p.state.pathPool)[0]??'0';p.state.pathPool[k]={busy:true,cursor:500,bytes:[]};}],
 ]){const altered=structuredClone(payload);mutate(altered);assert.throws(()=>res.restoreCheckpoint(encodeEngineCheckpoint(altered,res.engineCheckpointIdentity)));bad.push(label);}
 checkpoints.push({scene,encounter,bytes:Buffer.byteLength(text),sha256:sha(text),actorCount:overlays.length,
  activePaths:Object.values(end.pathPool??{}).filter(v=>v.busy).length,detachedPaths:end.detachedPathSlots?.length??0,
  cameraFrame:end.chnaCamera.frame,randomCursor:end.randomCursor,identicalRoundtrip:true,identicalRgba:true,sourceUnchanged:true,
  rewardPreserved:true,replay:counts,rejected:bad,finalPhase:loaded.phase,finalFrame:loaded.frameCount});
 console.log('POST RESTORE CHECKPOINT',JSON.stringify(checkpoints.at(-1)));
 if(process.env.OTT_POST_CHECKPOINT_FIXTURE)fs.writeFileSync(process.env.OTT_POST_CHECKPOINT_FIXTURE,text);
 const changedSlots=overlays.filter(o=>JSON.stringify(prior.actors[o.slot])!==JSON.stringify(applied.actors[o.slot])).map(o=>o.slot);
 const report={scene,encounter,outcome:final.outcome,actions:final.actions,actorCount:overlays.length,changedSlots,
  ticks:postEvents.length,counts:{visits:steps.reduce((a,b)=>a+b.visited,0),dispatches:steps.reduce((a,b)=>a+b.dispatched,0),moves:steps.reduce((a,b)=>a+b.moves,0),draws:steps.reduce((a,b)=>a+b.draws,0)},
  cameraBefore:prior.chnaCamera.frame,cameraAfter:end.chnaCamera.frame,rngBefore:prior.randomCursor,rngAfter:end.randomCursor,
  money:script.money,lateEffectRejected:true,previewMutationIgnored:true,exactProjection:true,sharedRegisters:true,duplicateRejected:true,unchangedWait:true,unchangedReward:true,sourceUnchanged:true,committedAtTerminator:true,
  actors:actualActors};
 transactions.push(report);console.log('POST RESTORE TRANSACTION',JSON.stringify(report));

}
const report={scope:'Real original ORC16 victory and 48 wait. Original GF1057 sounds injected at the diagnostic publication boundary; not natural playback or DOS timing. State/roundtrip uses unchanged original twenty-step projection.',contracts,gfEvents,audioProof,previews,transactions,checkpoints};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
