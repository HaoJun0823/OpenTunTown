import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {BattleRuntime,alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {readDosState} from '../.lsk-check/src/core/save/DosSave.js';
import {readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {ChapterScripts,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {projectGrowth} from '../.lsk-check/src/core/battle/GrowthCatalog.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n))),cat=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE')),scenes=new SceneCatalog(read('MAPA.EXE')),save=readDosState(read('SAVE/SM0.SAV')),stream=readRandomStream(read('TunTown.EXE'));
const growth=cat.growth(),animations=new AnimationCatalog(read('MAPZ.EXE')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const checkedFrames=new Map();
const validateFrame=f=>{const key=f.spriteId+'/'+f.frameIndex;if(!checkedFrames.has(key))checkedFrames.set(key,new SpriteArchive(wsk.decode(f.spriteId)).frame(f.frameIndex));};
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-G]\.EXE$/.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const world=new SceneWorld(scenes),state=createScriptState(1000),results=[];
for(const [scene,encounter,source,currentEntity] of [[692,141,{chapter:16,kind:'index',value:43},9],[78,1,{chapter:2,kind:'offset',value:0x384a},34]]){
 const vm=new ScriptVM(chapters,source,state,{sceneChapter:scenes.entry(scene).headerByte14,scene:{world,entryId:scene,currentEntity,previewPlayerId:1,playerDirection:2,animations,validateFrame}});
 const request=vm.run();
 if(request.kind!=='battle')throw new Error(JSON.stringify(request));
 const rt=new BattleRuntime(cat,cat.encounter(encounter),vm.sceneSnapshot.world.entry(scene),save,stream);
 for(let i=0;i<200&&!rt.snapshot.outcome&&!rt.snapshot.blocked;i++){
    rt.advance(10000);const s=rt.snapshot;
    if(s.ready.party)rt.attackParty(s.enemies.find(alive).key);else if(s.ready.enemy){if(rt.actEnemy(items).kind==='blocked')break;}else break;
    rt.complete();
 }
 const result=rt.settlement(),events=[];
 let e=vm.resumeBattlePreview(request,result);events.push(e);
 for(let i=0;i<15&&(e.kind==='dialogue'||e.kind==='wait');i++){e=vm.advance();events.push(e);}
 results.push({scene,encounter,source,request,result,events,trace:vm.trace,preview:vm.previewOnly,committedSeed:state,draft:vm.snapshot,worldEdits:world.changedHeaders,explicitFrames:vm.sceneSnapshot.explicitFrames,sounds:vm.sceneSnapshot.sounds});
}

assert.equal(growth.ids.length,34);assert.equal(growth.tableCount,24);assert.equal(growth.rowCount,561);
assert.deepEqual(growth.rows(1).slice(0,3).map(x=>[x.experience,x.hp,x.learnItem]),[[0,21,6],[4,23,9],[10,25,6]]);
const grown=projectGrowth(growth.rows(1),1,0,10);
assert.equal(grown.levelAfter,3);assert.equal(grown.hpIncrease,4);assert.equal(grown.mpIncrease,3);
assert.equal(grown.attackIncrease,2);assert.equal(grown.defenseIncrease,1);
assert.deepEqual(grown.learning,[{level:2,itemId:9}]);
const [loss,win]=results;
assert.equal(loss.request.encounterId,141);assert.equal(loss.result.outcome,1);assert.equal(loss.result.actions,4);
assert.equal(loss.result.reward,undefined);assert.equal(loss.result.rngCursor,92);
assert.deepEqual(loss.result.party.map(a=>a.entityId),[435,0,0,0,1]);
assert.deepEqual(loss.result.enemyReset.map(e=>[e.entityId,e.hpAfter]),[[6000,200],[6001,120],[6002,200]]);
assert.deepEqual(loss.trace.slice(-2).map(x=>[x.chapter,x.offset,x.opcode]),[[16,3458,0x47],[16,3460,0x25]]);
assert.equal(loss.events[0].kind,'stopped');assert(loss.events[0].reason.includes('restoration boundary'));
assert.equal(win.result.outcome,2);assert.deepEqual(win.result.reward,{money:20,totalExperience:4,experiencePerSurvivor:2,creativePoints:3,survivors:2});
assert.deepEqual(win.result.enemyReset.map(e=>[e.hpAfter,e.type3OnVictory]),[[20,true],[15,true]]);
assert.deepEqual(win.result.party.filter(a=>a.eligible).map(a=>[a.sourceSlot,a.growth.experienceAfter,a.growth.levelAfter]),[[0,2,1],[4,2,1]]);
assert.equal(win.events[0].kind,'dialogue');assert.equal(win.events[0].text,'大姊，這小子還真厲害！');
assert.equal(win.events[1].kind,'dialogue');assert.equal(win.events[1].text,'哼，下次我們再還牠們顏色，走！');
assert.equal(win.events[2].kind,'dialogue');assert.equal(win.events[2].text,'好辛苦！\n看來我應該加強作戰工具…');
assert.equal(win.events[3].kind,'stopped');assert(win.events[3].reason.includes('0x48'));
assert.equal(win.draft.money,1020);assert.equal(win.trace.filter(t=>t.opcode===0x56).length,5);
assert(win.sounds.some(e=>e.sound.kind==='play'&&e.sound.id===12&&e.sound.parameter===1));
for(const c of results){assert(c.preview);assert.equal(c.committedSeed.money,1000);assert.deepEqual(c.worldEdits,[]);}
console.log(JSON.stringify({growth:{ids:growth.ids,tableCount:growth.tableCount,rowCount:growth.rowCount,
  hero:growth.rows(1).slice(0,5),companion:growth.rows(435).slice(0,5),isolatedAward10:grown},
  policy:'Only completed original-data runtime results; scene 692 real entity script; scene 78 manually bound original CHNA2 cursor 0x384A; no commit or DOS full restoration',
  results},null,2));
