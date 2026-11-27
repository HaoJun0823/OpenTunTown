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
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,chnaLoads:s.chnaLoads,chnaLeadHidden:s.chnaLeadHidden,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}

import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
const report=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const previous=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-world-81.json',import.meta.url),'utf8'));
const changed=[];
for(let i=0;i<report.details.length;i++){
 const row=report.details[i],before=previous.details[i];
 if(!before.shared.reason?.includes('0x27'))continue;
 assert.equal(row.shared.result,'end');assert.equal(row.shared.commit,true);
 assert.equal(row.shared.loads.length,1);const event=row.shared.loads[0],dest=catalog.entry(event.raw/2),g=loadGrid(dest);
 assert.equal(event.mode,'ordinary');assert.equal(event.from,row.scene);assert.equal(event.to,dest.id);
 assert.equal(row.shared.finalScene,dest.id);assert.equal(event.spawn,dest.spawnOffset);assert.equal(event.direction,dest.direction);
 assert.equal(row.shared.finalLead.offset,dest.spawnOffset);
 const t=offsetToTile(g,dest.spawnOffset);
 assert.equal(row.shared.finalCamera.x,Math.max(0,Math.min(g.width-40,t.x-18)));
 assert.equal(row.shared.finalCamera.y,Math.max(0,Math.min(g.height-25,t.y-12)));
 assert.equal(event.hiddenLead,!!(dest.flags&0x8000));
 changed.push({scene:row.scene,slot:row.slot,reference:row.reference,destination:dest.id,header:dest.headerOffset,
  hidden:event.hiddenLead,packedTargets:event.packedTargets,releasedPaths:event.releasedPaths,committed:true});
}
assert.equal(changed.length,22);
const graphAudit=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-audit-79.json',import.meta.url),'utf8'));
const instructions=new Map(),suffixCounts={};
for(const row of graphAudit.references.rows){
 const graph=scanChna(chapters,{chapter:row.chapter,sceneChapter:row.sceneChapter,offset:row.offset},raw=>catalog.entry(raw/2).headerByte14);
 for(const n of graph.nodes){
  const k=n.chapter+'/'+n.offset;if(n.opcode!==0x27||instructions.has(k))continue;
  const i=inspectScript(chapters.get(n.chapter),n.offset,1)[0];
  instructions.set(k,i);
  const mode=({[0x474f]:'GO',[0x5354]:'TS',[0x4e42]:'BN',[0x544d]:'MT'})[i.operands[1]]??'ordinary';
  suffixCounts[mode]=(suffixCounts[mode]??0)+1;
 }
}
const cases=[
 {scene:143,chapter:2,offset:35049,mode:'GO',destination:480,expected:'end',commit:true},
 {scene:216,chapter:5,offset:29514,mode:'GO',destination:505,expected:'stopped',secondDestination:506},
 {scene:988,chapter:16,offset:10711,mode:'BN',destination:991,expected:'stopped'},
 {scene:201,chapter:1,offset:15461,mode:'TS',destination:511,expected:'stopped'},
 {scene:140,chapter:13,offset:21007,mode:'ordinary',destination:902,expected:'end',commit:true}
];
const suffixProbes=[];
for(const x of cases){
 const i=instructions.get(x.chapter+'/'+x.offset);assert(i);assert.equal(i.operands[0]/2,x.destination);
 const entry=catalog.entry(x.scene),slot=entry.entities.records.findIndex((r,i)=>i>=5&&r.field00);
 const f=seed(entry,slot,x.offset);f.s.activeChapter=x.chapter;
 const before=packed(f.s);
 const audio={current:Array.from({length:10},(_,i)=>i+100),saved:Array.from({length:10},(_,i)=>i+200)};
 const script={...createScriptState(1000),audio:structuredClone(audio)};
 const session=new ChnaWorldSession(rt,f.s,chapters,script,{player:f.player,camera:f.camera,sweepPhase:0});
 let ev=session.run(),reason;
 for(let j=0;j<20&&['dialogue','choice','wait'].includes(ev.kind);j++){
  try{ev=ev.kind==='choice'?session.choose(0):ev.kind==='wait'&&ev.requiresWorldUpdate?session.advanceWorldFrame():session.advance();}
  catch(error){reason=String(error);break;}
 }
 const loads=session.events.filter(e=>e.kind==='scene-load');
 assert.equal(loads[0].mode,x.mode);assert.equal(loads[0].to,x.destination);assert.equal(ev.kind,x.expected);
 if(x.mode==='GO'){
  const d=catalog.entry(x.destination),target=resolveScriptId(i.operands[2],d.headerByte14,x.chapter);
  assert.equal(session.trace[1].chapter,target.chapter);
  assert.equal(session.trace[1].offset,target.kind==='index'?chapters.get(target.chapter).entryOffset(target.value):target.value);
 }else assert.equal(session.trace[1].chapter,x.chapter);
 if(x.mode==='TS')assert.deepEqual(session.scriptDraft.audio,audio);
 if(x.mode==='BN')assert.equal(loads[0].exitPresentation,false);
 if(x.secondDestination)assert.equal(loads[1].to,x.secondDestination);
 const draft=session.worldDraft;let commit=false,commitReason;
 if(x.commit){
  const q=session.finish();assert.equal(q.world.kind,'advanced',q.world.reason);commit=true;
  assert.equal(q.world.state.entryId,loads.at(-1).to);
  assert.equal(q.world.state.activeChapter,session.trace.at(-1).chapter);
 }else assert.throws(()=>session.finish());
 assert.deepEqual(packed(f.s),before);
 suffixProbes.push({...x,slot,result:ev.kind,commit,reason:reason??ev.reason,loads,
  trace:session.trace.map(t=>({chapter:t.chapter,offset:t.offset,opcode:t.opcode})),
  finalLead:draft.leader,finalCamera:draft.chnaCamera,finalScene:draft.entryId,audio:session.scriptDraft.audio});
}
const out={scope:'Fixed 415 actor-reference test and isolated real instruction boundary probes; original map bytes and frames, no native fade or natural campaign progression',changed,suffixCounts,suffixProbes};
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({changed:changed.length,suffixCounts,suffixProbes:suffixProbes.map(q=>({scene:q.scene,mode:q.mode,destination:q.destination,result:q.result,commit:q.commit,reason:q.reason,finalScene:q.finalScene}))},null,2));
