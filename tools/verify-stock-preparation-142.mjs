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
// 305: actual retained item 40A0, ordinary phase11.
// 124: actual 4060 row, in carried list but classified as skill tab.
// Nonzero low-word carried actions 134/135 are compared against
// their true original MP threshold, then prepared with low word zero.
for(const c of [
 {id:305,kind:'item',target:'P2',mp:0,debit:0},
 {id:124,kind:'item',target:'E0',mp:0,debit:0},
 {id:124,kind:'skill',target:'E0',mp:0},
 {id:134,kind:'item',target:'ABCD',mp:10,debit:1},
 {id:135,kind:'item',target:'ABCD',mp:20,debit:1},
 {id:134,kind:'skill',target:'ABCD',mp:10},
 {id:15,kind:'skill',target:'ABCD',mp:13},
 {id:15,kind:'skill',target:'FALL',mp:13},
 {id:15,kind:'item',target:'ABCD',mp:13,debit:1},
 {id:201,kind:'skill',target:'ABCD',mp:0},
 {id:201,kind:'skill',target:'FALL',mp:0},
 {id:244,kind:'item',target:'FALL',mp:0,debit:1},
 {id:244,kind:'item',target:'ABCD',mp:0,debit:1},
 {id:293,kind:'skill',target:'ABCD',mp:0},
 {id:293,kind:'skill',target:'FALL',mp:0},
 {id:331,kind:'item',target:'E0',mp:0,debit:1},
 {id:304,kind:'skill',target:'P2',mp:0}
]){
 const {b,event}=make({skills:[c.id,6,0],inventory:[{id:c.id,count:2}]});
 const before=b.snapshot,source=before.party.find(a=>a.key===before.ready.party);
 const q=select(b,c.id,c.kind,c.target);
 assert.equal(q.entry.requiredMp,c.mp);
 const actionDef=bc.action(items.definition(c.id).fields[4]);
 const prep=prepareOriginalStockAction(items.definition(c.id).fields[3],actionDef,c.kind==='skill',source.mp);
 const prepared={flags:prep.action.flags,requiredMp:prep.requiredMp,mp:prep.debitMp,items:prep.debitItem};
 assert.deepEqual(b.snapshot,before);
 const stableBank=b.nativeFrameSnapshot,stableSweeps=b.mapActorSweeps,stablePaths=b.nativePathPoolSnapshot;
 // Cancel after the first actual staged frame and prove no costs
 // escape the isolated draft.
 b.beginNativeAction(q.intent);const staged=b.stepNativeAction();assert.equal(staged.kind,'running');
 b.cancelNativeAction();
 assert.deepEqual(b.snapshot,before);assert.deepEqual(b.nativeFrameSnapshot,stableBank);
 assert.deepEqual(b.mapActorSweeps,stableSweeps);assert.deepEqual(b.nativePathPoolSnapshot,stablePaths);
 // For area targets, check the actual GF actor rectangle maps
 // back to the selected native group rather than a heal/damage
 // inferred side. List buttons and pointer use the same intent.
 if(c.target==='ABCD'||c.target==='FALL'){
   const side=c.target==='ABCD'?'party':'enemy',roster=[...before.party,...before.enemies];
   let picked=false;
   for(const a of roster.filter(a=>a.side===side&&alive(a)&&originalStockTargetEligible(source.key,a,actionDef.flags))){
     const v=b.battleVisualFrame.actors.find(p=>p.slot===(a.side==='party'?a.slot:a.sceneEntityIndex));if(!v)continue;
     const f=validateFrame(v.frame),o=originalTargetBoxOrigin({...v,offsetX:v.frame.offsetX,offsetY:v.frame.offsetY,frameWord:v.frame.frameWord});
     const x=Math.max(0,Math.min(319,o.x+Math.floor(f.width/2))),y=Math.max(0,Math.min(199,o.y+Math.floor(f.height/2)));
     const intent=b.stockTargetAt(x,y);
     if(intent?.target===c.target){assert.deepEqual(intent,q.intent);picked=true;break;}
   }
   assert(picked,'No visible group anchor for '+c.target);
 }
 const result=execute(b,q.intent),a=result.action;
 const next=result.after.party.find(a=>a.key===source.key);
 if(c.kind==='skill'){
   assert.equal(a.sharedSkillUse.skillId,c.id);assert.equal(next.mp,source.mp-c.mp);
   assert.equal(a.result.source.mp,source.mp-c.mp);
   assert.equal(result.after.inventory.find(x=>x.id===c.id).count,2);
 }else{
   assert.equal(q.entry.itemDebit,c.debit);
   assert.equal(a.partyItemUse.itemId,c.id);assert.equal(a.partyItemUse.before,2);
   assert.equal(a.partyItemUse.after,2-c.debit);assert.equal(next.mp,source.mp);
   assert.equal(result.after.inventory.find(x=>x.id===c.id).count,2-c.debit);
 }
 const hits=a.areaHits??[{target:a.target,result:a.result}];
 if(c.target==='ABCD'||c.target==='FALL'){
   const side=c.target==='ABCD'?'P':'E';assert(hits.length);assert(hits.every(h=>h.target.startsWith(side)));
 }
 results.push({id:c.id,kind:c.kind,target:c.target,encounter:event.encounterId,
   prepared,sourceMpBefore:source.mp,sourceMpAfter:next.mp,bagBefore:2,
   bagAfter:result.after.inventory.find(x=>x.id===c.id).count,
   callbacks:result.n,hitTargets:hits.map(h=>h.target),hitKinds:hits.map(h=>h.result.kind),
   cancelRollback:true});
 console.log(JSON.stringify(results.at(-1)));
}
const gateCases=[];
for(const id of [134,135]){
 const cost=bc.action(items.definition(id).fields[4]).flags&65535;
 for(const kind of ['item','skill']){
   const {b}=make({skills:[id,6,0],inventory:[{id,count:1}],mpLimit:cost-1});
   const original=b.snapshot;open(b,kind);const row=moveTo(b,id);
   assert.equal(row.reason,'mp-insufficient');assert(!b.confirmStockMenu());
   assert.deepEqual(b.snapshot,original);
   assert.throws(()=>b.scriptedStock(id,'ABCD',kind==='skill',true),/mp-insufficient/);
   assert.deepEqual(b.snapshot,original);
   gateCases.push({id,kind,required:cost,mp:cost-1,rejected:true});
 }
}
const reused=[];
for(const id of [305,124]){
 const {b}=make({inventory:[{id,count:1}],mpLimit:5});
 for(let k=0;k<2;k++){
   for(let i=0;i<100&&!b.snapshot.ready.party;i++){
     b.advance(10000);if(!b.snapshot.ready.party)execute(b,{kind:'enemy'});
   }
   const before=b.snapshot;assert(before.ready.party);
   const q=select(b,id,'item',id===305?before.ready.party:before.enemies.find(alive).key);
   const a=execute(b,q.intent);
   assert.equal(a.action.partyItemUse.before,1);assert.equal(a.action.partyItemUse.after,1);
   assert.equal(a.after.inventory.find(x=>x.id===id).count,1);
   reused.push({id,ordinal:k+1,remaining:1,callbacks:a.n});
 }
}
const selfMp=[];
for(const kind of ['skill','item']){
 const id=21,{b}=make({skills:[id,6,0],inventory:[{id,count:2}],mpLimit:0});
 const before=b.snapshot,source=before.party.find(a=>a.key===before.ready.party);
 assert(source.maxMp>0&&source.mp===0);
 const q=select(b,id,kind,source.key),a=execute(b,q.intent);
 const next=a.after.party.find(a=>a.key===source.key);
 assert.equal(a.action.result.resource,'mp');
 assert.equal(next.mp,Math.min(source.maxMp,a.action.result.amount));assert(next.mp>0);
 assert.equal(next.hp,source.hp);
 if(kind==='skill'){
   assert.equal(a.action.sharedSkillUse.mpBefore,0);assert.equal(a.action.sharedSkillUse.mpAfter,next.mp);
   assert.equal(a.after.inventory[0].count,2);
 }else assert.equal(a.after.inventory[0].count,1);
 selfMp.push({id,kind,target:source.key,before:source.mp,after:next.mp,amount:a.action.result.amount,callbacks:a.n});
}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Actual original ORC108 resources with diagnostic learned/bag seeds. Flag-driven source mode, cost staging, retain/consume, selected area side; no full DOS phase19/20 animation or differential.',results,gateCases,reused,selfMp},null,2)+'\n');
