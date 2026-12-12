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
assert.equal(idx.batch,320);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(game).map(p=>({path:path.relative(game,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),exe=Buffer.from(files.get('TUNTOWN.EXE')),offset=0x9e00;
assert.equal(sha256(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[{"address": 131889, "end": 132042, "sha256": "4fde32bd7639f8db5c0f17827e3c5a9af70151d75b906da964c5e333fb1fe775"}];
for(const w of windows)assert.equal(sha256(exe.subarray(w.address+offset,w.end+offset)),w.sha256);
assert.equal(0x20345+exe.readInt32LE(offset+0x20341),0x2034f);
assert.equal(0x20354+exe.readInt32LE(offset+0x20350),0x203c0);
assert.equal(exe.readUInt32LE(offset+0x20381),0x1d491);
assert.equal(exe.readUInt32LE(offset+0x203b6),0x1d491);
const reports=idx.stages.map(s=>{
 const bytes=fs.readFileSync(path.join(dir,s.stage+'.json'));assert.equal(sha256(bytes),s.reportSha256);
 const q=JSON.parse(bytes);assert(!q.error);return q;
});
const rows=reports.flatMap(q=>q.fieldEvidence);
assert.equal(rows.length,2209);assert.equal(reports.reduce((n,q)=>n+q.steps,0),rows.length);
assert(reports.every(q=>!q.battles.length));
assert(reports.every(q=>q.final.money===2786&&q.final.cp===133));
const snapshots=rows.map(r=>r.stable),stable=snapshots.filter(s=>s.checkpointAvailable);
const ids=[552,559,435,1],stock=[{id:124,count:1},{id:155,count:1},{id:331,count:32},{id:351,count:6}];
let stableBindings=0;
for(const s of stable){
 assert.deepEqual(s.rows.map(a=>a.id),ids);
 for(const a of s.rows.filter(a=>a.slot<4)){
  assert.equal(a.recordId,a.id);stableBindings++;
  if(a.pathSlot!==null){const p=s.pool.find(x=>x.slot===a.pathSlot);assert(p?.owners.includes(a.slot));}
 }
}
const transitions=rows.flatMap(r=>r.transitions),route=[156,481,479,477,202,222,300,344,364,366,521,516,421];
assert.deepEqual(transitions.map(e=>e.from),route.slice(0,-1));
assert.deepEqual(transitions.map(e=>e.to),route.slice(1));
for(const t of transitions){
 const from=res.catalog.entry(t.from),to=res.catalog.entry(t.to);
 assert.equal(t.sourceHeader,from.headerOffset);assert.equal(t.destinationHeader,to.headerOffset);
 assert.equal(t.raw,t.to*2);assert.equal(t.mode,'ordinary');assert.equal(t.spawn,to.spawnOffset);
 assert.equal(t.direction,to.direction);assert.equal(t.sceneChapter,to.headerByte14);
 assert(!t.hiddenLead&&!t.hiddenFollowers);
}
const cpRows=[];
let final;
for(const c of idx.checkpoints){
 const text=fs.readFileSync(path.join(dir,c.filename),'utf8');assert.equal(sha256(text),c.checkpointSha256);
 const b=res.restoreCheckpoint(text);assert.equal(b.exportCheckpoint(),text);
 const w=b.committedWorld,e=w.world.entry(w.entryId),party=w.chnaParty;
 assert.equal(w.entryId,c.scene);assert.equal(b.frameCount,c.frame);
 assert.equal(party.count,3);assert.deepEqual(party.slots.filter((p,i)=>i<party.count||i===4).map(p=>p.id),ids);
 assert.deepEqual(e.entities.records.slice(0,3).map(r=>r.field00),ids.slice(0,3));
 assert.deepEqual(b.committedScript.inventory,stock);
 const carriers=w.actors.map((a,i)=>({owner:'actor:'+i,actor:a}));
 if(w.chnaRestoredLead)carriers.push({owner:'restored-lead',actor:w.chnaRestoredLead.actor});
 if(w.chnaTemporaryLead)carriers.push({owner:'temporary-lead',actor:w.chnaTemporaryLead.actor});
 const busy=Object.entries(w.pathPool??{}).filter(([,p])=>p.busy).map(([slot,p])=>{
   const owners=carriers.filter(c=>c.actor.pathSlot===Number(slot)).map(c=>c.owner);
   const detached=w.detachedPathSlots?.includes(Number(slot))??false;
   assert.equal(owners.length+(detached?1:0),1,'Unaccounted or multiply owned busy descriptor');
   return {slot:Number(slot),cursor:p.cursor,owners,detached,nextByte:p.bytes[p.cursor]??null};
 });
 const row={label:c.stage,scene:c.scene,frame:c.frame,busy,leaderHp:party.slots[4].hp,records:b.committedScript.recordIds,sha256:c.checkpointSha256};
 cpRows.push(row);
 if(c===idx.checkpoints.at(-1))final={b,w,row};
}
const missing=snapshots.flatMap(s=>s.pool.filter(p=>!p.owners.length).map(p=>({point:s.point,...p})));
assert.equal(missing.length,1);
assert.equal(missing[0].slot,6);assert.equal(missing[0].point.frame,14128);
const special=final.row.busy.find(p=>p.slot===6);assert.deepEqual(special.owners,['restored-lead']);assert.equal(special.nextByte,255);
assert.equal(final.w.chnaRestoredLead.actor.pathSlot,6);assert.equal(final.w.chnaRestoredLead.actor.target,16484);
assert.deepEqual(final.b.committedScript.recordIds,[96]);
assert.equal(final.w.chnaParty.slots[4].hp,90);
const changes=reports.flatMap(q=>q.recordTransitions);
assert.deepEqual(changes.map(x=>[x.before,x.after]),[[[127,128],[129]],[[129],[96]]]);
const graphs=[];
for(const [scene,reference] of [[481,110],[521,710],[421,711]]){
 const sc=res.catalog.entry(scene).headerByte14,a=resolveScriptId(reference,sc);
 const start=a.kind==='index'?res.chapters.get(a.chapter).entryOffset(a.value):a.value;
 const g=scanChna(res.chapters,{chapter:a.chapter,sceneChapter:sc,offset:start},r=>res.catalog.entry(r/2).headerByte14);
 assert(g.complete);
 const cmds=g.nodes.filter(n=>n.opcode===0x34||n.opcode===0x27).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(res.chapters.get(n.chapter),n.offset,1)[0].operands}));
 graphs.push({scene,reference,chapter:a.chapter,start,nodes:g.nodes.length,commands:cmds});
}
const recordOps=graphs.slice(1).flatMap(g=>g.commands.filter(c=>c.opcode===0x34));
console.log('Original record ops:',JSON.stringify(recordOps));
const officer=graphs[1].commands.filter(c=>c.opcode===0x34&&[17010,17018,17026].includes(c.offset)).sort((a,b)=>a.offset-b.offset);
assert.equal(officer.length,3);
function apply(records,cmds){
 const r=records.slice();
 for(const c of cmds){const [a,b]=c.operands;if(a&&!r.includes(a)||a===b||b&&r.includes(b))continue;
  if(a)r.splice(r.indexOf(a),1);if(b)r.push(b);}
 return r;
}
assert.deepEqual(apply([127,128],officer),[129]);
const consult=graphs[2].commands.filter(c=>c.opcode===0x34);
assert(consult.some(c=>c.operands[0]===129&&c.operands[1]===96)||consult.some(c=>c.operands[0]===129&&c.operands[1]===0)&&consult.some(c=>c.operands[0]===0&&c.operands[1]===96));
const follow={};
for(const id of [0,1,2]){
 const e=rows.flatMap(r=>r.followers).filter(e=>e.slot===id),search=e.filter(e=>e.kind==='path-search');
 follow[id]={id:ids[id],moveReceipts:e.filter(e=>e.kind==='move').length,searchReceipts:search.length,found:search.filter(e=>e.found).length,notFound:search.filter(e=>!e.found).length};
}
const result={batch:320,scope:'Frozen ordinary field host observations and actual checkpoint roundtrips, original resource scene metadata and static record commands. Receipt counts, not DOS instruction counts.',
 exeSha256:sha256(exe),windows,graphs,recordTransitions:changes,transitions,
 fieldCalls:rows.length,stableObservations:stable.length,stableFollowerBindings:stableBindings,
 followerReceipts:follow,checkpointRows:cpRows,
 narrowProjectionDiagnostic:{observation:missing[0],actualCarrier:special,reason:'The original actors-only sampler excludes the separate restored-lead carrier; actual checkpoint includes it. No unowned descriptor at any saved checkpoint.'},
 finalHash:idx.checkpoints.at(-1).checkpointSha256};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Patrol audit: 12 original map transitions, 19 checkpoint ownership audits, two record transitions.');
