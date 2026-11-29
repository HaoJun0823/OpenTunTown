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
import {readPartyBattleAnimations} from '../.lsk-check/src/core/battle/PartyBattleAnimations.js';
resources.partyBattleAnimations=readPartyBattleAnimations(read('TunTown.EXE'));





const e=catalog.entry(202),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00!==0),results=[];
const multiArea=process.argv.includes('--multi-area');
function make(item){
 const f=seed(e,slot,0x5225);f.s.activeChapter=2;
 const p=multiArea?readPartyRegisters(sm,[recruitmentCatalog.profile(435).skills,[],[],[],readEmptyHeroSkillSlots(sm)]):structuredClone(partySeed),skill=item.fields[3]===64;
 for(const a of p.slots.filter((_,i)=>i===4||i<p.count))
   Object.assign(a,{hp:5000,maxHp:10000,mp:500,maxMp:1000,base:[0,10000,80],calculated:[0,10000,80],skills:skill?[item.id]:[]});
 if(multiArea){
   const request=f.s.pendingScript;delete f.s.pendingScript;
   const q=rt.activateParty(f.s,p,f.player);assert.equal(q.kind,'advanced',q.reason);
   f.s=q.state;f.s.pendingScript=request;f.s.activeChapter=2;
 }
 const initial={...createScriptState(1000),inventory:skill?[]:[{id:item.id,count:1}],audio:{current:[...e.musicIds,...e.musicParameters]}};
 const m=new ChnaWorldSession(rt,f.s,chapters,initial,
 {player:f.player,camera:f.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,
 paletteEffects:true,party:p,presentation:presentationSeed});
 let q=m.run();for(let i=0;i<128&&['dialogue','choice','wait'].includes(q.kind);i++)
   q=q.kind==='choice'?m.choose(0):q.kind==='wait'&&q.requiresWorldUpdate?m.advanceWorldFrame():m.advance();
 assert.equal(q.kind,'battle');assert.equal(q.encounterId,2);
 return {m,b:m.beginBattle(resources)};
}
const refs=new Map();
for(let id=0;id<items.count;id++){
 const d=items.definition(id);if(d.kind!=='definition'||![64,128].includes(d.fields[3]))continue;
 if(!refs.has(d.fields[4]))refs.set(d.fields[4],d);
}
for(let id=0;id<bc.actionCount;id++){
 const action=bc.action(id);if(action.animation!==11||multiArea&&(action.flags&0x12000000)!==0x12000000)continue;
 const item=refs.get(id);
 if(!item){results.push({action:id,result:'unreferenced',reason:'No MAPZ skill/consumable reference'});continue;}
 const {m,b}=make(item),world=packed(m.worldDraft),initial=m.scriptDraft,skill=item.fields[3]===64;
 for(let n=0;n<200&&!b.snapshot.ready.party&&!b.snapshot.outcome;n++){
   b.advance(10000);
   if(b.snapshot.ready.enemy&&!b.snapshot.ready.party){const q=b.enemy();assert.equal(q.kind,'action');b.complete();}
 }
 const before=b.snapshot,source=before.party.find(a=>a.key===before.ready.party);
 assert(source);
 const choices=b.phase15StockChoices(true).filter(c=>c.id===item.id&&c.skill===skill);
 if(!choices.length){results.push({action:id,item:item.id,result:'selection-blocked',flags:action.flags});continue;}
 const choice=choices.find(c=>c.target===source.key)??choices[0],sw=b.mapActorSweeps.length;
 let q;
 try{q=b.scriptedStock(item.id,choice.target,skill,true);}
 catch(error){
   assert.deepEqual(b.snapshot,before);assert.equal(b.mapActorSweeps.length,sw);
   results.push({action:id,item:item.id,target:choice.target,result:'blocked',reason:String(error)});continue;
 }
 const after=b.snapshot,n=q.phase15.state.numeric,temp=q.phase15.temporary;
 assert.equal(q.phase15.phase,11);assert(temp.released);assert(temp.draws>0);assert(temp.hitMarkers>0);
 assert.equal(q.phase15.state.liveSlots.find(s=>s.slot===temp.slot).type,3);
 assert(!q.phase15.state.actors.some(s=>s.slot===temp.slot));assert(!n.profiles.some(p=>p.slot===temp.slot));
 assert(!after.statusEffects.some(e=>e.poolSlot===temp.poolSlot));
 assert.equal(after.actions,before.actions+1);assert.equal(after.rngCursor,n.rngCursor);
 assert.equal(b.mapActorSweeps.length-sw,q.phase15.state.frameUpdates??0);
 assert.deepEqual(packed(m.worldDraft),world);assert.deepEqual(m.scriptDraft,initial);
 if(skill)assert.equal(after.party.find(a=>a.key===source.key).mp,source.mp-(action.flags&65535));
 else assert.equal(after.inventory.find(x=>x.id===item.id)?.count??0,0);
 if(choice.target==='ABCD'){
   const targets=before.party.filter(alive).sort((a,b)=>a.slot-b.slot);
   assert.deepEqual(n.hits.map(h=>h.target),targets.map(a=>a.slot));
   assert(n.hits.every(h=>h.result.kind==='heal'));
   for(const a of targets)assert(after.party.find(p=>p.key===a.key).hp>a.hp);
   if(multiArea)assert.equal(targets.length,2);
 }
 if(action.flags&0x10000){
   assert.equal(q.result.resource,'mp');
   const t=after.party.find(a=>a.key===choice.target),prior=before.party.find(a=>a.key===choice.target);
   assert.equal(t.mp,Math.min(prior.maxMp,prior.mp+n.hits.reduce((n,h)=>n+h.result.amount,0)));
   assert.equal(t.hp,prior.hp);assert.equal(t.shownHp,prior.shownHp);
 }
 assert.throws(()=>b.scriptedStock(item.id,choice.target,skill,true));assert.deepEqual(b.snapshot,after);
 b.complete();
 results.push({action:id,item:item.id,target:choice.target,result:'end',temporary:temp,frames:q.phase15.frames.length,
   callbacks:q.phase15.callbacks,hits:n.hits.length,resource:q.result.resource,amount:q.result.amount,status:q.result.status,
   effectSlots:after.statusEffects.map(e=>e.poolSlot),rngBefore:before.rngCursor,rngAfter:after.rngCursor});
}
const counts={},totals={actions:results.length,frames:0,callbacks:0,hits:0,mp:0,allocated:0};
for(const r of results){counts[r.result]=(counts[r.result]??0)+1;if(r.result==='end'){
 totals.frames+=r.frames;totals.callbacks+=r.callbacks;totals.hits+=r.hits;
 if(r.resource==='mp')totals.mp++;if(r.effectSlots.length)totals.allocated++;
}}
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'Actual ORC phase11 MAPZ references in real CHNA encounter2; explicit high-HP/MP and skill/inventory diagnostic fixture; bounded GF action transaction not native phase dispatcher or natural ownership.',counts,totals,results},null,2)+'\n');
console.log(JSON.stringify({counts,totals,blocked:results.filter(r=>r.result!=='end')},null,2));
assert(counts.end>0);if(multiArea)assert.equal(counts.end,4);
