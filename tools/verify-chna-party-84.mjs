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
partySeed.count=0;
const presentationSeed={defaultFrameDelay:new DataView(sm.buffer,sm.byteOffset,sm.byteLength).getUint32(4,true),frameDelay:new DataView(sm.buffer,sm.byteOffset,sm.byteLength).getUint32(4,true),fadeStep:4,cursorGuard:false,cursorEnabled:true,hudSuppressed:false,paletteCurrent:[128,128,128]};
const rt=new MapwWorldRuntime(vm,{loadGrid,loadPalette:e=>Array.from(loadMap(e).tiles.palette6),animations,validateFrame,randomStream,recruitment:id=>recruitmentCatalog.profile(id)});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};



import {ChnaWorldSession,CHNA_SHARED_OPS} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,chnaLoads:s.chnaLoads,chnaLeadHidden:s.chnaLeadHidden,packedSweeps:s.packedSweeps,chnaControls:s.chnaControls,elapsedSubtick:s.elapsedSubtick,chnaPalette:s.chnaPalette,chnaParty:s.chnaParty,chnaAudio:s.chnaAudio,chnaPresentation:s.chnaPresentation,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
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
const rows=readRecruitmentRows(sm),profiles=[];
const growth=new GrowthCatalog(read('ORC.EXE'));
assert.equal(rows.length,33);
for(const row of rows){
 const r=recruitmentCatalog.profile(row.entityId),g=growth.rows(row.entityId)[row.level-1];
 assert.deepEqual([r.profile.hp,r.profile.mp,...r.profile.base],[g.hp,g.mp,g.attack,g.defense,g.rate]);
 assert.deepEqual(r.skills,row.skillSlots);assert.deepEqual(r.profile.equipment,[6,6,6,6]);
 profiles.push({id:row.entityId,level:row.level,hp:g.hp,mp:g.mp,skillSlots:r.skills.length});
}
const original=JSON.parse(fs.readFileSync(new URL('../docs/validation/chna-audit-79.json',import.meta.url),'utf8'));
const locations=new Map();
for(const row of original.references.rows){
 const g=scanChna(chapters,{chapter:row.chapter,sceneChapter:row.sceneChapter,offset:row.offset},raw=>catalog.entry(raw/2).headerByte14);
 for(const n of g.nodes){
  if(n.opcode!==0x43)continue;
  const k=n.chapter+'/'+n.offset;
  if(!locations.has(k))locations.set(k,{chapter:n.chapter,offset:n.offset,scene:row.scene,args:inspectScript(chapters.get(n.chapter),n.offset,1)[0].operands});
 }
}
const candidates=[...locations.values()].filter(x=>{
 const e=catalog.entry(x.scene);
 return e.entities.records.some((r,i)=>i>=5&&r.field00===x.args[0]&&![3,8,9,13,14].includes(r.field08));
});
const probes=[];
for(const x of candidates){
 const e=catalog.entry(x.scene),id=x.args[0],source=e.entities.records.findIndex(r=>r.field00===id);
 const f=seed(e,source,x.offset);
 const s=rt.seedChna(f.s,f.player,f.camera,0,{party:partySeed});
 const before=packed(s),q=rt.chnaCommand(s,source,0x43,x.args);
 assert.deepEqual(packed(s),before);
 if(q.kind==='blocked'){probes.push({...x,source,result:q.kind,reason:q.reason});continue;}
 const dest=q.state.world.entry(x.scene).entities;
 assert.equal(q.state.chnaParty.count,1);assert.equal(q.state.chnaParty.slots[0].id,id);
 assert.equal(dest.records[source].field08,3);assert.equal(dest.records[0].field00,id);assert.equal(dest.records[0].field08,17);
 assert.equal(dest.prefixValues[0],e.entities.prefixValues[source]);
 assert.deepEqual(q.state.chnaParty.slots[0].skills,recruitmentCatalog.profile(id).skills);
 probes.push({...x,source,result:q.kind,hp:q.state.chnaParty.slots[0].hp,mp:q.state.chnaParty.slots[0].mp});
}
// Original CHNA7 has a consecutive four-character 43 sequence,
// at the actual source scene; execute all four on the same draft.
const four=candidates.filter(x=>x.scene===552&&x.chapter===7&&x.offset>=54881&&x.offset<=54899).sort((a,b)=>a.offset-b.offset);
assert.equal(four.length,4);
const f=seed(catalog.entry(552),10,four[0].offset);
let state=rt.seedChna(f.s,f.player,f.camera,0,{party:partySeed}),fourResult=[];
const before=packed(state);
const originalState=state;
for(const x of four){
 const q=rt.chnaCommand(state,10,0x43,x.args);
 fourResult.push({id:x.args[0],result:q.kind,reason:q.reason});
 if(q.kind==='blocked')break;
 state=q.state;
}
assert.deepEqual(packed(originalState),before);
const report={scope:'Original SM0 recruitment rows, ORC growth, original CHNA43 boundaries and original source actors; empty follower test seed, not natural game progress',profiles,original43Addresses:locations.size,probes,fourResult,finalRoster:state.chnaParty.slots.slice(0,state.chnaParty.count).map(s=>s.id)};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({profiles:profiles.length,original43Addresses:locations.size,probes,fourResult,finalRoster:report.finalRoster},null,2));
