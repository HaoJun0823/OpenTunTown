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
function fixture({skill,weapon,level=30,scene=192,attack=0,inventory=[],hp=10000,maxHp=hp,rate=80,defense=10000,cursor=5052}){
 const p=structuredClone(partySeed),lead=p.slots[4],row=bc.growth().rows(lead.id).find(r=>r.level===level);
 assert(row);
 Object.assign(lead,{level:row.level,experience:row.experience,hp,maxHp,mp:row.mp,maxMp:row.mp,
  base:[attack,defense,rate],skills:skill?[skill,201]:[]});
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


const results=[];
for(const mode of ['numbers','bars'])for(const stance of ['defend','rest'])for(const cursor of [5052,5056,5060,5064]){
 resources.registers.hitDisplayMode=mode;
 const {b}=fixture({hp:6000,maxHp:10000,rate:48,level:30,defense:10,cursor});
 b.enableNativeFrames(true);
 let prefix=0;
 while(!b.snapshot.ready.party&&prefix++<100){
   b.advance(10000);if(b.snapshot.ready.party)break;
   assert(b.snapshot.ready.enemy);const q=b.scriptedEnemy(true,true);
   assert.equal(q.kind,'action',q.blocked?.reason);b.complete();b.drainBattleVisuals();
 }
 const before=b.snapshot;assert(before.ready.party);
 const key=before.ready.party,source=before.party.find(a=>a.key===key),bit=stance==='defend'?0x40000:0x20000;
 const oldBank=b.nativeFrameSnapshot,oldMap=b.mapActorSweeps;
 const a=b.chooseStance(stance);assert.equal(a.stance,stance);assert.equal(a.result.random.length,0);
 assert.equal(b.snapshot.rngCursor,before.rngCursor);assert.deepEqual(b.snapshot.counters,before.counters);
 assert.equal(b.snapshot.party.find(a=>a.key===key).gauge,0);
 assert.equal(b.snapshot.party.find(a=>a.key===key).flags&0x60000,bit);
 const chosen=b.nativeFrameSnapshot.actors.find(a=>a.slot===source.slot);assert.equal(chosen.variant,8);
 assert.equal(chosen.flags&0x60000,bit);assert.deepEqual(b.mapActorSweeps,oldMap);
 assert.equal(b.nativeFrameSnapshot.mainClock,oldBank.mainClock);
 b.complete();assert.deepEqual(b.snapshot.counters,before.counters);
 let actions=0,scans=0,hits=0,modified=0,stanceFrames=0,clearByHit=false,cleared=false;
 for(let i=0;i<3000;i++){
   const v=b.snapshot,p=v.party.find(a=>a.key===key),bank=b.nativeFrameSnapshot;
   if(!(p.flags&bit)){cleared=true;break;}
   if(v.ready.party){throw Error('Stance remains at next ready');}
   if(v.ready.enemy){
     const start=b.nativeFrameSnapshot.mainClock;
     b.beginNativeAction({kind:'enemy'});let turn;
     for(let n=0;n<4098;n++){
       const q=b.stepNativeAction();
       assert.equal(b.nativeFrameSnapshot.mainClock,start);
       for(const f of q.views)if(f.actors.some(p=>p.slot===source.slot))stanceFrames++;
       if(q.kind==='finished'){turn=q.turn;break;}
     }
     assert.equal(turn?.kind,'action',turn?.blocked?.reason);
     const attack=turn.action;
     for(const h of attack.areaHits??[{target:attack.target,result:attack.result}]){
       if(h.target===key){
         hits++;if(h.result.trace.includes('32533 original stance modifier')){
           modified++;
           if(h.result.kind==='damage'){
             let amount=h.result.afterResistance;
             for(const t of h.result.trace){
               if(t.startsWith('324CF protected source:')||t.startsWith('32511 protected target:'))amount>>>=1;
             }
             amount=stance==='defend'?amount-(amount>>>2):amount+(amount>>>1);
             const bonus=h.result.trace.find(t=>t.startsWith('3258B random bonus '));
             if(bonus)amount+=Number(bonus.match(/bonus (\d+)/)[1]);
             assert.equal(h.result.amount,amount);
           }
           if(stance==='rest')assert.equal(h.result.target.flags&bit,0);
           if(stance==='defend'&&!h.result.lethal)assert.equal(h.result.target.flags&bit,bit);
         }
       }
     }
     b.complete();actions++;
     if(!(b.snapshot.party.find(a=>a.key===key).flags&bit))clearByHit=true;
     assert.equal(b.nativeFrameSnapshot.mainClock,start);continue;
   }
   assert.equal(b.advance(1),1);scans++;
   const next=b.nativeFrameSnapshot,after=b.snapshot.party.find(a=>a.key===key);
   assert.equal(next.mainClock,(bank.mainClock+1)%50);
   assert.equal(next.actors.find(a=>a.slot===source.slot).flags&0x60000,after.flags&0x60000);
   // Direct owner journal isolates actual regen from pending HP display.
   for(const e of next.stanceEvents.slice(bank.stanceEvents.length)){
     if(e.hpAfter!==e.hpBefore){
       assert.equal(e.clock,50);assert.equal(stance,'rest');
       assert.equal(e.hpAfter,Math.min(source.maxHp,e.hpBefore+((source.actionParameter&65535)>>>2)+1));
     }
     if(e.stanceCleared)assert.equal(e.gaugeAfter,999);
   }
 }
 assert(cleared,'Stance must terminate through native hit or gauge');
 const final=b.nativeFrameSnapshot,events=final.stanceEvents.slice(oldBank.stanceEvents.length);
 results.push({mode,stance,cursor,source:key,prefix,scans,actions,hits,modified,stanceFrames,clearByHit,
   regen:events.filter(e=>e.hpAfter!==e.hpBefore),gaugeReturns:events.filter(e=>e.stanceCleared),finalHp:b.snapshot.party.find(a=>a.key===key).hp});
 console.log(JSON.stringify(results.at(-1)));
}
assert(results.some(x=>x.stance==='defend'&&x.modified));
assert(results.some(x=>x.stance==='rest'&&x.modified));
assert(results.some(x=>x.stance==='defend'&&x.gaugeReturns.length));
assert(results.some(x=>x.stance==='rest'&&x.regen.length));
assert(results.some(x=>x.stance==='rest'&&x.clearByHit));
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Actual ORC108 stance confirmation, main scan clock, streamed enemy actions, original hit register and gauge return. Altered diagnostic party stats, no DOS timing differential.',results},null,2)+'\n');
