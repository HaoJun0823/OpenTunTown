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
const rt=new MapwWorldRuntime(vm,{loadGrid,loadPalette:e=>Array.from(loadMap(e).tiles.palette6),animations,validateFrame,randomStream,recruitment:(id,override)=>recruitmentCatalog.profile(id,override)});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};



import {ChnaWorldSession,CHNA_SHARED_OPS} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,chnaLoads:s.chnaLoads,chnaLeadHidden:s.chnaLeadHidden,packedSweeps:s.packedSweeps,chnaControls:s.chnaControls,elapsedSubtick:s.elapsedSubtick,worldSubtick:s.worldSubtick,chnaPalette:s.chnaPalette,chnaParty:s.chnaParty,chnaAudio:s.chnaAudio,chnaPresentation:s.chnaPresentation,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}

import {readWorldRecoveryClock} from '../.lsk-check/src/core/time/WorldRecoveryClock.js';
import {readDosState} from '../.lsk-check/src/core/save/DosSave.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
const saved=readDosState(sm),nativeClock=readWorldRecoveryClock(sm);
const originalSkills=Array.from({length:5},(_,i)=>i===4?readEmptyHeroSkillSlots(sm):i===0?recruitmentCatalog.profile(saved.followers[0].entityId).skills:[]);
const resident=readPartyRegisters(sm,originalSkills);
assert.equal(resident.count,saved.followers.length);
for(let i=0;i<resident.count;i++){
 const f=resident.followers[i],g=saved.followers[i];
 assert.deepEqual([f.id,f.animation,f.behavior,f.conversation,f.contactWord,f.delayWord],[g.entityId,g.animation,g.field12,g.conversation,g.field18,g.field11]);
}
function bound(scene,chapter,reference){
 const e=catalog.entry(scene),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
 assert(slot>=5);
 const f=seed(e,slot,reference),request=f.s.pendingScript;delete f.s.pendingScript;
 const q=rt.activateParty(f.s,resident,f.player);assert.equal(q.kind,'advanced',q.reason);
 q.state.pendingScript=request;q.state.activeChapter=chapter;
 const state=rt.seedChna(q.state,undefined,f.camera,0,{controls:{control:nativeClock.control},worldSubtick:nativeClock.subtick,elapsedSubtick:nativeClock.elapsedSubtick,packedSweeps:true});
 state.globals.worldTime={hour:nativeClock.hour,minute:nativeClock.minute};
 state.globals.elapsedTime={hours:nativeClock.elapsedHours,minutes:nativeClock.elapsedMinutes};
 return {state,slot};
}
function step(state,slot,op,args){
 const before=packed(state),q=rt.chnaCommand(state,slot,op,args);
 assert.equal(q.kind,'advanced',q.reason);assert.deepEqual(packed(state),before);return q;
}
function original(ch,offset,op){const i=inspectScript(chapters.get(ch),offset,1)[0];assert.equal(i.opcode,op);return i.operands;}
const {state:start,slot}=bound(56,5,53853);
const clockProbes=[];
let s=start;
for(const pc of [53853,53863]){
 const q=step(s,slot,0x60,original(5,pc,0x60)),e=q.events.find(e=>e.kind==='clock');
 assert.equal(e.source,'chna-60');assert.equal(e.after.subtick,e.before.subtick+2);assert.equal(e.after.elapsedSubtick,e.before.elapsedSubtick+2);
 assert.equal(e.after.hour,19);assert.equal(e.after.minute,27);assert.deepEqual(q.state.chnaParty.slots,s.chnaParty.slots);
 clockProbes.push({chapter:5,pc,...e});s=q.state;
}
const draw=rt.chnaFrame(s,false);assert.equal(draw.kind,'advanced');
assert.equal(draw.state.worldSubtick,s.worldSubtick);
const update=rt.chnaFrame(draw.state,true);
if(update.kind==='advanced')assert.equal(update.state.worldSubtick,s.worldSubtick);
const main=rt.mainFrameClock(s);assert.equal(main.kind,'blocked');
const ready=rt.seedChna(s,undefined,undefined);delete ready.pendingScript;
const frame=rt.mainFrameClock(ready);assert.equal(frame.kind,'advanced',frame.reason);assert.equal(frame.state.worldSubtick,8);
const recovery=[];
for(const [hour,minute,subtick,control] of [[12,9,17,4],[19,9,16,0],[22,8,12,0],[20,59,16,4],[5,57,12,0]]){
 const t=rt.seedChna(start,undefined,undefined,0,{controls:{control},worldSubtick:subtick,elapsedSubtick:17});
 t.globals.worldTime={hour,minute};t.globals.elapsedTime={hours:1,minutes:59};
 for(const p of t.chnaParty.slots){p.hp=Math.min(p.maxHp,1);p.mp=Math.min(p.maxMp,1);}
 const q=step(t,slot,0x60,[]),e=q.events[0],after=q.state.chnaParty.slots;
 assert.equal(e.kind,'clock');const amount=(t.chnaParty.slots[4].level+1)>>>1;
 if(hour===12){assert.equal(e.pulse.kind,'day-recovery');assert.deepEqual(after.map(p=>[p.hp,p.mp]),t.chnaParty.slots.map(p=>[Math.min(p.maxHp,p.hp+amount),Math.min(p.maxMp,p.mp+amount)]));}
 if(hour===19){assert.equal(e.pulse.kind,'evening-drain');let drain=amount;assert.deepEqual(after.map(p=>[p.hp,p.mp]),t.chnaParty.slots.map(p=>{drain=Math.max(1,drain>>>1);return [Math.max(0,p.hp-drain),p.mp];}));}
 if(hour===22){assert.equal(e.pulse.kind,'night-idle');assert.deepEqual(after,t.chnaParty.slots);}
 if(hour===20){assert.equal(e.after.hour,21);assert.equal(e.after.control&4,0);}
 if(hour===5){assert.equal(e.after.hour,6);assert.equal(e.after.control&4,4);}
 recovery.push({...e,partyBefore:t.chnaParty.slots.map(p=>[p.id,p.hp,p.mp]),partyAfter:after.map(p=>[p.id,p.hp,p.mp])});
}
const temporary=[];
for(const x of [{scene:4,chapter:14,begin:49305,walk:49329,place:49353,end:49355},{scene:10,chapter:11,begin:8656,walk:8668,place:8682,end:8684}]){
 const {state,slot}=bound(x.scene,x.chapter,x.begin),origin=state.leader.offset,before=packed(state);
 const begin=step(state,slot,0x38,original(x.chapter,x.begin,0x38));
 let draft=begin.state;const follower=()=>draft.world.entry(x.scene).entities.records[0].field00;
 assert.equal(follower(),435);assert.equal(draft.world.entry(x.scene).entities.records[4].field00,1);
 let moves=0,calls=0;
 const target=original(x.chapter,x.begin,0x38),address=target[0]+65536*target[1];
 while(draft.world.entry(x.scene).entities.prefixValues[4]!==address&&calls<500){
  const q=step(draft,slot,0x39,original(x.chapter,x.walk,0x39));draft=q.state;calls++;moves+=q.events.filter(e=>e.kind==='move').length;
 }
 const placed=step(draft,slot,0x3b,original(x.chapter,x.place,0x3b));draft=placed.state;
 const end=step(draft,slot,0x3a,original(x.chapter,x.end,0x3a));draft=end.state;
 assert.equal(draft.leader.offset,address);assert.equal(follower(),435);assert.equal(draft.chnaParty.count,1);assert.equal(draft.chnaTemporaryLead,undefined);
 assert.equal(draft.world.entry(x.scene).entities.records[4].field00,0);
 assert.deepEqual(packed(state),before);
 temporary.push({...x,origin,address,calls,moves,finalLeader:draft.leader.offset,followers:draft.chnaParty.followers.map(f=>f.id),fallback:begin.events.filter(e=>e.kind==='place').map(e=>e.reason)});
}
const result={scope:'Original SM0 resident clock/party, fresh room-entry activation, exact CHNA60 and 38/39/3B/3A operands; explicit isolated state, not natural campaign or DOS differential',resident:{sourceScene:saved.sceneId,count:resident.count,followers:resident.followers,clock:nativeClock},clockProbes,recovery,frames:{draw:draw.kind,update:update.kind,updateReason:update.reason,mainFrame:frame.events[0]},temporary};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({resident:result.resident,clockProbes,frames:result.frames,temporary,recovery:recovery.map(r=>[r.before.hour,r.after.hour,r.pulse?.kind])},null,2));
