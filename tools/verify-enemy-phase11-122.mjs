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
const results=[],blocks=[],summary=[],normalScripted=[];
const actionArg=process.argv.slice(4).find(a=>!a.startsWith('--'));
const onlyAction=actionArg===undefined?undefined:Number(actionArg);
if(onlyAction!==undefined)assert(Number.isSafeInteger(onlyAction)&&onlyAction>=0);
const currentPhysical=process.argv.includes('--current-physical');
const encounterArg=process.argv.find(a=>a.startsWith('--encounter='));
const onlyEncounter=encounterArg===undefined?undefined:Number(encounterArg.slice(12));
if(onlyEncounter!==undefined)assert(Number.isSafeInteger(onlyEncounter)&&onlyEncounter>0);
const recoveryArg=process.argv.find(a=>a.startsWith('--recovery-attack='));
const recoveryAttack=recoveryArg===undefined?undefined:Number(recoveryArg.slice('--recovery-attack='.length));
if(recoveryAttack!==undefined)assert(currentPhysical&&onlyEncounter!==undefined&&onlyAction===undefined&&Number.isInteger(recoveryAttack)&&recoveryAttack>0&&recoveryAttack<=100);
const recoveryTrace=[];
const multi=process.argv.includes('--multi'),wantedCount=recoveryAttack!==undefined?1:onlyAction===undefined?3:12;
const candidates=[];
for(let i=1;i<bc.encounterCount;i++){
 if(onlyEncounter!==undefined&&i!==onlyEncounter)continue;
 const enc=bc.encounter(i);
 if(!enc.bindings.some(b=>b.definition.rawDwords.slice(1).some(w=>{
   if(!(w>>>16))return false;
   try{const a=bc.action(items.definition(w&65535).fields[4]);return a.animation===11&&(onlyAction===undefined||a.id===onlyAction);}catch{return false;}
 })))continue;
 const seen=new Set();
 const maps=catalog.ids.map(id=>catalog.entry(id)).filter(e=>{
   if(seen.has(e.headerOffset))return false;seen.add(e.headerOffset);
   if(e.entities.records.length>180||!enc.bindings.every(b=>e.entities.records.some(r=>r.field00===b.entityId)))return false;
   try{
     const g=loadGrid(e);
     if(enc.rawHeader[7]+40>g.width||enc.rawHeader[8]+25>g.height)return false;
     for(const p of [...enc.partyPositions,...enc.bindings.map(b=>b.targetOffset)])offsetToTile(g,p);
     return true;
   }catch{return false;}
 });
 if(maps.length)candidates.push({maps,enc});
}
function make(e,enc,cursor){
 const f=seed(e,e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0),0x1000);
 f.s.activeChapter=e.headerByte14;
 const p=multi?readPartyRegisters(sm,[recruitmentCatalog.profile(435).skills,[],[],[],readEmptyHeroSkillSlots(sm)]):structuredClone(partySeed),lead=p.slots[4];
 for(const a of p.slots.filter((a,i)=>i===4||i<p.count))Object.assign(a,{hp:10000,maxHp:10000,base:[recoveryAttack??0,10000,recoveryAttack===undefined?80:10],calculated:[recoveryAttack??0,10000,recoveryAttack===undefined?80:10]});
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
for(const {maps,enc} of candidates){
 let executed=0,ordinary=0,error,tries=0,e=maps[0];
 // A compatible roster/geometry is not necessarily a legal
 // ordinary battle entry. Record actual entry failures.
 for(const entry of maps){
   try{make(entry,enc,5052);e=entry;error=undefined;break;}
   catch(err){error=String(err);}
 }
 for(const cursor of (onlyAction===undefined?[5052,0,400]:[5052,0,400,800,1200])){
   let pair;
   try{pair=make(e,enc,cursor);}catch(e){error=String(e);break;}
   const {b,s}=pair,world=packed(s);
   if(currentPhysical)b.enableNativeFrames();
   for(let n=0;n<(onlyAction===undefined?60:160)&&!b.snapshot.outcome;n++){
     b.advance(10000);const before=b.snapshot;
     if(before.outcome)break;
     if(before.ready.party){
       const live=before.enemies.filter(alive);
       let target=live[0];
       if(recoveryAttack!==undefined){
         const carrier=live.find(a=>a.stocks.slice(5).some(s=>s.count&&bc.action(items.definition(s.itemId).fields[4]).animation===11));
         if(carrier&&carrier.hp>Math.floor(carrier.maxHp/3))target=carrier;
         else if(carrier)target=live.find(a=>a.key!==carrier.key)??carrier;
       }
       const turn=currentPhysical?b.scriptedAttack(target.key):b.attack(target.key);
       if(recoveryAttack!==undefined)recoveryTrace.push({kind:'party-attack',cursor,actor:before.ready.party,target:target.entityId,hpBefore:target.hp,hpAfter:b.snapshot.enemies.find(a=>a.key===target.key).hp,maxHp:target.maxHp,amount:turn.result.amount});
       b.complete();ordinary++;continue;
     }
     if(!before.ready.enemy)break;
     const sw=b.mapActorSweeps.length;
     let q;
     try{q=currentPhysical?b.scriptedEnemy(true,true):b.scriptedEnemy(true);}catch(e){error=String(e);break;}
     tries++;
     if(q.kind==='blocked'){
       const after=b.snapshot,strip=a=>{const {blocked,ready,...rest}=a;return rest;};
       assert.deepEqual(strip(after),strip(before));assert.equal(b.mapActorSweeps.length,sw);
       blocks.push({scene:e.id,encounter:enc.id,actor:before.ready.enemy,decision:q.blocked.decision,reason:q.blocked.reason,cursor});
       error=q.blocked.reason;break;
     }
     const a=q.action,after=b.snapshot;
     if(currentPhysical&&a.phase15&&!a.stockUse){
       const actor=before.enemies.find(x=>x.key===a.source),now=after.enemies.find(x=>x.key===a.source);
       assert(actor&&now);
       const decision=planEnemyAction({hp:actor.hp,maxHp:actor.maxHp,nativeHpReset:actor.nativeHpReset,
         behaviorWord:actor.evadeWord,normalAction:actor.actionId,stocks:actor.stocks},
         new OriginalRandom(randomStream,before.rngCursor));
       assert.equal(decision.kind,'normal');assert.deepEqual(a.decision,decision);
       assert.deepEqual(now.stocks,actor.stocks);
       assert.equal(after.actions,before.actions+1);
       assert.equal(after.rngCursor,a.phase15.state.numeric.rngCursor);
       assert(a.phase15.state.numeric.hits.every(h=>h.source===actor.sceneEntityIndex));
       assert.equal(b.mapActorSweeps.length-sw,a.phase15.state.frameUpdates??0);
       assert.deepEqual(packed(s),world);
       normalScripted.push({scene:e.id,encounter:enc.id,actor:actor.entityId,action:decision.actionId,
         phase:a.phase15.phase,hits:a.phase15.state.numeric.hits.length,frames:a.phase15.frames.length,
         callbacks:a.phase15.callbacks,stockUnchanged:true,decisionCheck:true,cursor});
       ordinary++;
     }else if(a.phase15?.phase===11&&(!currentPhysical||a.stockUse)){
       const actor=before.enemies.find(a0=>a0.key===a.source),now=after.enemies.find(a0=>a0.key===a.source);
       assert.equal(after.actions,before.actions+1);assert.equal(after.rngCursor,a.phase15.state.numeric.rngCursor);
       assert(a.stockUse);assert.equal(a.stockUse.before-a.stockUse.after,1);
       const decision=planEnemyAction({hp:actor.hp,maxHp:actor.maxHp,behaviorWord:actor.evadeWord,normalAction:actor.actionId,stocks:actor.stocks},
         new OriginalRandom(randomStream,before.rngCursor));
       assert.equal(decision.kind,'stock');assert.deepEqual(a.decision,decision);
       if(recoveryAttack!==undefined){
         assert.equal(decision.group,'recovery');
         assert(actor.hp<=Math.floor(actor.maxHp/3));
         recoveryTrace.push({kind:'recovery',cursor,actor:actor.entityId,hpBefore:actor.hp,maxHp:actor.maxHp,hpAfter:now.hp,decision,stockBefore:actor.stocks[decision.index],stockAfter:now.stocks[decision.index],target:a.target});
       }
       assert.deepEqual(now.stocks,consumeEnemyStock(actor.stocks,decision));
       const selectedDefinition=bc.action(a.stockUse.actionId);
       if(selectedDefinition.flags&0x10000000){
         const group=decision.group==='recovery'&&(selectedDefinition.flags&0x02000000)?'FALL':'ABCD';
         assert.equal(a.target,group);assert.equal(a.targetDraw,undefined);
       }else{
         assert.notEqual(a.target,'ABCD');assert.notEqual(a.target,'FALL');
         assert.deepEqual(a.targetDraw,new OriginalRandom(randomStream,decision.nextCursor).draw(5));
       }
       const bank=a.phase15.state.liveSlots,baseCount=e.entities.records.length;
       assert.equal(bank.length,baseCount+20);
       const temp=a.phase15.temporary;
       assert(temp.released);assert(temp.hitMarkers>0);
       assert.equal(bank.find(s=>s.slot===temp.slot).type,3);
       assert(!after.statusEffects.some(e=>e.poolSlot===temp.poolSlot));
       assert.deepEqual(bank.slice(baseCount).map(s=>s.effectPoolSlot),Array.from({length:20},(_,i)=>i));
       assert(bank.slice(baseCount).every(s=>s.id===undefined));
       assert.equal(now.slot,actor.slot);assert.equal(now.sceneEntityIndex,actor.sceneEntityIndex);
       assert.equal(b.mapActorSweeps.length-sw,a.phase15.state.frameUpdates??0);
       assert(a.phase15.state.numeric.hits.every(h=>h.source===actor.sceneEntityIndex));
       for(const h of a.phase15.state.numeric.hits){
         const t=h.target<5?after.party.find(x=>x.slot===h.target):after.enemies.find(x=>x.sceneEntityIndex===h.target);
         assert(t);assert.equal(t.shownHp,h.result.target.shownHp);
       }
       if(a.phase15.state.typeEdits?.length){
         for(const edit of a.phase15.state.typeEdits)assert.equal(bank[edit.slot].id,edit.id);
       }
       assert.deepEqual(packed(s),world);
       results.push({scene:e.id,encounter:enc.id,actor:actor.entityId,action:a.stockUse.actionId,item:a.stockUse.itemId,
         target:a.target,hits:a.phase15.state.numeric.hits.length,frames:a.phase15.frames.length,callbacks:a.phase15.callbacks,
         randomBefore:before.rngCursor,randomAfter:after.rngCursor,cursor,slotCount:bank.length,
         temporary:a.phase15.temporary,hitSlots:a.phase15.state.numeric.hits.map(h=>h.target),typeEdits:a.phase15.state.typeEdits??[],decisionCheck:true});
       executed++;
     }else ordinary++;
     b.complete();
     if(executed>=wantedCount&&(onlyAction===undefined||results.some(r=>r.encounter===enc.id&&r.action===onlyAction)))break;
   }
   if(executed>=wantedCount&&(onlyAction===undefined||results.some(r=>r.encounter===enc.id&&r.action===onlyAction)))break;
 }
 summary.push({scene:e.id,encounter:enc.id,executed,ordinary,tries,error});
 console.log(JSON.stringify(summary.at(-1)));
}
const totals={encounters:candidates.length,executed:results.length,encountersExecuted:summary.filter(x=>x.executed).length,
 actions:[...new Set(results.map(x=>x.action))].sort((a,b)=>a-b),blocked:blocks.length,frames:results.reduce((n,r)=>n+r.frames,0),
 hits:results.reduce((n,r)=>n+r.hits,0),callbacks:results.reduce((n,r)=>n+r.callbacks,0)};
fs.writeFileSync(process.argv[3],JSON.stringify({scope:(currentPhysical?'Actual ORC encounter with continuous native frame/action owner; original stock and normal decisions independently checked. Diagnostic seeded party, not natural battle or DOS differential.':'Actual ORC encounter and stock decision, original map bindings and GF resources; explicitly seeded battle request, high-defense/low-attack lead. Bounded serial phase11 stock path; phase15 can also execute in the same formal session. Not natural campaign or DOS differential.'),totals,results,blocks,summary,...(currentPhysical?{currentPhysical:true,stockPhase:11,normalScripted}:{}),...(recoveryAttack!==undefined?{recoveryAttack,recoveryTrace}:{} )},null,2)+'\n');
console.log(JSON.stringify(totals));assert(results.length>0);if(onlyAction!==undefined)assert(results.some(r=>r.action===onlyAction),'Selected original action did not occur');
