import {createHash} from 'node:crypto';
import {OriginalGameResources,OriginalGameSession} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {originalAudioCue} from '../.lsk-check/src/core/scene/OriginalAudio.js';
import {saveEngineCheckpoint,encodeEngineCheckpoint} from '../.lsk-check/src/core/save/EngineCheckpoint.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {SceneCatalog,offsetToTile,findDomo} from '../.lsk-check/src/core/scene/SceneCatalog.js';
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
const a=new MapwArchive(read('MAPW.EXE')),bankB=new MapwArchive(read('MAPWA.EXE'),'MAPWA'),vm=new MapwVM(a,bankB),animations=new AnimationCatalog(read('MAPZ.EXE'));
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



import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>{const {world,...rest}=s;return structuredClone({...rest,edits:world.exportEdits(),music:world.exportHuntMusic()});};
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 // Seed ordinary input/lookup registers from the original executable.
 const i=res.initialRegisters();
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052,
 activeChapter:e.headerByte14,lookupScratch:i.lookupScratch,chnaInput:i.chnaInput,savedInteractionDirection:i.savedInteractionDirection});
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

function session(f,initial=createScriptState(1000)){
 return new ChnaWorldSession(rt,f.s,chapters,{...initial,flags:f.s.globals.flags.slice(),variables:f.s.globals.variables.slice(),
  audio:{current:[...catalog.entry(f.s.entryId).musicIds,...catalog.entry(f.s.entryId).musicParameters]}},
  {player:f.player,camera:f.camera,sweepPhase:0,packedSweeps:true,controls:{control:4},elapsedSubtick:0,worldSubtick:0,
   paletteEffects:true,party:partySeed,presentation:presentationSeed});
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


const exe=read('TunTown.EXE'),sha=v=>createHash('sha256').update(v).digest('hex');
assert.equal(sha(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const contracts=[[0x345d9,"f783d9fd000002000000"],[0x345ee,"ba42000000"],[0x34637,"be1aca010066ad66ab663d242475f6"],[0x3465e,"e85a46ffff"],[0x34693,"f783d9fd000002000000"],[0x346ba,"83bb79f4000000"],[0x346cc,"c78379f4000000000000c783b9fa0000000000008383d9e4000002"],[0x34734,"a3c9d70100"],[0x34137,'c705f17500000f000000'],[0x2fcc2,'c705ed75000000000000'],[0x2c602,'ff05e9750000ff05ed750000'],[0x2db52,'a1f17500003905e975000072f8'],[0x2fcb3,'c705eb5b000001000000'],[0x2fd01,'b928000000bf09c90100b000f3aa'],[0x2fd2f,'bf00000000b928000000bb00000000'],[0x2fe7d,'e88dd2feff83bb79f4000000'],[0x2fe8f,'c78339ee000000000000e8b8c8feff'],[0x2fea4,'e818fdffff813ded750000b0040000770e'],[0x2feb9,'e871feffff83ff007581'],[0x2fee0,'e81ecefeff5e8b83b9fa0000898339bc0000']];
for(const [a,h] of contracts)assert.equal(Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+h.length/2)).toString('hex'),h);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(process.argv[2]).map(p=>({path:path.relative(process.argv[2],p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));

const scene=300,slot=59,encounter=16,e=catalog.entry(scene),f=seed(e,slot,e.entities.records[slot].field14);
const section=f.s.world.editHeader(e.headerOffset);section.records[slot].field08=0;
const req=f.s.pendingScript;delete f.s.pendingScript;f.s.leader.offset=section.prefixValues[slot];
const g=loadGrid(e),tile=offsetToTile(g,f.s.leader.offset);
f.camera={x:Math.max(0,Math.min(g.width-40,tile.x-20)),y:Math.max(0,Math.min(g.height-25,tile.y-12))};f.s.viewportX=f.camera.x*8;
const activation=[];
for(let n=0;n<40&&!f.s.pendingScript;n++){const q=rt.tick(f.s,slot);assert.notEqual(q.kind,'blocked',q.reason);if(q.opcode!==undefined)activation.push(q.opcode);f.s=q.state;}
assert.deepEqual(activation,[29,30,31]);assert.equal(f.s.pendingScript.reference,req.reference);
// Diagnostic viewpoint, not a natural arrival. Keep real encounter and all behavior data.
const focus=offsetToTile(g,e.entities.prefixValues[27]);f.camera={x:Math.max(0,Math.min(g.width-40,focus.x-20)),y:Math.max(0,Math.min(g.height-25,focus.y-12))};f.s.viewportX=f.camera.x*8;
const m=session(f),ev=advanceScript(m,m.run());assert.equal(ev.kind,'battle');assert.equal(ev.encounterId,encounter);
const b=m.beginBattle(resources);console.log('geometry',JSON.stringify(b.battleEntryGeometry));
const before=packed(m.worldDraft);let actions=[];
for(let n=0;n<500&&!b.snapshot.outcome;n++){
 b.advance(10000);const t=b.snapshot;if(t.outcome)break;let a;
 if(t.ready.party)a=b.attack(t.enemies.filter(alive).sort((a,b)=>a.hp-b.hp)[0].key);
 else if(t.ready.enemy){const q=b.enemy();assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;}
 else throw Error('no ready actor');b.complete();actions.push({source:a.source,target:a.target,amount:a.result.amount,rng:b.snapshot.rngCursor});
}
assert.equal(b.snapshot.outcome,2);assert.deepEqual(packed(m.worldDraft),before);
const snapshot=b.snapshot,report=b.result(),pre=packed(m.worldDraft),preRng=b.snapshot.rngCursor;
let wait=m.resumeBattle(false,false,true,true);
for(let n=0;n<1024&&wait.kind!=='end'&&wait.kind!=='stopped'&&!wait.resultMapRestored;n++){
 if(wait.kind==='choice')wait=m.choose(0);else if(wait.requiresWorldUpdate)wait=m.advanceWorldFrame();else wait=m.advance();
}
assert(wait.resultMapRestored,JSON.stringify(wait));const preview=m.victoryReturnPreview,restored=m.restoredVictory;
console.log('preview',JSON.stringify({reason:preview?.reason,compound:preview?.preview?.compound,compoundReason:preview?.preview?.compoundReason,stages:preview?.preview?.stages?.length,frames:preview?.preview?.frames?.length}));
assert(preview?.preview?.compound,preview?.preview?.compoundReason);
const c=preview.preview.compound;assert.equal(c.sweeps,81);assert.equal(c.timing.exitReason,'timer');assert.equal(c.timing.elapsedTicks,1215);assert(c.timing.busyAtExit.length>0);assert.equal(c.unplayedSweeps,2);
assert.equal(preview.preview.stages.length,83);assert.equal(preview.preview.stages.at(-1).actors.every(a=>a.draw==='none'),true);
const state=packed(m.worldDraft),script=m.scriptDraft,history=m.events;
assert.deepEqual(m.victoryReturnPreview,preview);assert.deepEqual(packed(m.worldDraft),state);assert.deepEqual(m.scriptDraft,script);assert.deepEqual(m.events,history);
const rr=c.restoration;assert(rr,c.restorationReason);
assert.equal(rr.preservedSlots.length,14);assert.deepEqual(rr.changedSlots,rr.preservedSlots);
assert.deepEqual(rr.clearedPaths,[25]);assert.deepEqual(rr.discardedReturnSlots,[27,28,29]);
assert.equal(rr.rngBefore,5624);assert.equal(rr.rngAfter,5632);assert.deepEqual(rr.busyInField,[]);
assert(rr.baselineIsolation);assert.equal(m.worldDraft.randomCursor,5624);
const copied=m.victoryReturnPreview;copied.preview.compound.restoration.flags.push(9);
assert.deepEqual(m.victoryReturnPreview,preview);assert.deepEqual(packed(m.worldDraft),state);assert.deepEqual(m.scriptDraft,script);assert.deepEqual(m.events,history);
const evidence={scope:'Real numeric ORC16 diagnostic victory with 34587 candidate vs actual baseline; no candidate commit, native browser or DOS full victory.',scene,encounter,camera:f.camera,actions:snapshot.actions,ticks:snapshot.ticks,rng:preRng,returnActors:b.battleEntryGeometry?.evacuated,legacyReturnSamples:restored.returnSamples.length,previewReason:preview?.reason,compoundReason:preview?.preview?.compoundReason,compound:preview?.preview?.compound,stages:preview?.preview?.stages.length,frames:preview?.preview?.frames.length,readOnly:true,actionsTrace:actions};
wait=advanceScript(m,m.advance(),1024);assert.equal(wait.kind,'end',JSON.stringify(wait));const done=m.finish();assert.notEqual(done.world.kind,'blocked');evidence.commit=true;evidence.finalMoney=done.script.money;evidence.finalRng=done.world.state.randomCursor;assert.equal(evidence.finalRng,preRng);
console.log(JSON.stringify({...evidence,actionsTrace:undefined}));if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(evidence,null,2)+'\n');
