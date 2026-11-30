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
  base:[attack,defense,80],skills:skill?[skill,201]:[]});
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


import {nativeEffectPhase} from '../.lsk-check/src/core/battle/BattleEffectPool.js';
const results=[];
const cases=[[192,4,'evade-boost','P2'],[206,11,'haste','P2'],[196,2,'gauge-lock','E0'],
 [253,12,'slow','E0'],[293,5,'attack-reduce','FALL'],[304,1,'periodic-hit','E0'],
 [187,8,'periodic-hit','E0'],[267,9,'periodic-hit','E0'],[273,10,'periodic-hit','E0']];
for(const [skill,selector,kind,target] of cases)for(const cursor of [5052,5056,5060]){
 const {m,b,before,initial,event}=fixture({skill,cursor,level:1});
 b.enableNativeFrames();
 const initialRoster=b.snapshot.party.concat(b.snapshot.enemies);
 let attempted=false,allocations=[],expired=[],selectorResults=[],reason,actions=0,mainScans=0,transitions=0,executions=0,actionDraws=0,idleDraws=0,pulses=0;
 const phaseCounts={},effectHistory=[];
 const tracked=new Map();
 const impactActive=new Map();let impactEventCursor=0,impactAllocations=0,impactReleases=0,impactDraws=0,maxPool=0,reused=0,periodicImpacts=0,areaOrderingChecks=0;
 const previouslyUsed=new Set();
 function verifyImpactBank(s,clock){
   for(const e of clock.impactEvents.slice(impactEventCursor)){
     if(e.kind==='allocate'){
       assert(!impactActive.has(e.poolSlot));assert.equal(e.phaseWord>>>16,18);
       assert.equal(e.draws,1);assert.equal(e.updates,0);
       if(previouslyUsed.has(e.poolSlot))reused++;
       previouslyUsed.add(e.poolSlot);impactActive.set(e.poolSlot,e);impactAllocations++;impactDraws++;
     }else{
       const old=impactActive.get(e.poolSlot);assert(old);assert.equal(e.animation,old.animation);
       if(e.kind==='draw'){assert.equal(e.draws,old.draws+1);assert(e.updates>old.updates);impactActive.set(e.poolSlot,e);impactDraws++;}
       else{assert.equal(e.kind,'release');assert.equal(e.phaseWord,0);assert(e.flags&0x40000000);impactActive.delete(e.poolSlot);impactReleases++;}
     }
   }
   impactEventCursor=clock.impactEvents.length;
   assert.deepEqual([...impactActive.keys()].sort((a,b)=>a-b),clock.impacts.map(a=>a.poolSlot));
   const occupied=[...clock.impacts.map(a=>a.poolSlot),...s.statusEffects.map(a=>a.poolSlot)];
   assert.equal(new Set(occupied).size,occupied.length);assert(occupied.every(i=>i>=0&&i<20));maxPool=Math.max(maxPool,occupied.length);
 }
 try{
 for(let n=0;n<3500&&!b.snapshot.outcome;n++){
  const prev=b.snapshot,oldBank=b.nativeFrameSnapshot,oldPool=b.nativePathPoolSnapshot,oldSweeps=b.mapActorSweeps.length;
  try{b.advance(1);}catch(error){
    assert.deepEqual(b.snapshot,prev);assert.deepEqual(b.nativeFrameSnapshot,oldBank);
    assert.deepEqual(b.nativePathPoolSnapshot,oldPool);assert.equal(b.mapActorSweeps.length,oldSweeps);throw error;
  }
  const s=b.snapshot,clock=b.nativeFrameSnapshot;
  verifyImpactBank(s,clock);
  if(s.ticks>prev.ticks){
    assert.equal(s.ticks,prev.ticks+1);assert.equal(b.mapActorSweeps.length,oldSweeps+1);
    for(const old of prev.statusEffects.filter(e=>tracked.has(e.poolSlot))){
      const next=s.statusEffects.find(e=>e.poolSlot===old.poolSlot);
      const phase=old.native.phaseWord>>>16;
      phaseCounts[phase]=(phaseCounts[phase]??0)+1;mainScans++;
      if(!next){
        const ev=s.statusEvents.slice(prev.statusEvents.length).find(e=>e.kind==='expired'&&e.poolSlot===old.poolSlot);
        assert(ev);assert.notEqual(phase,5);
        const allocated=allocations.find(x=>x.effect.poolSlot===old.poolSlot);
        assert.equal(ev.reason,'finished');
        assert.equal(ev.tick-allocated.tick,(allocated.effect.remaining+1)*(Math.max(1,allocated.effect.interval)+1));
        const restored=s.party.concat(s.enemies).find(a=>a.key===ev.target),base=initialRoster.find(a=>a.key===ev.target);
        assert.equal(restored.gaugeRate,base.gaugeRate);assert.equal(restored.attack,base.attack);
        assert.equal(restored.evadeWord,base.evadeWord);assert.equal(restored.statusBits&65535,0);
        expired.push(ev);tracked.delete(old.poolSlot);
        continue;
      }
      assert.equal(next.native.scans,old.native.scans+1);
      idleDraws+=next.native.draws-old.native.draws;
      const nextPhase=next.native.phaseWord>>>16;
      if(phase===5){
        if(nextPhase===5){assert.equal(next.remaining,old.remaining);assert.equal(next.elapsed,old.elapsed+1);}
        else{assert.equal(nextPhase,nativeEffectPhase(kind));assert.equal(next.elapsed,0);assert(next.native.locked);transitions++;}
      }else{
        assert.equal(nextPhase,5);assert(!next.native.locked);assert.equal(next.remaining,old.remaining-1);
        executions++;
        if(phase===22){
          const ev=s.statusEvents.slice(prev.statusEvents.length).find(e=>e.kind==='pulse'&&e.poolSlot===old.poolSlot);
          assert(ev);assert(ev.result);pulses++;
          const a=s.party.concat(s.enemies).find(a=>a.key===next.target);
          assert.equal(a.hp,ev.result.target.hp);
          assert.equal(a.shownHp,ev.result.target.shownHp);
          assert.equal(a.hpDisplayWord,1<<16);
          assert(a.flags&8);
          if(old.impactAnimation&&ev.result.power&&ev.result.amount){
            const targetSlot=a.side==='party'?a.slot:a.sceneEntityIndex;
            const hits=clock.impactEvents.slice(oldBank.impactEvents.length).filter(x=>x.kind==='allocate'&&x.targetSlot===targetSlot&&x.animation===old.impactAnimation);
            assert(hits.length>0,'Periodic hit must allocate the copied ORC effect GF');
            periodicImpacts++;
          }
          const draws=ev.result.random;for(const d of draws)assert.deepEqual(d,new OriginalRandom(randomStream,d.cursor).draw(d.divisor));
        }
        if(phase===23)assert.equal(s.party.concat(s.enemies).find(a=>a.key===next.target).gauge,0);
      }
      if(next.native.frame)assert.equal(next.native.frame.spriteId,1);
    }
    for(const a of clock.actors){
      const v=s.party.concat(s.enemies).find(v=>(v.side==='party'?v.slot:v.sceneEntityIndex)===a.slot);
      assert.equal(a.targetLocks??0,s.statusEffects.filter(e=>e.target===v.key&&e.native.locked).length);
    }
  }
  if(attempted&&tracked.size===0)break;
  if(s.outcome)break;
  if(!s.ready.party&&!s.ready.enemy)continue;
  let a;
  if(s.ready.party&&!attempted){
    a=b.scriptedStock(skill,target,true,true);
    attempted=true;
    selectorResults=a.phase15.state.numeric.hits.map(h=>h.result.status);
    const alloc=b.snapshot.statusEvents.slice(s.statusEvents.length).filter(e=>e.kind==='allocated');
    for(const ev of alloc){assert.equal(ev.effect.kind,kind);assert.equal(ev.effect.native.phaseWord>>>16,5);
      assert.equal(ev.effect.impactAnimation,bc.action(items.definition(skill).fields[4]).field0e);
      const targetActor=s.party.concat(s.enemies).find(x=>x.key===ev.effect.target);
      const slot=targetActor.side==='party'?targetActor.slot:targetActor.sceneEntityIndex;
      const hits=a.phase15.state.impactEvents.filter(x=>x.kind==='allocate'&&x.targetSlot===slot);
      // This first skill has an empty effect bank, so status takes the
      // first available row before its immediate impact.
      if(hits.length){assert(hits[0].poolSlot>ev.effect.poolSlot);areaOrderingChecks++;}

      allocations.push(ev);tracked.set(ev.effect.poolSlot,ev.effect);}
  }else if(s.ready.party){
    a=b.scriptedStock(201,'FALL',true,true);
  }else{
    const q=b.scriptedEnemy(true,true);if(q.kind==='blocked')throw Error(q.blocked.reason);a=q.action;
  }
  actions++;
  const now=b.snapshot;
  for(const old of s.statusEffects.filter(e=>tracked.has(e.poolSlot))){
    const next=now.statusEffects.find(e=>e.poolSlot===old.poolSlot);
    assert(next);assert.equal(next.remaining,old.remaining);assert.equal(next.elapsed,old.elapsed);
    assert.equal(next.native.scans,old.native.scans);assert.equal(next.native.phaseWord>>>16,old.native.phaseWord>>>16);
    assert.equal(next.native.locked,old.native.locked);
    actionDraws+=next.native.draws-old.native.draws;
  }
  b.complete();
  verifyImpactBank(b.snapshot,b.nativeFrameSnapshot);
  if(attempted&&!allocations.length){
    assert(selectorResults.length&&selectorResults.every(s=>s&&s.applied===false&&s.roll===0));
    reason='original selector did not allocate';break;
  }
 }
 }catch(error){reason=String(error)+' '+String(error.stack).split('\n').slice(1,4).join(' ');}
 const final=b.snapshot;
 const complete=allocations.length>0&&tracked.size===0&&expired.length===allocations.length&&!reason;
 assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,initial);
 results.push({skill,selector,kind,cursor,encounter:event.encounterId,complete,reason,selectorResults,allocations,expired,mainScans,transitions,executions,actionDraws,idleDraws,pulses,phaseCounts,actions,ticks:final.ticks,outcome:final.outcome,
   impact:{allocations:impactAllocations,releases:impactReleases,draws:impactDraws,reused,active:impactActive.size,maxPool,periodicImpacts,areaOrderingChecks},
   finalEffects:final.statusEffects,finalActors:final.party.concat(final.enemies).map(a=>({key:a.key,hp:a.hp,rate:a.gaugeRate,attack:a.attack,evade:a.evadeWord,status:a.statusBits,gauge:a.gauge}))});
 console.log(JSON.stringify({skill,kind,cursor,complete,reason,allocated:allocations.length,expired:expired.length,mainScans,transitions,executions,pulses,actionDraws,idleDraws,actions,ticks:final.ticks}));
}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Original ORC108 and actual MAPZ learned skill records with explicit low-level high-HP roster. Native type7 phase5 and 22..26 with shared type20 phase18 pool, per-scan and per-action lifetime checks and periodic impact selector. No natural campaign or DOS timing claim.',results},null,2)+'\n');
assert.equal(results.length,27);
assert.equal(results.filter(x=>x.complete).length,22);
assert.equal(results.filter(x=>x.reason==='original selector did not allocate').length,5);
assert.equal(new Set(results.filter(x=>x.complete).map(x=>x.selector)).size,9);
assert.equal(results.reduce((n,r)=>n+r.allocations.length,0),25);
assert.equal(results.reduce((n,r)=>n+r.expired.length,0),25);
assert.equal(results.reduce((n,r)=>n+r.impact.periodicImpacts,0),results.reduce((n,r)=>n+r.pulses,0));
assert(results.some(r=>r.impact.reused>0));
assert(results.every(r=>r.impact.allocations-r.impact.releases===r.impact.active));
console.log(JSON.stringify({impactTotals:Object.fromEntries(Object.keys(results[0].impact).map(k=>[k,k==='maxPool'?Math.max(...results.map(r=>r.impact[k])):results.reduce((n,r)=>n+r.impact[k],0)]))}));
