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

const weaponDefs=[];
for(let id=0;id<items.count;id++){
 const r=items.definition(id);if(r.fields[11]===40)weaponDefs.push({id,name:r.name,kind:r.fields[3],action:bc.action(r.fields[11])});
}
assert.deepEqual(weaponDefs.map(x=>x.id),[268,270]);
assert(weaponDefs.every(x=>x.action.flags===0x84020000&&x.action.field10===7&&x.action.basePower===0));
const fixed=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-battle-96.json',import.meta.url),'utf8')).fixed;
const chosen=fixed.find(x=>x.scene===192&&x.request.encounterId===108);
assert(chosen);
function fixture({skill,weapon,level=30,scene=192,attack=0,inventory=[],hp=10000,defense=10000}){
 const p=structuredClone(partySeed),lead=p.slots[4],row=bc.growth().rows(lead.id).find(r=>r.level===level);
 assert(row);
 Object.assign(lead,{level:row.level,experience:row.experience,hp,maxHp:hp,mp:row.mp,maxMp:row.mp,
  base:[attack,defense,80],skills:skill?[skill]:[]});
 if(weapon)lead.equipment[0]=weapon;
 const calc=calculateEquipment(items,lead.base,lead.equipment.slice(0,4));
 Object.assign(lead,{calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
 const e=catalog.entry(scene),f=scene===192?seed(e,chosen.slot,chosen.reference):seed(e,e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0),0x5225);
 if(scene!==192)f.s.activeChapter=2;
 const original=packed(f.s),m=session(f,p,{...createScriptState(1000),inventory});
 const event=advanceScript(m,m.run());
 assert.equal(event.kind,'battle',event.reason);assert.equal(event.encounterId,scene===192?108:2);
 const before=packed(m.worldDraft),initial=m.scriptDraft,b=m.beginBattle(resources);
 return {p,e,f,original,before,initial,m,b,event};
}
const withdrawals=[];
for(const skill of [251,279,290]){
 const {p,e,f,original,before,initial,m,b,event}=fixture({skill});
 const first=b.snapshot,enc=bc.encounter(event.encounterId),history=[];
 assert(enc.bindings.every(x=>!(x.definition.field38&0x8000)&&p.slots[4].level>=x.definition.actionParameter+11));
 for(let i=0;i<200&&!b.snapshot.outcome;i++){
  b.advance(10000);const s=b.snapshot;assert(!s.blocked);if(s.outcome)break;
  let a;
  const fresh=s.enemies.find(x=>alive(x)&&((x.evadeWord>>>16)&255)<10);
  if(s.ready.party)a=b.skill(skill,(fresh??s.enemies.find(alive)).key);
  else if(s.ready.enemy){
   const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;
  }else throw Error('No ready original actor');
  if(a.result.status?.kind==='retreat-induce'){
   assert(a.result.status.applied);assert.equal(a.result.kind,'noop');
   assert.equal(a.result.random.length,1);assert.equal(a.result.target.gauge,999);
  }
  b.complete();
  history.push({tick:s.ticks,source:a.source,target:a.target,status:a.result.status,random:a.result.random,
    decision:a.decision,withdrawal:a.withdrawal,amount:a.result.amount});
 }
 const final=b.snapshot;
 assert.equal(final.outcome,2);assert(final.enemies.every(x=>x.withdrawn));
 assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,initial);
 const settlement=b.result();
 assert.equal(settlement.reward.money,enc.bindings.reduce((n,x)=>n+(x.definition.field38&4095),0));
 assert.equal(settlement.reward.totalExperience,enc.bindings.reduce((n,x)=>n+x.definition.field36,0));
 assert(final.enemies.every((x,i)=>x.hp===first.enemies[i].hp&&x.withdrawalRate>=10));
 assert.equal(advanceScript(m,m.resumeBattle()).kind,'end');
 const q=m.finish();assert.equal(q.world.kind,'advanced',q.world.reason);
 const restored=q.world.state.world.entry(e.id);
 for(const x of settlement.enemyReset){assert(x.withdrawn);assert.equal(restored.entities.records[x.sceneEntityIndex].field08,3);}
 assert.equal(q.script.money,initial.money+settlement.reward.money);assert.equal(q.world.state.randomCursor,settlement.rngCursor);
 assert.deepEqual(packed(f.s),original);
 const row={skill,scene:e.id,encounter:enc.id,initial:first.enemies.map(x=>({id:x.entityId,hp:x.hp,rate:(x.evadeWord>>>16)&255,position:x.positionOffset})),
  final:final.enemies.map(x=>({id:x.entityId,hp:x.hp,rate:x.withdrawalRate,position:x.positionOffset,withdrawn:x.withdrawn})),
  actions:final.actions,ticks:final.ticks,history,settlement,commit:true};
 withdrawals.push(row);
 console.log(JSON.stringify({skill,actions:final.actions,ticks:final.ticks,retreats:history.filter(x=>x.withdrawal?.kind==='retreat').map(x=>x.withdrawal),delays:history.filter(x=>x.withdrawal?.kind==='delay').length,reward:settlement.reward,commit:true}));
}
const natural=(()=>{
 const {p,e,f,original,before,initial,m,b,event}=fixture({skill:251,attack:18,inventory:[{id:331,count:99}]});
 const enc=bc.encounter(event.encounterId),history=[];
 for(let i=0;i<300&&!b.snapshot.outcome;i++){
   b.advance(10000);const s=b.snapshot;if(s.outcome)break;
   assert(!s.blocked);let a;
   if(s.ready.party){
     const fresh=s.enemies.find(x=>x.key!=='E1'&&alive(x)&&((x.evadeWord>>>16)&255)<10),low=s.enemies[1];
     if(fresh)a=b.skill(251,fresh.key);
     else if(alive(low)&&low.hp>Math.floor(low.maxHp/3))a=b.attack(low.key);
     else a=b.item(331,'P2');
   }else if(s.ready.enemy){const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;}
   else throw Error('No ready original actor');
   b.complete();
   history.push({tick:s.ticks,source:a.source,target:a.target,hpBefore:s.enemies.map(x=>x.hp),hpAfter:b.snapshot.enemies.map(x=>x.hp),
     decision:a.decision,withdrawal:a.withdrawal,status:a.result.status,amount:a.result.amount,random:a.result.random});
 }
 const final=b.snapshot,low=final.enemies[1];assert.equal(final.outcome,2);
 assert(low.withdrawn&&low.hp>0&&low.hp<=Math.floor(low.maxHp/3));assert.equal(low.withdrawalRate,3);
 assert.equal(low.rewardMoney,0);assert.equal(low.effectMarker&65535,0);
 assert(final.enemies.every(x=>x.withdrawn));const settlement=b.result();
 assert.equal(settlement.reward.money,20);assert.equal(settlement.reward.totalExperience,22);
 assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,initial);
 assert.equal(advanceScript(m,m.resumeBattle()).kind,'end');
 const q=m.finish();assert.equal(q.world.kind,'advanced',q.world.reason);
 for(const x of settlement.enemyReset)assert.equal(q.world.state.world.entry(e.id).entities.records[x.sceneEntityIndex].field08,3);
 assert.equal(q.script.money,initial.money+20);assert.deepEqual(q.script.inventory,settlement.inventoryAfter);
 assert.deepEqual(packed(f.s),original);assert.equal(q.world.state.randomCursor,settlement.rngCursor);
 return {scene:e.id,encounter:enc.id,actions:final.actions,ticks:final.ticks,history,settlement,low:{id:low.entityId,hp:low.hp,rate:low.withdrawalRate},commit:true};
})();
console.log(JSON.stringify({natural:{actions:natural.actions,ticks:natural.ticks,reward:natural.settlement.reward,low:natural.low,commit:natural.commit}}));
const defeat=(()=>{
 const {e,f,original,before,initial,m,b,event}=fixture({skill:251,hp:180,defense:0});
 const entry=m.worldDraft.world.entry(e.id),history=[];
 let induced=false;
 for(let i=0;i<200&&!b.snapshot.outcome;i++){
   b.advance(10000);const s=b.snapshot;if(s.outcome)break;
   assert(!s.blocked);let a;
   if(s.ready.party){
     if(!induced){a=b.skill(251,'E0');assert(a.result.status.applied);induced=true;}
     else a=b.attack(s.enemies.filter(alive).sort((a,b)=>b.hp-a.hp)[0].key);
   }else if(s.ready.enemy){const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;}
   else throw Error('No ready original actor');
   b.complete();
   history.push({tick:s.ticks,source:a.source,target:a.target,withdrawal:a.withdrawal,amount:a.result.amount,hp:b.snapshot.party[2].hp});
 }
 const final=b.snapshot;
 assert.equal(final.outcome,1,JSON.stringify({outcome:final.outcome,hp:final.party[2].hp,history}));
 assert(final.enemies[0].withdrawn);
 const settlement=b.result();assert(!settlement.reward);
 assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,initial);
 assert.equal(advanceScript(m,m.resumeBattle()).kind,'end');
 const q=m.finish();assert.equal(q.world.kind,'advanced',q.world.reason);
 const restored=q.world.state.world.entry(e.id);
 for(const x of settlement.enemyReset){
   assert.equal(restored.entities.records[x.sceneEntityIndex].field08,entry.entities.records[x.sceneEntityIndex].field08);
   assert.equal(restored.entities.prefixValues[x.sceneEntityIndex],entry.entities.prefixValues[x.sceneEntityIndex]);
 }
 assert.equal(q.script.money,initial.money);assert.equal(q.world.state.randomCursor,settlement.rngCursor);
 assert.deepEqual(packed(f.s),original);
 return {scene:e.id,encounter:event.encounterId,actions:final.actions,ticks:final.ticks,history,settlement,commit:true};
})();
console.log(JSON.stringify({defeat:{actions:defeat.actions,ticks:defeat.ticks,reset:defeat.settlement.enemyReset,commit:true}}));
const equipment=[];
for(const weapon of weaponDefs){
 const {p,e,f,original,before,initial,m,b}=fixture({weapon:weapon.id,level:1});
 assert.equal(p.slots[4].actionId,40);
 let applied,allocation,expired;const history=[];
 for(let n=0;n<3000;n++){
  const steps=b.advance(1),s=b.snapshot;
  if(s.outcome||s.blocked)throw Error('Unexpected equipment battle stop '+JSON.stringify({weapon:weapon.id,outcome:s.outcome,blocked:s.blocked}));
  if(allocation&&steps){
   const effect=s.statusEffects.find(x=>x.poolSlot===allocation.effect.poolSlot);
   if(effect)assert.equal(s.enemies.find(x=>x.key===effect.target).gauge,0);
   expired=s.statusEvents.find(x=>x.kind==='expired'&&x.poolSlot===allocation.effect.poolSlot);
   if(expired)break;
  }
  if(!s.ready.party&&!s.ready.enemy)continue;
  let a;
  if(s.ready.party){
   const target=s.enemies.filter(alive).filter(x=>x.key!==allocation?.effect.target).sort((a,b)=>b.hp-a.hp)[0];
   assert(target);
   a=b.attack(target.key);
  }else{const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;}
  b.complete();
  const now=b.snapshot;
  history.push({tick:s.ticks,source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount,status:a.result.status,random:a.result.random});
  if(a.result.status?.selector===7&&a.result.status.applied&&!allocation){
   applied=history.at(-1);assert.equal(a.result.kind,'damage');assert(a.result.amount>0);
   allocation=now.statusEvents.find(x=>x.kind==='allocated'&&x.effect.target===a.target);
   assert(allocation);assert.equal(now.enemies.find(x=>x.key===a.target).statusBits&64,64);
  }
 }
 const final=b.snapshot;
 assert(applied&&allocation&&expired);assert.equal(expired.reason,'finished');
 assert.equal(expired.tick-allocation.tick,allocation.effect.remaining+1);
 assert.equal(final.enemies.find(x=>x.key===allocation.effect.target).statusBits&64,0);
 assert.deepEqual(packed(m.worldDraft),before);assert.deepEqual(m.scriptDraft,initial);assert.deepEqual(packed(f.s),original);assert.throws(()=>m.finish());
 equipment.push({weapon:weapon.id,actionId:p.slots[4].actionId,actions:final.actions,ticks:final.ticks,applied,allocation,expired,history});
 console.log(JSON.stringify({weapon:weapon.id,applied,allocation,expired,actions:final.actions}));
}
const report={scope:'Actual original scene192/CHNA ref984/ORC108, original three selector6 skills and two MAPZ equipment bindings to ORC40. Explicit party seeds; numeric retreat and phase23 projection, not native animation timing or natural campaign.',weaponDefs,withdrawals,natural,defeat,equipment};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
