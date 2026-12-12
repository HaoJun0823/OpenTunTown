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
const a=new MapwArchive(read('MAPW.EXE')),bankB=new MapwArchive(read('MAPWA.EXE'),'MAPWA'),vm=new MapwVM(a,bankB),animations=new AnimationCatalog(read('MAPZ.EXE'));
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
const contracts=[[0x345d9,"f783d9fd000002000000"],[0x345ee,"ba42000000"],[0x34637,"be1aca010066ad66ab663d242475f6"],[0x3465e,"e85a46ffff"],[0x34693,"f783d9fd000002000000"],[0x346ba,"83bb79f4000000"],[0x346cc,"c78379f4000000000000c783b9fa0000000000008383d9e4000002"],[0x34734,"a3c9d70100"],[0x34137,'c705f17500000f000000'],[0x2fcc2,'c705ed75000000000000'],[0x2c602,'ff05e9750000ff05ed750000'],[0x2db52,'a1f17500003905e975000072f8'],[0x2fcb3,'c705eb5b000001000000'],[0x2fd01,'b928000000bf09c90100b000f3aa'],[0x2fd2f,'bf00000000b928000000bb00000000'],[0x2fe7d,'e88dd2feff83bb79f4000000'],[0x2fe8f,'c78339ee000000000000e8b8c8feff'],[0x2fea4,'e818fdffff813ded750000b0040000770e'],[0x2feb9,'e871feffff83ff007581'],[0x2fee0,'e81ecefeff5e8b83b9fa0000898339bc0000']];
for(const [a,h] of contracts)assert.equal(Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+h.length/2)).toString('hex'),h);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(process.argv[2]).map(p=>({path:path.relative(process.argv[2],p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));

// GF1057 is a genuine source of F9/F8 requests; inject the decoded
// requests at the diagnostic candidate capture boundary, not in gameplay.
const gfEvents=[];let cursor=animations.startCursor(1057,0,initialFrame);
for(let sweep=1;sweep<=7;sweep++){
 const step=animations.step(cursor,undefined,undefined,true);cursor=step.cursor;validateFrame(cursor.frame);
 for(const sound of step.sounds){assert(waves.sample(sound.id).info.dataBytes>0);gfEvents.push({sweep,owner:'return-gf',slot:27,sound});}
}
assert.deepEqual(gfEvents.map(e=>[e.sweep,e.sound.id,e.sound.kind]),[[2,140,'play'],[7,138,'play'],[7,140,'stop']]);
const rows=[],canon=v=>JSON.parse(JSON.stringify(v));
const skipUnshown=process.argv.includes('--skip-unshown-299');
const reference=JSON.parse(fs.readFileSync(new URL('../docs/validation/return-continuation-core-294.json',import.meta.url),'utf8'));
for(const route of ['complete','missing-visual','late-fault']){
const scene=300,slot=59,encounter=16,e=catalog.entry(scene),f=seed(e,slot,e.entities.records[slot].field14);
const section=f.s.world.editHeader(e.headerOffset);section.records[slot].field08=0;
const req=f.s.pendingScript;delete f.s.pendingScript;f.s.leader.offset=section.prefixValues[slot];
const g=loadGrid(e),tile=offsetToTile(g,f.s.leader.offset);
f.camera={x:Math.max(0,Math.min(g.width-40,tile.x-20)),y:Math.max(0,Math.min(g.height-25,tile.y-12))};f.s.viewportX=f.camera.x*8;
const activation=[];
for(let n=0;n<40&&!f.s.pendingScript;n++){const q=rt.tick(f.s,slot);assert.notEqual(q.kind,'blocked',q.reason);if(q.opcode!==undefined)activation.push(q.opcode);f.s=q.state;}
assert.deepEqual(activation,[29,30,31]);assert.equal(f.s.pendingScript.reference,req.reference);
// Diagnostic viewpoint, not a natural arrival. Keep real encounter and all behavior data.
const focus=offsetToTile(g,e.entities.prefixValues[27]);f.camera={x:Math.max(0,Math.min(g.width-40,focus.x-20)),y:Math.max(0,Math.min(g.height-25,focus.y-12))};f.s.viewportX=f.camera.x*8;
if(route==='complete'&&process.env.OTT_RETURN_FIXTURE){const {world,...state}=f.s;fs.writeFileSync(process.env.OTT_RETURN_FIXTURE,JSON.stringify({scene,state,edits:world.exportEdits(),music:world.exportHuntMusic(),player:f.player,camera:f.camera,party:partySeed,presentation:presentationSeed}));}
const sourceBefore=packed(f.s);const m=session(f),ev=advanceScript(m,m.run());assert.equal(ev.kind,'battle');assert.equal(ev.encounterId,encounter);
const b=m.beginBattle(resources);console.log('geometry',JSON.stringify(b.battleEntryGeometry));
const before=packed(m.worldDraft);let actions=[];
for(let n=0;n<500&&!b.snapshot.outcome;n++){
 b.advance(10000);const t=b.snapshot;if(t.outcome)break;let a;
 if(t.ready.party)a=b.attack(t.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0].key);
 else if(t.ready.enemy){const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;}
 else throw Error('no ready actor');b.complete();actions.push({source:a.source,target:a.target,amount:a.result.amount,rng:b.snapshot.rngCursor});
}
assert.equal(b.snapshot.outcome,2);assert.deepEqual(packed(m.worldDraft),before);
const snapshot=b.snapshot,report=b.result(),pre=packed(m.worldDraft),preRng=b.snapshot.rngCursor;
const host=new OriginalGameSession(res,'diagnostic',scene,true,{mode:'diagnostic',world:f.s,script:m.scriptDraft,frames:0,completed:[]});
host.chna=m;host.combat=b;host.phaseValue='script';host.chnaAudioCursor=m.events.length;host.drainAudio();
// Numeric diagnostic combat has no native visual bank. Give the original
// return projection an explicit diagnostic base camera/palette (no combat
// actors). The production code still builds all real GF/MAPW return rows.
// This is not a natural full native combat visual replay.
if(route!=='missing-visual')Object.defineProperty(b,'battleVisualFrame',{value:{actors:[],camera:{...f.camera},palette:m.worldDraft.chnaPalette,fills:[],sounds:[]},configurable:true});
const originalReturn=rt.projectBattleReturnCallbacks.bind(rt);
try{
 rt.projectBattleReturnCallbacks=(...args)=>{const q=originalReturn(...args);assert.equal(q.effects.audioRequests.length,0);q.effects.audioRequests=structuredClone(gfEvents);return q;};
 host.resumeBattle(false,false,false,true);
 for(let n=0;n<1024&&host.phase==='script'&&!host.event?.resultMapRestored;n++)host.advance(host.event?.kind==='choice'?0:undefined);
}finally{rt.projectBattleReturnCallbacks=originalReturn;}
assert(host.event?.resultMapRestored,JSON.stringify(host.event));assert(m.hasReturnRestoreCandidate);const compound=m.victoryReturnPreview.preview.compound;
assert.equal(compound.restoration.rngAfter,5632);assert.equal(compound.sweeps,81);assert.deepEqual(compound.effects.audioRequests,gfEvents);
const owner=host.event,prior=packed(host.displayWorld),events=m.events,script=host.displayScript;
assert.equal(prior.randomCursor,5624);host.drainAudio();
const projection=m.projectReturnRestoreContinuation();assert.equal(projection.length,20);assert.equal(projection[0].summary.rngBefore,5632);
assert.deepEqual(m.events,events);assert.deepEqual(packed(host.displayWorld),prior);assert.deepEqual(host.drainAudio(),[]);
// Actual pointer samples must not stale the candidate; restore zero before export.
host.sampleMouseButtons(1);assert(m.hasReturnRestoreCandidate);assert.equal(m.projectReturnRestoreContinuation()[0].state.chnaInput.mouseButtons,1);host.sampleMouseButtons(0);
const baseProject=rt.projectPostRestoreUpdates.bind(rt);
try{
 if(route==='late-fault')rt.projectPostRestoreUpdates=st=>{const frames=baseProject(st);if(st.randomCursor===5632){frames[0].summary.events.push({kind:'sound',slot:19,sound:{kind:'play',id:140,parameter:1}});frames[19].summary.events.push({kind:'presentation-request',opcode:0x48,words:[],service:'sample-play'});}return frames;};
 if(skipUnshown){
  const project=rt.projectPostRestoreUpdates.bind(rt);let captures=0;
  rt.projectPostRestoreUpdates=st=>{const frames=project(st);
    frames[1].summary.events.push({kind:'sound',slot:19,sound:gfEvents[1].sound});
    frames[6].summary.events.push({kind:'sound',slot:19,sound:gfEvents[2].sound});return frames;};
  // Only observation: no return frame capture may occur on this path.
  const oldCapture=m.captureReturnPlayback.bind(m);
  m.captureReturnPlayback=()=>{captures++;return oldCapture();};
  host.audioQueue.push({kind:'sample-play',id:12,loops:1});
  const q=host.beginPostRestorePlayback('subtle','enhanced',route!=='missing-visual',true);
  assert.deepEqual(q,{kind:'continued'});assert.equal(captures,0);
  assert.equal(host.phase,'field',host.reason);assert.equal(host.completedScripts.length,1);
  assert.equal(host.postRestoreUpdateResult.kind,'applied');
  assert.equal(host.postRestoreUpdateResult.returnCandidate,route==='late-fault'?'fallback':'applied');
  const cues=host.drainAudio(),expected=[{kind:'sample-play',id:12,loops:1},...Array.from({length:route==='late-fault'?1:2},()=>({kind:'sample-release',id:140}))];
  assert.deepEqual(cues,expected);assert.deepEqual(host.drainAudio(),[]);
  assert.equal(host.events.filter(e=>e.kind==='post-restore-map-sweep').length,20);
  const text=host.exportCheckpoint(),loaded=res.restoreCheckpoint(text,true);assert.equal(loaded.exportCheckpoint(),text);
  assert(loaded.drainAudio().every(c=>c.kind==='configure'));
  const rng=host.committedWorld.randomCursor;assert.equal(rng,route==='late-fault'?5624:5640);assert.equal(host.committedScript.money,1010);
  assert.throws(()=>host.beginPostRestorePlayback('subtle','enhanced',true,true),/No fresh/);
  rows.push({route,actions:snapshot.actions,ticks:snapshot.ticks,rng,money:host.committedScript.money,selection:host.postRestoreUpdateResult,checkpoint:sha(text),audio:cues,playbackFrames:0,returnCaptures:captures,roundtrip:true,mouseSamplesPreserved:true});
  continue;
 }
 const captured=route==='missing-visual'?undefined:m.captureReturnPlayback();
 if(captured){assert.equal(captured.frames.length,83);assert.equal(captured.sweeps,81);assert.deepEqual(captured.requests.map(r=>r.sweep),[2,7,7]);}
 // Deliberately edit a returned receipt copy; the real host must recapture
 // private state instead of consuming this caller's mutated data.
 if(captured){captured.requests[0].event.sound.id=99;captured.frames[0].actors.length=0;}
 const playback=host.beginPostRestorePlayback('subtle','enhanced',true);
 assert.equal(playback.kind,'playback',playback.reason);assert.equal(host.event,owner);assert.equal(host.completedScripts.length,0);
 const full=route==='complete';assert.equal(playback.frames.length,full?103:20);
 if(route!=='late-fault')assert.deepEqual(playback.frames.slice(-20).map(f=>sha(f.rgba)),reference.hashes);
 const observed=playback.frames.flatMap((f,i)=>f.cues.map(c=>({frame:i,phase:f.phase,cue:c})));
 const cues=host.drainAudio(),expectedCues=route==='late-fault'||full?[]:[{kind:'sample-play',id:140,loops:1},{kind:'sample-play',id:138,loops:1},{kind:'sample-release',id:140}];
 assert.deepEqual(cues,expectedCues);assert.deepEqual(host.drainAudio(),[]);
 if(full){assert(!playback.returnReason);assert.equal(playback.frames[82].phase,'return');assert.equal(playback.frames[83].phase,'restore');
  assert.deepEqual(observed,[{frame:2,phase:'return',cue:{kind:'sample-play',id:140,loops:1}},{frame:7,phase:'return',cue:{kind:'sample-play',id:138,loops:1}},{frame:7,phase:'return',cue:{kind:'sample-release',id:140}}]);
  assert(playback.frames.filter(f=>f.phase==='return').length===83);assert(!playback.frames[0].cues.length&&!playback.frames[82].cues.length);
 }else{assert(playback.returnReason);assert.deepEqual(observed,[]);}
 assert.throws(()=>host.beginPostRestorePlayback('subtle','enhanced',true),/No fresh/);
 const playbackEvidence={frames:playback.frames.length,returnFrames:playback.frames.filter(f=>f.phase==='return').length,distinctRgba:new Set(playback.frames.map(f=>sha(f.rgba))).size,
  returnDistinct:new Set(playback.frames.filter(f=>f.phase==='return').map(f=>sha(f.rgba))).size,observed,hashes:playback.frames.map(f=>sha(f.rgba)),fallbackReason:playback.returnReason};
 host.advance();
 for(let n=0;n<128&&host.phase==='script';n++)host.advance(host.event?.kind==='choice'?0:undefined);
 assert.equal(host.phase,'field',host.reason);assert.equal(host.postRestoreUpdateResult.kind,'applied');assert.equal(host.postRestoreUpdateResult.returnCandidate,route==='late-fault'?'fallback':'applied');
 assert.equal(host.committedScript.money,1010);assert.equal(host.completedScripts.length,1);assert.deepEqual(host.drainAudio(),[]);
 const rng=host.committedWorld.randomCursor;assert.equal(rng,route==='late-fault'?5624:5640);assert(host.checkpointAvailable);const text=host.exportCheckpoint();const loaded=res.restoreCheckpoint(text,true);assert.equal(loaded.exportCheckpoint(),text);assert(loaded.drainAudio().every(c=>c.kind==='configure'));
 assert.equal(host.events.filter(e=>e.kind==='post-restore-map-sweep').length,20);
 rows.push({route,actions:snapshot.actions,ticks:snapshot.ticks,rng,money:host.committedScript.money,selection:host.postRestoreUpdateResult,checkpoint:sha(text),audio:cues,playbackFrames:playback.frames.length,playbackEvidence,roundtrip:true,mouseSamplesPreserved:true});
 if(route==='complete'&&process.env.OTT_RETURN_CHECKPOINT)fs.writeFileSync(process.env.OTT_RETURN_CHECKPOINT,text);
}finally{rt.projectPostRestoreUpdates=baseProject;}
}
assert.equal(rows[0].checkpoint,rows[1].checkpoint);
assert.equal(rows[0].checkpoint,reference.checkpointSha256);
const evidence={scope:skipUnshown?'True ORC16 numeric diagnostic, intentional no-raster skip, original GF requests injected in return and post-restore callback journals; earlier queued sound preserved, skipped plays suppressed.': 'True ORC16 numeric diagnostic battles attached to actual host; test-supplied camera/palette base with no native combat actors, real return GF/MAPW rows and GF1057 audio injected at isolated candidate boundary. Full committed playback, missing-visual fallback, and late transaction failure; not natural battle visuals or DOS audio.',gfEvents,rows};
console.log(JSON.stringify(evidence,null,2));if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(evidence,null,2)+'\n');
