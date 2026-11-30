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
const enc=bc.encounter(108),stride=4*loadGrid(catalog.entry(192)).width;
const previous=JSON.parse(fs.readFileSync(new URL('../docs/validation/phase16-126.json',import.meta.url),'utf8')).phase16.results;
const cases=new Map(previous.map(r=>[`${r.skill}:${r.cursor}`,r.finished?'delay':r.blockedAt?'reaction':'retreat']));
function verifyRawStep(pool,pose,step,afterPool){
 const slot=pose.pathSlot;
 assert.equal(step.pathSlot,slot);assert.equal(step.from,pose.position);
 if(slot===undefined){assert(step.done);assert.equal(step.to,step.from);assert.equal(step.cells.length,0);return;}
 const buf=pool[slot];assert(buf?.busy);let i=buf.cursor;
 while(buf.bytes[i]===0)i++;
 const first=buf.bytes[i++];
 if(first===255){assert(step.released&&step.done);assert(!afterPool[slot].busy);assert.equal(step.to,step.from);return;}
 const codes=[first],vertical=d=>d===2||d===8,next=buf.bytes[i];
 if([2,4,6,8].includes(next)&&vertical(first)!==vertical(next)){codes.push(next);i++;}
 let pos=step.from;const cells=codes.map(d=>pos+=d===8?-stride:d===2?stride:d===4?-4:4);
 assert.deepEqual(step.cells,cells);assert.equal(step.to,pos);assert.equal(afterPool[slot].cursor,i);
 assert(afterPool[slot].busy);assert.equal(step.done,pos===pose.target);assert(!step.released);
}
for(const skill of [251,279,290])for(const cursor of Array.from({length:16},(_,i)=>5052+i*4)){
 const {m,b,before,initial,event}=fixture({skill,cursor});
 b.enableNativeFrames();
 const history=[],paths=[],delayChecks=[],expected=cases.get(`${skill}:${cursor}`);
 let active,finished=false,reason,blockedAt,terminal;
 try{
 for(let n=0;n<100&&!b.snapshot.outcome&&b.snapshot.ticks<400;n++){
  const start=b.snapshot,oldClock=b.nativeFrameSnapshot,oldPool=b.nativePathPoolSnapshot,oldSweeps=b.mapActorSweeps.length;
  try{b.advance(1);}catch(error){
    assert.deepEqual(b.snapshot,start);assert.deepEqual(b.nativeFrameSnapshot,oldClock);
    assert.deepEqual(b.nativePathPoolSnapshot,oldPool);assert.equal(b.mapActorSweeps.length,oldSweeps);
    reason=String(error);blockedAt={tick:start.ticks,rng:start.rngCursor};break;
  }
  let s=b.snapshot,clock=b.nativeFrameSnapshot;
  if(s.ticks>start.ticks){
   assert.equal(s.ticks,start.ticks+1);assert.equal(b.mapActorSweeps.length,oldSweeps+1);
   for(const x of clock.exitFrames.slice(oldClock.exitFrames.length)){
     const pose=oldClock.actors.find(a=>a.slot===x.slot);
     verifyRawStep(oldPool,pose,x,b.nativePathPoolSnapshot);paths.push(x);
     const e=s.enemies.find(a=>a.sceneEntityIndex===x.slot);
     assert.equal(e.positionOffset,x.to);
     if(x.done){
       assert.equal(e.entityType,3);assert.equal(e.nativeExit,undefined);assert(e.withdrawn);assert.equal(e.hp,start.enemies.find(a=>a.key===e.key).hp);
       if(x.slot===active?.slot){finished=true;terminal={kind:active.kind,actor:e,step:x,
          retainedDescriptor:clock.actors.find(a=>a.slot===x.slot)?.pathSlot,retainedBusy:x.pathSlot===undefined?false:b.nativePathPoolSnapshot[x.pathSlot].busy};break;}
     }
   }
   if(finished)break;
   if(active?.kind==='delay'){
     const a=s.enemies.find(a=>a.key===active.key),prior=start.enemies.find(a=>a.key===active.key);
     assert.equal(a.delayUpdates??0,prior.delayUpdates-1);assert.equal(clock.delayFrames,oldClock.delayFrames+1);
     const pose=clock.actors.find(a=>a.slot===active.slot);
     if(a.delayUpdates){assert.equal(pose.phaseWord>>>16,16);assert.equal(pose.direction,enc.partyDirection);assert.equal(a.gauge,prior.gauge);}
     else{
       const plan=clock.delayReturns.at(-1).plan;
       assert.deepEqual(plan.draws[0],new OriginalRandom(randomStream,start.rngCursor).draw(63));
       assert.equal(plan.registers.gauge,prior.gauge>>>1);assert.equal(s.ticks-active.tick,50);
       delayChecks.push({plan,tick:s.ticks,gauge:a.gauge});
       if(plan.kind==='path-reaction'){
         assert.equal(a.nativeExit,'reaction');assert.equal(pose.phaseWord>>>16,10);
         assert.equal(a.gauge,prior.gauge>>>2);assert.equal(pose.target,pose.position-pose.position%stride+enc.rawHeader[4]%stride);
         const nested=clock.exitReturns.at(-1).plan;
         assert.deepEqual(nested.draws[0],new OriginalRandom(randomStream,plan.nextCursor).draw(63));
         assert.equal(b.mapActorSweeps.at(-1).rngBefore,nested.nextCursor);
         active={...active,kind:'reaction'};
       }else{
         assert.equal(pose.phaseWord>>>16,0);assert.equal(pose.direction,enc.enemyDirection);
         assert.equal(a.gauge,Math.min(a.gaugeCap,plan.registers.gauge+(a.gaugeRate>>>2)));
         assert.equal(b.mapActorSweeps.at(-1).rngBefore,plan.nextCursor);
         finished=true;terminal={kind:'delay',actor:a};break;
       }
     }
   }
  }
  if(s.outcome)break;
  if(!s.ready.party&&!s.ready.enemy){n--;continue;}
  let a;
  if(s.ready.party){
   const fresh=s.enemies.find(x=>alive(x)&&((x.evadeWord>>>16)&255)<10);
   a=active?b.scriptedAttack(s.enemies.find(x=>alive(x)&&x.key!==active.key).key):
    b.scriptedStock(skill,(fresh??s.enemies.find(alive)).key,true,true);
  }else{
   const q=b.scriptedEnemy(true,true);
   if(q.kind==='blocked'){reason=q.blocked.reason;break;}a=q.action;
  }
  b.complete();
  const after=b.snapshot,nextClock=b.nativeFrameSnapshot;
  if(a.withdrawal?.kind==='delay'){
    const e=after.enemies.find(x=>x.key===a.source),pose=nextClock.actors.find(x=>x.slot===e.sceneEntityIndex);
    assert.equal(e.delayUpdates,50);assert.equal(pose.phaseWord>>>16,16);assert.equal(pose.variant,4);
    if(!active)active={kind:'delay',key:e.key,slot:e.sceneEntityIndex,tick:after.ticks,gauge:e.gauge};
  }else if(a.withdrawal?.kind==='retreat'){
    const e=after.enemies.find(x=>x.key===a.source),pose=nextClock.actors.find(x=>x.slot===e.sceneEntityIndex);
    assert(a.nativeRetreat);assert.equal(e.nativeExit,'retreat');assert.equal(pose.phaseWord>>>16,10);assert.equal(e.gauge,0);
    assert.equal(pose.position,s.enemies.find(x=>x.key===e.key).positionOffset);
    assert.equal(pose.target,pose.position-pose.position%stride+enc.rawHeader[5]%stride);
    assert.equal(pose.target,a.withdrawal.plan.targetOffset);
    const ret=nextClock.exitReturns.slice(clock.exitReturns.length);
    let rng=a.decision.nextCursor;
    for(const r of ret){assert.deepEqual(r.plan.draws[0],new OriginalRandom(randomStream,rng).draw(63));rng=r.plan.nextCursor;}
    assert.equal(after.rngCursor,rng);
    if(!active)active={kind:'retreat',key:e.key,slot:e.sceneEntityIndex,tick:after.ticks,gauge:e.gauge};
  }else if(active){
    const old=s.enemies.find(x=>x.key===active.key),next=after.enemies.find(x=>x.key===active.key);
    assert.equal(next.delayUpdates,old.delayUpdates);assert.equal(next.positionOffset,old.positionOffset);
    assert.equal(nextClock.delayFrames,clock.delayFrames);assert.equal(nextClock.exitFrames.length,clock.exitFrames.length);
  }
  history.push({tick:s.ticks,source:a.source,target:a.target,phase:a.phase15?.phase,withdrawal:a.withdrawal,decision:a.decision,status:a.result.status});
 }
 }catch(error){reason=String(error)+' '+String(error.stack).split('\n').slice(1,4).join(' ');}
 assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,initial);
 if(finished)assert.equal(terminal.kind,expected);
 const clock=b.nativeFrameSnapshot;
 results.push({skill,cursor,expected,finished,reason,blockedAt,history,paths,delayChecks,terminal,
    exitReturns:clock.exitReturns,clock:{idleUpdates:clock.idleUpdates,actionUpdates:clock.actionUpdates,delayFrames:clock.delayFrames,exitFrames:clock.exitFrames.length,exitEntryDraws:clock.exitEntryDraws},rng:b.snapshot.rngCursor});
 console.log(JSON.stringify({skill,cursor,expected,finished,reason,pathSteps:paths.length,terminal:terminal?.kind,clock:results.at(-1).clock}));
}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Same 48 original ORC108 and MAPZ skill trials as Batch126. Explicit high-level seed; each stops at the first terminal delay/exit witness, not battle victory. Shared native 40x500 path pool and raw cursor checked per main scan.',results},null,2)+'\n');
assert(results.every(x=>x.finished));
