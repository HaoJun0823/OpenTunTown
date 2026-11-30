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

function execute(b,intent,stream){
 const before=b.snapshot,bank=b.nativeFrameSnapshot,sweeps=b.mapActorSweeps,paths=b.nativePathPoolSnapshot,
   overlays=b.mapActorOverlays(),globals=b.mapActorGlobals();
 const views=[],boundaries=[];let turn;
 if(stream){
   b.beginNativeAction(intent);
   assert(b.actionRunning);assert.deepEqual(b.snapshot,before);
   assert.throws(()=>b.advance(1),/continuation/);
   assert.throws(()=>b.complete(),/continuation/);
   assert.throws(()=>b.beginNativeAction(intent),/continuation/);
   assert.throws(()=>b.scriptedAttack('E0'),/continuation/);
   assert.deepEqual(b.drainBattleVisuals(),[]);
   for(let k=0;k<4098;k++){
     const progress=b.stepNativeAction();
     views.push(...progress.views);
     if(progress.kind==='finished'){turn=progress.turn;break;}
     assert(b.actionRunning);
     boundaries.push(progress.boundary);
     assert.equal(progress.boundary.callback,k+1);
     assert.deepEqual(b.snapshot,before);
     assert.deepEqual(b.nativeFrameSnapshot,bank);
     assert.deepEqual(b.mapActorSweeps,sweeps);
     assert.deepEqual(b.nativePathPoolSnapshot,paths);
     assert.deepEqual(b.mapActorOverlays(),overlays);
     assert.deepEqual(b.mapActorGlobals(),globals);
     assert(progress.views.length<=1);
   }
   assert(turn);assert(!b.actionRunning);
   assert.deepEqual(b.drainBattleVisuals(),[]);
   assert.throws(()=>b.stepNativeAction(),/No original/);
 }else{
   turn=intent.kind==='enemy'?b.scriptedEnemy(true,true):
     {kind:'action',action:intent.kind==='attack'?b.scriptedAttack(intent.target):b.scriptedStock(intent.id,intent.target,intent.skill,true)};
   views.push(...b.drainBattleVisuals());
 }
 assert.equal(turn.kind,'action',turn.blocked?.reason);
 const action=turn.action;
 if(action.phase15){
   assert.deepEqual(views.flatMap(v=>v.sounds),action.phase15.sounds);
   if(stream){
     assert.equal(boundaries.length,action.phase15.callbacks);
     assert.equal(boundaries.at(-1).globalUpdates,action.phase15.state.frameUpdates??0);
     assert.equal(boundaries.filter(x=>x.kind==='global-frame').length,action.phase15.state.frameUpdates??0);
   }
 }else assert.equal(boundaries.length,0);
 b.complete();
 return {action,views,boundaries};
}
function ready(b){
 for(let n=0;n<10000&&!b.snapshot.ready.party;n++){
   b.advance(10000);
   if(b.snapshot.ready.enemy){const a=b.scriptedEnemy(true,true);assert.equal(a.kind,'action');b.drainBattleVisuals();b.complete();}
 }
 assert(b.snapshot.ready.party);
}
function make({skill,mode='numbers'}){
 resources.registers.hitDisplayMode=mode;
 const f=fixture({skill,cursor:5056,level:1});f.b.enableNativeFrames(true);return f;
}
const results=[];
for(const c of [{intent:{kind:'attack',target:'E0'}},
 ...[[192,'P2'],[293,'FALL'],[304,'E0'],[201,'FALL']].map(([skill,target])=>({skill,intent:{kind:'stock',id:skill,target,skill:true}})),
 {skill:304,mode:'bars',intent:{kind:'stock',id:304,target:'E0',skill:true}}]){
 const old=make(c),next=make(c);ready(old.b);ready(next.b);
 assert.deepEqual(next.b.snapshot,old.b.snapshot);
 const a=execute(old.b,c.intent,false),b=execute(next.b,c.intent,true);
 assert.deepEqual(b.action,a.action);assert.deepEqual(b.views,a.views);
 assert.deepEqual(next.b.snapshot,old.b.snapshot);assert.deepEqual(next.b.nativeFrameSnapshot,old.b.nativeFrameSnapshot);
 assert.deepEqual(next.b.mapActorSweeps,old.b.mapActorSweeps);assert.deepEqual(next.b.mapActorOverlays(),old.b.mapActorOverlays());
 assert.deepEqual(next.b.nativePathPoolSnapshot,old.b.nativePathPoolSnapshot);
 results.push({intent:c.intent,mode:c.mode??'numbers',phase:b.action.phase15.phase,callbacks:b.boundaries.length,
   globals:b.boundaries.filter(x=>x.kind==='global-frame').length,views:b.views.length,sounds:b.action.phase15.sounds.length,
   hitCount:b.action.phase15.state.numeric.hits.length,kinds:b.boundaries.reduce((m,x)=>(m[x.kind]=(m[x.kind]??0)+1,m),{}),identical:true});
}
// Run a whole actual AI-driven encounter through the resumable path,
// comparing each action/settlement with the synchronous owner.
const old=make({skill:304}),next=make({skill:304});let enemyActions=0,actions=0,suspensions=0;
for(let i=0;i<60;i++){
 for(const f of [old,next])f.b.advance(10000);
 const v=next.b.snapshot;assert.deepEqual(v,old.b.snapshot);
 if(v.outcome)break;
 const intent=v.ready.enemy&&!v.ready.party?{kind:'enemy'}:{kind:'attack',target:v.enemies.find(a=>a.active&&a.hp>0&&a.entityType!==3).key};
 const a=execute(old.b,intent,false),b=execute(next.b,intent,true);
 assert.deepEqual(b.action,a.action);assert.deepEqual(b.views,a.views);
 assert.deepEqual(next.b.snapshot,old.b.snapshot);assert.deepEqual(next.b.nativeFrameSnapshot,old.b.nativeFrameSnapshot);
 assert.deepEqual(next.b.mapActorSweeps,old.b.mapActorSweeps);
 actions++;suspensions+=b.boundaries.length;if(intent.kind==='enemy')enemyActions++;
 if(i>=19)break; // bounded real encounter prefix, not a claimed victory
}
assert(enemyActions>0);
// Cancel an actual phase11 body after it has produced a frame.
const aborted=make({skill:304}),control=make({skill:304});ready(aborted.b);ready(control.b);
const intent={kind:'stock',id:304,target:'E0',skill:true},initial=aborted.b.snapshot,initialBank=aborted.b.nativeFrameSnapshot,initialSweeps=aborted.b.mapActorSweeps;
aborted.b.beginNativeAction(intent);
let partial,observedHit=false;
for(let i=0;i<100;i++){
 partial=aborted.b.stepNativeAction();assert.equal(partial.kind,'running');
 if(partial.views.some(v=>v.hitNumbers?.length)){observedHit=true;break;}
}
assert(observedHit,'Cancellation must follow a staged hit');
aborted.b.cancelNativeAction();assert(!aborted.b.actionRunning);
assert.deepEqual(aborted.b.snapshot,initial);assert.deepEqual(aborted.b.nativeFrameSnapshot,initialBank);assert.deepEqual(aborted.b.mapActorSweeps,initialSweeps);
const restartedControl=execute(control.b,intent,false),restarted=execute(aborted.b,intent,true);assert.deepEqual(restarted.action,restartedControl.action);assert.deepEqual(restarted.views,restartedControl.views);
// Invalid target fails before commit and releases the owner.
const invalid=make({skill:304});ready(invalid.b);const invalidBefore=invalid.b.snapshot;
invalid.b.beginNativeAction({kind:'attack',target:'invalid'});
assert.throws(()=>invalid.b.stepNativeAction(),/Invalid enemy target/);
assert(!invalid.b.actionRunning);assert.deepEqual(invalid.b.snapshot,invalidBefore);
const failure=make({skill:304});ready(failure.b);
const prior={snapshot:failure.b.snapshot,bank:failure.b.nativeFrameSnapshot,sweeps:failure.b.mapActorSweeps,paths:failure.b.nativePathPoolSnapshot,overlays:failure.b.mapActorOverlays()};
const sweep=rt.battleMapSweep.bind(rt);let injected=0;
rt.battleMapSweep=(...args)=>{if(++injected===2)throw Error('Diagnostic staged callback failure');return sweep(...args);};
try{
 failure.b.beginNativeAction(intent);
 assert.equal(failure.b.stepNativeAction().kind,'running');
 assert.throws(()=>failure.b.stepNativeAction(),/Diagnostic staged callback failure/);
 assert(!failure.b.actionRunning);
 assert.deepEqual(failure.b.snapshot,prior.snapshot);assert.deepEqual(failure.b.nativeFrameSnapshot,prior.bank);
 assert.deepEqual(failure.b.mapActorSweeps,prior.sweeps);assert.deepEqual(failure.b.nativePathPoolSnapshot,prior.paths);
 assert.deepEqual(failure.b.mapActorOverlays(),prior.overlays);
}finally{rt.battleMapSweep=sweep;}
const report={scope:'Actual ORC108 staged continuation, sync drain vs one step at a time, full state and all view equality; not concurrent battle scheduler or DOS differential.',results,encounterPrefix:{actions,enemyActions,suspensions,outcome:next.b.snapshot.outcome},cancelAfterStagedHit:true,cancelRestart:true,invalidTargetRollback:true,lateCallbackRollback:true};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
