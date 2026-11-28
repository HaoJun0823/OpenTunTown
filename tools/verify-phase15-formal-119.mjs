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

import {resolveStockHit} from '../.lsk-check/src/core/battle/PhysicalHit.js';
const originalParty=readPartyRegisters(sm,[recruitmentCatalog.profile(435).skills,[],[],[],readEmptyHeroSkillSlots(sm)]);
const high=structuredClone(originalParty);
for(const index of [0,4]){
 const s=high.slots[index],rows=bc.growth().rows(s.id),r=rows[7];
 Object.assign(s,{level:r.level,experience:r.experience,hp:r.hp,maxHp:r.hp,mp:r.mp,maxMp:r.mp,base:[r.attack,r.defense,r.rate]});
 for(const row of rows.slice(0,8))if(row.learnItem!==6&&row.learnItem!==0)s.skills=insertSkillSlot(s.skills,row.learnItem);
 const calc=calculateEquipment(items,s.base,s.equipment.slice(0,4));s.calculated=calc.stats;s.actionId=calc.actionId;s.effectMask=calc.effectMask;
}
function start(offset){
 const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
 const f=seed(e,slot,offset),request=f.s.pendingScript;delete f.s.pendingScript;
 const a=rt.activateParty(f.s,high,f.player);assert.equal(a.kind,'advanced',a.reason);
 a.state.pendingScript=request;a.state.activeChapter=2;f.s=a.state;
 const initial=createScriptState(1000),m=session(f,high,initial);
 assert.equal(m.run().kind,'battle');
 const b=m.beginBattle(resources);return {m,b,world:packed(m.worldDraft),initial:m.scriptDraft};
}

