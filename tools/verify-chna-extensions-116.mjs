/**
 * Original CHNA extension witnesses; explicit diagnostic contexts.
 * Usage: npm run build:core && node tools/verify-chna-extensions-116.mjs <CHS-or-TunTown> <local-report.json>
 * Test diagnostics only: no natural campaign or branch coverage claim.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const [root,output]=process.argv.slice(2);
if(!root||!output)throw Error('Usage: audit-formal-world.mjs <resource directory> <local-report.json>');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);}
const selected=selectOriginalInstall(walk(root).map(p=>({path:path.relative(root,p),value:p})),{allMovies:true});
const files=new Map(selected.files.filter(f=>!f.name.endsWith('.SAV')).map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));

import {inspectScript,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
const witnessPath=process.argv[4];if(!witnessPath)throw Error('Missing local witness JSON');
const witnesses=JSON.parse(fs.readFileSync(witnessPath,'utf8')),res=new OriginalGameResources(files),rt=res.runtime,results=[];
const adv=q=>{assert.equal(q.kind,'advanced',q.reason);return q.state;};
function seed(row,scene=200){
 const q=res.seedRoom(scene);
 q.world.activeChapter=row.chapter;
 q.world.pendingScript={scene,slot:0,reference:row.offset,cause:'system'};
 return q;
}
function session(row,world,script,limit){
 return new ChnaWorldSession(rt,world,res.chapters,script,{instructionLimit:limit});
}
for(const row of witnesses){
 const i=inspectScript(res.chapters.get(row.chapter),row.offset,1)[0];
 assert.equal(i.opcode,row.opcode);assert.deepEqual(i.operands,row.args);
 const {world,script}=seed(row),op=row.opcode,args=i.operands,scenarios=[];
 if(op===0x22){
   world.globals.palette={base:[16,128,65535],target:[1,2,3],transition:4};
   const q=adv(rt.chnaCommand(world,0,op,args));
   assert.deepEqual(q.globals.palette.target,world.globals.palette.base);
   assert.equal(q.globals.palette.transition,args[0]&255);
   assert.deepEqual(q.chnaPalette,world.chnaPalette);
   scenarios.push('palette words');
 }else if(op===0x65){
   const q=adv(rt.chnaCommand(world,0,op,args));assert.equal(q.savedInteractionDirection,args[0]);
   assert.equal(q.chnaLead.direction,world.chnaLead.direction);
   scenarios.push('saved direction');
 }else if(op===0x67||op===0x68){
   world.chnaInput={...world.chnaInput,modeBits:0xa7,menuLatch:1,mouseButtons:2,cursorMode:0};
   const q=adv(rt.chnaCommand(world,0,op,args));
   assert.deepEqual(q.chnaInput,{...world.chnaInput,modeBits:op===0x67?0xa7:0xa5,cursorMode:op===0x67?1:0});
   scenarios.push('mode set/clear');
 }else if(op===0x69){
   for(const [latch,buttons] of [[0,0],[1,0],[0,1]]){
     world.chnaInput={...world.chnaInput,menuLatch:latch,mouseButtons:buttons};
     // Limit to exactly two decoded instructions. The successor
     // may legitimately suspend/stop; no full-script claim.
     const m=session(row,world,script,2),event=m.run(),trace=m.trace;
     assert.equal(trace[0].offset,row.offset);assert.equal(trace[0].opcode,0x69);
     assert.equal(trace[0].detail,'Original input branch: '+!!(latch||buttons));
     const target=latch||buttons?resolveScriptId(args[0],world.world.entry(world.entryId).headerByte14,row.chapter):{chapter:row.chapter,kind:'offset',value:i.nextOffset};
     const offset=target.kind==='index'?res.chapters.get(target.chapter).entryOffset(target.value):target.value;
     assert(trace.length>=2,'successor must be decoded: '+event.kind);
     assert.equal(trace[1].chapter,target.chapter);assert.equal(trace[1].offset,offset);
     scenarios.push('branch '+latch+'/'+buttons);
   }
 }else if(op===0x6e){
   const m=session(row,world,script,2),event=m.run();
   assert.equal(event.kind,'end');assert.equal(event.returnMode,'main-loop');
   assert.equal(m.trace.length,1);assert.equal(m.trace[0].offset,row.offset);
   const q=m.finish();assert.equal(q.world.kind,'advanced',q.world.reason);assert.equal(q.world.state.pendingScript,undefined);
   scenarios.push('main-loop escape');
 }else if(op===0x73){
   const id=args[0],skill=args[1];assert.equal(world.chnaParty.slots[4].id,id);
   // Original skill ID, deliberately isolated numeric row and
   // actual native slot4 projection; not a natural campaign seed.
   world.chnaParty.slots[4].skills=[skill,11,6,0];
   const mounted=adv(rt.chnaCommand(world,0,0x38,[65535,65535]));
   const q=adv(rt.chnaCommand(mounted,0,op,args));
   assert.deepEqual(q.chnaParty.slots[4].skills,[11,0,6,0]);
   const restored=adv(rt.chnaCommand(mounted,0,0x3a,[]));
   const hidden=adv(rt.chnaCommand(restored,0,op,args));
   assert.deepEqual(hidden.chnaParty.slots[4].skills,[11,0,6,0]);
   scenarios.push('mounted skill row','hidden skill row');
 }else throw Error('Unexpected observed opcode '+op);
 results.push({chapter:row.chapter,offset:row.offset,opcode:op,scenarios});
}
const byOpcode={};for(const r of results)byOpcode[r.opcode]=(byOpcode[r.opcode]??0)+1;
const report={scope:'Distinct opcode addresses discovered by all CHNA directory graphs; original operands with explicit diagnostic world/branch/skill seeds. No natural reachability, DOS differential or complete script claim. 09/64 no observed witness; 64 synthetic tests only.',witnesses:results.length,scenarios:results.reduce((n,r)=>n+r.scenarios.length,0),byOpcode,results};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({witnesses:report.witnesses,scenarios:report.scenarios,byOpcode},null,2));
