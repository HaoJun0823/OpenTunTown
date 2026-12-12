import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChapterScripts,resolveScriptId,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out,'Usage: node tools/audit-natural-pda-317.mjs GAME REPLAY_DIR REPORT');
assert(!fs.existsSync(out));
const ledger=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(ledger.batch,317);
const report=stage=>{
 const bytes=fs.readFileSync(path.join(dir,stage+'.json'));
 assert.equal(sha256(bytes),ledger.stages.find(s=>s.stage===stage).reportSha256);
 const q=JSON.parse(bytes);assert(!q.error);return q;
};
const checkpoint=label=>{
 const row=ledger.checkpoints.find(c=>c.stage===label);assert(row);
 const bytes=fs.readFileSync(path.join(dir,row.filename));
 assert.equal(sha256(bytes),row.checkpointSha256);return bytes.toString('utf8');
};
const q=report('pda'),beforeText=checkpoint('prayer/scene519-ready'),afterText=checkpoint('pda/manufactured'),
 before=JSON.parse(beforeText).payload,after=JSON.parse(afterText).payload;
const paths=(function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);})(game);
const selected=selectOriginalInstall(paths.map(p=>({path:path.relative(game,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),catalog=res.developmentCatalog;
const exe=files.get('TUNTOWN.EXE');
assert.equal(sha256(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const native=Buffer.from(exe),offset=0x9e00;
assert.equal(native.subarray(0x277fb+offset,0x27826+offset).toString('hex'),'8593f5e00100742390909090f7051633000000800000746f90909090c7051633000000000000eb5f909090');
const originalBitTest=native.readUInt32LE(0x277fd+offset),feeMask=native.readUInt32LE(0x2780d+offset);
assert.equal(originalBitTest,0x1e0f5);assert.equal(feeMask,0x8000);
assert.equal(0x27823+native.readInt8(0x27822+offset),0x27882);
const thresholds=catalog.thresholds()[0];
const row2=catalog.product(2),row9=catalog.product(9);
assert.equal(row2.id,331);assert.equal(row2.priceRaw&0x8000,0x8000);
const history=p=>p.development.repeats?.find(x=>x.row===2)?.count??0;
const qty=(p,id)=>p.script.inventory.find(x=>x.id===id)?.count??0;
assert.equal(history(before),70);
assert.equal(before.frames,after.frames);assert.equal(before.state.randomCursor,after.state.randomCursor);
assert.equal(q.menuOperations.length,6);
assert.deepEqual(q.menuOperations.map(x=>[x.kind,x.value,x.amount]),[['dev',0,3],['dev',0,20],['dev',0,35],['make',2,29],['make',9,10],['make',2,20]]);
assert.equal(after.state.chnaParty.creativePoints,before.state.chnaParty.creativePoints-58);
assert.equal(after.development.groups[0].stage,before.development.groups[0].stage+3);
assert.equal(after.development.groups[0].progress,0);
assert.equal(history(after),119);
assert.equal(qty(after,331),qty(before,331)+49);
assert.equal(qty(after,row9.id),qty(before,row9.id)+10);
assert.equal(q.menuOperations[3].result.totalPrice,0);assert.equal(q.menuOperations[5].result.totalPrice,0);
const first=q.menuOperations[4].result;
assert.equal(first.totalPrice,row9.price);assert.equal(before.script.money-after.script.money,first.totalPrice);
assert(after.development.produced.includes(2)&&after.development.produced.includes(9));
assert.equal(after.development.repeats.find(x=>x.row===9).count,9);
// Isolated legitimate menu branch: fail one whole batch by one unit,
// fill the bag to the exact cap, then fail one further insertion.
const b=res.restoreCheckpoint(afterText);assert.equal(b.exportCheckpoint(),afterText);
const branch=[];
function session(fn){
 const frame=b.frameCount,stableBefore=b.exportCheckpoint();
 b.openFieldItems('manufacture');
 assert.equal(b.phase,'field');assert(b.fieldItemMenuOpen);assert(!b.checkpointAvailable);
 const menuBefore=b.fieldItemMenu;assert(menuBefore);
 try{fn(menuBefore);}finally{b.closeFieldItems();}
 assert.equal(b.frameCount,frame);assert(b.checkpointAvailable);
 return {before:stableBefore,after:b.exportCheckpoint()};
}
const fill=99-qty(after,331);
assert(fill>0&&fill<99);
let rejection;
let x=session(menu=>{
 assert.equal(menu.state.repeats.find(x=>x.row===2).count,119);
 const snapshot=JSON.stringify(menu);
 try{b.manufactureDevelopment(2,fill+1);assert.fail('Expected atomic cap rejection');}
 catch(e){assert.match(String(e),/inventory cap/i);rejection=String(e);}
 assert.equal(JSON.stringify(b.fieldItemMenu),snapshot);
});
assert.equal(x.before,x.after);assert.equal(x.before,afterText);
branch.push({operation:'over-cap batch',quantity:fill+1,error:rejection,checkpointUnchanged:true});
let receipt;
x=session(()=>{receipt=b.manufactureDevelopment(2,fill);});
const filled=JSON.parse(x.after).payload;
assert.equal(qty(filled,331),99);assert.equal(history(filled),119+fill);
assert.equal(filled.script.money,after.script.money);assert.equal(filled.state.chnaParty.creativePoints,after.state.chnaParty.creativePoints);
assert.equal(filled.state.randomCursor,after.state.randomCursor);assert.equal(receipt.totalPrice,0);
assert.equal(res.restoreCheckpoint(x.after).exportCheckpoint(),x.after);
branch.push({operation:'fill to 99',quantity:fill,history:history(filled),money:filled.script.money,frame:filled.frames,roundtrip:true,checkpointSha256:sha256(x.after)});
x=session(menu=>{
 const snapshot=JSON.stringify(menu);
 assert.throws(()=>b.manufactureDevelopment(2,1),/inventory cap/i);
 assert.equal(JSON.stringify(b.fieldItemMenu),snapshot);
});
assert.equal(x.before,x.after);
branch.push({operation:'one over full stack',quantity:1,checkpointUnchanged:true});
assert.equal(checkpoint('pda/manufactured'),afterText);
const battles=ledger.stages.flatMap(st=>report(st.stage).battles);
assert(battles.every(b=>b.outcome===2&&b.currentRestore?.result.kind==='applied'));
const graph=(scene,reference)=>{
 const sc=res.catalog.entry(scene).headerByte14,a=resolveScriptId(reference,sc);
 const start=a.kind==='index'?res.chapters.get(a.chapter).entryOffset(a.value):a.value;
 const g=scanChna(res.chapters,{chapter:a.chapter,sceneChapter:sc,offset:start},r=>res.catalog.entry(r/2).headerByte14);
 assert(g.complete);
 return {scene,reference,chapter:a.chapter,start,nodes:g.nodes.length,battles:g.nodes.filter(n=>n.opcode===31||n.opcode===112).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(res.chapters.get(n.chapter),n.offset,1)[0].operands}))};
};
const result={batch:317,scope:'Actual original-resource PDA transactions and detached genuine-checkpoint atomic rejection probes; no DOS execution and no canonical state mutation',exeSha256:sha256(exe),
 native:{windowStart:0x277fb,windowEnd:0x27826,sha256:sha256(native.subarray(0x277fb+offset,0x27826+offset)),originalBitTest,feeMask,repeatTarget:0x27882},
 thresholds,row2:{...row2},row9:{...row9},
 canonical:{beforeSha256:sha256(beforeText),afterSha256:sha256(afterText),frame:after.frames,
  historyBefore:history(before),historyAfter:history(after),bagBefore:qty(before,331),bagAfter:qty(after,331),
  firstAid:qty(after,row9.id),moneyBefore:before.script.money,moneyAfter:after.script.money,
  cpBefore:before.state.chnaParty.creativePoints,cpAfter:after.state.chnaParty.creativePoints,firstFee:first.totalPrice,
  operations:q.menuOperations.map(m=>({kind:m.kind,row:m.value,amount:m.amount,result:m.result}))},
 branch,graphs:[graph(154,429),graph(523,430),graph(524,433),graph(519,435)],
 victories:battles.map(b=>({encounter:b.encounter,actions:b.actions,ticks:b.ticks,reward:b.reward,restore:b.currentRestore})),
 canonicalCheckpointPreserved:true};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('PDA natural production and detached cap/atomicity checks passed:',history(before),'->',history(after),'->',history(filled));
