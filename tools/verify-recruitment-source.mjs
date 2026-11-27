import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {ChapterScripts,inspectScript,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {readSceneTriggers,enteredTriggers} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {readDosState} from '../.lsk-check/src/core/save/DosSave.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {readRecruitmentDefaults,projectRecruitmentSeed} from '../.lsk-check/src/core/battle/RecruitmentSeed.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const maps=new LskArchive(read('MAP/SMMAP.LSK')),scenes=new SceneCatalog(read('MAPA.EXE')),scene=scenes.entry(200);
const grid=loadSceneMap(maps,scene).grid,regions=readSceneTriggers(scenes,scene,grid).filter(r=>[15,16,17].includes(r.index));
assert.deepEqual(regions.map(r=>r.action.scriptId),[238,239,242]);
assert.equal(scene.headerOffset,scenes.entry(498).headerOffset);
const c2=new ChapterScripts(read('CHNA2.EXE')),c5=new ChapterScripts(read('CHNA5.EXE'));
const entry=inspectScript(c2,c2.entryOffset(238),1)[0];
assert.deepEqual(entry,{kind:'jump',offset:0x2a52,target:502,nextOffset:0x2a56});
assert.deepEqual(resolveScriptId(entry.target,2),{chapter:5,kind:'index',value:2});
assert.equal(c5.entryOffset(2),0x61c7);
const c=(p)=>inspectScript(c5,p,1)[0];
assert.deepEqual(c(0x61c7).operands,[0,0xdfa1]);assert.deepEqual(c(0x61cd).operands,[309,0x68fb]);
assert.deepEqual(c(0x68fb).operands,[311,0x68f3]);assert.deepEqual(c(0x6901).operands,[310,0x690b]);
assert.deepEqual(c(0x690b).operands,[311,1]);
const instructions=[];
let p=0x690b;
for(let n=0;n<256&&p<=0x70dc;n++){
 const i=c(p);assert.notEqual(i.kind,'unsupported',JSON.stringify(i));instructions.push(i);p=i.nextOffset;
}
assert.equal(p,0x70e0);
assert.deepEqual(c(0x6991).operands,[435,65535,65496]);
assert.deepEqual(c(0x69a3).operands,[435,0x69ad]);
assert.equal(c(0x69a9).target,0x6999);
const notice=c(0x7045);assert.equal(notice.kind,'dialogue');assert.equal(notice.value.speaker,'screen');
assert.deepEqual(notice.value.screenPosition,{x:155,y:80});assert.equal(notice.value.dialogue.text.trim(),'大米正式加入行列！');
assert.deepEqual(c(0x706c).operands,[71,0,3400]);assert.deepEqual(c(0x7074).operands,[0,62,3400]);
assert.deepEqual(c(0x7082).operands,[435,381]);
assert.deepEqual(c(0x7088).operands,[400,0x8008,465,2]);assert.deepEqual(c(0x7092).operands,[400,0x8008,466,2]);
assert.deepEqual(c(0x70c0).operands,[315,1]);assert.equal(c(0x70dc).target,0x68f3);
assert.equal(c(0x68f9).kind,'end');
const raw=read('SAVE/SM0.SAV'),save=readDosState(raw),battle=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE'));
const defaults=readRecruitmentDefaults(raw,435),profile=projectRecruitmentSeed(defaults,battle.growth(),items);
assert.deepEqual(defaults,{entityId:435,level:1,experience:0,field6D871:202,field6D8AD:2});
assert.deepEqual([profile.hp,profile.mp,...profile.base],[19,5,6,4,20]);
assert.deepEqual(profile.equipment,save.equipmentSlots[0].equipment);
assert.deepEqual(profile.base,save.equipmentSlots[0].base);
assert.deepEqual(profile.calculated,save.equipmentSlots[0].calculated);
assert.equal(profile.actionId,save.equipmentSlots[0].actionId);
assert.equal(profile.effectMask,save.equipmentSlots[0].effectMask);
assert.equal(profile.hp,save.combatProfiles[0].maxHp);assert.equal(profile.mp,save.combatProfiles[0].maxMp);
assert.equal(save.followers[0].entityId,435);assert.equal(save.followers[0].field12,381);
assert.deepEqual([309,310,311,315,525].map(n=>save.state.flags.includes(n)),[true,true,true,false,false]);
assert.equal(readRecruitmentDefaults(raw,65534),undefined);
console.log(JSON.stringify({policy:'Static original branch verification, numerical recruitment seed only; not a natural recruitment execution',
 scene:scene.id,header:scene.headerOffset,regions,entry,globalScript502:{chapter:5,index:2,offset:0x61c7},
 branchConditions:{flag0:false,flag309:true,flag310:true,flag311:false},
 recruitmentBranch:{start:0x690b,end:0x70e0,instructionCount:instructions.length,
 dialogues:instructions.filter(i=>i.kind==='dialogue').length,notice:notice.value.dialogue.text.trim(),join:c(0x7082),sets315:c(0x70c0),
 trace:instructions.map(i=>i.kind==='dialogue'?{kind:'dialogue',offset:i.value.offset,opcode:i.value.opcode}:i.kind==='command'?{kind:'command',offset:i.offset,opcode:i.opcode,operands:i.operands}:i)},
 originalSave:{scene:save.sceneId,flags:[309,310,311,315,525].map(n=>({id:n,set:save.state.flags.includes(n)})),follower:save.followers[0]},
 defaults,profile,verifiedSavedStats:true},null,2));
