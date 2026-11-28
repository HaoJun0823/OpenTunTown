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
const rt=new MapwWorldRuntime(vm,{loadGrid,loadPalette:e=>Array.from(loadMap(e).tiles.palette6),animations,validateFrame,randomStream,recruitment:(id,override)=>recruitmentCatalog.profile(id,override)});
const globals={flags:[],variables:Array(15).fill(0),worldTime:{hour:10,minute:0},elapsedTime:{hours:0,minutes:0},mapFlags:0,palette:{base:[128,128,128],target:[128,128,128],transition:0}};



import {ChnaWorldSession,CHNA_SHARED_OPS} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
const chapters=new Map();
for(let i=0;i<=16;i++){const n=chapterFilename(i);if(fs.existsSync(path.join(process.argv[2],n)))chapters.set(i,new ChapterScripts(read(n)));}
assert.equal(chapters.size,15);
const packed=s=>({entryId:s.entryId,globals:s.globals,actors:s.actors,pathPool:s.pathPool,randomCursor:s.randomCursor,viewportX:s.viewportX,patches:s.patches,pendingScript:s.pendingScript,resumeProximity:s.resumeProximity,activeChapter:s.activeChapter,chnaLead:s.chnaLead,chnaCamera:s.chnaCamera,chnaSweepPhase:s.chnaSweepPhase,chnaTemporaryLead:s.chnaTemporaryLead,chnaLoads:s.chnaLoads,chnaLeadHidden:s.chnaLeadHidden,packedSweeps:s.packedSweeps,chnaControls:s.chnaControls,elapsedSubtick:s.elapsedSubtick,chnaPalette:s.chnaPalette,chnaParty:s.chnaParty,chnaAudio:s.chnaAudio,chnaPresentation:s.chnaPresentation,edits:s.world.exportEdits(),music:s.world.exportHuntMusic()});
const initialFrame={spriteId:1,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,tileOffsetX:0,tileOffsetY:0,footprintWidth:3,footprintHeight:1};
function seed(e,slot,reference,world=new SceneWorld(catalog)){
 const g=loadGrid(e),p=offsetToTile(g,e.spawnOffset),direction=[0,2,4,6].includes(e.direction)?e.direction:2;
 const step=animations.begin(23,direction,initialFrame,true),frame=step.cursor.frame;validateFrame(frame);
 const camera={x:Math.max(0,Math.min(g.width-40,p.x-20)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
 const s=rt.create(world,e.id,globals,{offset:e.spawnOffset,width:frame.footprintWidth,height:frame.footprintHeight},{viewportX:camera.x*8,randomCursor:5052});
 s.pendingScript={scene:e.id,slot,reference,cause:'proximity'};
 return {s,player:{id:1,animation:23,direction,frame,cursor:step.cursor},camera,sweepPhase:0};
}

const readOp=(chapter,offset,opcode)=>{
 const i=inspectScript(chapters.get(chapter),offset,1)[0];assert.equal(i.opcode,opcode);return i.operands;
};
function seeded(scene,slot,reference){
 const f=seed(catalog.entry(scene),slot,reference);
 return rt.seedChna(f.s,f.player,f.camera,0,{party:partySeed,controls:{control:4},packedSweeps:true});
}
function requireAdvanced(q){assert.equal(q.kind,'advanced',q.reason);return q.state;}
function roster(s){return s.chnaParty.slots.slice(0,s.chnaParty.count).map(p=>p.id);}
function snapshot(s){return packed(s);}
const start=seeded(552,10,54881),before=snapshot(start),recruits=[];
let s=start;
for(const offset of [54881,54887,54893,54899]){
 const args=readOp(7,offset,0x43),q=rt.chnaCommand(s,10,0x43,args);
 s=requireAdvanced(q);recruits.push({offset,args,roster:roster(s)});
}
assert.deepEqual(roster(s),[26,11,397,358]);assert.deepEqual(snapshot(start),before);
const loadedBefore=snapshot(s),originalLoad=readOp(7,54973,0x27);
const load=rt.chnaTransition(s,originalLoad),dest=requireAdvanced(load);
assert.deepEqual(snapshot(s),loadedBefore);assert.equal(dest.entryId,531);
assert.deepEqual(roster(dest),roster(s));
const e=catalog.entry(dest.entryId),section=dest.world.entry(dest.entryId).entities;
for(let i=0;i<4;i++){
 const f=s.chnaParty.followers[i],r=section.records[i];
 assert.equal(r.field00,f.id);assert.equal(r.field12,f.behavior);assert.equal(r.field14,f.conversation);
 assert.equal(r.field16,f.animation);assert.equal(r.field20,0);assert.equal(r.field08,e.flags&0x8000?3:17);
 assert.equal(section.prefixValues[i],e.spawnOffset);assert.equal(dest.actors[i].pathSlot,undefined);
 assert.equal(dest.world.entry(552).entities.records[i].field00,0);
}
const loadReport={chapter:7,offset:54973,args:originalLoad,event:load.events.find(e=>e.kind==='scene-load'),roster:roster(dest),positions:section.prefixValues.slice(0,4),types:section.records.slice(0,4).map(r=>r.field08)};
// Dismissal operands come from actual script addresses in other
// original rooms. This exercises the service on an explicit four-slot
// seed; it is NOT a claim those scripts naturally ran in room 531.
let after=dest,bag=[{id:151,count:98}],removals=[];
for(const [chapter,offset] of [[11,52314],[11,53580],[11,53576],[11,36659]]){
 const [id]=readOp(chapter,offset,0x54),index=roster(after).indexOf(id);
 assert(index>=0);
 // Explicitly alter numerical test values to make native equipment
 // return and growth writeback observable. These aren't story rewards.
 const fixture=rt.seedChna(after,undefined,undefined);
 const member=fixture.chnaParty.slots[index];member.equipment[0]=151;member.equipment[1]=218;
 member.experience+=1;
 const before=packed(fixture),old=structuredClone(member),expected=roster(fixture).filter(x=>x!==id);
 const q=rt.chnaDismiss(fixture,id,bag);after=requireAdvanced(q.result);bag=q.inventory;
 assert.deepEqual(packed(fixture),before);
 assert.deepEqual(roster(after),expected);
 assert.deepEqual(after.chnaParty.recruitmentOverrides[id],{level:old.level,experience:old.experience,skills:old.skills});
 assert.deepEqual(after.world.entry(after.entryId).entities.records.slice(0,expected.length).map(r=>r.field00),expected);
 assert.equal(after.world.entry(after.entryId).entities.records[expected.length].field00,0);
 removals.push({chapter,offset,id,index,roster:expected,bag,override:after.chnaParty.recruitmentOverrides[id]});
}
assert.equal(after.chnaParty.count,0);assert.deepEqual(bag,[{id:151,count:99},{id:218,count:4}]);
// Verify the original Rice follow behavior independently from the
// rest of the plot and verify that a subsequent recruitment reads a
// mutated resident row, not the old resource default.
let rice=seeded(200,26,28802);
const args=readOp(5,28802,0x43);rice=requireAdvanced(rt.chnaCommand(rice,26,0x43,args));
const follow=[];let q=rice;const initial=packed(rice);
delete q.pendingScript;delete q.resumeProximity;
for(let i=0;i<120;i++){
 const next=rt.tick(q,0);
 if(next.kind==='blocked'||next.kind==='script'){follow.push({result:next.kind,reason:next.reason,opcode:next.opcode});break;}
 follow.push({result:next.kind,opcode:next.opcode,position:next.state.world.entry(200).entities.prefixValues[0],moves:next.events.filter(e=>e.kind==='move').length});
 q=next.state;
}
const original=seeded(200,26,28802),first=requireAdvanced(rt.chnaCommand(original,26,0x43,args));
first.chnaParty.slots[0].level=2;first.chnaParty.slots[0].experience=10;first.chnaParty.slots[0].skills[0]=8;
const dismissWord=readOp(6,16137,0x54);
const left=rt.chnaDismiss(first,dismissWord[0],[]),leftState=requireAdvanced(left.result);
// Explicit test reactivation of the actual original hidden source,
// not a synthetic NPC or replacement script.
leftState.world.editHeader(catalog.entry(200).headerOffset).records[26].field08=catalog.entry(200).entities.records[26].field08;
const rejoined=requireAdvanced(rt.chnaCommand(leftState,26,0x43,args)),member=rejoined.chnaParty.slots[0];
const growth=new GrowthCatalog(read('ORC.EXE')).rows(435)[1];
assert.equal(member.level,2);assert.equal(member.experience,10);assert.equal(member.skills[0],8);assert.equal(member.hp,growth.hp);assert.equal(member.mp,growth.mp);
const report={scope:'Original raw recruit/load/remove operands and actual map/GF/ORC/SM resources; explicit isolated fixture, not natural plot or complete DOS differential',
 recruits,load:loadReport,removals,finalBag:bag,follow:{ticks:follow.length,steps:follow,moveCount:follow.reduce((a,b)=>a+(b.moves??0),0)},
 rejoin:{id:435,level:member.level,experience:member.experience,hp:member.hp,mp:member.mp,skills:member.skills}};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,follow:{ticks:report.follow.ticks,moveCount:report.follow.moveCount,last:follow.at(-1)}},null,2));
