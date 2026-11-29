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




const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0),results=[];
function make(skills){
 const f=seed(e,slot,0x5225);f.s.activeChapter=2;
 const p=structuredClone(partySeed),lead=p.slots[4];
 Object.assign(lead,{hp:10000,maxHp:10000,base:[0,10000,80],calculated:[0,10000,80],skills});
 const m=new ChnaWorldSession(rt,f.s,chapters,{...createScriptState(1000),audio:{current:[...e.musicIds,...e.musicParameters]}},
 {player:f.player,camera:f.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,
 paletteEffects:true,party:p,presentation:presentationSeed});
 const original=packed(f.s);let event=m.run();
 for(let i=0;i<128&&['dialogue','choice','wait'].includes(event.kind);i++)
   event=event.kind==='choice'?m.choose(0):event.kind==='wait'&&event.requiresWorldUpdate?m.advanceWorldFrame():m.advance();
 assert.equal(event.kind,'battle');assert.equal(event.encounterId,2);
 return {m,b:m.beginBattle(resources),f,original};
}
for(const [skill,selector,kind] of [[192,4,'evade-boost'],[206,11,'haste']]){
 const {m,b,f,original}=make([skill,201]);
 const seed=b.snapshot,base=seed.party.find(a=>a.key==='P2'),history=[],actions=[];
 let allocation,expired;
 for(let n=0;n<1200;n++){
   const steps=b.advance(1),s=b.snapshot;
   assert(!s.outcome&&!s.blocked,'Unexpected combat stop');
   if(allocation){
     expired=s.statusEvents.find(x=>x.kind==='expired'&&x.poolSlot===allocation.effect.poolSlot);
     if(expired)break;
   }
   if(!s.ready.party&&!s.ready.enemy)continue;
   let q;
   if(s.ready.party&&!allocation){
     const before=b.snapshot,sw=b.mapActorSweeps.length;
     q=b.scriptedStock(skill,'P2',true,true);assert.equal(q.result.status.kind,kind);
     assert.equal(q.phase15.phase,11);assert(q.phase15.temporary.released);
     assert.equal(q.phase15.temporary.poolSlot,0);
     assert.equal(q.phase15.state.liveSlots.find(s=>s.slot===q.phase15.temporary.slot).type,3);
     assert.equal(b.snapshot.statusEffects[0].poolSlot,1);
     assert.equal(q.phase15.temporary.hitMarkers,1);
     assert.equal(b.snapshot.rngCursor,q.phase15.state.numeric.rngCursor);
     assert.equal(b.snapshot.actions,before.actions+1);
     assert.equal(b.mapActorSweeps.length-sw,q.phase15.state.frameUpdates??0);
     assert.equal(b.snapshot.ticks,before.ticks);
     console.log(JSON.stringify({phase11:skill,temporary:q.phase15.temporary,callbacks:q.phase15.callbacks,frames:q.phase15.frames.length,hit:q.result.status,slot:b.snapshot.statusEffects[0].poolSlot}));
   }else if(s.ready.party){
     const prior=b.snapshot,sw=b.mapActorSweeps.length;
     assert(prior.statusEffects.length>0);
     assert(b.phase15StockChoices().some(c=>c.id===201&&c.target==='FALL'));
     // Rejected command must leave existing allocation, numeric
     // attributes, RNG and staged map draft untouched.
     assert.throws(()=>b.scriptedStock(201,'E0',true));
     assert.deepEqual(b.snapshot,prior);assert.equal(b.mapActorSweeps.length,sw);
     q=b.scriptedStock(201,'FALL',true);const after=b.snapshot;
     assert(q.phase15);assert.deepEqual(after.statusEffects,prior.statusEffects);
     assert.deepEqual(after.statusEvents,prior.statusEvents);
     assert.equal(after.ticks,prior.ticks);
     assert.equal(after.actions,prior.actions+1);
     assert.equal(after.rngCursor,q.phase15.state.numeric.rngCursor);
     const a=after.party.find(a=>a.key==='P2');
     assert.equal(a.statusBits,1<<(selector-1));
     assert.equal(a.gaugeRate,kind==='haste'?base.gaugeRate*2:base.gaugeRate);
     assert.equal(a.evadeWord,kind==='evade-boost'?(base.evadeWord+0xa000000)>>>0:base.evadeWord);
     assert(q.phase15.state.numeric.hits.length>0);
     for(const h of q.phase15.state.numeric.hits){
       assert.equal(h.result.kind,'noop');assert.equal(h.result.amount,0);
       assert.equal(h.result.status.kind,'gauge-reduce');
       const target=prior.enemies.find(a=>a.sceneEntityIndex===h.target),actual=after.enemies.find(a=>a.sceneEntityIndex===h.target);
       assert.equal(h.result.status.before,target.gauge);
       assert.equal(actual.gauge,h.result.status.roll?target.gauge>>>3:target.gauge);
       assert.equal(actual.hp,target.hp);
     }
     assert.equal(q.phase15.state.numeric.effectPool.effects.length,1);
     assert.equal(q.phase15.state.numeric.effectPool.events.length,0);
     assert.equal(q.phase15.state.timerTicks,1);
     actions.push({tick:after.ticks,callbacks:q.phase15.callbacks,frames:q.phase15.frames.length,remaining:after.statusEffects[0].remaining,
       hits:q.phase15.state.numeric.hits.map(h=>({target:h.target,status:h.result.status,random:h.result.random})),rngBefore:prior.rngCursor,rngAfter:after.rngCursor});
   }else{
     const turn=b.enemy();assert.equal(turn.kind,'action',turn.blocked?.reason);q=turn.action;
   }
   b.complete();
   const now=b.snapshot;
   history.push({tick:s.ticks,source:q.source,target:q.target,kind:q.result.kind,amount:q.result.amount,...(q.phase15?.phase===11?{phase11:{temporary:q.phase15.temporary,callbacks:q.phase15.callbacks,frames:q.phase15.frames.length}}:{})});
   if(!allocation){
     allocation=now.statusEvents.find(x=>x.kind==='allocated'&&x.effect.kind===kind);
     assert(allocation);assert.equal(allocation.effect.target,'P2');
   }
 }
 const final=b.snapshot,a=final.party.find(a=>a.key==='P2');
 assert(allocation&&expired&&actions.length,JSON.stringify({skill,allocation,expired,actions:actions.length,ticks:final.ticks}));
 assert.equal(expired.tick-allocation.tick,allocation.effect.remaining+1);
 assert.equal(a.statusBits??0,0);assert.equal(a.gaugeRate,base.gaugeRate);assert.equal(a.evadeWord,base.evadeWord);
 assert.equal(final.statusEffects.length,0);assert.deepEqual(packed(f.s),original);assert.throws(()=>m.finish());
 assert(actions.some(a=>a.hits.some(h=>h.status.roll!==0)),'Need actual successful gauge reduction witness');
 results.push({skill,selector,kind,allocation,expired,actions,history,final:{rate:a.gaugeRate,evadeWord:a.evadeWord,status:a.statusBits,ticks:final.ticks}});
 console.log(JSON.stringify({skill,kind,allocation,expired,scriptedActions:actions.length,gaugeReductions:actions.flatMap(a=>a.hits).filter(h=>h.status.roll).length}));
}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Real ORC native GF phase11 effect and phase15 selector3 action, actual formal shared numeric bank. Explicit learned skill/high-HP fixture. Idle effect scheduler only; 2FC56/2FBC1 and 2DB6A waits do not advance 31C75 effect timers. No natural campaign or DOS timing claim.',results},null,2)+'\n');
