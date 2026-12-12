import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);


import {newDevelopment} from '../.lsk-check/src/core/item/PdaDevelopment.js';
import {encodeEngineCheckpoint} from '../.lsk-check/src/core/save/EngineCheckpoint.js';
import {calculateEquipment} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
const hash=v=>createHash('sha256').update(v).digest('hex');
const text=fs.readFileSync(process.argv[3],'utf8');
let b=res.restoreCheckpoint(text);
assert.equal(b.exportCheckpoint(),text); // old v1 file unchanged until first allocation
assert.equal(b.committedWorld.entryId,511);
assert.equal(b.frameCount,1637);assert.equal(b.committedScript.money,520);
assert.equal(b.committedWorld.chnaParty.creativePoints,3);
assert(b.fieldItemsAvailable);assert.deepEqual(res.initialDevelopment(),newDevelopment());
const before=b.committedWorld,prior=b.committedScript,initial=b.exportCheckpoint(),tutorials=[];
const expectBlocked=(fn)=>assert.throws(fn);
expectBlocked(()=>b.allocateDevelopment(0));expectBlocked(()=>b.manufactureDevelopment(2));expectBlocked(()=>b.equipFieldItem(4,0,6));
expectBlocked(()=>b.openFieldItems('manufacture'));assert.equal(b.exportCheckpoint(),initial);
function tutorial(flag,call){
 const held=b.committedWorld,s=b.committedScript,frame=b.frameCount;
 call();
 assert.equal(b.phase,'script');assert(!b.committedScript.flags.includes(flag));
 const events=[],plain=hash(renderOriginalGameFrame(res,b.displayWorld).rgba);
 while(b.fieldItemTutorialActive){
   const q=b.event,layers=b.screenText;
   assert.equal(q.kind,'wait');assert(layers.length>0);
   events.push({ticks:q.ticks,input:!!q.inputInterruptible,glyphs:layers[0].glyphs.length,panel:layers[0].panel,
     digest:hash(renderOriginalGameFrame(res,b.displayWorld,undefined,layers).rgba)});
   assert.notEqual(events.at(-1).digest,plain);
   assert.deepEqual(b.committedScript,s);assert.equal(b.frameCount,frame);
   assert.deepEqual(b.committedWorld.chnaParty,held.chnaParty);
   assert.equal(b.committedWorld.randomCursor,held.randomCursor);
   expectBlocked(()=>b.tick(6));expectBlocked(()=>b.talk());expectBlocked(()=>b.exportCheckpoint());
   expectBlocked(()=>b.closeFieldItems());expectBlocked(()=>b.allocateDevelopment(0));
   b.advance();
 }
 assert.equal(b.phase,'field');assert(b.committedScript.flags.includes(flag));assert(b.fieldItemMenuOpen);
 assert.equal(b.frameCount,frame);assert.deepEqual(events.map(e=>[e.ticks,e.input]),[[600,false],[55555,true]]);
 tutorials.push({flag,events});
}
tutorial(53,()=>b.openFieldItems('development'));
assert.deepEqual(b.fieldItemMenu.state,newDevelopment());
assert(!b.fieldInputReady&&!b.checkpointAvailable);
expectBlocked(()=>b.selectFieldItemMode('manufacture'));
const s=b.fieldItemMenu;
expectBlocked(()=>b.allocateDevelopment(0,2));assert.deepEqual(b.fieldItemMenu,s);
b.allocateDevelopment(0,1);
assert.equal(b.fieldItemMenu.creativePoints,2);assert.equal(b.fieldItemMenu.state.groups[0].stage,1);
assert.deepEqual(b.fieldItemMenu.products.map(q=>q.product.id),[151,218,331]);
tutorial(54,()=>b.selectFieldItemMode('manufacture'));
assert.equal(b.fieldItemMenu.money,520);
b.manufactureDevelopment(2);assert.equal(b.fieldItemMenu.money,320);
b.manufactureDevelopment(2,5);assert.equal(b.fieldItemMenu.money,320);
assert.deepEqual(b.committedScript.inventory,[{id:331,count:6}]);
const bag=b.fieldItemMenu;
expectBlocked(()=>b.manufactureDevelopment(3));expectBlocked(()=>b.manufactureDevelopment(0,4));
assert.deepEqual(b.fieldItemMenu,bag);
tutorial(46,()=>b.selectFieldItemMode('equipment'));
const hero=b.committedWorld.chnaParty.slots[4],eq=hero.equipment.slice();
const off=b.equipFieldItem(4,0,6);assert(off.changed);
assert.equal(b.committedWorld.chnaParty.slots[4].equipment[0],6);
assert(b.committedScript.inventory.some(x=>x.id===eq[0]));
const removed=b.fieldItemMenu;
expectBlocked(()=>b.equipFieldItem(1,0,eq[0]));expectBlocked(()=>b.equipFieldItem(4,1,eq[0]));
assert.deepEqual(b.fieldItemMenu,removed);
const on=b.equipFieldItem(4,0,eq[0]);assert(on.changed);
const restoredHero=b.committedWorld.chnaParty.slots[4];
assert.deepEqual(restoredHero,hero);
assert.deepEqual(b.committedScript.inventory,[{id:331,count:6}]);
assert.equal(b.committedWorld.randomCursor,before.randomCursor);
assert.equal(b.frameCount,1637);
const research=b.fieldItemMenu.state;
b.closeFieldItems();assert(b.fieldInputReady&&b.checkpointAvailable);
const saved=b.exportCheckpoint();
b=res.restoreCheckpoint(saved);
assert.equal(b.exportCheckpoint(),saved);
b.openFieldItems('manufacture');assert.equal(b.phase,'field');
assert.deepEqual(b.fieldItemMenu.state,research);assert.equal(b.fieldItemMenu.creativePoints,2);
b.manufactureDevelopment(2,5);assert.equal(b.committedScript.money,320);
b.closeFieldItems();assert.deepEqual(b.committedScript.inventory,[{id:331,count:11}]);
assert.equal(b.committedWorld.chnaParty.slots[4].actionId,hero.actionId);
const checkpoint=b.exportCheckpoint();
assert.equal(res.restoreCheckpoint(checkpoint).exportCheckpoint(),checkpoint);
const parsed=JSON.parse(checkpoint),identity=res.engineCheckpointIdentity;
// Batch179 separated cumulative repeat history from the 99-item stack limit.
// Prove a count of 100 is valid and reject an actual uint32 overflow instead.
const accumulated=structuredClone(parsed.payload);accumulated.development.repeats=[{row:2,count:100}];
const accumulatedText=encodeEngineCheckpoint(accumulated,identity);
assert.equal(res.restoreCheckpoint(accumulatedText).exportCheckpoint(),accumulatedText);
for(const mutate of [
 p=>p.development.groups[0].stage=7,
 p=>p.development.groups[0].progress=99999,
 p=>p.development.produced=[215],
 p=>p.development.repeats=[{row:2,count:0x100000000}],
 p=>{p.script.flags=p.script.flags.filter(f=>f!==54);p.state.globals.flags=p.state.globals.flags.filter(f=>f!==54);}
]){
 const payload=structuredClone(parsed.payload);mutate(payload);
 assert.throws(()=>res.restoreCheckpoint(encodeEngineCheckpoint(payload,identity)));
}
assert.equal(b.exportCheckpoint(),checkpoint);
const report={batch:155,scope:'Actual original field menu host from naturally reached base checkpoint; real CHNA tutorials, research, manufacturing and equipment operations. Modern panel, not DOS layout/timing.',
 tutorials,initial:{cp:3,money:520},final:{cp:b.committedWorld.chnaParty.creativePoints,money:b.committedScript.money,inventory:b.committedScript.inventory},
 development:parsed.payload.development,invalidDevelopmentCheckpointsRejected:5,oldCheckpointExact:true,newCheckpointExact:true,frameHeld:1637,randomHeld:b.committedWorld.randomCursor,
 equipment:{original:eq,removed:off.after,restored:on.after},invalidOperationsRejected:true};
fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');
if(process.argv.includes('--export-local-checkpoint'))fs.writeFileSync(process.argv[4]+'.checkpoint',checkpoint);
console.log(JSON.stringify(report,null,2));