const results=[],battles=[];
for(const offset of [0x384a,0x4c61,0x5225]){
 const {m,b,world,initial}=start(offset);
 const identity=s=>[...s.party,...s.enemies].map(a=>[a.key,a.side,a.slot,a.sourceSlot,a.entityId,a.sceneEntityIndex]);
 const originalIdentity=identity(b.snapshot);
 let attempted=0,executed=0,ordinary=0,errors=[];
 for(let n=0;n<500&&!b.snapshot.outcome;n++){
   b.advance(10000);const s=b.snapshot;if(s.outcome)break;
   if(s.ready.party){
     const actor=s.party.find(x=>x.key===s.ready.party),enemy=s.enemies.find(alive);
     assert(enemy);
     const beforeChoices=b.snapshot,choices=b.phase15StockChoices();
     assert.deepEqual(b.snapshot,beforeChoices);
     if(attempted===0){
       const before=b.snapshot,sw=b.mapActorSweeps.length;
       assert.throws(()=>b.scriptedStock(65534,enemy.key,true));
       assert.deepEqual(b.snapshot,before);assert.equal(b.mapActorSweeps.length,sw);
     }
     let success=false;
     for(const c of choices){
       if(c.target!=='FALL'&&c.target!==enemy.key)continue;
       const before=b.snapshot,sw=b.mapActorSweeps.length,action=bc.action(c.actionId);
       attempted++;
       let q;
       try{q=b.scriptedStock(c.id,c.target,c.skill);}
       catch(error){
         assert.deepEqual(b.snapshot,before);assert.equal(b.mapActorSweeps.length,sw);
         results.push({offset,encounter:before.encounterId,actor:actor.entityId,skill:c.id,action:c.actionId,result:'blocked',reason:String(error)});
         continue;
       }
       const after=b.snapshot;assert(q.phase15);assert.equal(after.actions,before.actions+1);
       assert.deepEqual(identity(after),originalIdentity);assert.equal(after.rngCursor,q.phase15.state.numeric.rngCursor);
       const hits=q.phase15.state.numeric.hits;assert(hits.length>0);
       assert.equal(after.party.find(x=>x.key===actor.key).mp,actor.mp-(action.flags&65535));
       const committed=b.snapshot;assert.throws(()=>b.scriptedStock(c.id,c.target,c.skill));assert.deepEqual(b.snapshot,committed);
       assert.equal(b.phase15StockChoices().length,0);
       for(const hit of hits){
         const t=hit.target<5?after.party.find(x=>x.slot===hit.target):after.enemies.find(x=>x.sceneEntityIndex===hit.target);
         assert(t);assert.equal(t.shownHp,hit.result.target.shownHp);
       }
       const sweeps=b.mapActorSweeps.slice(sw);
       assert.equal(sweeps.length,q.phase15.state.frameUpdates??0);
       // Independently re-evaluate each hit using its own actual
       // entry PRNG cursor. MAPW can consume draws between callbacks;
       // these checks compare the original numeric kernel, not a
       // falsely identical global animation timing.
       const normalized={...action,flags:(action.flags&0xefffffff)>>>0},draft=before.enemies.map(a=>({...a}));
       let caster={...actor},counters={...before.counters};
       for(const h of hits){
         const target=draft.find(a=>a.sceneEntityIndex===h.target);assert(target);
         const cursor=h.result.random[0]?.cursor??h.result.nextCursor;
         const expected=resolveStockHit(caster,target,normalized,new OriginalRandom(randomStream,cursor),counters,
           {sourceProtected:!!caster.formationBack&&before.party.some(x=>alive(x)&&!x.formationBack),
            targetProtected:!!target.formationBack&&draft.some(x=>alive(x)&&!x.formationBack)},true);
         assert.equal(h.result.amount,expected.amount);assert.equal(h.result.target.shownHp,expected.target.shownHp);
         assert.deepEqual(h.result.random,expected.random);
         Object.assign(caster,expected.source);Object.assign(target,expected.target);counters=expected.counters;
       }
       assert.deepEqual(after.counters,counters);
       assert.deepEqual(packed(m.worldDraft),world);assert.deepEqual(m.scriptDraft,initial);
       const outcome=b.complete();assert.deepEqual(identity(b.snapshot),originalIdentity);
       executed++;
       results.push({offset,encounter:before.encounterId,actor:actor.entityId,skill:c.id,action:action.id,result:'end',hits:hits.length,
        callbacks:q.phase15.callbacks,frames:q.phase15.frames.length,rngBefore:before.rngCursor,rngAfter:after.rngCursor,
        mapSweeps:sweeps.length,independentHitCheck:true,outcome});
       success=true;break;
     }
     if(!success){b.attack(enemy.key);b.complete();ordinary++;}
   }else if(s.ready.enemy){const q=b.enemy();if(q.kind!=='action'){errors.push(q.blocked.reason);break;}b.complete();ordinary++;}
   else{errors.push('No ready actor');break;}
 }
 const outcome=b.snapshot.outcome;let commit=false,reason;
 if(outcome){
   const result=b.result(),event=advanceScript(m,m.resumeBattle());
   if(event.kind==='end'){
     const q=m.finish();commit=q.world.kind==='advanced';if(!commit)reason=q.world.reason;
     assert(commit,reason);assert.equal(q.world.state.randomCursor,result.rngCursor);
   }else reason=event.kind==='stopped'?event.reason:event.kind;
 }
 battles.push({offset,encounter:b.snapshot.encounterId,attempted,executed,ordinary,outcome,commit,reason,errors});
}
const result={scope:'Original CHNA requests, actual swapped formal roster, level8 resource fixture, actual native GF/ORC/WSK/CHNA/RNG and staged map callbacks. Independent per-hit numeric re-evaluation at actual hit-entry cursor (intervening MAPW draws retained); original battle result script commit. No DOS differential or full visual timing.',results,battles};
fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({counts:results.reduce((o,r)=>(o[r.result]=(o[r.result]??0)+1,o),{}),battles,
 callbacks:results.reduce((n,r)=>n+(r.callbacks??0),0),frames:results.reduce((n,r)=>n+(r.frames??0),0),
 hits:results.reduce((n,r)=>n+(r.hits??0),0),numericChecks:results.filter(r=>r.independentHitCheck).length},null,2));
assert(battles.every(b=>b.executed&&b.commit),'Formal phase15 battle did not commit');
