// Real-resource diagnostic; explicit battle request and strong lead seed,
// not natural campaign. No altered ORC definitions or outcome injection.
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
import {ChnaBattleSession} from '../.lsk-check/src/core/scene/ChnaBattleSession.js';
import {planEnemyAction,consumeEnemyStock} from '../.lsk-check/src/core/battle/EnemyAI.js';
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

// Real original encounter resources, explicit encounter-entry test
// request and strong low-attack party seed; not a natural story route.

import {supportsScriptedPhysicalAttack} from '../.lsk-check/src/core/battle/PhysicalHit.js';
const multi=false;
function make(e,enc,cursor,attack=0){
 const f=seed(e,e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0),0x1000);
 f.s.activeChapter=e.headerByte14;
 const p=multi?readPartyRegisters(sm,[recruitmentCatalog.profile(435).skills,[],[],[],readEmptyHeroSkillSlots(sm)]):structuredClone(partySeed),lead=p.slots[4];
 for(const a of p.slots.filter((a,i)=>i===4||i<p.count))Object.assign(a,{hp:10000,maxHp:10000,base:[attack,10000,80],calculated:[attack,10000,80]});
 if(multi){
   const request=f.s.pendingScript;delete f.s.pendingScript;
   const q=rt.activateParty(f.s,p,f.player);assert.equal(q.kind,'advanced',q.reason);
   f.s=q.state;f.s.pendingScript=request;f.s.activeChapter=e.headerByte14;
 }
 // Activate the ordinary world through its original constructor.
 // This seed bypasses story choice only; no encounter data are edited.
 const m=session(f,p);
 const s=m.worldDraft;s.pendingScript={scene:e.id,slot:f.s.pendingScript.slot,reference:0x1000,cause:'proximity'};
 s.activeChapter=e.headerByte14;s.randomCursor=cursor;
 const req={kind:'battle',sceneId:e.id,encounterId:enc.id,returnScript:0,special:false};
 return {b:new ChnaBattleSession(req,s,m.scriptDraft,randomStream,resources,rt,chapters),s};
}

const mode=process.argv[4]??'special';
assert(['special','scripted-normal'].includes(mode));
const requested=process.argv[5]?.split(',').map(Number);
if(requested)assert(requested.every(i=>Number.isInteger(i)&&i>0&&i<bc.encounterCount)&&new Set(requested).size===requested.length);
const candidates=[];
for(let i=1;i<bc.encounterCount;i++){
 if(requested&&!requested.includes(i))continue;
 const enc=bc.encounter(i);
 if(!enc.bindings.some(b=>mode==='special'?b.definition.field38&0x3000:supportsScriptedPhysicalAttack(bc.action(b.definition.normalAction))))continue;
 const seen=new Set(),maps=catalog.ids.map(id=>catalog.entry(id)).filter(e=>{
   if(seen.has(e.headerOffset))return false;seen.add(e.headerOffset);
   if(e.entities.records.length>180||!enc.bindings.every(b=>e.entities.records.slice(5).some(r=>r.field00===b.entityId)))return false;
   try{const g=loadGrid(e);if(enc.rawHeader[7]+40>g.width||enc.rawHeader[8]+25>g.height)return false;
     for(const p of [...enc.partyPositions,...enc.bindings.map(b=>b.targetOffset)])offsetToTile(g,p);
     return true;
   }catch{return false;}
 });
 if(maps.length)candidates.push({enc,maps});
}
const rows=[];
for(const {enc,maps} of candidates){
 let pair,entry,entryErrors=[];
 for(const e of maps){
   try{const q=make(e,enc,5052,mode==='special'?2000:0);q.b.enableNativeFrames();pair=q;entry=e;break;}
   catch(error){entryErrors.push({scene:e.id,reason:String(error)});}
 }
 if(!pair){rows.push({encounter:enc.id,result:'entry-blocked',entryErrors});continue;}
 const {b,s}=pair,before=b.snapshot,world=packed(s),predefeated=[],hits=[],events=[];
 try{
   for(const e of before.enemies){
     const d=enc.bindings[e.slot].definition;
     assert.equal(!!(e.flags&4),!!(d.field38&0x2000));
     assert.equal(e.hp,d.hp);assert.equal(e.maxHp,d.maxHp);
     if(d.field38&0x2000)predefeated.push({id:e.entityId,hp:e.hp,maxHp:e.maxHp,flags:e.flags,gauge:e.gauge,slot:e.sceneEntityIndex});
   }
   for(let i=0;i<240&&!b.snapshot.outcome;i++){
     b.advance(10000);const beforeAction=b.snapshot;
     if(beforeAction.outcome)break;
     let a;
     if(beforeAction.ready.party){const t=beforeAction.enemies.find(alive);assert(t);a=b.scriptedAttack(t.key);}
     else if(beforeAction.ready.enemy){const q=b.scriptedEnemy(true,true);if(q.kind==='blocked')throw Error(q.blocked.reason);a=q.action;}
     else throw Error('No ready actor');
     assert(!predefeated.some(x=>beforeAction.enemies.find(e=>e.key===a.source)?.entityId===x.id));
     if(a.phase15&&a.source.startsWith('E')&&!a.stockUse&&a.phase15.phase===15){
       hits.push({source:a.source,action:beforeAction.enemies.find(e=>e.key===a.source).actionId,amount:a.result.amount,frames:a.phase15.frames.length,callbacks:a.phase15.callbacks});
     }
     b.complete();
     if(mode==='scripted-normal'&&hits.length>=3)break;
   }
   assert.deepEqual(packed(s),world);
   if(mode==='special'){
     assert.equal(b.snapshot.outcome,2,'Expected actual diagnostic victory');
     const snapshot=b.snapshot,result=b.result(),native=b.nativeFrameSnapshot;
     b.prepareResultDraw();
     const affected=snapshot.enemies.filter(a=>(enc.bindings[a.slot].definition.field38&0x1000)&&a.flags&4);
     for(const a of affected)assert.equal(b.nativeFrameSnapshot.actors.find(p=>p.slot===a.sceneEntityIndex)?.type,3);
     assert.deepEqual(b.snapshot,snapshot);assert.deepEqual(b.result(),result);assert.deepEqual(packed(s),world);
     rows.push({encounter:enc.id,scene:entry.id,result:'end',predefeated,hidden:affected.map(a=>a.entityId),actions:snapshot.actions,ticks:snapshot.ticks,reward:result.reward});
   }else{
     assert(hits.length>=3);
     rows.push({encounter:enc.id,scene:entry.id,result:'end',hits,actions:b.snapshot.actions,ticks:b.snapshot.ticks});
   }
 }catch(error){rows.push({encounter:enc.id,scene:entry.id,result:'blocked',reason:String(error),predefeated,hits,actions:b.snapshot.actions,ticks:b.snapshot.ticks});}
 console.log(JSON.stringify(rows.at(-1)));
}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Real original binding, explicit compatible map and diagnostic high-defense lead; continuous native frames, actual actions, no outcome injection; final result pose only, not full DOS result timing',mode,rows},null,2)+'\n');
assert(rows.length>0);
if(requested)assert.deepEqual(rows.map(r=>r.encounter),requested.slice().sort((a,b)=>a-b));
assert(rows.every(r=>r.result==='end'),'Incomplete actual diagnostic');
