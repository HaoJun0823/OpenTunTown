import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {OriginalGameResources,OriginalGameSession} from '../../.lsk-check/src/core/scene/OriginalGame.js';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const [stageId,game,seed,out]=process.argv.slice(2);
const plan=JSON.parse(fs.readFileSync(path.join(here,'campaign-plan.json'),'utf8'));
const stage=plan.stages.find(x=>x.id===stageId);
assert(stage&&game&&seed&&out&&process.argv.length===6,'Usage: run-stage.mjs STAGE GAME_DIR CHECKPOINT EMPTY_ATTEMPT_DIR');
assert(fs.statSync(out).isDirectory()&&!fs.readdirSync(out).length,'Attempt directory must be empty');
const report=path.join(out,'report.json'),journal=path.join(out,'inputs.ndjson');
const hash=x=>createHash('sha256').update(x).digest('hex');
let session,serial=0,battleId,restores=[],terminal=[],warnings=[],lastEvent;
const bound=new WeakSet();
function log(kind,data={}){
 fs.appendFileSync(journal,JSON.stringify({n:++serial,kind,...data})+'\n');
}
function event(s){
 const e=s.event;
 return e?{kind:e.kind,encounter:e.encounterId,offset:e.instruction?.offset,resultMapRestored:e.resultMapRestored,reference:e.reference}:null;
}
function errorText(e){return e instanceof Error?(e.stack??e.message):String(e);}
function stamp(s){return {frame:s.frameCount,phase:s.phase,event:event(s),reason:s.reason??null};}
function detail(s){
 try{
  const w=s.displayWorld,q=s.displayScript,p=w.chnaParty;
  return {...stamp(s),scene:w.entryId,leader:w.leader,records:q.recordIds,money:q.money,inventory:q.inventory,
   party:p.slots.filter((a,i)=>i<p.count||i===4),cp:p.creativePoints,rng:w.randomCursor,
   checkpointAvailable:s.checkpointAvailable,traceTail:s.trace.slice(-30),events:s.events.slice(-30),
   battle:s.battle?.snapshot??null,completed:s.completedScripts.slice(-20)};
 }catch(e){return {...stamp(s),diagnosticError:errorText(e)};}
}
function observeEnd(s,before){
 if(s.phase==='stopped')log('engine-stopped',detail(s));
 if(before!=='field'&&s.phase==='field'){
  const exits=s.events.filter(e=>e.kind==='control'&&e.opcode===0x6e);
  if(exits.length){
   const entry={exits,scene:s.committedWorld.entryId,records:s.committedScript.recordIds,completed:s.completedScripts.slice(-5),frame:s.frameCount};
   terminal.push(entry);log('terminal',entry);
  }
 }
}
function wrap(proto,name,fn){
 const original=proto[name];assert.equal(typeof original,'function',name);
 proto[name]=function(...args){return fn.call(this,original,args);};
}
wrap(OriginalGameResources.prototype,'restoreCheckpoint',function(original,args){
 const s=original.apply(this,args);
 if(!session){session=s;log('seed',{sha256:hash(args[0]),state:detail(s)});}
 return s;
});
for(const name of ['tick','interact','advance','openFieldItems','closeFieldItems','allocateDevelopment','manufactureDevelopment','equipFieldItem','combineFieldItems']){
 wrap(OriginalGameSession.prototype,name,function(original,args){
  if(this!==session)return original.apply(this,args);
  const before=stamp(this),e=this.event,restored=name==='advance'&&e?.kind==='wait'&&e.resultMapRestored;
  // Every real field input, every player confirmation, and every menu
  // call is journaled. The event is summarized, not a copy of the resource.
  log('input',{method:name,args,before});
  let result;
  try{result=original.apply(this,args);}
  catch(error){log('exception',{method:name,error:errorText(error),state:detail(this)});throw error;}
  const after=stamp(this);log('return',{method:name,after});
  if(restored){
   const receipt=this.postRestoreUpdateResult??null;
   restores.push({encounter:battleId,receipt,after});
   log('restore',{encounter:battleId,receipt,after});
   if(!receipt||receipt.kind==='fallback'||receipt.returnCandidate==='fallback'){
    const w={kind:'compatible-restore-fallback',receipt,encounter:battleId};
    warnings.push(w);log('warning',w);
   }
  }
  observeEnd(this,before.phase);return result;
 });
}
wrap(OriginalGameSession.prototype,'beginBattle',function(original,args){
 const req=this.event,b=original.apply(this,args);
 if(this!==session)return b;
 battleId=req.encounterId;log('battle-entry',{request:req,state:b.snapshot});
 // These calls pass through the original selection/resolver unchanged.
 if(!bound.has(b)){
  bound.add(b);
  for(const name of ['scriptedStock','scriptedAttack','scriptedEnemy','complete']){
   const orig=b[name];
   if(typeof orig!=='function')continue;
   b[name]=function(...args){
    log('battle-input',{encounter:req.encounterId,method:name,args,ticks:this.snapshot.ticks});
    try{
     const x=orig.apply(this,args),s=this.snapshot;
     log('battle-return',{encounter:req.encounterId,method:name,outcome:s.outcome,ticks:s.ticks,ready:s.ready,
      party:s.party.map(a=>({id:a.entityId,hp:a.hp,mp:a.mp,flags:a.flags})),
      enemies:s.enemies.map(a=>({id:a.entityId,hp:a.hp,flags:a.flags})),blocked:s.blocked??null});
     return x;
    }catch(e){log('battle-exception',{encounter:req.encounterId,method:name,error:errorText(e),snapshot:this.snapshot});throw e;}
   };
  }
 }
 return b;
});
wrap(OriginalGameSession.prototype,'resumeBattle',function(original,args){
 if(this!==session)return original.apply(this,args);
 const outcome=this.battle?.snapshot.outcome;
 assert(outcome===1||outcome===2,'Cannot continue an unsettled battle');
 log('battle-settlement',{encounter:battleId,outcome,snapshot:this.battle.snapshot});
 // The legacy route drivers used immediate settlement without the new
 // optional restored wait. Request the real current restored wait on
 // wins; the ordinary host advance() owns its actual application.
 const requested=outcome===2?[false,false,false,true]:[false,false,false,false];
 const result=original.apply(this,requested);
 log('battle-resume',{encounter:battleId,outcome,requested,after:stamp(this)});
 return result;
});
process.on('exit',code=>{
 try{
  const state=session?detail(session):null;
  let stableCheckpoint=null;
  if(session?.checkpointAvailable){
   const text=session.exportCheckpoint();
   const filename='observed-stable.checkpoint';
   fs.writeFileSync(path.join(out,filename),text,{flag:'wx'});
   stableCheckpoint={filename,sha256:hash(text)};
  }
  fs.writeFileSync(path.join(out,'session.json'),JSON.stringify({stage:stageId,exit:code,
    inputSha256:hash(fs.readFileSync(seed)),state,restores,terminal,warnings,stableCheckpoint},null,2)+'\n',{flag:'wx'});
  log('exit',{code,phase:session?.phase,checkpointAvailable:session?.checkpointAvailable});
 }catch(e){console.error('Final diagnostic capture failed:',e);if(!process.exitCode)process.exitCode=1;}
});
log('start',{stage:stageId,driver:stage.driver,args:stage.args,policy:'current-player-restored-wait'});
const target=path.resolve(root,stage.driver);
assert(target.startsWith(path.join(root,'tools')+path.sep)&&path.basename(target).startsWith('verify-natural-'));
process.argv=[process.execPath,target,path.resolve(game),path.resolve(seed),report,...stage.args];
try{await import(pathToFileURL(target).href);}
catch(e){log('driver-exception',{error:errorText(e),state:session?detail(session):null});console.error(e);process.exitCode=1;}
