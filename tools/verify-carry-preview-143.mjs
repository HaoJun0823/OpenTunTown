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
function fixture({skill,skills,weapon,mpLimit,level=30,scene=192,attack=0,inventory=[],hp=10000,defense=10000,cursor=5052}){
 const p=structuredClone(partySeed),lead=p.slots[4],row=bc.growth().rows(lead.id).find(r=>r.level===level);
 assert(row);
 Object.assign(lead,{level:row.level,experience:row.experience,hp,maxHp:hp,mp:mpLimit??row.mp,maxMp:row.mp,
  base:[attack,defense,80],skills:skills??(skill?[skill,201]:[])});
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
function duo(reference,cursor,fragile=false,extra){
 const p=structuredClone(originalParty);
 for(const i of [0,4]){
   const a=p.slots[i];a.hp=fragile&&i===0?1:10000;a.maxHp=a.hp;
   if(extra){a.skills=extra.skills.slice();if(i===0){a.mp=30;a.maxMp=30;}}
   a.base=[20,fragile&&i===0?0:100,400];
   const calc=calculateEquipment(items,a.base,a.equipment.slice(0,4));
   a.calculated=calc.stats;a.actionId=calc.actionId;a.effectMask=calc.effectMask;
 }
 const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00);
 const f=seed(e,slot,reference),request=f.s.pendingScript;delete f.s.pendingScript;
 const a=rt.activateParty(f.s,p,f.player);assert.equal(a.kind,'advanced',a.reason);
 a.state.pendingScript=request;a.state.activeChapter=2;a.state.randomCursor=cursor;f.s=a.state;
 const m=session(f,p,extra?{...createScriptState(1000),inventory:extra.inventory}:undefined),event=advanceScript(m,m.run());assert.equal(event.kind,'battle',event.reason);
 const b=m.beginBattle(resources);b.enableNativeFrames(true);return {b,event,m,p};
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

import {readOriginalCommandMenuTables,originalTargetBoxOrigin} from '../.lsk-check/src/core/battle/OriginalCommandMenu.js';
resources.commandMenuTables=readOriginalCommandMenuTables(exe);
const tables=resources.commandMenuTables;
assert.deepEqual(tables.frames,[135,133,137,139,156]);
for(const id of tables.frames.slice(0,4).flatMap(i=>[i,i+1])){
 const f=res.menuSprites.frame(id);assert.equal(f.width,24);assert.equal(f.height,24);
}

import {ChainFont} from '../.lsk-check/src/core/graphics/ChainFont.js';
import {readOriginalStockMenuTables,originalStockTab,originalStockTargetEligible} from '../.lsk-check/src/core/battle/OriginalStockMenu.js';
resources.stockMenuTables=readOriginalStockMenuTables(exe);res.chainFont=new ChainFont(read('CHAIN.DSK'));
assert.deepEqual(resources.stockMenuTables,{tabs:[221,223,225],colors:[159,95,127],skillTab:1,itemTab:1});
const results=[];
function open(b,kind){
 b.openCommandMenu(148,88);for(let i=0;i<6;i++)b.advanceCommandMenu();
 assert.equal(b.selectCommandMenu(kind==='skill'?136:184,100),kind);
 assert(b.stockMenuSnapshot);return b.stockMenuSnapshot;
}
function moveTo(b,id){
 let v=b.stockMenuSnapshot;
 for(let tab=0;tab<3;tab++){
   b.moveStockMenu({kind:'tab',tab});v=b.stockMenuSnapshot;
   for(let i=0;i<60;i++){if(!v.canUp)break;b.moveStockMenu({kind:'up'});v=b.stockMenuSnapshot;}
   for(let i=0;i<60;i++){
     if(v.rows[v.cursor.row]?.id===id)return v.rows[v.cursor.row];
     if(!v.canDown)break;b.moveStockMenu({kind:'down'});v=b.stockMenuSnapshot;
   }
 }
 throw Error('Missing menu id '+id);
}

import {prepareOriginalStockAction} from '../.lsk-check/src/core/battle/OriginalStockPreparation.js';
function make(opts){
 const f=fixture({cursor:5056,level:30,mpLimit:30,attack:12,defense:10000,...opts});
 f.b.enableNativeFrames(true);
 for(let i=0;i<100&&!f.b.snapshot.ready.party;i++){
   f.b.advance(10000);
   if(!f.b.snapshot.ready.party)execute(f.b,{kind:'enemy'});
 }
 assert(f.b.snapshot.ready.party);return f;
}
function select(b,id,kind,target){
 open(b,kind);const e=moveTo(b,id);
 assert(!e.reason,e.reason);assert(b.confirmStockMenu());
 const intent=b.stockIntent(target);assert(intent,JSON.stringify({id,target,choices:b.stockTargetChoices}));
 return {entry:e,intent};
}

import {originalTargetMarkerGlyphs} from '../.lsk-check/src/core/battle/OriginalTargetPreview.js';
import {nativeCombatSlot} from '../.lsk-check/src/core/battle/Phase15Stock.js';
for(let i=142;i<=149;i++){
 const f=res.menuSprites.frame(i);assert.equal(f.width,12);assert.equal(f.height,7);assert.equal(f.format,'MT');
}
function ready(b,key){
 for(let i=0;i<2000;i++){
   const v=validate(b);
   if(v.ready.party===key||!key&&v.ready.party)return v;
   if(v.ready.party&&b.canCyclePartySelection){b.cyclePartySelection();continue;}
   if(v.ready.enemy)execute(b,{kind:'enemy',whilePartySelecting:true});else b.advanceWhileSelecting(1);
 }
 throw Error('Selected actual party actor did not become ready: '+key);
}
const getPose=(bank,source)=>bank.actors.find(a=>a.slot===nativeCombatSlot(source));
function checkCarry(b,world,intent,item,expectCarry){
 const before=validate(b),bank=b.nativeFrameSnapshot,paths=b.nativePathPoolSnapshot,sweeps=b.mapActorSweeps;
 const source=before.party.find(a=>a.key===before.ready.party),start=getPose(bank,source);
 const count=before.inventory.find(x=>x.id===item).count;
 const checkUnchanged=()=>{
   assert.deepEqual(b.snapshot,before);assert.deepEqual(b.nativeFrameSnapshot,bank);
   assert.deepEqual(b.nativePathPoolSnapshot,paths);assert.deepEqual(b.mapActorSweeps,sweeps);
 };
 const boundaries=[],visuals=[],sounds=[],hashes=new Set();
 let turn,afterHitCancel=false;
 if(expectCarry){
   // Cancel during the return: the real FA already ran inside
   // the isolated draft, but costs, HP and geometry must not leak.
   b.beginNativeAction(intent);
   for(let i=0;i<4098;i++){
     const q=b.stepNativeAction();assert.equal(q.kind,'running');
     checkUnchanged();
     if(q.boundary.phase===21){
       b.cancelNativeAction();checkUnchanged();afterHitCancel=true;break;
     }
   }
   assert(afterHitCancel);
 }
 b.beginNativeAction(intent);
 for(let i=0;i<4098;i++){
   const q=b.stepNativeAction();
   if(q.kind==='finished'){turn=q.turn;for(const view of q.views){sounds.push(...view.sounds);visuals.push(view);}break;}
   checkUnchanged();boundaries.push(q.boundary);
   for(const view of q.views){
     sounds.push(...view.sounds);visuals.push(view);
     if([19,20,21].includes(q.boundary.phase)){
       const r=renderOriginalBattleFrame(res,world,view);
       hashes.add(hash(r.rgba));
       assert(view.actors.some(a=>a.slot===nativeCombatSlot(source)));
     }
   }
 }
 assert.equal(turn?.kind,'action',turn?.blocked?.reason);
 const a=turn.action,exec=a.phase15,c=exec.carry;
 assert.equal(!!c,expectCarry);
 assert.equal(a.partyItemUse.before,count);
 assert.equal(a.partyItemUse.after,count-(expectCarry?1:0));
 assert.equal(boundaries.length,exec.callbacks);assert.deepEqual(sounds,exec.sounds);
 assert.deepEqual(boundaries.map(x=>x.callback),boundaries.map((_,i)=>i+1));
 const last=getPose(b.nativeFrameSnapshot,source);
 assert.equal(last.position,start.position);
 assert.equal(last.screenX,start.screenX);assert.equal(last.screenY,start.screenY);
 assert.equal(last.phaseWord>>>16,0);
 assert.equal(last.actionBits&0x0c000000,0);
 assert.equal(last.flags&0x14000000,0);
 assert.deepEqual(last.targetLocks, start.targetLocks);
 if(expectCarry){
   assert.equal(c.itemId,item);assert.equal(c.origin,start.position);assert.equal(c.slot,start.slot);
   assert.equal(c.approach,c.origin+(start.direction===4?-20:20));
   assert.equal(c.stage,'done');assert.equal(c.frames[0].phase,19);
   assert.equal(c.frames.at(-1).phase,21);
   assert.equal(c.frames.at(-1).to,c.origin);
   const phases=boundaries.map(x=>x.phase),native=c.frames.map(x=>x.phase);
   assert.deepEqual(phases.filter(p=>[19,20,21].includes(p)),native);
   assert(phases.indexOf(19)<phases.indexOf(exec.phase)&&phases.indexOf(exec.phase)<phases.indexOf(21));
   const outs=c.frames.filter(x=>x.phase===20),backs=c.frames.filter(x=>x.phase===21);
   assert.equal(outs.at(-1).to,c.approach);assert(backs.some(x=>x.from!==x.to));
   assert(hashes.size>2);
   assert.equal(last.direction,bc.encounter(b.snapshot.encounterId).partyDirection);
 }else assert(!boundaries.some(q=>[19,20,21].includes(q.phase)));
 b.complete();const after=validate(b);
 assert.equal(after.inventory.find(x=>x.id===item)?.count??0,count-(expectCarry?1:0));
 return {item,source:source.key,sourceId:source.entityId,encounter:b.snapshot.encounterId,direction:start.direction,
   bodyPhase:exec.phase,callbacks:exec.callbacks,frames:exec.state.frameUpdates,
   carry:c,visuals:visuals.length,distinctCarryFrames:hashes.size,
   sounds:exec.sounds.length,returned:true,cancelAfterHit:afterHitCancel,
   finalScreen:[last.screenX,last.screenY]};
}
const carryCases=[];
for(const reference of [0x384a,0x5225])for(const key of ['P0','P2']){
 const item=331,{b,m}=duo(reference,5056,false,{skills:[6,0],inventory:[{id:item,count:2}]});
 ready(b,key);const q=select(b,item,'item',key);
 carryCases.push(checkCarry(b,m.worldDraft,q.intent,item,true));
}
for(const id of [15,134,244,305,124]){
 const {b,m}=make({inventory:[{id,count:2}]});
 const q=select(b,id,'item',id===124?'E0':id===305?b.snapshot.ready.party:'ABCD');
 carryCases.push(checkCarry(b,m.worldDraft,q.intent,id,id!==305&&id!==124));
}
assert(carryCases.some(c=>c.carry&&c.direction===4)&&carryCases.some(c=>c.carry&&c.direction===6));
assert(carryCases.some(c=>c.carry&&c.bodyPhase===15)&&carryCases.some(c=>c.carry&&c.bodyPhase===11));
function findPoint(b,target,stock){
 const v=b.snapshot;
 const actors=target==='ABCD'?v.party:target==='FALL'?v.enemies:[...v.party,...v.enemies].filter(a=>a.key===target);
 for(const a of actors.filter(alive)){
   const p=b.battleVisualFrame.actors.find(p=>p.slot===nativeCombatSlot(a));if(!p)continue;
   const f=validateFrame(p.frame),o=originalTargetBoxOrigin({...p,offsetX:p.frame.offsetX,offsetY:p.frame.offsetY,frameWord:p.frame.frameWord});
   for(const [u,w] of [[.5,.5],[.25,.25],[.75,.75],[.75,.25],[.25,.75]]){
     const x=Math.max(0,Math.min(319,o.x+Math.floor(f.width*u))),y=Math.max(0,Math.min(199,o.y+Math.floor(f.height*w)));
     if((stock?b.stockTargetAt(x,y)?.target:b.attackTargetAt(x,y))===target)return [x,y];
   }
 }
 throw Error('No visible qualified target for '+target);
}
const previews=[];
for(const target of ['E0','FALL','ABCD']){
 const id=244,{b,m}=make({inventory:[{id,count:2}]});
 if(target==='E0'){
   b.openCommandMenu(148,88);for(let i=0;i<6;i++)b.advanceCommandMenu();
   assert.equal(b.selectCommandMenu(160,78),'attack');
 }else select(b,id,'item',target);
 const before=b.snapshot,bank=b.nativeFrameSnapshot,sweeps=b.mapActorSweeps,paths=b.nativePathPoolSnapshot;
 const plain=b.battleVisualFrame,unmarked=renderOriginalBattleFrame(res,m.worldDraft,plain);
 assert.equal(unmarked.targetGlyphs,0);
 const point=findPoint(b,target,target!=='E0');
 assert(b.pointTargetPreview(...point));
 const hashes=new Set(),modes=new Set();let remapTicks=0,painted=0;
 for(let i=0;i<30;i++){
   const h=b.targetPreviewSnapshot;assert.equal(h.target,target);assert.equal(h.counter,i%15);assert.equal(h.cornerPhase,i%2?4:0);
   const v=b.battleVisualFrame;
   assert.equal(v.targetMarkers.length,h.slots.length*4);
   const r=renderOriginalBattleFrame(res,m.worldDraft,v);
   assert.equal(r.targetGlyphs,v.targetMarkers.length);painted+=r.targetGlyphs;
   assert.notEqual(hash(r.rgba),hash(unmarked.rgba));hashes.add(hash(r.rgba));
   assert.equal(hash(r.rgba),hash(renderOriginalBattleFrame(res,m.worldDraft,b.battleVisualFrame).rgba));
   for(const slot of h.slots){
     const a=v.actors.find(x=>x.slot===slot),p=plain.actors.find(x=>x.slot===slot),f=validateFrame(a.frame);
     assert.equal(a.renderFlags,(p.renderFlags|(h.counter>=10?0x10000:0))>>>0);
     assert.deepEqual(v.targetMarkers.filter(x=>x.slot===slot),originalTargetMarkerGlyphs({
       key:'',slot,screenX:a.screenX,screenY:a.screenY,offsetX:a.frame.offsetX,offsetY:a.frame.offsetY,
       frameWord:a.frame.frameWord,width:f.width,height:f.height},h.cornerPhase));
   }
   if(h.counter>=10)remapTicks++;
   modes.add(JSON.stringify(r.rasterModes));
   assert.deepEqual(b.targetPreviewSnapshot,h);
   assert(b.advanceTargetPreview());
 }
 assert.equal(remapTicks,10);assert(hashes.size>=2);
 assert(b.pointTargetPreview(-1,-1));assert(!b.targetPreviewSnapshot);assert(!b.advanceTargetPreview());
 assert.equal(renderOriginalBattleFrame(res,m.worldDraft,b.battleVisualFrame).targetGlyphs,0);
 assert.deepEqual(b.snapshot,before);assert.deepEqual(b.nativeFrameSnapshot,bank);
 assert.deepEqual(b.mapActorSweeps,sweeps);assert.deepEqual(b.nativePathPoolSnapshot,paths);
 previews.push({target,point,frames:30,painted,distinct:hashes.size,remapTicks,rasterModes:[...modes],unchanged:true});
}
const equivalence=[];
for(const id of [331,15]){
 const left=make({inventory:[{id,count:2}]}).b,right=make({inventory:[{id,count:2}]}).b;
 const target=id===15?'ABCD':left.snapshot.ready.party;
 assert.deepEqual(left.snapshot,right.snapshot);
 const a=left.scriptedStock(id,target,false,true),lv=left.drainBattleVisuals();left.complete();
 const rv=[];let b;
 right.beginNativeAction({kind:'stock',id,target,skill:false});
 for(let i=0;i<4098;i++){
   const q=right.stepNativeAction();rv.push(...q.views);
   if(q.kind==='finished'){assert.equal(q.turn.kind,'action');b=q.turn.action;break;}
 }
 assert(b);right.complete();
 assert.deepEqual(a,b);assert.deepEqual(lv,rv);assert.deepEqual(left.snapshot,right.snapshot);
 assert.deepEqual(left.nativeFrameSnapshot,right.nativeFrameSnapshot);
 assert.deepEqual(left.mapActorSweeps,right.mapActorSweeps);assert.deepEqual(left.nativePathPoolSnapshot,right.nativePathPoolSnapshot);
 equivalence.push({id,phase:a.phase15.phase,callbacks:a.phase15.callbacks,views:rv.length,identical:true});
}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Actual user ORC/MAPZ/GF/WSK carry movement, preserved/consumed items, original target preview glyphs and cancellation; diagnostic stats/inventory, not DOS clock or full menu scheduler.',carryCases,previews,equivalence},null,2)+'\n');
console.log(JSON.stringify({carryCases:carryCases.map(x=>({item:x.item,encounter:x.encounter,source:x.source,direction:x.direction,callbacks:x.callbacks,carry:x.carry?.frames.length,distinct:x.distinctCarryFrames})),previews}));
