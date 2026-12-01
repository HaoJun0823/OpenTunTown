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



import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
import {decodeOriginalMenuSprites} from '../.lsk-check/src/core/graphics/OriginalMenuSprites.js';
import {readOriginalLeData} from '../.lsk-check/src/core/resource/OriginalLeData.js';
const exe=read('TunTown.EXE'),tint=readOriginalLeData(exe,0x55bb8,15),tv=new DataView(tint.buffer,tint.byteOffset,tint.byteLength),
 offsets=readOriginalLeData(exe,0x5211f,30),dv=new DataView(offsets.buffer,offsets.byteOffset,offsets.byteLength);
const res={loadMap,frame:(spriteId,frameIndex)=>validateFrame({spriteId,frameIndex}),
 menuSprites:decodeOriginalMenuSprites(read('WSK/MENU.WSK')),
 initialBattleTint:[tint[0],tint[1],tint[2],tv.getUint32(3,true),tv.getUint32(7,true),tv.getUint32(11,true)],
 hitNumberOffsets:Array.from({length:15},(_,i)=>dv.getInt16(i*2,true))};
import {readOriginalRowDisplacement} from '../.lsk-check/src/core/graphics/OriginalRowDisplacement.js';
const wave=readOriginalRowDisplacement(exe);res.rowDisplacement=wave;
resources.rowRaster={wave,frameInfo:validateFrame};


