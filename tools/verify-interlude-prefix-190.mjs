// Replaces the obsolete Batch148 expected-stop contract. See MIGRATION-149 and MIGRATION-190.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalGameFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
import {decodeOriginalPcx,originalPcxPath,readOriginalDemoImages} from '../.lsk-check/src/core/graphics/OriginalPcx.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const res=new OriginalGameResources(files);

import {ChnaBattleSession} from '../.lsk-check/src/core/scene/ChnaBattleSession.js';
import {inspectScript,resolveScriptId,CHAPTER_ENTRY_COUNT} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {scanChna} from '../.lsk-check/src/core/script/ChnaGraph.js';
import {advanceOriginalBattleInterlude,planOriginalInterludeFreeze,finishOriginalInterlude} from '../.lsk-check/src/core/battle/OriginalBattleInterlude.js';
const seeds={loadPcx:id=>res.loadPcx(id),loadDemoImages:()=>res.loadDemoImages(),
 loadMovie:id=>res.loadMovie(id),loadMapImages:id=>res.loadMapImages(id),resetDisplayResources:()=>res.resetDisplayResources(),screenTextStyle:res.initialScreenTextStyle};
function make(scene,chapter,reference,extra={}){
 const {world,script}=res.seedRoom(scene);
 const state={...world,activeChapter:chapter,pendingScript:{scene:world.entryId,slot:0,reference,cause:'system'}};
 return {m:new ChnaWorldSession(res.runtime,state,res.chapters,script,{...seeds,...extra}),state,script};
}

import {OriginalInterludeSession} from '../.lsk-check/src/core/battle/OriginalInterludeSession.js';
const {m,state,script}=make(274,1,40000);
const originalEdits=state.world.exportEdits();
const request=m.run();assert.equal(request.kind,'battle');
assert.equal(request.interlude.counter,600);
assert.throws(()=>m.beginBattle(res.battleResources),/outer interlude owner not migrated/);
const enc=res.battleResources.catalog.encounter(request.encounterId);
const records=state.world.entry(state.entryId).entities.records;
const reserved=[0,1,2,3,4,...enc.bindings.map(b=>records.findIndex(r=>r.field00===b.entityId))];
assert(!reserved.includes(-1));
let draft=res.runtime.beginBattleMapActors(state,reserved,enc.enemyDirection,true);
const owner=new OriginalInterludeSession(request.interlude);
const commands=[];
const context={chapters:res.chapters,sceneChapter:1,activeChapter:1,script,random:res.runtime.scriptRandom(state),
 service:{sceneId:274,command(op,args){
   const q=res.runtime.battleInterludeMapCommand(draft,reserved,op,args);
   draft=q.draft;commands.push({op,args,slots:q.slots});return 'nested map command';
 },pathReached:id=>res.runtime.battleInterludeMapPathReached(draft,reserved,id),
 battleAction:()=> 'frame-required',
 resumeBattleAction:()=>{throw Error('This prefix diagnostic does not own an inner battle frame')},
 frame:()=>{throw Error('not a field session')},cameraValue:()=>0}};
let frame={rows:records.map((r,slot)=>({slot,flags:0})),registers:{modeByte:0,currentOffset:20,secondary:123}};
let q;
for(let i=0;i<599;i++){q=owner.outerBoundary(frame,0,context);frame={rows:q.rows,registers:q.registers};}
assert.equal(q.kind,'script-required');
assert.equal(frame.registers.currentOffset,8);
const e=owner.run();

// Batch149 admits the full live type word; the packed byte remains 3.
// This deliberately partial owner must stop at the first real 5C request.
import {battleMapLiveType} from '../.lsk-check/src/core/scene/MapwWorldRuntime.js';
assert.deepEqual(e,{kind:'battle-action',opcode:0x5c,request:'frame-required'});
assert.deepEqual(commands,[
 {op:0x15,args:[0x8000,0xffff,552,20632,0],slots:[45]},
 {op:0x15,args:[0x8000,0x8008,552,0x0305],slots:[45]},
 {op:0x1c,args:[552,754],slots:[45]}
]);
assert.deepEqual(owner.trace.map(x=>[x.chapter,x.offset,x.opcode]),
 [[10,4162,0x15],[10,4174,0x15],[10,4184,0x1c],[10,4190,0x5c]]);
assert.equal(draft.state.world.entry(274).entities.prefixValues[45],20632);
assert.equal(battleMapLiveType(draft,45),0x0305);
assert.equal(draft.state.world.entry(274).entities.records[45].field08,3);
assert.deepEqual(state.world.exportEdits(),originalEdits);
assert.deepEqual(owner.state,{counter:2,reference:1013});
assert(owner.suspended);
assert.throws(()=>owner.finish(frame),/normal nested/);
assert.throws(()=>res.runtime.battleInterludeMapCommand(draft,reserved,0x1c,[546,1]),/noncombat/);
const report={batch:190,scope:'Positive original callback prefix with map-only owner. Full live type, packed byte, GF command and suspended 5C boundary; not a completed timed callback or natural battle.',
 request,outerBoundaries:599,callback:resolveScriptId(1013,1,1),
 commands,trace:owner.trace,event:e,position:20632,liveType:battleMapLiveType(draft,45),
 packedType:draft.state.world.entry(274).entities.records[45].field08,
 prefixVerified:true,callbackCompleted:false,originalWorldUnchanged:true,
 incompleteFinishRejected:true,wrongOwnerRejected:true};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
