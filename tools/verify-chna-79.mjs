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


import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM} from '../.lsk-check/src/core/script/ScriptVM.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {originalHorizontalFacing,originalHorizontalFacingX} from '../.lsk-check/src/core/scene/OriginalHorizontalFacing.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const report=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const nodes=new Map(),rawChapter=raw=>catalog.entry(raw/2).headerByte14;
for(const c of report.directory)for(const row of c.rows){
 const g=scanChna(chapters,{chapter:c.chapter,sceneChapter:c.chapter,offset:row.offset},rawChapter);
 assert(g.complete);
 for(const n of g.nodes)if([0x0d,0x16].includes(n.opcode))nodes.set([n.chapter,n.sceneChapter,n.offset].join('/'),n);
}
for(const row of report.references.rows){
 const g=scanChna(chapters,{chapter:row.chapter,sceneChapter:row.sceneChapter,offset:row.offset},rawChapter);
 assert(g.complete);
 for(const n of g.nodes)if([0x0d,0x16].includes(n.opcode))nodes.set([n.chapter,n.sceneChapter,n.offset].join('/'),n);
}
const worldTime=[],random=[];
function target(ref,n){
 const a=resolveScriptId(ref,n.sceneChapter,n.chapter);
 return {chapter:a.chapter,offset:a.kind==='index'?chapters.get(a.chapter).entryOffset(a.value):a.value};
}
for(const n of nodes.values()){
 const i=inspectScript(chapters.get(n.chapter),n.offset,1)[0],seed=createScriptState();
 if(i.kind==='command'&&i.opcode===0x16){
  const [hour,minute,ref]=i.operands;
  const seeds=[{hour,minute},{hour:hour+1,minute:0}];
  if(minute>0)seeds.push({hour,minute:minute-1});
  else if(hour>0)seeds.push({hour:hour-1,minute:59});
  for(const t of seeds){
   const reached=t.hour>hour||t.hour===hour&&t.minute>=minute;
   const vm=new ScriptVM(chapters,{chapter:n.chapter,kind:'offset',value:n.offset},seed,{sceneChapter:n.sceneChapter,worldTime:t,instructionLimit:1});
   vm.run();assert.equal(vm.trace.length,1);
   const expected=reached?target(ref,n):{chapter:n.chapter,offset:i.nextOffset};
   assert.deepEqual({chapter:vm.activeChapter,offset:vm.scriptOffset},expected);
   assert.deepEqual(vm.snapshot,seed);worldTime.push({chapter:n.chapter,sceneChapter:n.sceneChapter,offset:n.offset,time:t,reached,target:expected});
  }
 }else if(i.kind==='random'){
  const selected=new Map();
  for(let cursor=0;cursor<8192;cursor+=4){
   const draw=new OriginalRandom(randomStream,cursor).draw(i.count);
   if(!selected.has(draw.remainder))selected.set(draw.remainder,draw);
  }
  assert.equal(selected.size,i.count);
  for(const draw of selected.values()){
   const vm=new ScriptVM(chapters,{chapter:n.chapter,kind:'offset',value:n.offset},seed,{sceneChapter:n.sceneChapter,random:{stream:randomStream,cursor:draw.cursor},instructionLimit:1});
   vm.run();assert.equal(vm.trace.length,1);assert.deepEqual(vm.randomDraws,[draw]);
   const expected=target(i.targets[draw.remainder],n);
   assert.deepEqual({chapter:vm.activeChapter,offset:vm.scriptOffset},expected);
   assert.deepEqual(vm.snapshot,seed);
   random.push({chapter:n.chapter,sceneChapter:n.sceneChapter,offset:n.offset,draw,target:expected});
  }
 }
}
assert(worldTime.length>30);assert(random.length>=6);
// Execute the original 17 opcode at its raw boundary, with an explicit
// original GF player pose and spawn anchor in an isolated fixture.
const e=catalog.entry(478),g=loadGrid(e),w=new SceneWorld(catalog),slot=13,sec=w.editHeader(e.headerOffset),r=sec.records[slot];
const program=vm.archive(r.field12).scan(r.field12),i=program.instructions.find(i=>i.opcode===17);
assert(i);r.field08=0;r.field20=(i.address-program.start)&65535;
const pose=animations.begin(23,e.direction,{spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1},true).cursor.frame;
validateFrame(pose);
const viewportX=Math.max(0,Math.min(g.width-40,offsetToTile(g,e.spawnOffset).x-20))*8;
let state=rt.create(w,478,globals,{offset:e.spawnOffset,width:3,height:1},{viewportX,randomCursor:5052}),q;
for(let j=0;j<30;j++){q=rt.tick(state,slot);assert.notEqual(q.kind,'blocked',q.reason);state=q.state;if(q.kind==='script')break;}
assert.equal(q.kind,'script');assert.equal(state.pendingScript.reference,116);
const session=new MapwScriptSession(rt,state,chapters,createScriptState(),{player:{id:1,animation:23,direction:e.direction,frame:pose},requestWorldUpdates:true});
const event=session.run();
assert.equal(event.kind,'stopped');assert.match(event.reason,/0x13/);
assert.deepEqual(session.trace.map(t=>t.opcode),[0x55,0x0b,0x15,0x13]);
assert.deepEqual(session.scriptDraft.flags,[152]);assert.deepEqual(state.globals.flags,[]);assert.throws(()=>session.finish());
const facing={scene:478,program:370,reference:116,testActivation:true,testPlayer:true,trace:session.trace.map(t=>({chapter:t.chapter,offset:t.offset,opcode:t.opcode})),nextBlocker:event.reason,stagedFlags:session.scriptDraft.flags};
// The previously stopped CHNA9/902 hidden-template event now yields
// an explicit world update service request. It is NOT auto-acknowledged.
const frameRequests=[];
for(const slot of [58,59]){
 const e=catalog.entry(200),w=new SceneWorld(catalog),sec=w.editHeader(e.headerOffset);sec.records[slot].field08=0;
 let s=rt.create(w,200,globals,{offset:sec.prefixValues[slot],width:1,height:1},{viewportX:0,randomCursor:5052});
 for(let j=0;j<30;j++){const q=rt.tick(s,slot);assert.notEqual(q.kind,'blocked',q.reason);s=q.state;if(q.kind==='script')break;}
 assert.equal(s.pendingScript.reference,902);
 const vm=new MapwScriptSession(rt,s,chapters,createScriptState(),{requestWorldUpdates:true}),ev=vm.run();
 assert.deepEqual(ev,{kind:'wait',ticks:0,frame:'update',requiresWorldUpdate:true});
 assert.throws(()=>vm.advance());assert.throws(()=>vm.finish());
 frameRequests.push({scene:200,slot,reference:902,testActivation:true,event:ev});
}
const result={scope:'Original opcode-isolation probes and explicitly seeded MAPW request fixtures; not DOS differential or completed scene/battle integration',worldTime,random,facing,frameRequests,counts:{worldTime:worldTime.length,random:random.length}};
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({counts:result.counts,facing,frameRequests},null,2));
