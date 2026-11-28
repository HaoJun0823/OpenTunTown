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


const results=[];
function fixture(scene,slot,ref,skills,inventory=[],originalRate=false){
 const e=catalog.entry(scene),f=seed(e,slot,ref);f.s.activeChapter=e.headerByte14;
 const p=structuredClone(partySeed),lead=p.slots[4];
 const rate=originalRate?lead.calculated[2]:80;
 Object.assign(lead,{hp:10000,maxHp:10000,base:[0,10000,rate],calculated:[0,10000,rate],skills});
 const m=new ChnaWorldSession(rt,f.s,chapters,{...createScriptState(1000),inventory,audio:{current:[...e.musicIds,...e.musicParameters]}},
 {player:f.player,camera:f.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,
 paletteEffects:true,party:p,presentation:presentationSeed});
 const original=packed(f.s);let event=m.run();
 for(let i=0;i<128&&['dialogue','choice','wait'].includes(event.kind);i++){
  event=event.kind==='choice'?m.choose(0):event.kind==='wait'&&event.requiresWorldUpdate?m.advanceWorldFrame():m.advance();
 }
 assert.equal(event.kind,'battle',event.reason);
 const b=m.beginBattle(resources);
 return {m,b,f,original,event};
}
for(const skill of [187,267,273,293]){
 const {m,b,f,original,event}=fixture(202,catalog.entry(202).entities.records.findIndex((r,i)=>i>=5&&r.field00!==0),0x5225,[skill]);
 const initial=b.snapshot,commands=[],activeSamples=[],history=[];
 let allocated=false;
 for(let i=0;i<300;i++){
  b.advance(10000);const s=b.snapshot;
  if(s.outcome||s.blocked)throw Error('Unexpected battle stop '+JSON.stringify({skill,outcome:s.outcome,blocked:s.blocked}));
  if(allocated&&!s.statusEffects.length)break;
  let a;
  if(s.ready.party){
   if(!allocated){
    a=b.skill(skill,skill===293?'FALL':'E0');
    const hits=a.areaHits??[{target:a.target,result:a.result}];
    commands.push({tick:s.ticks,hits:hits.map(h=>({target:h.target,status:h.result.status,amount:h.result.amount}))});
   }else a=b.attack('E1');
  }else if(s.ready.enemy){
   const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;
  }else throw Error('No ready original actor');
  b.complete();
  const now=b.snapshot;
  history.push({tick:s.ticks,source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount,
    enemiesBefore:s.enemies.map(e=>e.hp),enemiesAfter:now.enemies.map(e=>e.hp)});
  if(now.statusEffects.length&&!allocated){
   allocated=true;
   for(const e of now.statusEffects){
    const target=now.enemies.find(a=>a.key===e.target),base=initial.enemies.find(a=>a.key===e.target);
    const expected=skill===293?0x10:1<<([187,267,273].indexOf(skill)+7);
    assert.equal(target.statusBits,expected);
    assert.equal(target.attack,skill===293?base.attack>>>1:base.attack);
    activeSamples.push({target:e.target,attack:target.attack,baseAttack:base.attack,status:target.statusBits,hp:target.hp});
   }
  }
 }
 const final=b.snapshot;assert(allocated);assert.equal(final.statusEffects.length,0);
 assert(final.enemies.every((a,i)=>a.attack===initial.enemies[i].attack&&a.gaugeRate===initial.enemies[i].gaugeRate&&!(a.statusBits??0)));
 assert.deepEqual(packed(f.s),original);assert.throws(()=>m.finish());
 const events=final.statusEvents;
 for(const start of events.filter(e=>e.kind==='allocated')){
  const end=events.find(e=>e.kind==='expired'&&e.poolSlot===start.effect.poolSlot&&e.target===start.effect.target);
  assert(end);assert.equal(end.reason,'finished');
  assert.equal(end.tick-start.tick,Math.max(1,start.effect.interval)*(start.effect.remaining+1));
 }
 results.push({skill,actions:final.actions,ticks:final.ticks,commands,activeSamples,history,events,initialEnemies:initial.enemies.map(a=>({id:a.entityId,hp:a.hp,attack:a.attack})),finalEnemies:final.enemies.map(a=>({id:a.entityId,hp:a.hp,attack:a.attack,status:a.statusBits??0}))});
 console.log(JSON.stringify({skill,commands,actions:final.actions,ticks:final.ticks,events:events.map(e=>({...e,result:e.result?{amount:e.result.amount}:undefined}))}));
}
const cures=[];
for(const item of [330,352]){
 const {m,b,f,original,event}=fixture(160,7,989,[],[{id:item,count:1}],true);
 assert.equal(event.encounterId,113);
 let cure,allocation;
 for(let i=0;i<400;i++){
  b.advance(10000);const s=b.snapshot;
  if(s.outcome||s.blocked)throw Error('Unexpected cure probe stop '+JSON.stringify({item,outcome:s.outcome,blocked:s.blocked}));
  if(cure&&s.statusEvents.some(e=>e.kind==='expired'&&e.poolSlot===allocation.effect.poolSlot&&e.reason==='status-cleared'))break;
  let a;
  if(s.ready.party){
   const src=s.party.find(a=>a.key===s.ready.party);
   if(!cure&&(src.statusBits??0)&1){
    allocation=s.statusEvents.find(e=>e.kind==='allocated'&&e.effect.target===src.key&&e.effect.kind==='periodic-hit');
    assert(allocation);assert(s.ticks<allocation.tick+allocation.effect.interval);
    a=b.item(item,src.key);
    assert.equal(a.result.status.kind,'clear-status');
    assert.equal(a.result.status.before&1,1);assert.equal(a.result.status.after&1,0);
    assert.equal(a.result.kind,'heal');assert.equal(b.snapshot.inventory.length,0);
    assert(b.snapshot.statusEffects.some(e=>e.poolSlot===allocation.effect.poolSlot));
    cure={tick:s.ticks,source:src.key,beforeHp:src.hp,afterHp:a.result.target.hp,status:a.result.status,random:a.result.random,amount:a.result.amount};
   }else a=b.attack(s.enemies.filter(alive)[0].key);
  }else if(s.ready.enemy){
   const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;
  }else throw Error('No ready original actor');
  b.complete();
 }
 const final=b.snapshot;assert(cure&&allocation);
 const end=final.statusEvents.find(e=>e.kind==='expired'&&e.poolSlot===allocation.effect.poolSlot&&e.reason==='status-cleared');
 assert(end);assert.equal(end.tick,allocation.tick+allocation.effect.interval);
 assert.equal(final.statusEvents.filter(e=>e.kind==='pulse'&&e.poolSlot===allocation.effect.poolSlot&&e.tick>=allocation.tick&&e.tick<=end.tick).length,0);
 assert.deepEqual(packed(f.s),original);assert.throws(()=>m.finish());
 cures.push({item,actions:final.actions,ticks:final.ticks,allocation,cure,end});
 console.log(JSON.stringify({item,allocation,cure,end,actions:final.actions,ticks:final.ticks}));
}
import {newHitActor,resolveStockHit} from '../.lsk-check/src/core/battle/PhysicalHit.js';
const cureDefinitions=[],enemyCureStocks=[];
for(let id=0;id<items.count;id++){
 const item=items.definition(id);if(item.fields[3]!==128)continue;
 const action=bc.action(item.fields[4]);if(action.flags!==0xa2020000||!(action.field10&0x8000))continue;
 const mask=action.field10&0xfff,bits=0x10000383;
 const source=newHitActor({name:'explicit callback source',hp:100,maxHp:100,attack:0,defense:0,actionId:1,actionParameter:1,effectMask:0,evadeWord:0,gauge:0});
 const target={...source,hp:80,shownHp:80,previousHp:80,statusBits:bits};
 const hit=resolveStockHit(source,target,action,new OriginalRandom(randomStream,5052),{evadeCounter:0,criticalCounter:0,suppressRandom:false},undefined,true);
 assert.deepEqual(hit.status,{kind:'clear-status',mask,before:bits,after:bits&~mask});
 assert.equal(hit.kind,'heal');assert.equal(hit.random.length,1);
 cureDefinitions.push({id,name:item.name,action:action.id,mask,status:hit.status,heal:hit.amount,random:hit.random});
}
assert.deepEqual(cureDefinitions.map(x=>x.id),[330,336,339,340,343,352,361]);
for(let i=1;i<bc.encounterCount;i++)for(const b of bc.encounter(i).bindings)for(const stock of b.definition.rawDwords.slice(1))
 if(stock>>>16&&cureDefinitions.some(x=>x.id===(stock&65535)))enemyCureStocks.push({encounter:i,entity:b.entityId,item:stock&65535});
const report={scope:'Original ORC/MAPZ skills on explicit high HP/defense, zero attack lead, serial numeric effects. Original CHNA2/ORC2, no natural campaign or DOS frame claim.',results,cures,cureDefinitions,enemyCureStocks};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
