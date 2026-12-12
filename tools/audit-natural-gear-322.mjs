import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {resolveScriptId,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out&&!fs.existsSync(out));
const idx=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(idx.batch,322);
const reports=Object.fromEntries(idx.stages.map(st=>{
 const bytes=fs.readFileSync(path.join(dir,st.stage+'.json'));assert.equal(sha256(bytes),st.reportSha256);
 const q=JSON.parse(bytes);assert(!q.error);return [st.stage,q];
}));
const ck=label=>{
 const row=idx.checkpoints.find(c=>c.stage===label);assert(row,label);
 const bytes=fs.readFileSync(path.join(dir,row.filename));assert.equal(sha256(bytes),row.checkpointSha256);return bytes.toString('utf8');
};
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(game).map(p=>({path:path.relative(game,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),exe=Buffer.from(files.get('TUNTOWN.EXE')),offset=0x9e00;
assert.equal(sha256(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[{"address": 128956, "end": 128979, "sha256": "1fe66ecd27c442f2bb19c71c9df6f38f94b4c17f9a945398ee03bc49caa0fa92"}, {"address": 127556, "end": 127594, "sha256": "58c8c69aa517b030e68f52aca1168c373148dfce39428bc3cb37a473556c4db4"}];
for(const w of windows)assert.equal(sha256(exe.subarray(w.address+offset,w.end+offset)),w.sha256);
assert.equal(exe.readUInt32LE(offset+0x1f7be),0x7fff);
assert.equal(exe.readUInt32LE(offset+0x1f7cd),0xac99);
assert.equal(exe[offset+0x1f7d1],0xc3);
assert.equal(exe.readUInt32LE(offset+0x1f252),0x69ae);
assert.equal(exe.readUInt32LE(offset+0x1f25e),0x69ae);
const graph=(scene,reference)=>{
 const sc=res.catalog.entry(scene).headerByte14,a=resolveScriptId(reference,sc);
 const start=a.kind==='index'?res.chapters.get(a.chapter).entryOffset(a.value):a.value;
 const g=scanChna(res.chapters,{chapter:a.chapter,sceneChapter:sc,offset:start},r=>res.catalog.entry(r/2).headerByte14);
 assert(g.complete);
 return {scene,reference,chapter:a.chapter,start,nodes:g.nodes.length,commands:g.nodes.filter(n=>[2,0x0b,0x0c,0x15,0x28,0x33,0x34,31,112,0x47,0x25].includes(n.opcode)).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(res.chapters.get(n.chapter),n.offset,1)[0].operands}))};
};
const graphs=[graph(480,721),graph(202,731),graph(344,732),graph(522,733),graph(273,735)];
const ident=graphs[1].commands.find(x=>x.chapter===12&&x.offset===35535&&x.opcode===0x15);
assert.deepEqual(ident?.operands,[32768,0,8000,6010]);
const dog=reports['dog-rescue'],gated=reports.gated,gear=reports.gear,rescue=reports.rescue;
assert(dog.battleEntryEvidence.some(x=>x.encounter===44&&x.enemies.some(e=>e.entityId===6010)));
assert.deepEqual(dog.final.records,[99,101]);
assert.deepEqual(gated.final.records,[99,101]);assert(gated.scripts.some(x=>x.reference===735));assert.equal(gated.battles.length,0);
assert(!gated.final.flags.includes(625));assert(!gated.final.inventory.some(x=>x.id===523));
assert(gear.talks.some(t=>t.id===8001&&t.done.some(x=>x.reference===733)));
assert.deepEqual(gear.final.records,[101]);assert(gear.final.flags.includes(625));
assert.equal(gear.final.inventory.find(x=>x.id===523)?.count,1);
const originalGear=graphs[3].commands.filter(x=>x.opcode===0x0b&&x.operands[0]===625||[0x28,0x33].includes(x.opcode)&&x.operands[1]===523||x.opcode===0x34&&x.operands[0]===99);
assert(originalGear.some(x=>x.opcode===0x0b&&x.operands[1]===1));
assert(originalGear.some(x=>[0x28,0x33].includes(x.opcode)));
assert(originalGear.some(x=>x.opcode===0x34));
assert(graphs[4].commands.some(x=>x.opcode===0x0c&&x.operands[0]===625));
const battle=rescue.battles.find(x=>x.encounter===43);assert(battle);
assert.deepEqual(rescue.final.records,[102]);assert.equal(rescue.final.point.scene,273);
const p=rescue.paletteEvidence.filter(x=>x.encounter===43);
assert(p.length>0);assert(graphs[4].commands.some(x=>x.chapter===7&&x.offset===41388&&x.opcode===2&&JSON.stringify(x.operands)==='[0,768,5]'));
for(let i=0;i<p.length;i++){
 const row=p[i];assert.deepEqual(row.args,[0,768,5]);assert(!row.checkpointAvailable);
 assert.equal(row.afterMax,Math.max(0,row.beforeMax-5));assert.equal(row.frame,p[0].frame);
 assert.equal(row.numericSha256,p[0].numericSha256);assert.equal(row.fieldSha256,p[0].fieldSha256);
 if(i)assert.equal(row.beforeSha256,p[i-1].afterSha256);
}
assert.equal(p.at(-1).afterMax,0);assert.equal(p.at(-1).zero,768);
assert.equal(p.at(-1).afterSha256,sha256(new Uint8Array(768)));
const all=Object.values(reports).flatMap(q=>q.battles),wins=all.filter(x=>x.outcome===2),losses=all.filter(x=>x.outcome===1);
assert(wins.every(x=>x.currentRestore?.result.kind==='applied'&&x.currentRestore.sweeps===20));
for(const r of Object.values(reports)){
 const journal=r.restoreJournals??[],w=r.battles.filter(x=>x.outcome===2);
 assert.equal(journal.length,w.length);
 for(let i=0;i<w.length;i++){
  const j=journal[i],b=w[i];assert.equal(j.encounter,b.encounter);assert.equal(j.scene,b.request.sceneId);
  assert.deepEqual(j.rows.map(x=>x.tick),Array.from({length:20},(_,i)=>i+1));
  assert.equal(j.rows[0].rngBefore,b.currentRestore.rngBefore);assert.equal(j.rows.at(-1).rngAfter,b.currentRestore.rngAfter);
  for(let k=1;k<20;k++)assert.equal(j.rows[k].rngBefore,j.rows[k-1].rngAfter);
  if(b.currentRestore.returnInfo.evacuatedSlots.length)assert.equal(b.currentRestore.result.returnCandidate,'applied');
 }
}
if(battle.outcome===1){assert.deepEqual(rescue.defeatEvidence.map(x=>x.opcode),[0x47,0x25]);assert.equal(rescue.defeatCommitted.length,1);}
const g=JSON.parse(ck('gated/gate-checked')).payload,k=JSON.parse(ck('gear/gear523')).payload;
const finalText=ck('rescue/record102'),b=res.restoreCheckpoint(finalText),f=JSON.parse(finalText).payload;
assert.equal(b.exportCheckpoint(),finalText);
assert(!g.script.flags.includes(625)&&k.script.flags.includes(625));assert(!g.script.inventory.some(x=>x.id===523));assert.equal(k.script.inventory.find(x=>x.id===523)?.count,1);
assert.equal(f.script.inventory.find(x=>x.id===523)?.count,1);
const finalPalette=b.committedWorld.chnaPalette.current;
assert.equal(finalPalette.length,768);assert(finalPalette.some(x=>x>0));
const result={batch:322,scope:'Actual frozen transaction and restoration receipts, original CHNA graph and native code windows; no DOS execution or full timing equivalence',
 exeSha256:sha256(exe),windows,graphs:graphs.map(x=>({...x,commands:x.commands.filter(c=>c.opcode===31||c.opcode===112||c.offset===35535||c.offset===41388||c.opcode===0x34||c.operands.includes(625)||c.operands.includes(523))})),
 identity:ident,originalGear,gate:{before:{records:g.script.recordIds,flag625:false,item523:0},afterGear:{records:k.script.recordIds,flag625:true,item523:1},final:{records:f.script.recordIds,item523:1}},
 palette:{steps:p,draws:rescue.resultDraws.map(x=>({frame:x.frame,paletteMax:x.paletteMax,rgba:x.rgba,partial:x.partial})),restoredFieldMax:Math.max(...finalPalette),restoredFieldSha256:sha256(Uint8Array.from(finalPalette))},
 battles:all.map(x=>({encounter:x.encounter,outcome:x.outcome,actions:x.actions,ticks:x.ticks,reward:x.reward,currentRestore:x.currentRestore})),
 victories:wins.length,defeats:losses.length,checkpointRoundtrip:true,finalCheckpointSha256:sha256(finalText)};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Original identity, gear gate, palette fade and independent victory receipts verified.');
