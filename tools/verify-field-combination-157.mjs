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



import {encodeEngineCheckpoint} from '../.lsk-check/src/core/save/EngineCheckpoint.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {createHash} from 'node:crypto';
const hash=v=>createHash('sha256').update(v).digest('hex');
const catalog=res.combinationCatalog,rows=catalog.recipes();
assert.equal(catalog.rawRows.length,1072);assert.equal(rows.length,520);
assert.equal(catalog.conflictingRows,37);
const pristine=res.diagnosticRoom(511);
assert(pristine.checkpointAvailable);
const initial=pristine.exportCheckpoint();
assert.throws(()=>pristine.openFieldItems('combination'));
assert.throws(()=>pristine.combineFieldItems(450,451));
assert.equal(pristine.exportCheckpoint(),initial);
function fixture(inventory,flags=[50]){
 const payload=JSON.parse(initial).payload;
 payload.script.inventory=inventory.map(x=>({...x}));
 payload.script.flags=flags.slice();payload.state.globals.flags=flags.slice();
 return res.restoreCheckpoint(encodeEngineCheckpoint(payload,res.engineCheckpointIdentity));
}
const valid=rows.filter(r=>r.selectable);
let cases=0;
for(const r of valid){
 const bag=r.first===r.second?[{id:r.first,count:2}]:[{id:r.first,count:1},{id:r.second,count:1}];
 const level=Math.max(1,r.requiredLevel);
 const a=catalog.combine(bag,r.first,r.second,level),z=catalog.combine(bag,r.second,r.first,level);
 assert.deepEqual(a.inventory,[{id:r.result,count:1}]);assert.deepEqual(a.inventory,z.inventory);
 assert.equal(a.creativePointsSpent,0);assert.equal(a.recipe.offset,r.offset);
 assert.throws(()=>catalog.combine([],r.first,r.second,level));
 if(r.requiredLevel>1)assert.throws(()=>catalog.combine(bag,r.first,r.second,r.requiredLevel-1));
 cases++;
}
const conflict=catalog.rawRows.find(r=>catalog.match(r.first,r.second)?.result!==r.result);
assert(conflict);const firstMatch=catalog.match(conflict.first,conflict.second);
assert.notEqual(firstMatch.result,conflict.result);
let b=fixture([{id:450,count:3},{id:451,count:2},{id:452,count:1}]);
assert(b.fieldItemsAvailable);assert.deepEqual(b.fieldItemModes,['combination']);
if(process.argv.includes('--export-local-fixture'))
  fs.writeFileSync(process.argv[3]+'.fixture',b.exportCheckpoint());
assert.throws(()=>b.openFieldItems('development'));
const before=b.committedScript,w=b.committedWorld,frame=b.frameCount;
b.openFieldItems();
assert.equal(b.phase,'script');assert(!b.committedScript.flags.includes(49));
const events=[],plain=hash(renderOriginalGameFrame(res,b.displayWorld).rgba);
while(b.fieldItemTutorialActive){
 const q=b.event,layers=b.screenText;
 assert.equal(q.kind,'wait');assert(layers.length);
 const digest=hash(renderOriginalGameFrame(res,b.displayWorld,undefined,layers).rgba);
 assert.notEqual(digest,plain);
 events.push({ticks:q.ticks,input:!!q.inputInterruptible,glyphs:layers[0].glyphs.length,digest});
 assert.deepEqual(b.committedScript,before);assert.equal(b.frameCount,frame);
 assert.equal(b.committedWorld.randomCursor,w.randomCursor);
 assert.throws(()=>b.combineFieldItems(450,451));assert.throws(()=>b.tick(6));
 assert.throws(()=>b.exportCheckpoint());assert.throws(()=>b.closeFieldItems());
 b.advance();
}
assert.equal(b.phase,'field');assert(b.committedScript.flags.includes(49));
assert.deepEqual(events.map(e=>[e.ticks,e.input]),[[600,false],[55555,true]]);
assert.equal(b.fieldItemMenu.mode,'combination');assert(!b.fieldInputReady&&!b.checkpointAvailable);
const menu=b.fieldItemMenu;
assert(menu.combinations.some(r=>r.first===450&&r.second===451&&r.result===150));
assert(menu.combinations.some(r=>r.first===450&&r.second===452&&r.requiredLevel===2));
assert.throws(()=>b.combineFieldItems(450,452));
assert.throws(()=>b.combineFieldItems(450,450));
assert.throws(()=>b.selectFieldItemMode('manufacture'));
assert.deepEqual(b.fieldItemMenu,menu);
const q=b.combineFieldItems(451,450);
assert.equal(q.recipe.result,150);assert.equal(q.creativePointsSpent,0);
assert.deepEqual(b.committedScript.inventory,[{id:450,count:2},{id:451,count:1},{id:452,count:1},{id:150,count:1}]);
assert.deepEqual(b.committedWorld.chnaParty,w.chnaParty);
assert.equal(b.committedScript.money,before.money);
assert.equal(b.committedWorld.randomCursor,w.randomCursor);assert.equal(b.frameCount,frame);
b.closeFieldItems();assert(b.fieldInputReady&&b.checkpointAvailable);
const saved=b.exportCheckpoint();b=res.restoreCheckpoint(saved);assert.equal(b.exportCheckpoint(),saved);
b.openFieldItems('combination');assert.equal(b.phase,'field');assert(!b.fieldItemTutorialActive);
b.combineFieldItems(450,451);b.closeFieldItems();
assert.deepEqual(b.committedScript.inventory,[{id:450,count:1},{id:452,count:1},{id:150,count:2}]);
assert.throws(()=>b.combineFieldItems(450,451));
assert.equal(res.restoreCheckpoint(b.exportCheckpoint()).exportCheckpoint(),b.exportCheckpoint());
const report={batch:157,scope:'Actual original resource recipe table and real original field menu tutorial; explicit local diagnostic room511 with flag50 and materials, not natural campaign arrival.',
 table:{rows:1072,unique:520,conflicts:37,selectable:valid.length,allSelectableBothOrders:cases},
 tutorial:{reference:513,flag:49,events},initialInventory:before.inventory,finalInventory:b.committedScript.inventory,
 level:b.committedWorld.chnaParty.slots[4].level,money:b.committedScript.money,creativePoints:b.committedWorld.chnaParty.creativePoints,
 unchangedTimeAndRandom:true,checkpointRoundtrip:true,illegalOperationsRejected:true};
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
