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
const cache=new Map(),loadGrid=e=>{if(!cache.has(e.headerOffset))cache.set(e.headerOffset,loadSceneMap(maps,e).grid);return cache.get(e.headerOffset);};
const sprites=new Map(),frames=new Map(),validateFrame=f=>{const k=f.spriteId+':'+f.frameIndex;if(!frames.has(k)){if(!sprites.has(f.spriteId))sprites.set(f.spriteId,new SpriteArchive(wsk.decode(f.spriteId)));frames.set(k,sprites.get(f.spriteId).frame(f.frameIndex));}return frames.get(k);};
const randomStream=readRandomStream(read('TunTown.EXE'));
const rt=new MapwWorldRuntime(vm,{loadGrid,animations,validateFrame,randomStream});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};



import {ChnaWorldSession,CHNA_SHARED_OPS} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,pathPool:s.pathPool,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}

const cases=[{scene:156,slot:14,reference:109,result:'end'},
             {scene:78,slot:29,reference:130,result:'battle',encounter:20}];
const rows=[];
for(const expected of cases){
 const entry=catalog.entry(expected.scene),f=seed(entry,expected.slot,expected.reference);
 const before=packed(f.s),initial=entry.entities;
 const script=createScriptState(1000);
 const vm=new ChnaWorldSession(rt,f.s,chapters,script,{player:f.player,camera:f.camera,sweepPhase:0});
 let ev=vm.run(),updates=0,draws=0,events=0;
 while(events++<256&&['wait','dialogue','choice'].includes(ev.kind)){
   if(ev.kind==='wait'&&ev.requiresWorldUpdate){
      if(ev.frame==='update')updates++;else draws++;
      ev=vm.advanceWorldFrame();
   }else if(ev.kind==='choice')ev=vm.choose(0);
   else ev=vm.advance();
 }
 assert.equal(ev.kind,expected.result);
 if(ev.kind==='battle')assert.equal(ev.encounterId,expected.encounter);
 assert.deepEqual(packed(f.s),before);
 const history=vm.events,searches=history.filter(e=>e.kind==='path-search');
 const paths=[];
 for(const search of searches){
   const matching=history.filter(e=>e.kind==='move'&&e.slot===search.slot);
   assert(search.found);
   assert(matching.length>0);
   let current=matching[0].from;
   for(const m of matching){
     assert.equal(m.from,current);
     const a=offsetToTile(loadGrid(entry),m.from),b=offsetToTile(loadGrid(entry),m.to);
     assert(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=2);
     current=m.to;
   }
   assert.equal(current,search.target);
   paths.push({slot:search.slot,id:search.slot===4?1:initial.records[search.slot].field00,
      start:matching[0].from,target:search.target,moves:matching.length});
 }
 const places=history.filter(e=>e.kind==='place');
 assert(places.every(e=>['path-end','explicit-target'].includes(e.reason)));
 let committed=false;
 if(ev.kind==='end'){
    assert.deepEqual(vm.worldDraft.world.entry(entry.id).entities.records[4],initial.records[4]);
    assert.equal(vm.worldDraft.chnaTemporaryLead,undefined);
    assert.equal(vm.worldDraft.leader.offset,paths.find(q=>q.slot===4).target);
    const q=vm.finish();assert.equal(q.world.kind,'advanced');committed=true;
    assert.deepEqual(q.world.state.globals.flags,q.script.flags);
    assert.deepEqual(packed(f.s),before);
 }else{
    assert.throws(()=>vm.finish());
 }
 rows.push({...expected,committed,updates,draws,paths,places,flags:vm.scriptDraft.flags,
    lead:vm.worldDraft.leader,traceLength:vm.trace.length,
    opcodes:[...new Set(vm.trace.map(q=>q.opcode))].sort((a,b)=>a-b)});
}
const out={scope:'Original CHNA scripts with explicit isolated scene/lead/RNG test seed. Only walked path steps count as movement, no DOS visual differential or battle result.',rows};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify(out,null,2));
