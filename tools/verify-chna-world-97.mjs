import {classifyTrigger} from '../.lsk-check/src/core/scene/SceneTriggers.js';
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
import {readOriginalLookupScratch} from '../.lsk-check/src/core/scene/OriginalLookupScratch.js';
import {readOriginalInputRegisters} from '../.lsk-check/src/core/scene/OriginalInputRegisters.js';
const nativeInput=process.argv.includes('--native-input')?readOriginalInputRegisters(read('TunTown.EXE')):undefined;
const nativeScratch=process.argv.includes('--native-scratch')?readOriginalLookupScratch(read('TunTown.EXE')):undefined;
const sm=read('SAVE/SM0.SAV'),recruitmentCatalog=new RecruitmentCatalog(sm,new GrowthCatalog(read('ORC.EXE')),new ItemCatalog(read('MAPZ.EXE')));
const partySeed=readPartyRegisters(sm,[[],[],[],[],readEmptyHeroSkillSlots(sm)]);
partySeed.count=0;partySeed.followers=[];
const presentationSeed={defaultFrameDelay:new DataView(sm.buffer,sm.byteOffset,sm.byteLength).getUint32(4,true),frameDelay:new DataView(sm.buffer,sm.byteOffset,sm.byteLength).getUint32(4,true),fadeStep:4,cursorGuard:false,cursorEnabled:true,hudSuppressed:false,paletteCurrent:[128,128,128]};
import {WaveArchive} from '../.lsk-check/src/core/resource/WaveArchive.js';
const waves=new WaveArchive(read('WAV/WAV.LSK'));
let rt=new MapwWorldRuntime(vm,{loadGrid,sampleInfo:id=>waves.sample(id).info,loadPalette:e=>Array.from(loadMap(e).tiles.palette6),animations,validateFrame,randomStream,recruitment:(id,override)=>recruitmentCatalog.profile(id,override)});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};



import {ChnaWorldSession,CHNA_SHARED_OPS} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,pathPool:s.pathPool,lookupScratch:s.lookupScratch,chnaInput:s.chnaInput,savedInteractionDirection:s.savedInteractionDirection,detachedPathSlots:s.detachedPathSlots,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,chnaLoads:s.chnaLoads,chnaLeadHidden:s.chnaLeadHidden,packedSweeps:s.packedSweeps,chnaControls:s.chnaControls,elapsedSubtick:s.elapsedSubtick,worldSubtick:s.worldSubtick,chnaPalette:s.chnaPalette,chnaParty:s.chnaParty,chnaAudio:s.chnaAudio,chnaPresentation:s.chnaPresentation,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight}, {viewportX:camera.x*8,randomCursor:5052,...(nativeScratch?{lookupScratch:nativeScratch}:{}),...(nativeInput?{chnaInput:nativeInput}:{})});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}
const fullServices=process.argv.includes('--full-services');
const currentOwner=process.argv.includes('--current-owner');
if(currentOwner&&!fullServices)throw Error('Current owner requires full services');
const eventBudgetArg=process.argv.find(a=>a.startsWith('--event-budget='));
const focusArg=process.argv.find(a=>a.startsWith('--cases='));
const sampleKeys=focusArg?new Set(focusArg.slice(8).split(',').filter(Boolean)):undefined;
const regionCases=process.argv.includes('--region-cases');
if(regionCases&&!sampleKeys)throw Error('Region diagnostic requires explicit focused cases');
const eventBudget=eventBudgetArg?Number(eventBudgetArg.slice(15)):fullServices?3000:128;
assert(Number.isSafeInteger(eventBudget)&&eventBudget>=128&&eventBudget<=20000);
const choicePolicy=process.argv.includes('--last-choice')?'last':'first';
if(choicePolicy!=='first'&&!sampleKeys)throw Error('Alternate choices require focused cases');
const partyArg=process.argv.find(a=>a.startsWith('--party-witness='));
if(partyArg&&!sampleKeys)throw Error('Party witness requires focused cases');
// Explicit diagnostic context only: a source map, source slot and
// decoded original 43 instruction. Never supply fabricated actor records.
let diagnosticParty;const witnesses=[];
if(partyArg){
 const entries=partyArg.slice(16).split(',');
 assert(entries.length>0&&entries.length<=4);
 for(const entry of entries){
  assert(/^\d+\/\d+\/\d+\/\d+$/.test(entry),'Invalid recruit witness');
  const [scene,slot,chapter,offset]=entry.split('/').map(Number);
  assert([scene,slot,chapter,offset].every(Number.isSafeInteger));
  const source=catalog.entry(scene),i=inspectScript(chapters.get(chapter),offset,1)[0];
  assert(i.kind==='command'&&i.opcode===0x43);
  assert.equal(source.entities.records[slot].field00,i.operands[0]);
  const f=seed(source,slot,offset),pending=f.s.pendingScript;
  delete f.s.pendingScript;
  const loaded=rt.activateParty(f.s,diagnosticParty??partySeed,f.player);
  assert.equal(loaded.kind,'advanced',loaded.reason);
  loaded.state.pendingScript=pending;
  const bound=rt.seedChna(loaded.state,f.player,f.camera,0,{controls:{control:4}});
  const q=rt.chnaCommand(bound,slot,0x43,i.operands);
  assert.equal(q.kind,'advanced',q.reason);
  diagnosticParty=q.state.chnaParty;
  assert.equal(diagnosticParty.count,witnesses.length+1);
  assert.equal(diagnosticParty.slots.at(diagnosticParty.count-1).id,i.operands[0]);
  witnesses.push({scene,slot,chapter,offset,operands:i.operands,follower:diagnosticParty.followers.at(-1)});
 }
}

