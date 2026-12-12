import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {ChapterScripts,resolveScriptId,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const [game,dir,initialReport,out]=process.argv.slice(2);
assert(game&&dir&&initialReport&&out,'Usage: node tools/audit-northern-route-312.mjs GAME_DIR REPLAY_DIR INITIAL_NONTRIGGER_REPORT REPORT');
assert(!fs.existsSync(out),'Output must be new');
const read=n=>new Uint8Array(fs.readFileSync(path.join(game,n)));
assert.equal(sha256(read('TunTown.EXE')),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const catalog=new SceneCatalog(read('MAPA.EXE'));
const chapters=new Map(fs.readdirSync(game).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const sceneChapter=catalog.entry(366).headerByte14;
function graph(reference){
 const a=resolveScriptId(reference,sceneChapter),offset=chapters.get(a.chapter).entryOffset(a.value);
 const g=scanChna(chapters,{chapter:a.chapter,sceneChapter,offset},r=>catalog.entry(r/2).headerByte14);
 assert(g.complete);
 const battles=g.nodes.filter(n=>n.opcode===31||n.opcode===112).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(chapters.get(n.chapter),n.offset,1)[0].operands}));
 return {reference,chapter:a.chapter,offset,nodes:g.nodes.length,battles};
}
const npc=graph(124),enemy=graph(917);
assert.equal(npc.battles.length,0);
assert(enemy.battles.some(b=>b.opcode===31&&b.operands[0]===31));
const report=n=>JSON.parse(fs.readFileSync(path.join(dir,n+'.json'),'utf8'));
const first=JSON.parse(fs.readFileSync(initialReport,'utf8'));
const win7=report('north-battles'),hunt=report('hunt'),last=report('scene105');
assert(first.error);assert.deepEqual(first.battles.map(b=>b.encounter),[7]);
assert(first.talks.some(t=>t.id===548&&t.done.some(d=>d.reference===124)));
assert(!first.scripts.some(s=>s.reference===917));
assert.equal(first.checkpoints[0].sha256,win7.checkpoints.at(-1).sha256);
const hit=hunt.scripts.find(s=>s.scene===366&&s.reference===917&&['collision','proximity'].includes(s.cause));assert(hit);
assert.deepEqual(win7.battles.map(b=>b.encounter),[7]);assert.deepEqual(hunt.battles.map(b=>b.encounter),[31]);
for(const b of [...win7.battles,...hunt.battles]){
 assert.equal(b.outcome,2);assert.equal(b.currentRestore.result.kind,'applied');
 assert.equal(b.currentRestore.waits,1);assert.equal(b.currentRestore.sweeps,20);
}
assert.equal(win7.battles[0].reward.survivors,5);assert.equal(hunt.battles[0].reward.survivors,4);
assert.equal(last.final.point.scene,105);assert.equal(last.final.party.length,4);
assert(last.final.party.every(p=>p.hp>0));
assert.equal(last.final.regionConversation,324);
const evidence={batch:312,scope:'Original CHNA static graph plus read-only review of actual failed expectation and successful natural collision; no injected request or outcome',scene:366,npc,enemy,initial:{reportSha256:sha256(fs.readFileSync(initialReport)),expectedBattleNotTriggered:true,actualBattles:first.battles.map(b=>b.encounter),sameFirstVictoryCheckpoint:true},successful:{event:hit,actualBattles:[7,31],final:last.final.point,party:last.final.party,reportHashes:Object.fromEntries(['north-battles','hunt','scene105'].map(n=>[n,sha256(fs.readFileSync(path.join(dir,n+'.json')))]))}};
fs.writeFileSync(out,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
console.log('Verified distinct NPC124 and encounter917 graphs, natural collision and two actual victories.');
