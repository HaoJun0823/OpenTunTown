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



const refs=[],enemyRefs=[],guardWords=[];
for(let id=0;id<items.count;id++){
 const r=items.definition(id);if(![64,128].includes(r.fields[3]))continue;
 const a=bc.action(r.fields[4]);
 if([2,4,6,7,11].includes(a.field10)&&a.flags&0x20000)refs.push({id,name:r.name,action:a.id,selector:a.field10,flags:a.flags});
}
const v=new DataView(sm.buffer,sm.byteOffset,sm.byteLength);
for(let i=0;i<5;i++)guardWords.push(v.getUint32(0x67499-0x5a71c+4*i,true));
assert.deepEqual(guardWords,[0,0,0,0,0]);
for(let i=1;i<bc.encounterCount;i++)for(const b of bc.encounter(i).bindings){
 const d=b.definition,normal=bc.action(d.normalAction),stock=d.rawDwords.slice(1).filter(w=>w>>>16).map(w=>w&65535);
 const used=stock.filter(id=>refs.some(r=>r.id===id));
 if([2,4,6,7,11].includes(normal.field10)&&normal.flags&0x20000||used.length)
   enemyRefs.push({encounter:i,id:b.entityId,normal:normal.id,stock:used,field38:d.field38,level:d.actionParameter});
}
assert.equal(refs.length,15);assert.equal(enemyRefs.length,25);
const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0);
const results=[];
function make(skills,inventory=[]){
 const f=seed(e,slot,0x5225);f.s.activeChapter=2;
 const p=structuredClone(partySeed),lead=p.slots[4];
 Object.assign(lead,{hp:10000,maxHp:10000,base:[0,10000,80],calculated:[0,10000,80],skills});
 const m=new ChnaWorldSession(rt,f.s,chapters,{...createScriptState(1000),inventory,audio:{current:[...e.musicIds,...e.musicParameters]}},
 {player:f.player,camera:f.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,
 paletteEffects:true,party:p,presentation:presentationSeed});
 const original=packed(f.s);let event=m.run();
 for(let i=0;i<128&&['dialogue','choice','wait'].includes(event.kind);i++)
   event=event.kind==='choice'?m.choose(0):event.kind==='wait'&&event.requiresWorldUpdate?m.advanceWorldFrame():m.advance();
 assert.equal(event.kind,'battle');assert.equal(event.encounterId,2);
 return {m,b:m.beginBattle(resources),f,original};
}
for(const [skill,selector,kind,target] of [[196,2,'gauge-lock','P2'],[192,4,'evade-boost','P2'],[215,4,'evade-boost','P2'],[206,11,'haste','P2'],[254,11,'haste','P2']]){
 const {m,b,f,original}=make([skill]);
 const initial=b.snapshot,base=[...initial.party,...initial.enemies].find(a=>a.key===target);
 let allocation,applied,expired;const history=[],samples=[];
 for(let n=0;n<700;n++){
   // Step the actual idle service one tick at a time to observe gauge
   // reset and the countdown. It is NOT a DOS animation-frame trace.
   const before=b.snapshot;
   const steps=b.advance(1),s=b.snapshot;
   if(s.outcome||s.blocked)throw Error('Unexpected stop '+JSON.stringify({skill,outcome:s.outcome,blocked:s.blocked}));
   const a=[...s.party,...s.enemies].find(x=>x.key===target);
   if(allocation&&steps){
     const ef=s.statusEffects.find(x=>x.poolSlot===allocation.effect.poolSlot);
     if(ef){
       if(kind==='gauge-lock')assert.equal(a.gauge,0);
       if(kind==='evade-boost')assert.equal(a.evadeWord,(base.evadeWord+0x0a000000)>>>0);
       if(kind==='haste')assert.equal(a.gaugeRate,base.gaugeRate*2);
       if(samples.length<3||ef.remaining<=1)samples.push({tick:s.ticks,remaining:ef.remaining,gauge:a.gauge,rate:a.gaugeRate,evadeWord:a.evadeWord,status:a.statusBits});
     }
     expired=s.statusEvents.find(x=>x.kind==='expired'&&x.poolSlot===allocation.effect.poolSlot);
     if(expired)break;
   }
   if(s.ready.party||s.ready.enemy){
     let hit;
     if(s.ready.party){
       if(!allocation){
         hit=b.skill(skill,target);
         applied=hit.result.status;
         assert.equal(applied.kind,kind);assert.equal(hit.result.kind,'noop');assert.equal(hit.result.amount,0);
       }else hit=b.attack('E1');
     }else{
       const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);hit=q.action;
     }
     b.complete();
     const now=b.snapshot;
     history.push({tick:s.ticks,source:hit.source,target:hit.target,kind:hit.result.kind,amount:hit.result.amount,
       status:hit.result.status,random:hit.result.random});
     if(!allocation){
       allocation=now.statusEvents.find(x=>x.kind==='allocated'&&x.effect.kind===kind);
       if(allocation){
         const x=[...now.party,...now.enemies].find(x=>x.key===target);
         assert.equal(x.statusBits,1<<(selector-1));
         assert.equal(x.hp,[...s.party,...s.enemies].find(x=>x.key===target).hp);
         if(kind==='evade-boost')assert.equal(x.evadeWord,(base.evadeWord+0x0a000000)>>>0);
         if(kind==='haste')assert.equal(x.gaugeRate,base.gaugeRate*2);
         samples.push({tick:now.ticks,remaining:allocation.effect.remaining,gauge:x.gauge,rate:x.gaugeRate,evadeWord:x.evadeWord,status:x.statusBits});
       }
     }
   }
 }
 const final=b.snapshot,a=[...final.party,...final.enemies].find(x=>x.key===target);
 assert(allocation&&expired,JSON.stringify({skill,allocation,expired,tick:final.ticks,applied,history:history.filter(h=>h.status)}));
 assert.equal(expired.reason,'finished');assert.equal(expired.tick-allocation.tick,allocation.effect.remaining+1);
 assert.equal(a.statusBits??0,0);assert.equal(a.gaugeRate,base.gaugeRate);assert.equal(a.evadeWord,base.evadeWord);
 assert.deepEqual(packed(f.s),original);assert.throws(()=>m.finish());
 results.push({skill,selector,kind,target,actions:final.actions,ticks:final.ticks,allocation,applied,expired,samples,history,
   base:{rate:base.gaugeRate,evadeWord:base.evadeWord},final:{rate:a.gaugeRate,evadeWord:a.evadeWord,gauge:a.gauge}});
 console.log(JSON.stringify({skill,kind,target,actions:final.actions,allocation,expired,samples}));
}
const immuneProbe=(()=>{
 const {m,b,f,original}=make([196]);
 b.advance(10000);
 const before=b.snapshot;
 assert.equal(before.ready.party,'P2');
 assert.equal(bc.encounter(2).bindings[0].definition.field38&0x8000,0x8000);
 const q=b.skill(196,'E0');
 assert.deepEqual(q.result.status,{kind:'gauge-lock',selector:2,immune:true,applied:false});
 assert.equal(q.result.random.length,1);assert.equal(q.result.kind,'noop');
 b.complete();assert.equal(b.snapshot.statusEffects.length,0);
 assert.equal(b.snapshot.enemies[0].hp,before.enemies[0].hp);
 assert.deepEqual(packed(f.s),original);assert.throws(()=>m.finish());
 return {scene:202,encounter:2,id:before.enemies[0].entityId,field38:bc.encounter(2).bindings[0].definition.field38,
  status:q.result.status,random:q.result.random,actions:b.snapshot.actions};
})();
const remainingActions=Array.from({length:bc.actionCount},(_,i)=>bc.action(i)).filter(a=>[6,7].includes(a.field10)&&a.flags&0x20000);
assert.deepEqual(remainingActions.map(a=>a.id),[39,40,46,114]);
const selector7=remainingActions.find(a=>a.id===40);
assert.equal(selector7.flags,0x84020000);assert.equal(selector7.basePower,0);
assert(!refs.some(r=>r.selector===7));
assert(!enemyRefs.some(r=>r.normal===40));
const report={scope:'Original scene202/CHNA2/ORC2/MAPZ and RNG, explicit high-HP/defense lead and learned skills. Bounded numeric idle callbacks, not native GF timing or natural campaign. Remaining selector6/7 references audited but not implemented.',refs,enemyRefs,guardWords,results,immuneProbe,remainingActions};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