const settleBattles=process.argv.includes('--settle-battles');
if(settleBattles&&(!fullServices||!sampleKeys))throw Error('Battle continuation requires focused full-service cases');
let battleResources,fullSeed={};
if(fullServices){
 const {OriginalGameResources}=await import('../.lsk-check/src/core/scene/OriginalGame.js');
 const {selectOriginalInstall}=await import('../.lsk-check/src/core/resource/OriginalInstall.js');
 const {composeOriginalFieldFrame}=await import('../.lsk-check/src/core/scene/OriginalGameFrame.js');
 const root=process.argv[2],walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
 const selected=selectOriginalInstall(walk(root).map(p=>({path:path.relative(root,p),value:p})),{allMovies:true,excludeSaves:true});
 const resources=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
 if(currentOwner)rt=resources.runtime;
 battleResources=resources.battleResources;
 fullSeed={loadMovie:id=>resources.loadMovie(id),loadPcx:id=>resources.loadPcx(id),loadDemoImages:()=>resources.loadDemoImages(),
  loadMapImages:id=>resources.loadMapImages(id),resetDisplayResources:()=>resources.resetDisplayResources(),
  screenTextStyle:resources.initialScreenTextStyle,mediaState:resources.newGameMedia(),cdProbe:()=>({kind:'no-drive'}),
  captureFieldIndices:state=>composeOriginalFieldFrame(resources,state).indexed,instructionLimit:20000};
}
const rows=[],headers=new Set(),opCounts={},eventCounts={},committedOps={};
const inc=(o,k)=>o[k]=(o[k]??0)+1;
function execute(session,shared){
 let ev=session.run(),events=0,frames=0,updates=0,draws=0,movies=0,images=0,reason;const choices={},eventKinds={},battles=[];
 const budget=shared?eventBudget:128,interactive=shared&&fullServices?['dialogue','choice','wait','movie','map-image']:['dialogue','choice','wait'];
 try{
  while(events<budget){
    if(ev.kind==='battle'&&shared&&settleBattles){
      if(battles.length>=4)break;
      const row={encounter:ev.encounterId};
      battles.push(row);
      if(ev.interlude?.counter>1){row.reason='Timed encounter requires explicit callback owner';break;}
      try{
       const b=session.beginBattle(battleResources);b.enableNativeFrames();
       row.party=b.snapshot.party.filter(a=>a.active).map(a=>({id:a.entityId,hp:a.hp}));
       for(let n=0;n<250&&!b.snapshot.outcome&&!b.snapshot.blocked;n++){
        b.advance(10000);
        const q=b.snapshot;if(q.outcome||q.blocked)break;
        if(b.battlePresentationEvent||b.battleCallbackPending){row.reason='Host-owned battle presentation';break;}
        if(q.ready.party){
          const target=q.enemies.filter(a=>a.active&&a.hp>0&&a.entityType!==3&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];
          if(!target){row.reason='No attackable enemy';break;}
          b.scriptedAttack(target.key);
        }else if(q.ready.enemy){
          const turn=b.scriptedEnemy(true,true);
          if(turn.kind!=='action'){row.reason=turn.blocked?.reason??turn.kind;break;}
        }else{row.reason='No ready actor';break;}
        b.complete();
       }
       const q=b.snapshot;
       Object.assign(row,{actions:q.actions,ticks:q.ticks,outcome:q.outcome,blocked:q.blocked});
       if(!q.outcome||q.blocked||q.pending)break;
       const settlement=b.result();row.reward=settlement.reward;ev=session.resumeBattle();row.resumed=ev.kind;
       continue;
      }catch(error){row.reason=String(error);break;}
    }
    if(!interactive.includes(ev.kind))break;
    events++;inc(eventKinds,ev.kind);
    if(ev.kind==='choice'){
      const targets=ev.options.map(o=>o.target);
      const index=shared&&choicePolicy==='last'?ev.options.length-1:0;
      const k=JSON.stringify({targets,selected:index});inc(choices,k);
      ev=session.choose(index);
    }
    else if(ev.kind==='wait'&&ev.requiresWorldUpdate){
      if(!shared)break;
      const update=ev.frame==='update';ev=session.advanceWorldFrame();frames++;if(update)updates++;else draws++;
    }else if(ev.kind==='movie'){ev=session.advanceMovieFrame();movies++;}
    else if(ev.kind==='map-image'){ev=session.advanceMapImageFrame();images++;}
    else ev=session.advance();
  }
 }catch(e){reason=String(e);}
 const result=reason?'blocked-frame':settleBattles&&shared&&ev.kind==='battle'&&battles.length?'battle-unresolved':ev.kind==='wait'&&ev.requiresWorldUpdate?'frame-request':events===budget&&interactive.includes(ev.kind)?'event-limit':ev.kind;
 const trace=session.trace.map(t=>t.opcode);
 let commit=false,commitReason;
 if(shared&&result==='end'){
  try{const q=session.finish();commit=q.world.kind!=='blocked';if(!commit)commitReason=q.world.reason;
   if(commit){assert.deepEqual(q.world.state.globals.flags,q.script.flags);assert.deepEqual(q.world.state.globals.variables,q.script.variables);}
  }catch(e){commitReason=String(e);}
 }
 const last=trace.at(-1);
 return {result,reason:reason??(ev.kind==='stopped'?ev.reason:undefined),last,choices,eventKinds,battles,trace,traceTail:session.trace.slice(-8),events,frames,updates,draws,movies,images,commit,commitReason,
  ...(ev.kind==='battle'?{encounter:ev.encounterId}:{}),...(shared?{effects:session.events.reduce((o,e)=>(inc(o,e.kind),o),{}),loads:session.events.filter(e=>e.kind==='scene-load'),finalScene:session.worldDraft.entryId,finalLead:session.worldDraft.leader,finalCamera:session.worldDraft.chnaCamera,packedSweeps:session.events.filter(e=>e.kind==='packed-sweep'),finalControls:session.worldDraft.chnaControls,finalParty:session.worldDraft.chnaParty,clockEvents:session.events.filter(e=>e.kind==='clock'),finalAudio:session.worldDraft.chnaAudio,finalPresentation:session.worldDraft.chnaPresentation,partyEvents:session.events.filter(e=>e.kind==='party'),presentationRequests:session.events.filter(e=>e.kind==='presentation-request')}:{})};
}
for(const id of catalog.ids){
 const e=catalog.entry(id);if(headers.has(e.headerOffset))continue;headers.add(e.headerOffset);
 const selections=regionCases?[...new Set(catalog.regionWords(e).map(r=>classifyTrigger(r.word))
   .filter(a=>a.kind==='script'&&a.scriptId<2200).map(a=>a.scriptId))].map(ref=>({slot:0,ref,entity:0})):
   e.entities.records.flatMap((r,slot)=>slot>=5&&r.field00&&(r.field14&0x7fff)&&(r.field14&0x7fff)<2200&&
      ![3,8,9,13,14].includes(r.field08)?[{slot,ref:r.field14&0x7fff,entity:r.field00}]:[]);
 for(const {slot,ref,entity} of selections){
  const ad=resolveScriptId(ref,e.headerByte14),ch=chapters.get(ad.chapter);
  if(!ch||ch.word(ch.entryOffset(ad.value))===0x4040)continue;
  const row={scene:id,header:e.headerOffset,slot,entity,reference:ref,chapter:ad.chapter};
  if(sampleKeys&&!sampleKeys.has(`${id}/${slot}/${ref}`))continue;
  try{
   const f=seed(e,slot,ref),{player,camera,sweepPhase}=f;let s=f.s;
   if(regionCases)s.pendingScript.cause='region';
   if(diagnosticParty){const pending=s.pendingScript;delete s.pendingScript;const q=rt.activateParty(s,diagnosticParty,player);assert.equal(q.kind,'advanced',q.reason);s=q.state;s.pendingScript=pending;}
   const before=packed(s);
   const makeScript=()=>({...createScriptState(1000),audio:{current:[...e.musicIds,...e.musicParameters]}});
   row.baseline=regionCases?{result:'not-applicable',reason:'Legacy NPC-only preview rejects region actor slot0'}:
     execute(new MapwScriptSession(rt,s,chapters,makeScript(),{player,requestWorldUpdates:true}),false);
   assert.deepEqual(packed(s),before);
   row.shared=execute(new ChnaWorldSession(rt,s,chapters,makeScript(),{player,camera,sweepPhase,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,paletteEffects:true,party:diagnosticParty??partySeed,presentation:presentationSeed,...fullSeed}),true);
   assert.deepEqual(packed(s),before);
   row.shared.trace.filter(op=>CHNA_SHARED_OPS.includes(op)||op===0x21||op===0x27||op===0x14||op===0x30||op===0x54||op===0x61||op===0x2a||op===0x2b||op===0x75||op===0x76).forEach(op=>inc(opCounts,op));
   for(const [k,n] of Object.entries(row.shared.effects))eventCounts[k]=(eventCounts[k]??0)+n;
   if(row.shared.commit)row.shared.trace.filter(op=>CHNA_SHARED_OPS.includes(op)||op===0x21||op===0x27||op===0x14||op===0x30||op===0x54||op===0x61||op===0x2a||op===0x2b||op===0x75||op===0x76).forEach(op=>inc(committedOps,op));
  }catch(error){row.error=String(error);}
  rows.push(row);
 }
}
const count=key=>rows.reduce((o,r)=>(inc(o,r[key]?.result??'seed-error'),o),{});
const previous=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-world-96.json',import.meta.url),'utf8'));
const expected=sampleKeys?previous.details.filter(r=>sampleKeys.has(`${r.scene}/${r.slot}/${r.reference}`)):previous.details;
if(regionCases)assert.deepEqual(rows.map(r=>`${r.scene}/${r.slot}/${r.reference}`).sort(),[...sampleKeys].sort());
else assert.deepEqual(rows.map(r=>[r.scene,r.header,r.slot,r.reference]),expected.map(r=>[r.scene,r.header,r.slot,r.reference]));
const result={fullServices,...(currentOwner?{currentOwner:true}:{}),eventBudget,choicePolicy,witnesses,settleBattles,...(regionCases?{regionCases:true}:{}),lookupScratchSeeded:!!nativeScratch,inputRegistersSeeded:!!nativeInput,scope:(regionCases?'Explicit original region request (not natural spatial activation); ':'')+'One representative per original header, visible nonempty actor references, original script and GF/WSK; 10:00 empty flags, 1000 money, explicit choice policy, explicit test lead ID1/GF23 at original spawn, camera, RNG5052, phase0; new shared session packed callback enabled, explicit control byte4 and absolute and elapsed subtick0, original map palette and validated WAV archive; explicit empty or original recruit-witness follower seed using original SM0 numeric slots, original hero skill seed, fade step4 test seed; no natural campaign activation or full DOS rendering; optional bounded ordinary-battle settlement only with explicit switch.',
 headers:headers.size,rows:rows.length,baseline:count('baseline'),previousShared:previous.shared,previousCommitted:previous.committed,shared:count('shared'),
 committed:rows.filter(r=>r.shared?.commit).length,sharedOpTraces:opCounts,committedOpTraces:committedOps,eventCounts,
 improved:rows.filter(r=>r.shared?.result==='end'&&r.baseline?.result!=='end').length,
 frameAcks:rows.reduce((n,r)=>n+(r.shared?.frames??0),0),
 updateAcks:rows.reduce((n,r)=>n+(r.shared?.updates??0),0),drawAcks:rows.reduce((n,r)=>n+(r.shared?.draws??0),0),
 stopReasons:rows.reduce((o,r)=>{const q=r.shared;if(q&&q.result!=='end'&&q.result!=='battle')inc(o,q.reason??q.result);return o;},{}),details:rows};
assert.equal(rows.length,sampleKeys?sampleKeys.size:415);assert(!rows.some(r=>r.error));
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({...result,details:undefined,stopReasons:Object.entries(result.stopReasons).sort((a,b)=>b[1]-a[1]).slice(0,15)},null,2));
