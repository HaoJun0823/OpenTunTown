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

import {readPartyBattleAnimations} from '../.lsk-check/src/core/battle/PartyBattleAnimations.js';
resources.partyBattleAnimations=readPartyBattleAnimations(read('TunTown.EXE'));
const weaponDefs=[];
for(let id=0;id<items.count;id++){
 const r=items.definition(id);if(r.fields[11]===40)weaponDefs.push({id,name:r.name,kind:r.fields[3],action:bc.action(r.fields[11])});
}
assert.deepEqual(weaponDefs.map(x=>x.id),[268,270]);
assert(weaponDefs.every(x=>x.action.flags===0x84020000&&x.action.field10===7&&x.action.basePower===0));
const fixed=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-battle-96.json',import.meta.url),'utf8')).fixed;
const chosen=fixed.find(x=>x.scene===192&&x.request.encounterId===108);
assert(chosen);
function fixture({skill,weapon,level=30,scene=192,attack=0,inventory=[],hp=10000,defense=10000,cursor=5052}){
 const p=structuredClone(partySeed),lead=p.slots[4],row=bc.growth().rows(lead.id).find(r=>r.level===level);
 assert(row);
 Object.assign(lead,{level:row.level,experience:row.experience,hp,maxHp:hp,mp:row.mp,maxMp:row.mp,
  base:[attack,defense,80],skills:skill?[skill]:[]});
 if(weapon)lead.equipment[0]=weapon;
 const calc=calculateEquipment(items,lead.base,lead.equipment.slice(0,4));
 Object.assign(lead,{calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
 const e=catalog.entry(scene),f=scene===192?seed(e,chosen.slot,chosen.reference):seed(e,e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0),0x5225);
 if(scene!==192)f.s.activeChapter=2;
 f.s.randomCursor=cursor;
 const original=packed(f.s),m=session(f,p,{...createScriptState(1000),inventory});
 const event=advanceScript(m,m.run());
 assert.equal(event.kind,'battle',event.reason);assert.equal(event.encounterId,scene===192?108:2);
 const before=packed(m.worldDraft),initial=m.scriptDraft,b=m.beginBattle(resources);
 return {p,e,f,original,before,initial,m,b,event};
}

const results=[];
for(const skill of [251,279,290])for(const cursor of Array.from({length:16},(_,i)=>5052+i*4)){
 const {m,b,before,initial,event}=fixture({skill,cursor});
 b.enableNativeFrames();
 const history=[],delays=[];
 let active,finished=false,reason,blockedAt;
 for(let n=0;n<100&&!b.snapshot.outcome&&b.snapshot.ticks<400;n++){
  const start=b.snapshot,oldClock=b.nativeFrameSnapshot,oldSweeps=b.mapActorSweeps.length;
  try{b.advance(1);}catch(error){
    assert.deepEqual(b.snapshot,start);assert.deepEqual(b.nativeFrameSnapshot,oldClock);
    assert.equal(b.mapActorSweeps.length,oldSweeps);reason=String(error);
    blockedAt={tick:start.ticks,rng:start.rngCursor,delay:start.enemies.find(a=>a.key===active?.key)?.delayUpdates,
      nextReturnDraw:new OriginalRandom(randomStream,start.rngCursor).draw(63)};break;
  }
  let s=b.snapshot,clock=b.nativeFrameSnapshot;
  if(active){
   const a=s.enemies.find(a=>a.key===active.key),prior=start.enemies.find(a=>a.key===active.key);
   if(s.ticks>start.ticks){
     assert.equal(s.ticks,start.ticks+1);
     assert.equal(a.delayUpdates??0,prior.delayUpdates-1);
     assert.equal(clock.delayFrames,oldClock.delayFrames+1);
     const pose=clock.actors.find(a=>a.slot===active.slot);
     assert.equal(pose.phaseWord>>>16,a.delayUpdates?16:0);
     assert.equal(pose.direction,a.delayUpdates?bc.encounter(108).partyDirection:bc.encounter(108).enemyDirection);
     if(a.delayUpdates)assert.equal(a.gauge,prior.gauge);
     else{
       const plan=clock.delayReturns.at(-1).plan;
       assert.equal(plan.draws.length,1);assert.equal(plan.draws[0].divisor,63);
       assert.deepEqual(plan.draws[0],new OriginalRandom(randomStream,start.rngCursor).draw(63));
       assert.equal(plan.registers.gauge,prior.gauge>>>1);
       assert.equal(a.gauge,Math.min(a.gaugeCap,plan.registers.gauge+(a.gaugeRate>>>2)));
       assert.equal(b.mapActorSweeps.at(-1).rngBefore,plan.nextCursor);
       active.return={plan,tick:s.ticks,gauge:a.gauge,draws:clock.idleDraws-active.idleDraws};
       assert.equal(s.ticks-active.tick,50);
       delays.push(active);finished=true;break;
     }
   }
  }
  if(s.outcome)break;
  if(!s.ready.party&&!s.ready.enemy){n--;continue;}
  let a;
  if(s.ready.party){
   const fresh=s.enemies.find(x=>alive(x)&&((x.evadeWord>>>16)&255)<10);
   // Only one retreat-inducing stock is needed. After selection,
   // run actual ordinary attacks against a different enemy.
   a=active?b.scriptedAttack(s.enemies.find(x=>alive(x)&&x.key!==active.key).key):
    b.scriptedStock(skill,(fresh??s.enemies.find(alive)).key,true,true);
  }else{
   const q=b.scriptedEnemy(true,true);
   if(q.kind==='blocked'){reason=q.blocked.reason;break;}a=q.action;
  }
  b.complete();
  const after=b.snapshot;
  if(a.withdrawal?.kind==='delay'){
    const e=after.enemies.find(x=>x.key===a.source);
    assert.equal(e.delayUpdates,50);
    const pose=b.nativeFrameSnapshot.actors.find(x=>x.slot===e.sceneEntityIndex);
    assert.equal(pose.phaseWord>>>16,16);assert.equal(pose.variant,4);
    active={key:e.key,slot:e.sceneEntityIndex,tick:after.ticks,gauge:e.gauge,idleDraws:b.nativeFrameSnapshot.idleDraws,decision:a.decision};
  }else if(active){
    assert.equal(after.enemies.find(x=>x.key===active.key).delayUpdates,s.enemies.find(x=>x.key===active.key).delayUpdates);
    assert.equal(b.nativeFrameSnapshot.delayFrames,clock.delayFrames);
  }
  history.push({tick:s.ticks,source:a.source,target:a.target,phase:a.phase15?.phase,withdrawal:a.withdrawal,decision:a.decision,status:a.result.status});
 }
 assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,initial);
 results.push({skill,cursor,encounter:event.encounterId,finished,reason,blockedAt,history,delays,clock:{idleUpdates:b.nativeFrameSnapshot.idleUpdates,actionUpdates:b.nativeFrameSnapshot.actionUpdates,delayFrames:b.nativeFrameSnapshot.delayFrames},rng:b.snapshot.rngCursor});
 console.log(JSON.stringify({skill,cursor,finished,reason,blockedAt,delay:delays[0],clock:results.at(-1).clock}));
}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Actual original CHNA/ORC108 and MAPZ skill records. Explicit high-level party seed; run until first completed native phase16. No DOS differential or victory claim.',results},null,2)+'\n');
assert(results.some(x=>x.finished));
assert(results.some(x=>x.blockedAt?.nextReturnDraw.remainder===2&&x.blockedAt.delay===1));
