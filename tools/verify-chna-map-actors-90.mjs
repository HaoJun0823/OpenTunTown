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

import {ChnaBattleSession} from '../.lsk-check/src/core/scene/ChnaBattleSession.js';
const seen=new Set(),flagged=[];
for(const id of catalog.ids){
 const e=catalog.entry(id);
 if(seen.has(e.headerOffset))continue;seen.add(e.headerOffset);
 for(let slot=5;slot<e.entities.records.length;slot++){
  const r=e.entities.records[slot];
  if(r.field09&2)flagged.push({scene:id,header:e.headerOffset,slot,id:r.field00,type:r.field08,flag:r.field09,gf:r.field16,pc:r.field20,behavior:r.field12});
 }
}
assert.equal(seen.size,621);assert.equal(flagged.length,26);
const refused=[];
for(const r of flagged.filter(r=>r.behavior)){
 const f=seed(catalog.entry(r.scene),r.slot,0),before=packed(f.s);
 assert.throws(()=>rt.battleMapActorFrame(f.s,r.slot,6,r.gf),/noncombat battle MAPW behavior/);
 assert.deepEqual(packed(f.s),before);refused.push(r);
}
const e=catalog.entry(307),slot=43,actor=e.entities.records[slot],enc=bc.encounter(10);
const wrong=bc.encounter(46);
assert(matchEncounter(wrong,e).every(x=>x.index>=5));
assert.throws(()=>offsetToTile(loadGrid(e),wrong.rawHeader[4]));
assert.equal(actor.field00,600);assert.equal(actor.field09,3);assert.equal(actor.field12,0);
assert(matchEncounter(enc,e).every(x=>x.index>=5&&x.index!==slot));
for(const n of [...enc.partyPositions,enc.rawHeader[4],...enc.bindings.map(x=>x.targetOffset)])offsetToTile(loadGrid(e),n);
const f=seed(e,slot,0),s=rt.seedChna(f.s,f.player,f.camera,0,{
 controls:{control:4},worldSubtick:0,elapsedSubtick:0,party:partySeed,presentation:presentationSeed
});
const before=packed(s),initial=createScriptState(1000);
const request={kind:'battle',encounterId:10,returnScript:0,special:false,sceneId:e.id};
const battle=new ChnaBattleSession(request,s,initial,randomStream,resources);
let count=0;
while(!battle.snapshot.outcome&&count<200){
 battle.advance(10000);
 const snap=battle.snapshot;if(snap.outcome)break;
 if(snap.ready.party)battle.attack(snap.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0].key);
 else if(snap.ready.enemy){const q=battle.enemy();assert.equal(q.kind,'action',q.blocked?.reason);}
 else throw new Error('No ready actor');
 battle.complete();count++;
}
assert([1,2].includes(battle.snapshot.outcome),'Expected an actual numeric outcome');
const decode=(i,d,g,prior)=>rt.battleMapActorFrame(s,i,d,g,prior);
const first=battle.presentation(0x1c,[actor.field00,actor.field16],slot,decode);
const second=battle.presentation(0x56,[actor.field00],slot,decode);
assert(first?.mapFrame&&second?.mapFrame);
assert.equal(second.mapFrame.actor.cursor.steps,2);
assert.equal(second.mapFrame.preserve,true);
assert.equal(second.mapFrame.actor.pose.spriteId,2333);
assert.deepEqual(packed(s),before);
const plan=battle.snapshot.outcome===2?battle.victoryPlan():battle.defeatPlan(loadGrid(e)),restores=battle.mapPresentationRestores();
const q=rt.restoreOrdinaryBattle(s,plan,restores);
assert.equal(q.kind,'advanced',q.reason);
const finalRecord=q.state.world.entry(e.id).entities.records[slot];
assert.equal(finalRecord.field09,3);assert.equal(finalRecord.field08,actor.field08);
assert.deepEqual(q.state.actors[slot].cursor,second.mapFrame.actor.cursor);
assert.equal(finalRecord.field16,actor.field16);
assert.equal(finalRecord.field02,second.mapFrame.actor.pose.frameWord);
assert.equal(finalRecord.signed05,second.mapFrame.actor.pose.offsetX);
assert.equal(finalRecord.signed04,second.mapFrame.actor.pose.offsetY);
assert.deepEqual(packed(s),before);
assert(q.events.some(x=>x.kind==='battle-map-restore'&&x.slot===slot&&x.preserved));
const malformed=structuredClone(restores);malformed[0].preserve=false;
const bad=rt.restoreOrdinaryBattle(s,plan,malformed);assert.equal(bad.kind,'blocked');assert.deepEqual(packed(bad.state),before);
const report={scope:'Original MAPA/ORC10/GF634/WSK and original RNG, isolated explicitly constructed encounter request on scene307; not natural CHNA entry, not complete DOS battle actor state. Original mask2 scan and unsupported autonomous boundary.',entries:catalog.ids.length,headers:seen.size,flagged,refused,probe:{scene:e.id,encounter:enc.id,actions:count,outcome:battle.snapshot.outcome,bindings:enc.bindings.map(x=>x.entityId),first,second,original:actor,restored:finalRecord,events:q.events.filter(e=>e.kind==='battle-map-restore'),invalidOverlayRejected:true,idOnlyCandidateRejected:{encounter:46,anchor:wrong.rawHeader[4]}}};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({entries:report.entries,headers:report.headers,flagged:flagged.length,refused:refused.length,probe:report.probe},null,2));
