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
assert.equal(idx.batch,323);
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
const res=new OriginalGameResources(files),exe=Buffer.from(files.get('TUNTOWN.EXE')),off=0x9e00;
assert.equal(sha256(exe),'1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d');
const windows=[{"address": 193750, "end": 193776, "sha256": "8dc6a2b4ca18573f9191af8ccab7f26e5d79406d65499d2e936da9a3cad68c19"}, {"address": 193964, "end": 194000, "sha256": "fba0f49853eb155e84b850ac6a6c4b1558b453f3711e48a71302e13691e398f2"}, {"address": 215263, "end": 215279, "sha256": "a0795c6761eb6f7e72340a064ec0e4bdd3fb2a808e0e17bacd4bb2719b84ac70"}, {"address": 209196, "end": 209290, "sha256": "69fb25126c6a22eab7e3941739bf920cc9793da915ef47aefb2f87171d267db5"}, {"address": 209276, "end": 209329, "sha256": "09790c0b791332fd30a86387afaee8aa31e8e887a52f90b0e27fe1b952d53af9"}];
for(const w of windows)assert.equal(sha256(exe.subarray(w.address+off,w.end+off)),w.sha256);
assert.equal(0x2f4dc+exe.readInt32LE(off+0x2f4d8),0x2fb82);
assert.equal(exe.readUInt32LE(off+0x2f5ae),0xcef9);assert.equal(exe[off+0x2f5b2],3);
assert.equal(exe.readUInt32LE(off+0x348e5),17);
assert.equal(exe.readUInt32LE(off+0x3317d),1359);assert.equal(exe.readUInt32LE(off+0x33193),364);
assert.equal(exe.readUInt32LE(off+0x3319f),0x11d19);assert.equal(exe.readUInt32LE(off+0x331a3),5);
assert.equal(exe.readUInt32LE(off+0x331a9),0x12999);assert.equal(exe.readUInt32LE(off+0x331ad),5);
const graphs=[];
for(const [scene,reference] of [[480,721],[344,741],[273,716]]){
 const sc=res.catalog.entry(scene).headerByte14,a=resolveScriptId(reference,sc);
 const start=a.kind==='index'?res.chapters.get(a.chapter).entryOffset(a.value):a.value;
 const g=scanChna(res.chapters,{chapter:a.chapter,sceneChapter:sc,offset:start},r=>res.catalog.entry(r/2).headerByte14);
 assert(g.complete);
 const cmds=g.nodes.filter(n=>[0x15,0x28,0x33,0x34,0x0b,0x0c,31,0x48,0x57].includes(n.opcode)).map(n=>({chapter:n.chapter,offset:n.offset,opcode:n.opcode,operands:inspectScript(res.chapters.get(n.chapter),n.offset,1)[0].operands}));
 graphs.push({scene,reference,chapter:a.chapter,start,nodes:g.nodes.length,cmds});
}
const exact=(g,offset,opcode,operands)=>assert(graphs[g].cmds.some(c=>c.offset===offset&&c.opcode===opcode&&JSON.stringify(c.operands)===JSON.stringify(operands)));
exact(0,31114,0x0c,[627,42732]);exact(0,43118,0x33,[523,305,3400]);
exact(1,44585,0x15,[32768,32776,10,3]);exact(1,44631,31,[45,21332,45107]);
exact(1,44981,0x15,[32768,32776,10,17]);
exact(2,37911,0x34,[103,0,3400]);exact(2,37919,0x34,[0,104,3400]);
const box=reports['music-box'],q=reports['music-battle'],r=reports.rescue;
assert.deepEqual(box.final.records,[103]);assert.deepEqual(box.final.party.map(x=>x.id),[26,10,1]);
assert(box.final.party.every(x=>x.hp===x.maxHp&&x.mp===x.maxMp));
assert.equal(box.final.inventory.find(x=>x.id===305)?.count,1);
assert(!box.final.inventory.some(x=>x.id===523));
const battle=q.battles.find(x=>x.encounter===45);assert(battle&&battle.outcome===2);
assert.equal(battle.actions,1);
assert.equal(q.musicEvidence.length,1);
const m=q.musicEvidence[0];
assert.equal(m.before.entityId,364);assert.equal(m.after.entityId,364);assert.equal(m.before.maxHp,65344);
assert.equal(m.after.maxHp,5);assert.equal(m.after.hp,5);assert.equal(m.after.nativeHpReset,true);
assert.deepEqual([m.itemUse.itemId,m.itemUse.actionId,m.itemUse.before,m.itemUse.after],[305,95,1,1]);
assert.equal(m.phase,11);assert.equal(m.hitCount,1);assert(m.temporary.released);
assert.equal(battle.reward.survivors,2);assert.equal(battle.reward.totalExperience,20);
const hidden=q.hiddenResidents.filter(x=>x.id!==0),empty=q.hiddenResidents.filter(x=>x.id===0);
assert.equal(hidden.length,1);assert.equal(hidden[0].id,10);assert.equal(hidden[0].sourceSlot,1);assert.equal(hidden[0].physicalSlot,1);
assert.equal(hidden[0].before.entityType,3);assert(!hidden[0].before.active);assert.deepEqual(hidden[0].before,hidden[0].after);
assert.equal(hidden[0].entryFrame,null);assert.equal(hidden[0].finalFrame,null);
assert.equal(empty.length,2);assert(empty.every(x=>JSON.stringify(x.before)===JSON.stringify(x.after)));
const pre=res.restoreCheckpoint(ck('road344/scene344-ready')),post=res.restoreCheckpoint(ck('music-battle/victory45'));
const p0=pre.committedWorld.chnaParty,p1=post.committedWorld.chnaParty;
assert.deepEqual(p0.slots[1],p1.slots[1]);assert.equal(p1.slots[1].id,10);
const e=post.committedWorld.world.entry(post.committedWorld.entryId);
assert.equal(e.entities.records[1].field00,10);assert.equal(e.entities.records[1].field08,17);
assert.equal(p1.count,2);assert.equal(post.committedScript.inventory.find(x=>x.id===305)?.count,1);
assert.equal(q.restoreRosters[0].rows.find(x=>x.id===10).behavior,445);
assert.equal(battle.currentRestore.result.kind,'applied');assert.equal(battle.currentRestore.sweeps,20);
assert.equal(q.restoreJournals[0].rows.length,20);
const events=r.movieEvidence,boundaries=r.movieBoundaries;
assert(events.length>0);assert(boundaries.every(x=>!x.checkpointAvailable));
assert.deepEqual(boundaries.flatMap(x=>Array.from({length:x.count},(_,i)=>[x.archive,x.start+i])),events.map(x=>[x.archive,x.requested]));
for(const x of events.filter(x=>x.observed!==false)){
 assert.equal(x.index,x.requested);assert(/^[0-9a-f]{64}$/.test(x.indicesSha256));assert(/^[0-9a-f]{64}$/.test(x.paletteSha256));assert(!x.checkpointAvailable);
}
const finalText=ck('rescue/record104'),final=res.restoreCheckpoint(finalText);
assert.equal(final.exportCheckpoint(),finalText);assert.equal(final.committedWorld.entryId,158);assert.deepEqual(final.committedScript.recordIds,[104]);
assert.equal(final.committedWorld.chnaParty.count,0);
assert.equal(final.committedWorld.chnaParty.slots[4].hp,final.committedWorld.chnaParty.slots[4].maxHp);
const result={batch:323,scope:'Frozen natural receipts, original CHNA and LE byte windows, actual checkpoint roundtrip; not full native/DOS timing equivalence',
 exeSha256:sha256(exe),windows,graphs:graphs.map(x=>({...x,cmds:x.cmds.filter(c=>c.opcode===31||c.opcode===0x34||c.opcode!==0x57&&c.operands.some(a=>[305,523,627,10,26].includes(a)))})),
 music:{exchange:[523,305],battle:{encounter:45,actions:battle.actions,ticks:battle.ticks,reward:battle.reward},receipt:m},
 hidden:{resident:hidden[0],emptySlots:empty.map(x=>({sourceSlot:x.sourceSlot,physicalSlot:x.physicalSlot})),before:p0.slots[1],after:p1.slots[1],mapType:e.entities.records[1].field08,restoredCount:p1.count},
 restore:battle.currentRestore,movie:{requests:events.length,spans:boundaries.length,observed:events.filter(x=>x.observed!==false).length,unobserved:events.filter(x=>x.observed===false).map(x=>({archive:x.archive,index:x.requested}))},
 final:{scene:158,records:[104],checkpointSha256:sha256(finalText),roundtrip:true}};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log('Natural music-box, inactive resident and hospital rescue verified.');
