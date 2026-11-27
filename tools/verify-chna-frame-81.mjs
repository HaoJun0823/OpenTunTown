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
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}

const road=catalog.entry(306),fixture=seed(road,19,459);
let s=rt.seedChna(fixture.s,fixture.player,fixture.camera,0),roadFrames=[];
for(let i=0;i<12;i++){
 const before=packed(s),q=rt.chnaFrame(s,true);assert.deepEqual(packed(s),before);
 if(q.kind==='blocked'){roadFrames.push({kind:q.kind,reason:q.reason});break;}
 const moves=q.events.filter(e=>e.kind==='move');
 roadFrames.push({kind:q.kind,moves:moves.length,frames:q.events.filter(e=>e.kind==='frame').length,phase:q.state.chnaSweepPhase});s=q.state;
}
const e=catalog.entry(478),world=new SceneWorld(catalog),sec=world.editHeader(e.headerOffset),slot=13,r=sec.records[slot],prog=vm.archive(r.field12).scan(r.field12);
const instruction=prog.instructions.find(i=>i.opcode===17);assert(instruction);
r.field08=0;r.field20=(instruction.address-prog.start)&65535;
let f=seed(e,slot,116,world),q;
delete f.s.pendingScript;
for(let i=0;i<30;i++){q=rt.tick(f.s,slot);assert.notEqual(q.kind,'blocked',q.reason);f.s=q.state;if(q.kind==='script')break;}
assert.equal(q.kind,'script');assert.equal(f.s.pendingScript.reference,116);
const m=new ChnaWorldSession(rt,f.s,chapters,createScriptState(),{player:f.player,camera:f.camera,sweepPhase:0});
let ev=m.run(),ackFrames=0,reason;
for(let i=0;i<24;i++){
 try{if(ev.kind==='wait'&&ev.requiresWorldUpdate){ev=m.advanceWorldFrame();ackFrames++;}
 else if(ev.kind==='wait'||ev.kind==='dialogue')ev=m.advance();else if(ev.kind==='choice')ev=m.choose(0);else break;}
 catch(error){reason=String(error);break;}
}
const direct={effects:m.events.reduce((o,e)=>(o[e.kind]=(o[e.kind]??0)+1,o),{}),lead:m.worldDraft.leader,temporary:m.worldDraft.chnaTemporaryLead!==undefined,scene:478,program:370,reference:116,testActivation:true,testPlayer:true,frames:ackFrames,result:ev.kind,reason:reason??ev.reason,
 trace:m.trace.map(x=>({opcode:x.opcode,offset:x.offset})),last:m.trace.at(-1),camera:m.worldDraft.chnaCamera};
const hidden=[];
for(const slot of [58,59]){
 const e=catalog.entry(200),w=new SceneWorld(catalog),sec=w.editHeader(e.headerOffset);sec.records[slot].field08=0;
 const pos=sec.prefixValues[slot],f=seed(e,slot,902,w);
 f.s.leader.offset=pos;f.s.leader.width=1;f.s.leader.height=1;delete f.s.pendingScript;
 // Initial contact test needs a one-cell footprint. Use no party
 // seed here because the packed actor fixture only tests the sweep.
 let s=f.s;
 for(let j=0;j<30;j++){const q=rt.tick(s,slot);assert.notEqual(q.kind,'blocked',q.reason);s=q.state;if(q.kind==='script')break;}
 assert.equal(s.pendingScript.reference,902);
 const vm=new ChnaWorldSession(rt,s,chapters,createScriptState(),{camera:f.camera,sweepPhase:0}),ev=vm.run();
 assert.equal(ev.kind,'wait');assert.equal(ev.requiresWorldUpdate,true);
 const before=packed(vm.worldDraft);let after,reason;
 try{after=vm.advanceWorldFrame();}catch(e){reason=String(e);assert.deepEqual(packed(vm.worldDraft),before);}
 hidden.push({scene:200,slot,reference:902,testActivation:true,result:after?.kind??'blocked-frame',reason:reason??after?.reason,phase:vm.worldDraft.chnaSweepPhase,last:vm.trace.at(-1)});
}
const out={scope:'Explicit test activation and original resource sweep; no DOS renderer or native party/time callback',roadFrames,direct,hidden};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify(out,null,2));
