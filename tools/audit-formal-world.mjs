/**
 * Current formal owner, independent original map spawns.
 * Usage: npm run build:core && node tools/audit-formal-world.mjs <CHS-or-TunTown> <local-report.json>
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
const res=new OriginalGameResources(files),headers=new Map();
for(const id of res.catalog.ids){const e=res.catalog.entry(id);if(!headers.has(e.headerOffset))headers.set(e.headerOffset,id);}
const cases=[],counts={};
const eventBudget=3000,acknowledge=['dialogue','wait','movie','map-image'];
const inc=(o,k)=>{o[k]=(o[k]??0)+1;};
for(const [header,scene] of headers){
 let s,events=0,inputs=0,result='field',reason,trace,request,waitKind,spawn,steps=[],frameCount=0;
 try{
   s=res.diagnosticRoom(scene);const world=s.committedWorld;spawn=world.leader.offset;
   // Hidden-lead maps are valid cinematic/other contexts, but not legal
   // field input seeds. Account for them instead of counting as failures.
   if(world.chnaLeadHidden||world.chnaTemporaryLead||world.pendingScript||!world.leader||!world.chnaLead||!world.chnaControls){
     cases.push({scene,header,spawn,result:'not-applicable',reason:'field-input-precondition',hiddenLead:!!world.chnaLeadHidden,inputs:0,events:0,frameCount:0,steps:[],completed:[]});
     inc(counts,'not-applicable');continue;
   }
   // Fresh room at pristine diagnostic registers, no edits to task/actor/party.
   for(const direction of [undefined,6]){
     assert.equal(s.phase,'field');s.tick(direction);inputs++;
     for(let i=0;i<eventBudget&&s.phase==='script';i++){
       const e=s.event;assert(e);
       if(!acknowledge.includes(e.kind))break;
       s.advance();events++;
     }
     steps.push({input:direction??'idle',phase:s.phase,frame:s.frameCount});
     if(s.phase!=='field')break;
   }
   frameCount=s.frameCount;
   if(s.phase==='stopped'){result='stopped';reason=s.reason;}
   else if(s.phase==='script'){
     waitKind=s.event?.kind;
     if(acknowledge.includes(waitKind)){result='event-limit';reason=eventBudget+' acknowledged events per input';}
     else{result='paused';reason=waitKind;}
   }else assert.equal(s.phase,'field');
   const last=s.trace.at(-1);if(last)trace={chapter:last.chapter,offset:last.offset,opcode:last.opcode};
   request=s.committedWorld.pendingScript;
 }catch(e){result=s?'probe-error':'seed-error';reason=String(e);}
 const row={scene,header,spawn,result,reason,waitKind,inputs,events,frameCount,steps,trace,request,completed:s?.completedScripts??[]};
 cases.push(row);inc(counts,result);
 if(cases.length%50===0)console.error('formal diagnostic rooms',cases.length,'/',headers.size,JSON.stringify(counts));
}
assert.equal(cases.length,headers.size);
const report={scope:'Formal OriginalGameSession diagnosticRoom; one original entry per unique MAPA header; skip non-field preconditions; idle then right, <=3000 dialogue/wait/movie/map-image acknowledgements per input; no save, task, position, battle outcome or RNG injection; choices and battles left paused. No natural reachability, all alias spawns, or DOS equivalence claim.',headers:headers.size,entries:res.catalog.ids.length,policy:{input:['idle',6],maxAcknowledgementsPerInput:eventBudget,acknowledge},counts,cases};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({headers:report.headers,entries:report.entries,counts},null,2));
