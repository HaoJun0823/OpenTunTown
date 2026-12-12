import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {ChapterScripts,resolveScriptId,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out,'Usage: node tools/audit-result-followers-315.mjs GAME_DIR REPLAY_DIR REPORT');
assert(!fs.existsSync(out));
const read=n=>new Uint8Array(fs.readFileSync(path.join(game,n)));
const raw=Buffer.from(read('TunTown.EXE')),exeSha256=sha256(raw),offset=0x9e00;
assert.equal(exeSha256,'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[
  {
    "address": 129060,
    "end": 129130,
    "bytes": "83fd0c753d90909090898319d20000c783d9e4000000000000c783b9fa0000000000008b8379f4000080fc00741390909090fecc0fb6ecc68509c9010000909090c383fd0a75"
  },
  {
    "address": 214407,
    "end": 214544,
    "bytes": "a1c1a8000050a136ac000050a179ac000050a17dac000050a109b6000050a1c9d7010050a022ca010050c6058a89000000909090800ddd200000018b3def5b000081c7000029008b0d95ac0000bb00000000f783d9fd000002000000741b90909090be99ac0000ba420000008b041eab81c6200300004a75f383c304e2d48b3def5b000081c7008029"
  },
  {
    "address": 215222,
    "end": 215250,
    "bytes": "e8f003ffff8b1d584c0000e8b7d1feff8305584c00000459e2adc705"
  }
];
for(const w of windows)assert.equal(raw.subarray(w.address+offset,w.end+offset).toString('hex'),w.bytes);
const u32=a=>raw.readUInt32LE(a+offset);
assert.equal(u32(0x1f82f),0xd219);assert.equal(u32(0x1f835),0xe4d9);assert.equal(u32(0x1f83f),0xfab9);
assert.equal(u32(0x1f849),0xf479);assert.equal(u32(0x1f85d),0x1c909);
const catalog=new SceneCatalog(read('MAPA.EXE'));
const chapters=new Map(fs.readdirSync(game).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const sceneChapter=catalog.entry(420).headerByte14,a=resolveScriptId(134,sceneChapter);
const start=a.kind==='index'?chapters.get(a.chapter).entryOffset(a.value):a.value;
const g=scanChna(chapters,{chapter:a.chapter,sceneChapter,offset:start},r=>catalog.entry(r/2).headerByte14);
assert(g.complete);
const battle=g.nodes.filter(n=>n.opcode===31||n.opcode===112).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(chapters.get(n.chapter),n.offset,1)[0].operands}));
const edits=g.nodes.filter(n=>n.opcode===0x15).map(n=>({chapter:n.chapter,offset:n.offset,operands:inspectScript(chapters.get(n.chapter),n.offset,1)[0].operands})).filter(n=>n.operands[0]===0x8000&&n.operands[1]===12);
const restorations=g.nodes.filter(n=>n.opcode===0x48).map(n=>({chapter:n.chapter,offset:n.offset,operands:inspectScript(chapters.get(n.chapter),n.offset,1)[0].operands}));
assert(battle.some(x=>x.operands[0]===21));
assert.deepEqual(edits.filter(x=>[41420,41430,41440].includes(x.offset)).map(x=>x.operands),[[32768,12,435,0],[32768,12,562,0],[32768,12,563,0]]);
assert(restorations.some(x=>x.offset===41450));

const index=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(index.batch,315);
const bytes=fs.readFileSync(path.join(dir,'orc21.json'));
assert.equal(sha256(bytes),index.stages.find(s=>s.stage==='orc21').reportSha256);
const q=JSON.parse(bytes);assert(!q.error);
assert(q.scripts.some(s=>s.scene===420&&s.reference===134&&s.cause==='region'));
const b=q.battles.find(b=>b.encounter===21);assert(b&&b.outcome===2&&b.request.special);
assert.equal(b.currentRestore.result.kind,'applied');assert.equal(b.currentRestore.waits,1);assert.equal(b.currentRestore.sweeps,20);
const evidence=q.resultBehaviorEvidence.filter(x=>x.encounter===21);
const events=q.committedResultEvents.filter(x=>x.kind==='battle-result-behavior');
const roster=q.restoreRosters.find(x=>x.encounter===21);
assert(evidence.length&&events.length&&roster);
assert.equal(roster.count,4);
assert.deepEqual(roster.rows.map(r=>r.id),[435,562,563,551,1]);
assert.deepEqual(evidence.at(-1).committed,[435,562,563,1]);
assert.deepEqual(evidence.at(-1).party.map(p=>[p.key,p.id,p.sourceSlot]),[['P0',435,0],['P1',562,1],['P2',1,4],['P3',563,2],['P4',551,3]]);

const finalEdits=evidence.at(-1).edits;
assert.deepEqual(events.map(({slot,id,program})=>({slot,id,program})),finalEdits);
for(const edit of finalEdits){
 assert(edits.some(x=>x.operands[2]===edit.id&&x.operands[3]===edit.program));
 const m=roster.rows.find(x=>x.slot===edit.slot);
 assert(m&&m.id===edit.id&&m.recordId===edit.id&&m.behavior===edit.program);
 const member=evidence.at(-1).party.find(p=>p.sourceSlot===edit.slot&&p.id===edit.id);
 const actor=evidence.at(-1).actors.find(a=>a.id===edit.id);
 assert(member?.active&&actor);assert.equal(actor.pathPcDelta,0);assert.equal(actor.target,0);
 if(actor.pathSlot!==null)assert.equal(actor.pathBusy,false);
 assert.equal(m.pc,0);assert.equal(m.pathSlot,null);assert.equal(m.target,null);
}
assert(!roster.checkpointAvailable);assert(evidence.every(x=>!x.checkpointAvailable));
assert.equal(q.final.point.scene,399);assert.deepEqual(q.final.party.map(x=>x.id),[435,1]);assert(q.final.records.includes(92));
assert.equal(q.final.regionConversation,324);
assert.equal(q.actionEvidence.length,b.actions);
const healing=q.actionEvidence.filter(x=>x.kind==='healing-item');
let bandages=20;
for(const r of healing){assert.equal(r.itemUse.itemId,331);assert.equal(r.itemUse.before,bandages);assert.equal(r.itemUse.after,--bandages);assert.equal(r.phase,11);assert(r.temporary.released);assert.equal(r.hitCount,1);assert.equal(r.afterHP-r.beforeHP,r.amount);}
assert.equal(q.final.inventory.find(x=>x.id===331).count,bandages);

const result={batch:315,scope:'Read-only original byte and CHNA graph inspection; real result-owner and restore snapshots, not DOS execution',exeSha256,offset,windows,graph:{scene:420,reference:134,chapter:a.chapter,start,nodes:g.nodes.length,battle,edits,restorations},reportSha256:sha256(bytes),evidence,events,roster,final:q.final,healing:{count:healing.length,total:healing.reduce((n,x)=>n+x.amount,0),bandages},partyChanges:q.partyChanges};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Verified original result behavior writes and restored source-slot binding:',finalEdits.length);
