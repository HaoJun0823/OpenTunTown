/** Actual original-resource coverage inventory. No claim that a fixed
 * seed or reaching @@ covers every branch or full campaign.
 * npx tsc -p tools/tsconfig.lsk.json
 * node tools/audit-engine-coverage.mjs <TunTown> [report.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import assert from 'node:assert/strict';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {readSceneTriggers} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {ChapterScripts,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
const root=process.argv[2];if(!root)throw new Error('Usage: audit-engine-coverage.mjs <TunTown> [report.json]');
const here=path.dirname(fileURLToPath(import.meta.url)),read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const run=n=>JSON.parse(execFileSync(process.execPath,[path.join(here,n),root],{encoding:'utf8',maxBuffer:32*1024*1024}));
const catalog=new SceneCatalog(read('MAPA.EXE')),archive=new LskArchive(read('MAP/SMMAP.LSK')),world=new SceneWorld(catalog);
const chapters=new Map(fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).sort().map(n=>[parseInt(n[4],36),new ChapterScripts(read(n))]));
const unique=new Map();
for(const id of catalog.ids){const e=catalog.entry(id);if(!unique.has(e.headerOffset))unique.set(e.headerOffset,e);}
const ids=new Set(catalog.ids),errors=[],refs=new Set(),regionCases=[],regionsByKind={},portalTargets=new Set(),gridCache=new Map(),portalEdges=[];
const inc=(o,k)=>{o[k]=(o[k]??0)+1;};
for(const e of unique.values()){
 try{
   const key=e.mapBlock+':'+e.gridIndex;
   if(!gridCache.has(key))gridCache.set(key,loadSceneMap(archive,e).grid);
   const g=gridCache.get(key),regions=readSceneTriggers(catalog,e,g);
   for(const r of regions){
     inc(regionsByKind,r.action.kind);
     if(r.action.kind==='portal'){
       portalTargets.add(r.action.entryId);portalEdges.push({header:e.headerOffset,scene:e.id,region:r.index,to:r.action.entryId,valid:ids.has(r.action.entryId)});
     }
     if(r.action.kind==='script'){
       const ref=r.action.scriptId,k=e.headerOffset+':'+ref;if(refs.has(k))continue;refs.add(k);
       const row={scene:e.id,header:e.headerOffset,reference:ref,region:r.index};
       try{
         const start=resolveScriptId(ref,e.headerByte14),seed=createScriptState(1000);
         seed.audio={current:[...e.musicIds,...e.musicParameters]};
         const vm=new ScriptVM(chapters,start,seed,{sceneChapter:e.headerByte14,previewOnly:true,instructionLimit:512,
           scene:{world,entryId:e.id,previewPlayerId:1,playerDirection:e.direction,
             cinematic:{camera:{x:0,y:0},bounds:{x:Math.max(0,g.width-40),y:Math.max(0,g.height-25)},initialCursors:[]}}});
         let ev=vm.run(),count=0;for(;count<128&&(ev.kind==='dialogue'||ev.kind==='wait'||ev.kind==='choice');count++)ev=ev.kind==='choice'?vm.choose(0):vm.advance();
         const result=['end','stopped','battle'].includes(ev.kind)?ev.kind:'eventLimit',last=vm.trace.at(-1);
         regionCases.push({...row,result,events:count,last:last?{chapter:last.chapter,offset:last.offset,opcode:last.opcode}:null,...(ev.kind==='stopped'?{reason:ev.reason}:{})});
       }catch(e){regionCases.push({...row,result:'error',reason:String(e)});}
     }
   }
 }catch(err){errors.push({scene:e.id,header:e.headerOffset,reason:String(err)});}
}
const resultCounts={},regionStopReasons={};for(const r of regionCases){inc(resultCounts,r.result);if(r.result==='stopped'||r.result==='error')inc(regionStopReasons,r.reason);}
const vm=run('scan-vm.mjs'),npc=run('scan-scene-scripts.mjs');
const {examples,battles,stops,...npcSummary}=npc;
const battle=new BattleCatalog(read('ORC.EXE'));
let encounters=0,bindings=0,actions=0;
for(let i=1;i<=172;i++){const q=battle.encounter(i);encounters++;bindings+=q.bindings.length;}
for(let i=0;i<150;i++){battle.action(i);actions++;}
const report={scope:'Supplied CHS build. Fixed initial state and first option; isolated probes, not full-game playthroughs or branch coverage.',
  scenes:{entries:catalog.ids.length,headers:unique.size,gridKeys:gridCache.size,decodedRegionHeaders:unique.size-errors.length,errors,regionsByKind,uniquePortalTargets:portalTargets.size,invalidPortals:portalEdges.filter(e=>!e.valid),portalEdges},
  vm,npc:{...npcSummary,stops},region:{policy:'One original header/reference pair, empty flags/inventory, 1000 money, original audio, isolated VM, camera bounds only; no invented actor or full live event context.',cases:regionCases.length,counts:resultCounts,stopReasons:regionStopReasons,details:regionCases},
  battle:{ordinaryDefinitions:encounters,entityBindings:bindings,actionDefinitions:actions,continuousVictoryKeys:['202/1','202/2','202/2@517','222/4']}};
if(process.argv.includes('--current-regions')){
 const stopped=regionCases.filter(r=>r.result==='stopped'||r.result==='error');
 const key=r=>`${r.scene}/0/${r.reference}`;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ott-region-audit-')),out=path.join(dir,'current.json');
 try{
   assert(stopped.length>0);
   execFileSync(process.execPath,[path.join(here,'verify-chna-world-97.mjs'),root,out,
     '--native-scratch','--native-input','--full-services','--current-owner','--region-cases',
     '--cases='+stopped.map(key).join(','),'--event-budget=12000'],{encoding:'utf8',maxBuffer:32*1024*1024});
   const current=JSON.parse(fs.readFileSync(out,'utf8'));
   assert.equal(current.currentOwner,true);
   assert.deepEqual(current.details.map(key).sort(),stopped.map(key).sort());
   const rows=current.details.map(r=>({scene:r.scene,header:r.header,reference:r.reference,
      result:r.shared.result,reason:r.shared.reason,encounter:r.shared.encounter,committed:r.shared.commit,
      events:r.shared.events,eventKinds:r.shared.eventKinds}));
   assert(rows.every(r=>r.result!=='end'||r.committed===true));
   report.currentRegionProbe={scope:'Same original region references previously stopped in isolated compatibility VM; explicit empty-party original seed and first choice, current runtime services. Not natural activation or all branches.',
      rows,counts:current.shared,committed:current.committed,legacyStops:stopped.length};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
const text=JSON.stringify(report,null,2)+'\n';if(process.argv[3])fs.writeFileSync(process.argv[3],text);else process.stdout.write(text);