import {NO_ORIGINAL_TURN} from '../.lsk-check/src/core/battle/OriginalTurnSelection.js';
const originalParty=readPartyRegisters(sm,[recruitmentCatalog.profile(435).skills,[],[],[],readEmptyHeroSkillSlots(sm)]);
assert.equal(originalParty.count,1);
function duo(reference,cursor,fragile=false){
 const p=structuredClone(originalParty);
 for(const i of [0,4]){
   const a=p.slots[i];a.hp=fragile&&i===0?1:10000;a.maxHp=a.hp;
   a.base=[20,fragile&&i===0?0:100,400];
   const calc=calculateEquipment(items,a.base,a.equipment.slice(0,4));
   a.calculated=calc.stats;a.actionId=calc.actionId;a.effectMask=calc.effectMask;
 }
 const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00);
 const f=seed(e,slot,reference),request=f.s.pendingScript;delete f.s.pendingScript;
 const a=rt.activateParty(f.s,p,f.player);assert.equal(a.kind,'advanced',a.reason);
 a.state.pendingScript=request;a.state.activeChapter=2;a.state.randomCursor=cursor;f.s=a.state;
 const m=session(f,p),event=advanceScript(m,m.run());assert.equal(event.kind,'battle',event.reason);
 const b=m.beginBattle(resources);b.enableNativeFrames(true);return {b,event};
}
const offset=a=>4*(a.side==='party'?a.slot:a.sceneEntityIndex);
function validate(b){
 const v=b.snapshot,s=v.selection;assert(s);
 for(const side of ['party','enemy']){
   const rows=side==='party'?v.party:v.enemies;
   if(v.ready[side])assert.equal(s[side],offset(rows.find(a=>a.key===v.ready[side])));
   if(s[side]!==255){
     const a=rows.find(a=>offset(a)===s[side]);assert(a&&alive(a));
   }
 }
 assert.equal(s.cursor%4,0);assert(s.cursor>=0&&s.cursor<20);
 return v;
}
function execute(b,intent){
 const before=validate(b),bank=b.nativeFrameSnapshot;
 b.beginNativeAction(intent);let n=0,turn;
 for(let i=0;i<4098;i++){
   const q=b.stepNativeAction();
   if(q.kind==='finished'){turn=q.turn;break;}
   n++;assert.deepEqual(b.snapshot,before);assert.deepEqual(b.nativeFrameSnapshot,bank);
 }
 assert.equal(turn?.kind,'action',turn?.blocked?.reason);
 const action=turn.action;b.complete();
 const after=validate(b);
 assert.equal(after.ticks,before.ticks);
 assert.equal(b.nativeFrameSnapshot.mainClock,bank.mainClock);
 if(intent.kind==='enemy'&&before.selection.party!==255){
   const p=after.party.find(a=>offset(a)===before.selection.party);
   if(alive(p)&&!after.outcome)assert.equal(after.selection.party,before.selection.party);
   if(!alive(p)&&!after.outcome)assert.equal(after.selection.cursor,(before.selection.party+4)%20);
 }
 return {action,n,before,after};
}
const results=[];
for(const reference of [0x384a,0x5225])for(const cursor of [5052,5056,5060,5064]){
 const {b,event}=duo(reference,cursor);
 let scans=0,actions=0,concurrentReady=0,cycles=0,heldScans=0,heldEnemy=0,continuations=0;
 // Deliberately wait for simultaneous readiness rather than
 // injecting an actor gauge or bypassing the game owner.
 for(let i=0;i<300;i++){
   const v=validate(b);if(v.outcome)break;
   const full=v.party.filter(a=>alive(a)&&a.gauge>=999&&!a.delayUpdates);
   if(v.ready.party&&full.length>=2&&cycles===0){
     const initial=v.selection,bank=b.nativeFrameSnapshot,sw=b.mapActorSweeps;
     const second=b.cyclePartySelection();assert.notEqual(second,v.ready.party);
     const changed=b.snapshot;
     assert.equal(changed.selection.cursor,initial.cursor);assert.equal(changed.selection.enemy,initial.enemy);
     assert.deepEqual(changed.party,v.party);assert.deepEqual(changed.enemies,v.enemies);
     assert.deepEqual(changed.counters,v.counters);assert.equal(changed.rngCursor,v.rngCursor);
     assert.deepEqual(b.nativeFrameSnapshot,bank);assert.deepEqual(b.mapActorSweeps,sw);
     assert.equal(b.cyclePartySelection(),v.ready.party);assert.deepEqual(b.snapshot,v);
     cycles+=2;
   }
   if(v.ready.enemy){
     if(v.ready.party){
       concurrentReady++;assert.throws(()=>b.beginNativeAction({kind:'enemy'}),/requires a ready actor/);
       assert.deepEqual(b.snapshot,v);
     }
     const q=execute(b,{kind:'enemy',whilePartySelecting:true});actions++;continuations+=q.n;
     if(v.ready.party)heldEnemy++;
   }else{
     const old=b.nativeFrameSnapshot,oldTicks=v.ticks;
     if(v.ready.party){assert.equal(b.advance(1),0);assert.deepEqual(b.snapshot,v);}
     assert.equal(b.advanceWhileSelecting(1),1);scans++;
     const next=validate(b);
     assert.equal(next.ticks,oldTicks+1);assert.equal(b.nativeFrameSnapshot.mainClock,(old.mainClock+1)%50);
     if(v.ready.party){
       heldScans++;
       const selected=next.party.find(a=>offset(a)===v.selection.party);
       if(alive(selected)&&!next.outcome)assert.equal(next.selection.party,v.selection.party);
     }
   }
   if(cycles&&heldEnemy>=2&&heldScans>=10)break;
 }
 assert(cycles&&heldEnemy>=2&&heldScans>=10,'Need real simultaneous readiness and waiting');
 // The selected party still owns its turn. Execute from the
 // alternate member selected by the native forward-cycle service.
 let v=validate(b);
 assert(v.ready.party);const first=v.ready.party;
 const alternate=b.cyclePartySelection();
 assert.notEqual(alternate,first);cycles++;
 v=validate(b);
 const target=v.enemies.find(alive).key;
 const q=execute(b,{kind:'attack',target});
 assert.equal(q.action.source,alternate);
 assert.equal(q.after.selection.cursor,(v.selection.party+4)%20);
 assert.equal(q.after.party.find(a=>a.key===alternate).gauge,0);
 results.push({encounter:event.encounterId,reference,cursor,scans,heldScans,heldEnemy,concurrentReady,actions,cycles,continuations,partySource:alternate});
 console.log(JSON.stringify(results.at(-1)));
}
assert(results.length===8);
const defeated=[];
for(const cursor of [5052,5056,5060,5064,5068,5072,5076,5080]){
 const {b}=duo(0x5225,cursor,true);
 let selectedLethal=false,scans=0,actions=0;
 for(let i=0;i<400;i++){
   let v=validate(b);
   if(v.outcome||!v.party.some(a=>alive(a)&&a.maxHp===1))break;
   if(v.ready.party&&b.canCyclePartySelection&&v.party.find(a=>a.key===v.ready.party).maxHp!==1){b.cyclePartySelection();v=validate(b);}
   if(v.ready.enemy){
     const q=execute(b,{kind:'enemy',whilePartySelecting:true});actions++;
     const p=q.before.party.find(a=>offset(a)===q.before.selection.party);
     if(p&&p.maxHp===1&&!alive(q.after.party.find(a=>a.key===p.key))){
       assert.equal(q.after.selection.cursor,(q.before.selection.party+4)%20);
       assert.notEqual(q.after.selection.party,q.before.selection.party);
       selectedLethal=true;
       break;
     }
   }else{if(!b.advanceWhileSelecting(1))break;scans++;}
 }
 defeated.push({cursor,selectedLethal,scans,actions});
}
assert(defeated.some(x=>x.selectedLethal),'Need actual selected-party lethal release witness');
console.log('Selected lethal',JSON.stringify(defeated));
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Real original two-member party and encounters 1/2, explicit high-stat diagnostic seed; persistent selection while independent main scans and enemy action continuations execute; serialized actions, not simultaneous action body execution or DOS differential.',results,defeated},null,2)+'\n');
