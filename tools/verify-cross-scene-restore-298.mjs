import {createHash} from 'node:crypto';
import {OriginalGameResources,OriginalGameSession} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame,renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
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
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052,activeChapter:e.headerByte14,lookupScratch:res.initialRegisters().lookupScratch,chnaInput:res.initialRegisters().chnaInput,savedInteractionDirection:res.initialRegisters().savedInteractionDirection});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}

import {BattleCatalog,matchEncounter} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {readOrdinaryBattleRegisters} from '../.lsk-check/src/core/scene/ChnaBattleSession.js';
import {alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {insertSkillSlot} from '../.lsk-check/src/core/battle/SkillSlots.js';
import {calculateEquipment} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {readPartyBattleAnimations} from '../.lsk-check/src/core/battle/PartyBattleAnimations.js';
const native=process.argv.includes('--native');
const sha=v=>createHash('sha256').update(v).digest('hex');
const exe=read('TunTown.EXE');assert.equal(sha(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const contracts=[[0x2fe7d,'e88dd2feff83bb79f4000000'],[0x2fe8f,'c78339ee000000000000e8b8c8feff'],[0x2fea4,'e818fdffff813ded750000b0040000770e'],[0x2fee0,'e81ecefeff5e8b83b9fa0000898339bc0000']];
for(const [a,h] of contracts)assert.equal(Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+h.length/2)).toString('hex'),h);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(process.argv[2]).map(p=>({path:path.relative(process.argv[2],p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const previews=[];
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
// Historical inventory locates genuine CHNA references, not passing results.
const previous=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-battle-97.json',import.meta.url),'utf8'));
const strong=structuredClone(partySeed),lead=strong.slots[4],growth=bc.growth().rows(lead.id),row=growth.find(x=>x.level===30);
assert(row);Object.assign(lead,{level:row.level,experience:row.experience,hp:row.hp,maxHp:row.hp,mp:row.mp,maxMp:row.mp,base:[row.attack,row.defense,row.rate]});
for(const r of growth.filter(x=>x.level<=30))if(r.learnItem!==6&&r.learnItem!==0)lead.skills=insertSkillSlot(lead.skills,r.learnItem);
const calc=calculateEquipment(items,lead.base,lead.equipment.slice(0,4));lead.calculated=calc.stats;lead.actionId=calc.actionId;lead.effectMask=calc.effectMask;
let cases=[{scene:157,encounter:40,strong:true},{scene:274,encounter:37,strong:true},{scene:56,encounter:19,strong:false},{scene:513,encounter:22,strong:false},{scene:603,encounter:115,strong:false},{scene:1246,encounter:85,strong:false}];
if(process.argv.includes('--mixed'))cases=[{scene:300,encounter:16,strong:true,slot:59,mixed:true}];
if(process.argv.includes('--all-fixed'))cases=[...cases.filter(c=>c.strong),...previous.fixed.map(r=>({scene:r.scene,encounter:r.request.encounterId,strong:false,slot:r.slot}))];
const canon=x=>JSON.parse(JSON.stringify(x));
const snap=h=>canon({phase:h.phase,frames:h.frameCount,completed:h.completedScripts,world:packed(h.committedWorld),script:h.committedScript,rgba:sha(renderOriginalGameFrame(res,h.displayWorld,h.movieFrame,h.screenText).rgba)});
const rows=[];
for(const c of cases){
 if(process.env.OTT_SCENE&&String(c.scene)!==process.env.OTT_SCENE)continue;
 const evidence={...c,native};
 try{
 const orig=c.mixed?{slot:59,reference:catalog.entry(c.scene).entities.records[59].field14}:previous.fixed.find(r=>r.scene===c.scene&&r.request.encounterId===c.encounter&&(c.slot===undefined||r.slot===c.slot));assert(orig);
 const e=catalog.entry(c.scene),f=seed(e,orig.slot,orig.reference),source=packed(f.s),party=c.mixed?partySeed:c.strong?strong:partySeed;
 if(c.mixed){
 const section=f.s.world.editHeader(e.headerOffset);section.records[orig.slot].field08=0;
 const req=f.s.pendingScript;delete f.s.pendingScript;f.s.leader.offset=section.prefixValues[orig.slot];
 const g=loadGrid(e),tile=offsetToTile(g,f.s.leader.offset);
 f.camera={x:Math.max(0,Math.min(g.width-40,tile.x-20)),y:Math.max(0,Math.min(g.height-25,tile.y-12))};f.s.viewportX=f.camera.x*8;
 const activation=[];
 for(let n=0;n<40&&!f.s.pendingScript;n++){const q=rt.tick(f.s,orig.slot);assert.notEqual(q.kind,'blocked',q.reason);if(q.opcode!==undefined)activation.push(q.opcode);f.s=q.state;}
 assert.deepEqual(activation,[29,30,31]);assert.equal(f.s.pendingScript.reference,req.reference);
 const focus=offsetToTile(g,e.entities.prefixValues[27]);f.camera={x:Math.max(0,Math.min(g.width-40,focus.x-20)),y:Math.max(0,Math.min(g.height-25,focus.y-12))};f.s.viewportX=f.camera.x*8;
 Object.assign(source,packed(f.s));evidence.activation=activation;
 }

 if(process.env.OTT_RESTORE_FIXTURE&&c.strong){const {world,...state}=f.s;fs.writeFileSync(process.env.OTT_RESTORE_FIXTURE,JSON.stringify({scene:c.scene,encounter:c.encounter,state,edits:world.exportEdits(),music:world.exportHuntMusic(),player:f.player,camera:f.camera,party,presentation:presentationSeed}));}
 const m=session(f,party),event=advanceScript(m,m.run());
 evidence.chapter=e.headerByte14;evidence.scriptChapter=resolveScriptId(orig.reference,e.headerByte14,e.headerByte14).chapter;evidence.reference=orig.reference;evidence.slot=orig.slot;assert.equal(event.kind,'battle');assert.equal(event.encounterId,c.encounter);
 const b=m.beginBattle(resources);if(native)b.enableNativeFrames(true);
 const before=packed(m.worldDraft);
 for(let n=0;n<500&&!b.snapshot.outcome&&!b.snapshot.blocked;n++){
  b.advance(10000);const t=b.snapshot;if(t.outcome)break;
  if(t.ready.party){const target=t.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0];assert(target);if(native)b.scriptedAttack(target.key);else b.attack(target.key);}
  else if(t.ready.enemy){const q=native?b.scriptedEnemy(true,true):b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);}else throw Error('no ready original actor');b.complete();
 }
 const t=b.snapshot;Object.assign(evidence,{actions:t.actions,ticks:t.ticks,outcome:t.outcome,battleRng:t.rngCursor,evacuated:b.battleEntryGeometry?.evacuated.length??0,preserved:b.mapActorOverlays().length});
 assert.equal(t.outcome,c.strong?2:1,t.blocked?.reason);assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(packed(f.s),source);
 const settlement=b.result(),money=m.scriptDraft.money;
 if(c.mixed&&native){evidence.nativeBaseActors=b.battleVisualFrame?.actors.length??0;assert(evidence.nativeBaseActors>1,'Missing original native visual bank');assert(evidence.evacuated===3&&evidence.preserved===14);}
 const host=new OriginalGameSession(res,'diagnostic',c.scene,true,{mode:'diagnostic',world:f.s,script:m.scriptDraft,frames:0,completed:[]});
 host.chna=m;host.combat=b;host.phaseValue='script';host.chnaAudioCursor=m.events.length;host.drainAudio();
 host.resumeBattle(false,false,true,true);
 let waits=0,restored=0,playback=0,selection,returnStages=0;
 for(let i=0;i<1024&&host.phase==='script';i++){
  const w=host.event;
  if(w?.kind==='wait'&&w.resultMapRestored){
   restored++;assert.equal(restored,1);const pv=m.victoryReturnPreview;returnStages=pv.preview?.stages.length??0;
   evidence.returnEvidence={frames:pv.preview?.frames.length??0,compound:pv.preview?.compound?.timing,restoration:pv.preview?.compound?.restoration,reason:pv.reason??pv.preview?.compoundReason??pv.preview?.compound?.restorationReason};
   if(c.mixed&&native){evidence.minReturnVisualActors=Math.min(...pv.preview.frames.map(f=>f.actors.length));assert.equal(pv.preview.frames.length,83);assert(evidence.minReturnVisualActors>14);assert.equal(pv.preview.compound.restoration.preservedSlots.length,14);evidence.returnAudio=pv.preview.compound.effects.audioRequests;}
   const prior=packed(host.displayWorld),events=m.events;
   if(m.hasReturnRestoreCandidate){const p=m.projectReturnRestoreContinuation();assert.equal(p.length,20);}
   assert.deepEqual(packed(host.displayWorld),prior);assert.deepEqual(m.events,events);
   const q=host.beginPostRestorePlayback('subtle','enhanced',true);if(q.kind==='playback'){playback=q.frames.length;evidence.playbackReturn=q.frames.filter(f=>f.phase==='return').length;evidence.playbackDistinct=new Set(q.frames.map(f=>sha(f.rgba))).size;evidence.playbackReason=q.returnReason;evidence.playbackHashes=q.frames.map(f=>sha(f.rgba));assert.equal(host.event,w);host.advance();}
   selection=host.postRestoreUpdateResult;
   if(c.mixed&&native){assert.equal(playback,103);assert.equal(evidence.playbackReturn,83);assert.equal(selection.returnCandidate,'applied');}
  }else{assert(['dialogue','wait','choice'].includes(w?.kind),JSON.stringify(w));host.advance(w.kind==='choice'?0:undefined);waits++;}
 }
 Object.assign(evidence,{restored,returnStages,playback,selection,phase:host.phase,reason:host.reason,waits});
 assert.equal(host.phase,'field',host.reason);assert.equal(host.completedScripts.length,1);assert.equal(host.committedScript.money,money+(settlement.reward?.money??0));
 const events=host.events,sweeps=events.filter(e=>e.kind==='post-restore-map-sweep').length;
 assert.equal(sweeps,selection?.kind==='applied'?20:0);if(t.outcome===1){assert.equal(restored,0);assert(!settlement.reward);assert(events.some(e=>e.kind==='battle-retreat'));}
 assert.deepEqual(host.committedWorld.globals.flags,host.committedScript.flags);assert.deepEqual(host.committedWorld.globals.variables,host.committedScript.variables);
 Object.assign(evidence,{sweeps,money:host.committedScript.money,rng:host.committedWorld.randomCursor,committedScene:host.committedWorld.entryId,commit:true});
 assert(host.checkpointAvailable,'No field checkpoint after restore');const text=host.exportCheckpoint(),loaded=res.restoreCheckpoint(text,true);assert.equal(loaded.exportCheckpoint(),text);assert.deepEqual(snap(host),snap(loaded));
 const audio=loaded.drainAudio();assert(audio.every(e=>e.kind==='configure'));host.drainAudio();let replay=0;
 for(let i=0;i<8;i++){
  if(!host.fieldInputReady)break;host.tick(undefined);loaded.tick(undefined);assert.deepEqual(snap(host),snap(loaded));assert.deepEqual(canon(host.events),canon(loaded.events));assert.deepEqual(host.drainAudio(),loaded.drainAudio());
  if(!host.checkpointAvailable){assert.equal(loaded.checkpointAvailable,false);break;}assert.equal(host.exportCheckpoint(),loaded.exportCheckpoint());replay++;
 }
 assert.deepEqual(packed(f.s),source);Object.assign(evidence,{checkpoint:sha(text),roundtrip:true,replay,afterReplay:host.phase,passed:true});
 if(process.env.OTT_RESTORE_CHECKPOINT_DIR)fs.writeFileSync(path.join(process.env.OTT_RESTORE_CHECKPOINT_DIR,`${c.scene}-${c.encounter}-${orig.slot}-${c.strong?'strong':'weak'}${native?'-native':''}.checkpoint`),text);
 }catch(error){Object.assign(evidence,{passed:false,error:String(error),stack:String(error.stack).split('\n').slice(0,5)});}
 rows.push(evidence);console.log(JSON.stringify(evidence));
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Original fixed CHNA contacts and mixed MAPW activation, diagnostic party seeds, actual host restoration, not natural campaign or DOS comparison',native,rows},null,2)+'\n');
}
if(!rows.length||rows.some(r=>!r.passed))process.exitCode=1;
