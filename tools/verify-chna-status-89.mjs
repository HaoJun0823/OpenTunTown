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

const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
const f=seed(e,slot,0x5225);f.s.activeChapter=2;
const p=structuredClone(partySeed),lead=p.slots[4];
// Stress test keeps the actual enemy definitions and RNG; only
// the explicit caller's lead profile/learned list is controlled.
Object.assign(lead,{hp:10000,maxHp:10000,base:[0,10000,80],calculated:[0,10000,80],skills:[201,253,304]});
const m=new ChnaWorldSession(rt,f.s,chapters,{...createScriptState(1000),audio:{current:[...e.musicIds,...e.musicParameters]}},
 {player:f.player,camera:f.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,
 paletteEffects:true,party:p,presentation:presentationSeed});
const original=packed(f.s),event=m.run();assert.equal(event.kind,'battle');assert.equal(event.encounterId,2);
const battle=m.beginBattle(resources),initial=battle.snapshot,commands=[];
let reduced=false,slow=false,poison=false;
for(let i=0;i<350;i++){
 battle.advance(10000);const s=battle.snapshot;
 if(s.outcome||s.blocked)throw new Error('Unexpected status fixture end '+JSON.stringify({outcome:s.outcome,blocked:s.blocked}));
 if(reduced&&slow&&poison&&!s.statusEffects.length)break;
 let a;
 if(s.ready.party){
  if(!reduced){
   a=battle.skill(201,'FALL');reduced=a.areaHits.some(h=>h.result.status?.kind==='gauge-reduce'&&h.result.status.after<h.result.status.before);
  }else if(!slow){
   a=battle.skill(253,'E1');assert.equal(a.result.kind,'noop');slow=true;
  }else if(!poison){
   a=battle.skill(304,'E0');poison=a.result.status?.kind==='periodic-hit'&&a.result.status.applied;
  }else a=battle.attack('E1');
 }else if(s.ready.enemy){
  const q=battle.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;
 }else throw new Error('No ready actor in explicit status test');
 battle.complete();
 if(a.sharedSkillUse)commands.push({tick:battle.snapshot.ticks,source:a.source,target:a.target,skill:a.sharedSkillUse,status:a.result.status,hits:a.areaHits?.map(h=>({target:h.target,status:h.result.status})),amount:a.result.amount});
}
const final=battle.snapshot;assert(reduced&&slow&&poison);assert.equal(final.statusEffects.length,0);
const events=final.statusEvents;
const slowStart=events.find(e=>e.kind==='allocated'&&e.effect.kind==='slow'),poisonStart=events.find(e=>e.kind==='allocated'&&e.effect.kind==='periodic-hit');
assert(slowStart&&poisonStart);
const slowEnd=events.find(e=>e.kind==='expired'&&e.effectKind==='slow'),poisonEnd=events.find(e=>e.kind==='expired'&&e.effectKind==='periodic-hit');
assert.equal(slowEnd.reason,'finished');assert.equal(poisonEnd.reason,'finished');
const pulses=events.filter(e=>e.kind==='pulse'&&e.effectKind==='periodic-hit');
assert.equal(pulses.length,poisonStart.effect.remaining);
assert.equal(slowEnd.tick-slowStart.tick,201);
assert.equal(poisonEnd.tick-poisonStart.tick,poisonStart.effect.interval*(poisonStart.effect.remaining+1));
assert(final.enemies.every((a,i)=>a.gaugeRate===initial.enemies[i].gaugeRate&&!(a.statusBits??0)));
assert.equal(final.enemies[0].hp,initial.enemies[0].hp-commands.filter(c=>c.skill.skillId===304).reduce((n,c)=>n+c.amount,0)-pulses.reduce((n,p)=>n+p.result.amount,0));
assert.equal(final.enemies[1].hp,initial.enemies[1].hp);
assert.deepEqual(packed(f.s),original);
assert.throws(()=>m.finish());
const report={scope:'Original scene202 CHNA2/0x5225, ORC2, MAPZ skills201/253/304, original RNG. Explicit synthetic high-HP/defense zero attack lead and learned list to hold combat until status expiry; serial host numeric timing, not natural progression or DOS frame differential.',
 seed:{lead:{id:lead.id,hp:lead.hp,base:lead.base,level:lead.level,skills:lead.skills},rng:initial.rngCursor},
 actions:final.actions,ticks:final.ticks,commands,events,initialEnemies:initial.enemies.map(a=>({id:a.entityId,hp:a.hp,rate:a.gaugeRate})),finalEnemies:final.enemies.map(a=>({id:a.entityId,hp:a.hp,rate:a.gaugeRate,status:a.statusBits??0}))};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,events:events.map(e=>({...e,result:e.result?{amount:e.result.amount,random:e.result.random}:undefined}))},null,2));
