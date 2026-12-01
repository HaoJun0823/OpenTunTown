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

const originalParty=readPartyRegisters(sm,[recruitmentCatalog.profile(435).skills,[],[],[],readEmptyHeroSkillSlots(sm)]);
const revivalDefinitions=[],enemyRevivalStocks=[];
for(let id=0;id<items.count;id++){
 const item=items.definition(id);
 if(![64,128].includes(item.fields[3]))continue;
 const action=bc.action(item.fields[4]);
 if(action.flags&0x100000)revivalDefinitions.push({id,name:item.name,kind:item.fields[3],action});
}
assert.deepEqual(revivalDefinitions.map(x=>x.id),[263,323,325,351,355,381]);
assert(revivalDefinitions.every(x=>x.kind===128&&x.action.flags===0xe2100000));
for(let id=1;id<bc.encounterCount;id++)for(const b of bc.encounter(id).bindings)for(const stock of b.definition.rawDwords.slice(1))
 if(stock>>>16&&revivalDefinitions.some(x=>x.id===(stock&65535)))enemyRevivalStocks.push({encounter:id,entity:b.entityId,item:stock&65535});
assert.deepEqual(enemyRevivalStocks,[]);
function fixture(weakSlot){
 const party=structuredClone(originalParty),other=weakSlot===0?4:0;
 party.slots[weakSlot].hp=1;
 const s=party.slots[other],rows=bc.growth().rows(s.id),r=rows[7];
 Object.assign(s,{level:r.level,experience:r.experience,hp:r.hp,maxHp:r.hp,mp:r.mp,maxMp:r.mp,base:[r.attack,r.defense,r.rate]});
 for(const row of rows.slice(0,8))if(row.learnItem!==6&&row.learnItem!==0)s.skills=insertSkillSlot(s.skills,row.learnItem);
 const calc=calculateEquipment(items,s.base,s.equipment.slice(0,4));
 s.calculated=calc.stats;s.actionId=calc.actionId;s.effectMask=calc.effectMask;
 const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
 const f=seed(e,slot,0x5225),request=f.s.pendingScript;delete f.s.pendingScript;
 const a=rt.activateParty(f.s,party,f.player);assert.equal(a.kind,'advanced',a.reason);
 a.state.pendingScript=request;a.state.activeChapter=2;f.s=a.state;
 return {f,party,slot};
}
const numeric=a=>({key:a.key,id:a.entityId,sourceSlot:a.sourceSlot,hp:a.hp,maxHp:a.maxHp,flags:a.flags,gauge:a.gauge,eligible:alive(a)});
function combat(m,{weakSlot,reviveItem}={}){
 assert.equal(m.event.kind,'battle');
 const before=packed(m.worldDraft),initial=m.scriptDraft,b=m.beginBattle(resources),first=b.snapshot;
 b.enableNativeFrames();
 let revival,firstDefeat;
 const history=[],displayFrames=[];
 const sample=(a)=>({hp:a.hp,target:a.shownHp,previous:a.previousHp,word:a.hpDisplayWord,flags:a.flags});
 function observe(before,after){
   for(const a of before.party.concat(before.enemies).filter(x=>x.active&&x.flags&8)){
     const z=after.party.concat(after.enemies).find(x=>x.key===a.key);
     if(z.hpDisplayWord===undefined)continue;
     // In a no-hit main scan, the original counter advances exactly
     // once and the first HP commit is at highword10.
     if(z.hpDisplayWord!==0&&z.hpDisplayWord===((a.hpDisplayWord+0x10000)>>>0)){
       if(!(a.flags&16))assert.equal(z.hp,z.hpDisplayWord>>>16===10?a.shownHp:a.hp);
       displayFrames.push({key:a.key,clock:'idle',before:sample(a),after:sample(z)});
     }
   }
 }
 for(let n=0;n<500&&!b.snapshot.outcome;n++){
  for(let i=0;i<10000;i++){
   const p=b.snapshot;if(p.outcome||p.ready.party||p.ready.enemy)break;
   b.advance(1);observe(p,b.snapshot);
  }
  const s=b.snapshot;if(s.outcome)break;
  const weak=s.party.find(a=>a.sourceSlot===weakSlot),src=s.party.find(a=>a.key===s.ready.party);
  let a;
  if(weak?.flags&4&&!firstDefeat)firstDefeat=numeric(weak);
  if(src){
   const target=s.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0];
   assert(target);
   if(reviveItem&&!revival&&weak?.flags&4){
    // Ordinary bandage is NOT permitted on a currently defeated slot.
    const original=b.snapshot;
    assert.throws(()=>b.scriptedStock(331,weak.key,false,true),/Invalid original stock target/);
    assert.throws(()=>b.scriptedStock(reviveItem,'P1',false,true),/Invalid original stock target/);
    assert.deepEqual(b.snapshot,original);
    a=b.scriptedStock(reviveItem,weak.key,false,true);
    assert.equal(a.result.kind,'heal');assert.equal(a.result.revived,true);
    assert.equal(a.result.target.flags&4,0);assert.equal(a.result.target.gauge,0);
    assert.equal(a.result.target.hp,Math.min(weak.maxHp,a.result.amount));
    revival={item:reviveItem,action:a.partyItemUse.actionId,source:numeric(src),before:numeric(weak),amount:a.result.amount,
      hp:a.result.target.hp,random:a.result.random,stock:a.partyItemUse,bandageRejected:true,emptySlotRejected:true};
   }else a=b.scriptedAttack(target.key);
  }else if(s.ready.enemy){
   const q=b.scriptedEnemy(true,true);assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;
  }else throw new Error('No ready actor');
  assert(a.phase15);
  for(const f of a.phase15.state.hitDisplayFrames??[]){
   assert.equal(f.after,((f.before+0x10000)>>>0));
   if(!(f.flagsBefore&16))assert.equal(f.hpAfter,f.after>>>16===10?f.targetHp:f.hpBefore);
   assert.equal(!!(f.flagsAfter&8),(f.after>>>16)<30);
   displayFrames.push({clock:'action',...f});
  }
  b.complete();
  history.push({source:a.source,target:a.target,sourceHp:a.result.source.hp,targetHp:a.result.target.hp,kind:a.result.kind,amount:a.result.amount,
    lethal:a.result.lethal,revived:a.result.revived,rng:b.snapshot.rngCursor});
 }
 const final=b.snapshot;assert([1,2].includes(final.outcome));
 const bank=b.nativeFrameSnapshot,impactActive=new Map();let allocations=0,releases=0,draws=0;
 for(const e of bank.impactEvents){
   if(e.kind==='allocate'){assert(!impactActive.has(e.poolSlot));assert.equal(e.phaseWord>>>16,18);assert(e.targetSlot!==undefined);impactActive.set(e.poolSlot,e);allocations++;draws++;}
   else if(e.kind==='draw'){assert.equal(e.draws,impactActive.get(e.poolSlot).draws+1);impactActive.set(e.poolSlot,e);draws++;}
   else{assert(impactActive.has(e.poolSlot));assert.equal(e.phaseWord,0);impactActive.delete(e.poolSlot);releases++;}
 }
 assert.equal(allocations-releases,bank.impacts.length);
 assert.deepEqual([...impactActive.keys()].sort((a,b)=>a-b),bank.impacts.map(a=>a.poolSlot));
 for(const event of b.nativeFrameSnapshot.hitPoseEvents){
   if(event.kind==='reaction'){assert.equal(event.after>>>16,5);assert.equal(event.saved,event.before);assert(event.flags&0x08000000);}
   if(event.kind==='restore'){assert.equal(event.saved,0);assert.equal(event.flags&0x08000000,0);assert.equal(event.after&65535,event.savedBefore&65535);}
   if(event.kind==='death'){assert.equal(event.after>>>16,6);assert.deepEqual(event.returnPlan.draws,[]);}
   if(event.kind==='revival')assert.equal(event.after>>>16,2);
 }assert(final.party.concat(final.enemies).every(a=>!(a.flags&8)));assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,initial);
 if(reviveItem){assert(revival);assert.equal(final.inventory.find(x=>x.id===reviveItem),undefined);assert.equal(final.inventory.find(x=>x.id===331).count,1);}
 const settlement=b.result(),end=advanceScript(m,m.resumeBattle());
 assert.equal(end.kind,'end',end.reason);
 const q=m.finish();assert.equal(q.world.kind,'advanced',q.world.reason);
 assert.deepEqual(q.script.inventory,settlement.inventoryAfter);
 assert.equal(q.world.state.randomCursor,settlement.rngCursor);
 return {state:q.world.state,script:q.script,report:{encounter:first.encounterId,initialRng:first.initialCursor,initialized:first.party.map(numeric),
   initialization:b.initialization,actions:final.actions,ticks:final.ticks,outcome:final.outcome,history,firstDefeat,revival,displayFrames,videoFills:b.nativeFrameSnapshot.videoFills,hitPoseEvents:b.nativeFrameSnapshot.hitPoseEvents,impact:{allocations,releases,draws,active:bank.impacts.length,selectors:[...new Set(bank.impactEvents.filter(x=>x.kind==='allocate').map(x=>x.animation))]},
   finalParty:q.world.state.chnaParty.slots.map((s,i)=>({slot:i,id:s.id,hp:s.hp,maxHp:s.maxHp,level:s.level,experience:s.experience})),
   finalInventory:q.script.inventory,finalRng:q.world.state.randomCursor,flags:q.script.flags,settlement,commit:true}};
}
const consecutive=[];
for(const weakSlot of [0,4]){
 const {f,party,slot}=fixture(weakSlot),before=packed(f.s),m=session(f,party);
 assert.equal(m.run().kind,'battle');
 const first=combat(m,{weakSlot});
 assert.equal(first.report.outcome,2);assert.equal(first.state.chnaParty.slots[weakSlot].hp,0);
 assert.deepEqual(packed(f.s),before);
 // Explicitly invoke a second original entry point, but retain the
 // whole first committed state. No reload/HP adjustment/RNG reset.
 const next=rt.seedChna(first.state,undefined,undefined);
 next.pendingScript={scene:202,slot,reference:0x384a,cause:'instruction'};
 next.activeChapter=2;
 const nextBefore=packed(next),second=new ChnaWorldSession(rt,next,chapters,first.script);
 assert.equal(second.run().kind,'battle');
 const result=combat(second,{weakSlot});
 const initial=result.report.initialized.find(a=>a.sourceSlot===weakSlot);
 assert.equal(initial.hp,0);assert.equal(initial.flags,0x80000000);assert(initial.eligible);
 assert.equal(result.report.initialRng,first.report.finalRng);
 assert.deepEqual(packed(next),nextBefore);
 const actedAtZero=result.report.history.filter(a=>a.source===initial.key&&a.sourceHp===0).length;
 consecutive.push({weakSlot,first:first.report,second:result.report,actedAtZero});
 console.log(JSON.stringify({weakSlot,first: first.report.actions,second:result.report.actions,
  initial,actedAtZero,secondOutcome:result.report.outcome,finalHp:result.report.finalParty[weakSlot].hp}));
}
// The continuous clock may change selection order; report zero-HP actions without imposing the legacy schedule.
const revivals=[];
for(const item of revivalDefinitions){
 const weakSlot=item.action.id===42?4:0;
 const {f,party}=fixture(weakSlot),before=packed(f.s),initial=createScriptState(1000);
 initial.inventory=[{id:331,count:1},{id:item.id,count:1}].sort((a,b)=>a.id-b.id);
 const m=session(f,party,initial);assert.equal(m.run().kind,'battle');
 const q=combat(m,{weakSlot,reviveItem:item.id});
 assert(q.report.revival&&q.report.firstDefeat);assert.equal(q.report.outcome,2);assert(q.report.hitPoseEvents.some(e=>e.kind==='revival'));
 assert.deepEqual(packed(f.s),before);
 revivals.push({item:item.id,weakSlot,...q.report});
 console.log(JSON.stringify({item:item.id,action:item.action.id,weakSlot,revived:q.report.revival.hp,actions:q.report.actions,outcome:q.report.outcome,commit:true}));
}
const report={scope:'Original SM roster/ORC growth level8, explicitly weak HP1, original CHNA2 entry points 0x5225 and 0x384a, actual ORC/RNG/MAPZ. Second request explicitly dispatched on first committed state, not natural story order. Continuous original hit interruption, death and revival GF variants and saved-word restore, original HP display clock, seeded ordinary number display mode, not DOS frame differential.',revivalDefinitions,enemyRevivalStocks,consecutive,revivals};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
