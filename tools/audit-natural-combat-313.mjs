import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {ChapterScripts,resolveScriptId,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const [game,dir,initialReport,out]=process.argv.slice(2);
assert(game&&dir&&initialReport&&out,'Usage: node tools/audit-natural-combat-313.mjs GAME_DIR REPLAY_DIR INITIAL_NONTRIGGER_REPORT REPORT');
assert(!fs.existsSync(out),'Output must be new');
const read=n=>new Uint8Array(fs.readFileSync(path.join(game,n)));
const exeSha256=sha256(read('TunTown.EXE'));
assert.equal(exeSha256,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const catalog=new SceneCatalog(read('MAPA.EXE'));
const chapters=new Map(fs.readdirSync(game).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
function graph(scene,reference){
 const sceneChapter=catalog.entry(scene).headerByte14,a=resolveScriptId(reference,sceneChapter);
 const offset=a.kind==='index'?chapters.get(a.chapter).entryOffset(a.value):a.value;
 const g=scanChna(chapters,{chapter:a.chapter,sceneChapter,offset},r=>catalog.entry(r/2).headerByte14);
 assert(g.complete);
 return {scene,reference,chapter:a.chapter,offset,nodes:g.nodes.length,battles:g.nodes.filter(n=>n.opcode===31||n.opcode===112).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(chapters.get(n.chapter),n.offset,1)[0].operands}))};
}
const g19=graph(105,129),g34=graph(473,919);
assert(g19.battles.some(b=>b.opcode===31&&b.operands[0]===19));
assert(g34.battles.some(b=>b.opcode===31&&b.operands[0]===34));
const index=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));assert.equal(index.batch,313);
const report=n=>{
 const file=path.join(dir,n+'.json'),bytes=fs.readFileSync(file),row=index.stages.find(s=>s.stage===n);
 assert(row);assert.equal(sha256(bytes),row.reportSha256);
 const q=JSON.parse(bytes);assert.equal(q.phase,row.phase);assert.equal(q.stage,n);assert(!q.error);return q;
};
const q19=report('orc19'),q34=report('orc34'),last=report('hunter');
const initial=JSON.parse(fs.readFileSync(initialReport,'utf8'));
assert(initial.error);assert.equal(initial.battles.length,0);
assert(!initial.scripts.some(x=>x.reference===919));assert.equal(initial.checkpoints[0].sha256,q34.checkpoints[0].sha256);
assert(q19.scripts.some(x=>x.scene===105&&x.reference===129&&x.cause==='interaction'));
const hit=q34.scripts.find(x=>x.scene===473&&x.reference===919&&['collision','proximity'].includes(x.cause));assert(hit);
const seedBytes=fs.readFileSync(path.join(dir,'scene105-seed.checkpoint'));
assert.equal(sha256(seedBytes),index.seedSha256);
const seed=JSON.parse(seedBytes).payload.script,stock=id=>seed.inventory.find(x=>x.id===id)?.count??0;
let bandages=stock(331),money=seed.money,healTotal=0;
const rows=[];
for(const [q,id] of [[q19,19],[q34,34]]){
 assert.equal(q.battles.length,1);const b=q.battles[0];
 assert.equal(b.encounter,id);assert.equal(b.outcome,2);assert.equal(q.actionEvidence.length,b.actions);
 assert.equal(b.currentRestore.waits,1);assert.equal(b.currentRestore.sweeps,20);assert.equal(b.currentRestore.result.kind,'applied');
 assert.equal(q.restorationBoundaries.length,1);assert.equal(q.restorationBoundaries[0].checkpointAvailable,false);
 assert.equal(b.finalParty.length,b.reward.survivors);assert(b.finalParty.every(p=>p.hp>0));
 const counts={},results={};let healing=0;
 for(const a of q.actionEvidence){
   assert.equal(a.encounter,id);counts[a.kind]=(counts[a.kind]??0)+1;results[a.result]=(results[a.result]??0)+1;
   if(a.kind==='healing-item'){
     assert.equal(a.itemUse.itemId,331);assert.equal(a.itemUse.before,bandages);assert.equal(a.itemUse.after,--bandages);
     assert.equal(a.phase,11);assert.equal(a.result,'heal');assert.equal(a.afterHP-a.beforeHP,a.amount);
     healing+=a.amount;
   }
 }
 healTotal+=healing;money+=b.reward.money;
 assert.equal(q.final.money,money);assert.equal(q.final.inventory.find(x=>x.id===331)?.count,bandages);
 rows.push({encounter:id,actions:b.actions,ticks:b.ticks,survivors:b.reward.survivors,counts,results,healing,remainingBandages:bandages,restore:b.currentRestore});
}
assert.equal(last.final.money,money);assert.equal(last.final.inventory.find(x=>x.id===331)?.count,bandages);
assert(last.final.flags.includes(1017));assert(last.final.party.length===4&&last.final.party.every(p=>p.hp===p.maxHp));
assert.equal(last.final.regionConversation,324);
fs.writeFileSync(out,JSON.stringify({batch:313,scope:'Static original CHNA and observed action receipts, separate non-trigger diagnostic; no new execution or forced result',exeSha256,graphs:[g19,g34],initialNontrigger:{sha256:sha256(fs.readFileSync(initialReport)),matchedApproachCheckpoint:true},actualEncounter:hit,rows,totalActions:rows.reduce((n,r)=>n+r.actions,0),healingTotal:healTotal,bandagesUsed:stock(331)-bandages,final:last.final.point},null,2)+'\n',{flag:'wx'});
console.log('Audited original references, actual encounter, action receipts, healing and formal restore.');
