import {createHash} from 'node:crypto';
import {projectOriginalEvacuationGf} from '../.lsk-check/src/core/battle/OriginalEvacuationGf.js';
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
const contracts=[[0x34137,'c705f17500000f000000'],[0x2fcc2,'c705ed75000000000000'],[0x2c602,'ff05e9750000ff05ed750000'],[0x2db52,'a1f17500003905e975000072f8'],[0x2fcb3,'c705eb5b000001000000'],[0x2fd01,'b928000000bf09c90100b000f3aa'],[0x2fd2f,'bf00000000b928000000bb00000000'],[0x2fe7d,'e88dd2feff83bb79f4000000'],[0x2fe8f,'c78339ee000000000000e8b8c8feff'],[0x2fea4,'e818fdffff813ded750000b0040000770e'],[0x2feb9,'e871feffff83ff007581'],[0x2fee0,'e81ecefeff5e8b83b9fa0000898339bc0000']];
for(const [a,h] of contracts)assert.equal(Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+h.length/2)).toString('hex'),h);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(process.argv[2]).map(p=>({path:path.relative(process.argv[2],p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const e=catalog.entry(300),slot=27,enc=bc.encounter(16),f=seed(e,slot,e.entities.records[slot].field14),g=loadGrid(e),p=offsetToTile(g,e.entities.prefixValues[slot]);
f.camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};f.s.viewportX=f.camera.x*8;
// Deliberate diagnostic viewport; original encounter, packed actors,
// path planner, GF/WSK and MAPW bytes are unchanged. This is not a battle victory.
const m=session(f),s=m.worldDraft,geo=rt.battleEntryGeometry(s,enc);
assert.deepEqual(geo.evacuated.map(a=>[a.slot,a.id,a.moves]),[[27,438,42],[28,438,83],[29,438,31]]);
const samples=[],ret=rt.battleMapReturn(s,geo,x=>samples.push(x));
assert.equal(ret.sweeps,83);assert(ret.actors.every(a=>a.found&&!a.finalWrite));
assert(geo.evacuated.every(a=>!animations.isBattleRemap(e.entities.records[a.slot].field16)));
const stages=rt.battleReturnGf(s,samples,[],enc.enemyDirection);
let d=rt.beginBattleMapActors(s,[4,...enc.bindings.map(b=>e.entities.records.findIndex(r=>r.field00===b.entityId))],enc.enemyDirection,true),rng=5052;
for(let i=0;i<5;i++){const q=rt.battleMapSweep(d,rng);d=q.draft;rng=q.summary.rngAfter;}
const before=packed(d.state),sourceTypes=structuredClone(d.liveTypes),sourceTicks=d.ticks,sourceRng=rng;
const q=rt.projectBattleReturnCallbacks(d,samples,stages,rng);
assert.equal(q.sweeps,81);assert.equal(q.extraSweeps,0);assert.equal(q.unplayedSweeps,2);assert.equal(q.frames.length,83);
assert.equal(q.timing.elapsedTicks,1215);assert.equal(q.timing.exitReason,'timer');
assert.deepEqual(q.frames.slice(0,-1).map(x=>x.stage),stages.slice(0,82));
assert.equal(q.frames[0].busy.length,3);assert.deepEqual(q.frames.at(-1).busy,q.timing.busyAtExit);assert(q.timing.busyAtExit.length>0);
const last=q.frames.at(-2).stage,final=q.frames.at(-1).stage;
assert(final.actors.some((a,i)=>a.position!==last.actors[i].position),'Expected an unfinished return path');
assert(final.actors.every((a,i)=>a.draw==='none'&&a.position===samples[0].actors[i].target));
assert.deepEqual(final.actors.map(a=>[a.direction,a.frame]),last.actors.map(a=>[a.direction,a.frame]));
const historical=JSON.parse(fs.readFileSync(new URL('../docs/validation/return-timer-core-291.json',import.meta.url),'utf8'));
assert.deepEqual(q.effects.audioRequests,[]);

const hashes=[],frozenHashes=[],rows=[];
const {renderOriginalBattleFrame}=await import('../.lsk-check/src/core/scene/OriginalGameFrame.js');
for(const [i,stage] of q.frames.entries()){
 const {summary}=stage;if(summary){assert.equal(summary.tick,i);assert.equal(summary.rngBefore,rng);rng=summary.rngAfter;}
 // Render with original WSK/scene palette and the same follow-camera
 // coordinate transform as the production return preview. Other battle
 // rows are intentionally absent from this isolated map actor fixture.
 const focus=offsetToTile(g,stage.stage.actors[0].position),camera={x:Math.max(0,Math.min(g.width-40,focus.x-20)),y:Math.max(0,Math.min(g.height-25,focus.y-12))};
 const draw=(actors)=>{
  const list=[...stage.stage.actors.map(a=>({slot:a.slot,type:e.entities.records[a.slot].field08,position:a.position,frame:a.frame,renderFlags:0})),
    ...actors.filter(a=>a.actor.pose&&a.id).map(a=>({slot:a.slot,type:a.type,position:a.position,frame:a.actor.pose,renderFlags:a.actor.renderFlags??0}))];
  const view={camera,actors:list.map(a=>{validateFrame(a.frame);const p=offsetToTile(g,a.position);return {...a,screenX:(p.x-camera.x)*8,screenY:(p.y-camera.y)*8};}),palette:s.chnaPalette,fills:[],sounds:[]};
  const frame=renderOriginalBattleFrame(res,s,view,[]);assert.equal(frame.partial.length,0,JSON.stringify(frame.partial));return sha(frame.rgba);
 };
 hashes.push(draw(stage.actors));frozenHashes.push(draw(q.frames[0].actors));
 if(summary)rows.push({tick:i,visited:summary.visited,dispatched:summary.dispatched,delayed:summary.delayed,rngBefore:summary.rngBefore,rngAfter:summary.rngAfter,busy:stage.busy,moves:summary.events.filter(x=>x.kind==='move').length,draws:summary.events.filter(x=>x.kind==='frame').length,searches:summary.events.filter(x=>x.kind==='path-search').length});
}
assert.equal(rng,q.rngAfter);assert.deepEqual(packed(d.state),before);assert.deepEqual(d.liveTypes,sourceTypes);assert.equal(d.ticks,sourceTicks);
assert.deepEqual(q,rt.projectBattleReturnCallbacks(d,samples,stages,sourceRng));
// Real GF1057 direction 0, seven drawn steps. The geometric samples here
// are controlled; no claim that a native return actor uses GF1057 naturally.
const gfBytes=findDomo(read('MAPZ.EXE'),4),gv=new DataView(gfBytes.buffer,gfBytes.byteOffset,gfBytes.byteLength);
let cursor=animations.startCursor(1057,0,initialFrame);const raw=[];
for(let i=1;i<=7;i++){
 const at=cursor.nextOffset,step=animations.step(cursor,undefined,undefined,true);cursor=step.cursor;validateFrame(cursor.frame);
 let p=at;
 for(const sound of step.sounds){const op=gv.getUint16(p,true),id=gv.getUint16(p+2,true);
  assert.equal(id,sound.id);assert.equal(op,sound.kind==='play'?0xf9:0xf8);
  if(sound.kind==='play'){assert.equal(gv.getUint16(p+4,true),sound.parameter);p+=6;}else p+=4;
  const pcmBytes=waves.sample(id).info.dataBytes;assert(pcmBytes>0);raw.push({sweep:i,opcode:op,sound,pcmBytes});
 }
}
assert.deepEqual(raw.map(x=>[x.sweep,x.sound]),[[2,{kind:'play',id:140,parameter:1}],[7,{kind:'play',id:138,parameter:1}],[7,{kind:'stop',id:140}]]);
const initial=animations.startCursor(1057,0,initialFrame),row={slot:5,id:438,position:1000,target:972,direction:0,moves:0,active:true,found:true};
const walkSamples=[{phase:'prepared',sweep:0,actors:[row]},...Array.from({length:7},(_,j)=>({phase:'sweep',sweep:j+1,actors:[{...row,position:1000-(j+1)*4,moves:j+1}]})),{phase:'sweep',sweep:8,actors:[{...row,position:972,moves:7,active:false}]},{phase:'final',sweep:8,actors:[{...row,position:972,moves:7,active:false}]}];
const actual=projectOriginalEvacuationGf(walkSamples,[{slot:5,id:438,animation:1057,direction:0,frame:initial.frame,cursor:initial,phase2:false}],animations,validateFrame);
const captured=actual.flatMap(s=>(s.sounds??[]).map(x=>({sweep:s.sweep,...x})));
assert.deepEqual(captured,raw.map(x=>({sweep:x.sweep,slot:5,sound:x.sound})));
assert(!actual[0].sounds&&!actual.at(-1).sounds);
// Use the exact real decoded operands at the diagnostic boundary in the
// original mixed return, preserving its geometry, MAPW and pose data.
// A request for a planned but unexecuted 82nd sweep must never publish.
const withCues=structuredClone(stages),ownerAt=t=>withCues[t].actors.find(a=>a.draw!=='none').slot;
for(const e of raw)(withCues[e.sweep].sounds??=[]).push({slot:ownerAt(e.sweep),sound:e.sound});
withCues[82].sounds=[{slot:ownerAt(82),sound:raw[0].sound}];
const sweep=rt.battleMapSweep.bind(rt),preserved=d.slots[0];
let audioProjection;
try{
 rt.battleMapSweep=(draft,rng,allow)=>{const r=sweep(draft,rng,allow);
  if(r.summary.tick===2)r.summary.events.push({kind:'sound',slot:preserved,sound:raw[0].sound});
  if(r.summary.tick===7)r.summary.events.push({kind:'sound',slot:preserved,sound:raw[2].sound});return r;};
 audioProjection=rt.projectBattleReturnCallbacks(d,samples,withCues,sourceRng);
 assert.deepEqual(audioProjection.effects.audioRequests,[
  {sweep:2,owner:'return-gf',slot:ownerAt(2),sound:raw[0].sound},
  {sweep:2,owner:'mapw',slot:preserved,sound:raw[0].sound},
  {sweep:7,owner:'return-gf',slot:ownerAt(7),sound:raw[1].sound},
  {sweep:7,owner:'return-gf',slot:ownerAt(7),sound:raw[2].sound},
  {sweep:7,owner:'mapw',slot:preserved,sound:raw[2].sound}]);
 assert.equal(audioProjection.sweeps,81);assert.equal(audioProjection.frames.at(-1).stage.sounds,undefined);
 assert.deepEqual(audioProjection.effects.registers,q.effects.registers);
 const injected=rt.battleMapSweep;
 for(const bad of [{kind:'sound',slot:preserved,sound:{kind:'play',id:140,parameter:65536}}, {kind:'sound',slot:ownerAt(2),sound:raw[0].sound}, {kind:'presentation-request',slot:preserved,service:'sample-play',words:[140,1]}]){
  rt.battleMapSweep=(...args)=>{const z=injected(...args);if(z.summary.tick===81)z.summary.events.push(bad);return z;};
  assert.throws(()=>rt.projectBattleReturnCallbacks(d,samples,withCues,sourceRng));assert.deepEqual(packed(d.state),before);assert.deepEqual(d.liveTypes,sourceTypes);
 }
}finally{rt.battleMapSweep=sweep;}
assert.deepEqual(hashes,historical.hashes);assert.deepEqual(rows,historical.rows);
assert.deepEqual(packed(d.state),before);assert.deepEqual(d.liveTypes,sourceTypes);assert.equal(d.ticks,sourceTicks);
const baselineComparison={allRenderedFramesEqual:true,allSweepSummariesEqual:true,comparedFrames:hashes.length,comparedSweeps:rows.length};
// Bind the true GF cursor after its first image to an actual preserved
// actor's MAPW direction instruction. This is an altered diagnostic pose,
// not a claim that the original actor naturally owns GF1057.
const findDirection=(slot)=>{const r=d.state.world.entry(d.state.entryId).entities.records[slot],bank=vm.archive(r.field12);
 const inst=bank.scan(r.field12).instructions.find(i=>i.opcode===2&&i.operands[0]===0);
 return inst?{slot,program:r.field12,pc:(inst.address-bank.start(r.field12))&65535,instruction:inst}:undefined;};
let callbackSeed=d.slots.map(findDirection).find(Boolean);
if(!callbackSeed){
 const program=a.ids.find(id=>a.scan(id).instructions.some(i=>i.opcode===2&&i.operands[0]===0));
 assert(program);const instruction=a.scan(program).instructions.find(i=>i.opcode===2&&i.operands[0]===0);
 callbackSeed={slot:preserved,program,pc:(instruction.address-a.start(program))&65535,instruction};
}
const diagState={...d.state,world:d.state.world.fork(),actors:structuredClone(d.state.actors),globals:structuredClone(d.state.globals)};
const diag={...d,state:diagState,slots:[callbackSeed.slot],ticks:0};
const rr=diagState.world.editHeader(e.headerOffset).records[callbackSeed.slot],actor=diagState.actors[callbackSeed.slot];
const gf1=animations.step(animations.startCursor(1057,0,initialFrame));validateFrame(gf1.cursor.frame);
rr.field12=callbackSeed.program;rr.field20=callbackSeed.pc;rr.field16=1057;rr.field10=0;
actor.pose=gf1.cursor.frame;actor.cursor=gf1.cursor;actor.remainingDelay=0;
const diagBefore=packed(diagState);
assert.throws(()=>rt.battleMapSweep(diag,sourceRng),/animation flag effect/);
const diagResult=rt.battleMapSweep(diag,sourceRng,true);
const realCallbackRequests=diagResult.summary.events.filter(e=>e.kind==='sound');
assert.deepEqual(realCallbackRequests,[{kind:'sound',slot:callbackSeed.slot,sound:raw[0].sound}]);
assert.deepEqual(packed(diagState),diagBefore);
const mapwProof={...callbackSeed,gf:1057,requests:realCallbackRequests,ordinarySweepRejected:true,sourceUnchanged:true};
const effectsProof={raw,captured,mapwProof,actualMixedRequests:q.effects.audioRequests,diagnosticRequests:audioProjection.effects.audioRequests,unexecutedSweep82Omitted:true,lateFaultsRejected:3,sourceUnchanged:true,registers:audioProjection.effects.registers};
const summary={scope:'Batch292 deferred F9/F8 return effects. Raw GF1057 controlled draw; original scene300 mixed projection plus injected requests. Not natural return audio or DOS timing.',contracts:contracts.map(([a,h])=>({address:'0x'+a.toString(16),hex:h})),baselineComparison,effectsProof,scene:300,encounter:16,camera:f.camera,returnActors:ret.actors,actorSlots:d.slots,seedSweeps:5,returnSweeps:ret.sweeps,compoundSweeps:q.sweeps,extraSweeps:q.extraSweeps,unplayedSweeps:q.unplayedSweeps,timing:q.timing,lastReturnPose:last.actors.map(a=>({slot:a.slot,position:a.position,direction:a.direction,frame:a.frame})),finalReturnPose:final.actors.map(a=>({slot:a.slot,position:a.position,direction:a.direction,frame:a.frame})),frames:q.frames.length,visits:rows.reduce((n,r)=>n+r.visited,0),dispatches:rows.reduce((n,r)=>n+r.dispatched,0),moves:rows.reduce((n,r)=>n+r.moves,0),draws:rows.reduce((n,r)=>n+r.draws,0),searches:rows.reduce((n,r)=>n+r.searches,0),rngBefore:sourceRng,rngAfter:q.rngAfter,distinctRgba:new Set(hashes).size,changedComparedWithFrozen:hashes.filter((h,i)=>h!==frozenHashes[i]).length,readOnly:true,deterministic:true,rows,hashes};
console.log(JSON.stringify({...summary,rows:undefined,hashes:undefined}));if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(summary,null,2)+'\n');
