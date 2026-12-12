import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from './natural-continuation-305.mjs';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChapterScripts,resolveScriptId,inspectScript} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
const [game,dir,out]=process.argv.slice(2);
assert(game&&dir&&out&&!fs.existsSync(out),'Usage: node tools/audit-natural-direction-318.mjs GAME REPLAY_DIR REPORT');
const ledger=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
assert.equal(ledger.batch,318);
const report=stage=>{
 const bytes=fs.readFileSync(path.join(dir,stage+'.json'));
 assert.equal(sha256(bytes),ledger.stages.find(s=>s.stage===stage).reportSha256);
 const q=JSON.parse(bytes);assert(!q.error);return q;
};
const q27=report('orc27'),q28=report('orc28'),road=report('road518');
assert(q27.scripts.some(s=>s.scene===519&&s.reference===1226&&s.cause==='region'));
assert(q28.scripts.some(s=>s.scene===518&&s.reference===437&&s.cause==='interaction'));
const row=ledger.checkpoints.find(c=>c.stage==='orc28/victory28');
const checkpoint=fs.readFileSync(path.join(dir,row.filename),'utf8');
assert.equal(sha256(checkpoint),row.checkpointSha256);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(game).map(p=>({path:path.relative(game,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files),exe=Buffer.from(files.get('TUNTOWN.EXE')),offset=0x9e00;
assert.equal(sha256(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[
  {
    "address": 128956,
    "end": 128976,
    "sha256": "b4dc5c13ba9288469d94f8e9c88224f905c95ca79ae47d9ce2a9be105cdf99c6"
  },
  {
    "address": 129126,
    "end": 129163,
    "sha256": "881d42d6b7efbad3bc24c07fee3257441eb15f45ba808fcdb2a368d443f80bff"
  },
  {
    "address": 116566,
    "end": 116586,
    "sha256": "721d5c5f64f2313482e7c0a68a583654b0cf91b824f93962cb750e54ded1eb7d"
  },
  {
    "address": 116607,
    "end": 116641,
    "sha256": "ab1063452a96e908eb236ae245bfc2f3210927181537915bd4c3eec20c9d015d"
  }
];
for(const w of windows)assert.equal(sha256(exe.subarray(w.address+offset,w.end+offset)),w.sha256);
const u32=a=>exe.readUInt32LE(a+offset);
assert.equal(u32(0x1f7be),0x7fff);
assert.equal(u32(0x1f871),0xb5f9);
assert.equal(0x1f87b+exe.readInt32LE(0x1f877+offset),0x1c756);
assert.equal(u32(0x1c787),0xb919);assert.equal(u32(0x1c793),0xee39);
const graph=(scene,reference)=>{
 const sc=res.catalog.entry(scene).headerByte14,a=resolveScriptId(reference,sc);
 const start=a.kind==='index'?res.chapters.get(a.chapter).entryOffset(a.value):a.value;
 const g=scanChna(res.chapters,{chapter:a.chapter,sceneChapter:sc,offset:start},r=>res.catalog.entry(r/2).headerByte14);
 assert(g.complete);
 return {scene,reference,chapter:a.chapter,start,nodes:g.nodes.length,
  commands:g.nodes.filter(n=>[31,112,0x15,0x48].includes(n.opcode)).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(res.chapters.get(n.chapter),n.offset,1)[0].operands}))};
};
const g27=graph(519,1226),g28=graph(518,437);
assert(g27.commands.some(c=>c.opcode===31&&c.operands[0]===27));
assert(g28.commands.some(c=>c.opcode===31&&c.operands[0]===28));
assert.equal(q28.resultDirectionEvidence.length,1);
const e=q28.resultDirectionEvidence[0];
assert.deepEqual(e.args,[32768,32778,652,4]);
assert(g28.commands.some(c=>c.opcode===0x15&&c.offset===10208&&JSON.stringify(c.operands)===JSON.stringify(e.args)));
assert.deepEqual(q28.committedResultEvents.filter(x=>x.kind==='battle-result-direction'),[{kind:'battle-result-direction',slot:e.slot,id:e.id,direction:e.direction}]);
assert.equal(e.before.direction,6);assert.equal(e.after.direction,4);
assert.equal(e.before.phaseWord>>>16,0);assert.equal(e.after.phaseWord>>>16,0);
assert.equal(e.before.animation,1254);assert.equal(e.after.animation,1254);
assert.equal(e.before.hp,e.after.hp);assert.equal(e.before.maxHp,e.after.maxHp);
assert.equal(e.before.position,e.after.position);assert.equal(e.before.target,e.after.target);
assert.equal(e.numericBeforeSha256,e.numericAfterSha256);
assert.equal(e.frameBefore,e.frameAfter);assert(!e.checkpointAvailable);
assert.equal(e.frames.length,1);assert.equal(e.sounds.length,0);
const raw=Buffer.from(files.get('MAPZ.EXE')),domo=raw.indexOf('DOMO');
assert(domo>=4);const m=raw.subarray(domo-4);
const table=m.readUInt32LE(0),descriptor=m.readUInt32LE(table+4*(1254-1));
assert.notEqual(m.readUInt16LE(descriptor),0x4647);
function directPose(direction){
 const start=m.readUInt32LE(descriptor+2*direction);
 assert.equal(m.readUInt16LE(start),0xfd);
 const spriteId=m.readUInt16LE(start+2),word=m.readUInt16LE(start+4),geom=m.readUInt16LE(start+6);
 assert.equal(m.readUInt16LE(start+12),0xffff);
 return {start,nextOffset:start+12,frame:{spriteId,frameWord:word,frameIndex:word&1023,flipX:!!(word&32768),
   footprintWidth:geom>>>8,footprintHeight:geom&255,tileOffsetX:m.readInt8(start+8),tileOffsetY:m.readInt8(start+9),
   offsetX:m.readInt8(start+10),offsetY:m.readInt8(start+11)}};
}
const before=directPose(6),after=directPose(4);
for(const [pose,actor] of [[before,e.before],[after,e.after]]){
 assert.deepEqual(pose.frame,actor.frame);assert.equal(actor.cursor.start,pose.start);
 assert.equal(actor.cursor.nextOffset,pose.nextOffset);assert.equal(actor.cursor.direction,actor.direction);assert(actor.cursor.cycleEnd);
}
assert.deepEqual(e.frames[0],after.frame);
const b=res.restoreCheckpoint(checkpoint),w=b.committedWorld,entry=w.world.entry(w.entryId),r=entry.entities.records[e.slot];
assert.equal(b.exportCheckpoint(),checkpoint);assert.equal(w.entryId,518);assert.equal(r.field00,652);
const readyRow=ledger.checkpoints.find(c=>c.stage==='road518/scene518-ready');
const readyText=fs.readFileSync(path.join(dir,readyRow.filename),'utf8');
assert.equal(sha256(readyText),readyRow.checkpointSha256);
const pre=res.restoreCheckpoint(readyText).committedWorld;
const preRecord=pre.world.entry(pre.entryId).entities.records[e.slot];
assert.equal(preRecord.field00,652);assert.equal(preRecord.field09&2,0);
assert.equal(r.field08,3);
// The earlier stable field record precedes pre-battle CHNA; compare the exact entry draft separately.

const battles=[...q27.battles,...road.battles,...q28.battles];
assert.equal(battles.length,2);assert(battles.every(b=>b.outcome===2&&b.currentRestore?.result.kind==='applied'&&b.currentRestore.sweeps===20));
let counts={331:49,351:10};
const heals=[...q27.actionEvidence,...road.actionEvidence,...q28.actionEvidence].filter(a=>a.kind==='healing-item');
for(const a of heals){
 const id=a.itemUse.itemId;assert([331,351].includes(id));assert.equal(a.itemUse.before,counts[id]);assert.equal(a.itemUse.after,--counts[id]);
 assert.equal(a.phase,11);assert(a.temporary.released);assert.equal(a.hitCount,1);assert.equal(a.amount,a.afterHP-a.beforeHP);
 if(id===351)assert.equal(a.itemUse.actionId,45);
}
assert.deepEqual(counts,{331:46,351:8});
for(const [id,count] of Object.entries(counts))assert.equal(q28.final.inventory.find(x=>x.id===Number(id)).count,count);
assert.equal(heals.filter(a=>a.itemUse.itemId===351).length,2);
const result={batch:318,scope:'Real result-owner observation, native handler window hashes and independent direct GF descriptor reading; no DOS execution or unobserved branch coverage',
 exeSha256:sha256(exe),windows,graphs:[{...g27,commands:g27.commands.filter(c=>c.opcode===31||c.opcode===112)},{...g28,commands:g28.commands.filter(c=>c.opcode===31||c.opcode===112||c.offset===10208||c.opcode===0x48)}],
 actualDirection:e,mapzSha256:sha256(raw),domo,table,descriptor,originalDirectPoses:{before,after},
 preInteractionActor:{slot:e.slot,id:preRecord.field00,type:preRecord.field08,flags:preRecord.field09,direction:preRecord.field10,behavior:preRecord.field12,animation:preRecord.field16,frameWord:preRecord.field02},
 restoredActor:{slot:e.slot,id:r.field00,type:r.field08,flags:r.field09,direction:r.field10,behavior:r.field12,animation:r.field16,frameWord:r.field02},
 finalCheckpointSha256:sha256(checkpoint),checkpointRoundtrip:true,
 heals:heals.map(a=>({encounter:a.encounter,source:a.source,target:a.target,itemUse:a.itemUse,amount:a.amount,beforeHP:a.beforeHP,afterHP:a.afterHP,phase:a.phase,hitCount:a.hitCount,temporaryReleased:a.temporary.released})),
 finalCounts:counts,restores:battles.map(x=>x.currentRestore)};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Direction result, original direct GF and actual first-aid receipts verified.');
