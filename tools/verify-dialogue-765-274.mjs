
import {createHash} from 'node:crypto';
import {projectOriginalSpeechBubble} from '../.lsk-check/src/core/graphics/OriginalSpeechBubble.js';
import {originalMapByteAnchor} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {paintScreenText} from '../.lsk-check/src/core/graphics/ScreenText.js';
const tape=[],speechWitnesses=[];
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);

import {offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {probeOriginalField,scanOriginalFieldContact,originalContactSlot} from '../.lsk-check/src/core/scene/OriginalFieldContact.js';
import {readSceneTriggers,firstRegionCell,containsTile} from '../.lsk-check/src/core/scene/SceneTriggers.js';

const seedArg=process.argv[3];
const b=res.restoreCheckpoint(fs.readFileSync(seedArg,'utf8'));
assert(b.committedScript.flags.includes(524),'Expected the committed training/campaign checkpoint');
const moves=[],scripts=[],battles=[],resultDraws=[],zeroPowerWitnesses=[],menuOperations=[],initial=b.frameCount,output=process.argv[4];
assert(b.checkpointAvailable);
const stage=process.argv.find(a=>a.startsWith('--stage='))?.slice(8)??'inspect';
let snapshot;
function invalidate(){snapshot=undefined;}

let phase='start';
const delta=[[4,-1,0],[6,1,0],[0,0,-1],[2,0,1]];
function current(){if(snapshot)return snapshot;const w=b.committedWorld,e=w.world.entry(w.entryId),g=markInitialOccupancy(res.loadMap(e).grid,e);return snapshot={w,e,g,p:offsetToTile(g,w.leader.offset)};}
function point(){const {w,p}=current();return {scene:w.entryId,p,frame:b.frameCount,phase:b.phase};}
function party(){const q=b.committedWorld.chnaParty;return q.slots.filter((a,i)=>i===4||i<q.count).map(a=>({id:a.id,hp:a.hp,maxHp:a.maxHp,level:a.level,mp:a.mp,maxMp:a.maxMp,skills:a.skills}));}
function state(){return {point:point(),flags:b.committedScript.flags,records:b.committedScript.recordIds,variables:b.committedScript.variables,inventory:b.committedScript.inventory,money:b.committedScript.money,party:party(),elapsed:b.committedWorld.globals.elapsedTime};}
function log(label,obj){console.log(label,JSON.stringify(obj));}
function settle(){
 const req=b.event;log('battle-start',{encounter:req.encounterId,point:point()});const combat=b.beginBattle();combat.enableNativeFrames();let rounds=0;const skills=[];let specialUsed=false,musicBoxUsed=false;
 for(;rounds<250&&!combat.snapshot.outcome;rounds++){
   if(process.argv.includes('--progress')&&rounds%5===0)log('battle-progress',{rounds,ticks:combat.snapshot.ticks});
   const advanced=combat.advance(10000);
   // Ordinary and timed presentations belong to the same live host.
   let present=0;
   while((combat.battlePresentationEvent||combat.battleCallbackPending)&&present++<2000){
     if(combat.timedCallbackEvent&&process.argv.includes('--progress')&&present===1)log('timed-callback',{ticks:combat.snapshot.ticks,status:combat.timedBattleStatus});
     b.advance();if(b.phase==='stopped')throw Error(b.reason);
   }
   if(present&&combat.timedBattleStatus)log('timed-resume',{ticks:combat.snapshot.ticks,status:combat.timedBattleStatus});
   if(combat.battlePresentationEvent||combat.battleCallbackPending)throw Error('Battle presentation budget');
   const v=combat.snapshot;if(v.blocked)throw Error(v.blocked.reason);if(v.outcome)break;
   if(v.ready.party){
     const allies=v.party.filter(a=>a.active&&a.hp>0&&a.entityType!==3).sort((a,c)=>a.hp-c.hp);
     const patient=allies.find(a=>a.maxHp-a.hp>=9&&a.hp<=Math.max(12,Math.floor(a.maxHp*.42)));
     const special=!specialUsed&&v.inventory.some(x=>x.id===124&&x.count>0)&&v.enemies.find(x=>x.entityId===560&&x.hp>0);
     if(process.argv.includes('--use-music-box')&&!musicBoxUsed&&v.inventory.some(x=>x.id===305&&x.count>0)){
       const before=v.enemies.map(e=>({id:e.entityId,hp:e.hp,maxHp:e.maxHp,attack:e.attack,defense:e.defense,gaugeRate:e.gaugeRate,flags:e.flags}));
       const target=v.enemies.find(e=>e.active&&e.hp>0&&e.entityType!==3&&!(e.flags&0x200004));assert(target);
       const a=combat.scriptedStock(305,target.key,false,true);musicBoxUsed=true;
       const witness={kind:'music-box',itemUse:a.partyItemUse,before,after:combat.snapshot.enemies.map(e=>({id:e.entityId,hp:e.hp,maxHp:e.maxHp,attack:e.attack,defense:e.defense,gaugeRate:e.gaugeRate,flags:e.flags})),stock:combat.snapshot.inventory.find(x=>x.id===305)};
       skills.push(witness);log('music-box',witness);
     }else if(special){
       const a=combat.scriptedStock(124,special.key,false,true),after=combat.snapshot.enemies.find(x=>x.key===special.key);
       assert.equal(after.maxHp,5);assert.deepEqual(after.stocks[3],{itemId:0,count:0});specialUsed=true;
       const witness={kind:'item124',target:special.key,before:special.hp,after:after.hp,maxHp:after.maxHp,amount:a.result.amount,itemUse:a.partyItemUse};skills.push(witness);log('natural-special',witness);
     }else if(patient&&v.inventory.some(x=>x.id===331&&x.count>0))combat.scriptedStock(331,patient.key,false,true);
     else{const target=v.enemies.filter(a=>a.active&&a.hp>0&&a.entityType!==3&&!(a.flags&0x200004)).sort((a,c)=>a.hp-c.hp)[0];assert(target);
       const caster=v.party.find(a=>a.key===v.ready.party);
       if(req.encounterId===4&&caster?.skills?.includes(8)&&caster.mp>=10){
         const a=combat.scriptedStock(8,target.key,true,true);
         assert.equal(a.sharedSkillUse?.skillId,8);assert.equal(a.sharedSkillUse.mpBefore-a.sharedSkillUse.mpAfter,10);
         skills.push({source:caster.key,target:target.key,use:a.sharedSkillUse,kind:a.result.kind,amount:a.result.amount});
         log('learned-skill',skills.at(-1));
       }else combat.scriptedAttack(target.key);}
   }else if(v.ready.enemy){
     const turn=combat.scriptedEnemy(true,true);
     if(turn.kind!=='action')log('blocked-turn',{turn,ready:v.ready,enemies:v.enemies,rounds});
     assert.equal(turn.kind,'action',turn.blocked?.reason);
     const a=turn.action;
     if(a.stockUse&&a.result.kind==='noop'&&a.phase15?.state.numeric?.hits.length===0){
       const prior=v.enemies.find(x=>x.key===a.source),after=combat.snapshot.enemies.find(x=>x.key===a.source);
       assert(prior&&after);const index=a.decision.index;
       assert.equal(prior.stocks[index].count,a.stockUse.before);
       assert.equal(after.stocks[index].count,a.stockUse.after);
       assert.equal(a.stockUse.before-a.stockUse.after,1);
       const witness={source:a.source,entityId:prior.entityId,target:a.target,itemId:a.stockUse.itemId,actionId:a.stockUse.actionId,
         stockBefore:a.stockUse.before,stockAfter:a.stockUse.after,callbacks:a.phase15.callbacks,
         globalUpdates:a.phase15.state.frameUpdates,numericHits:a.phase15.state.numeric.hits.length,amount:a.result.amount,
         round:rounds,ticks:combat.snapshot.ticks,rngBefore:v.rngCursor,rngAfter:combat.snapshot.rngCursor};
       zeroPowerWitnesses.push(witness);log('zero-power-action',witness);
       if(process.argv.includes('--witness-zero-power')){
         combat.complete();assert(!combat.snapshot.pending&&!combat.snapshot.blocked);
         assert(a.phase15.state.actors.every(x=>!(x.flags&0x14000000)));
         fs.writeFileSync(output,JSON.stringify({batch:187,scope:'Natural checkpoint, actual enemy decision and zero-power script completion. Battle not settled.',request:req,witness,after:{actions:combat.snapshot.actions,ticks:combat.snapshot.ticks}},null,2)+'\n');
         console.log('Zero-power witness complete; deliberately stop without assigning a battle outcome.');
         process.exit(0);
       }
     }
   }
   else if(advanced>0||present>0)continue;
   else throw Error('No advancing battle');
   combat.complete();
 }
 const result=combat.result();
 if(req.encounterId===4||process.argv.includes('--result-bank'))log('native-result-bank',{actors:combat.nativeFrameSnapshot?.actors.map(a=>({slot:a.slot,id:a.id,type:a.type,hp:a.hp,phase:a.phaseWord>>>16,flags:a.flags,locks:a.targetLocks,pathSlot:a.pathSlot,position:a.position,target:a.target,animation:a.animation,variant:a.variant,frame:a.frame,screenX:a.screenX,screenY:a.screenY})),busyPaths:Object.entries(combat.nativePathPoolSnapshot??{}).filter(([k,v])=>v.busy).map(([k])=>k)});
 battles.push({encounter:req.encounterId,outcome:result.outcome,actions:result.actions,ticks:combat.snapshot.ticks,reward:result.reward,skills,...(combat.timedBattleStatus?{timed:combat.timedBattleStatus}:{})});
 log('battle',battles.at(-1));b.resumeBattle();
}
function drain(choice=0){
 const kinds={};
 for(let i=0;b.phase==='script'&&i<10000;i++){
   const ev=b.event;assert(ev);if(process.argv.includes('--progress'))log('script-progress',{i,kind:ev.kind,trace:b.trace.slice(-1)});kinds[ev.kind]=(kinds[ev.kind]??0)+1;
   if(ev.kind==='dialogue'&&ev.instruction.offset===51180&&b.displayWorld.activeChapter===7){
     const i=ev.instruction,w=b.displayWorld,m=res.loadMap(w.world.entry(w.entryId)),req=w.pendingScript??b.committedWorld.pendingScript;
     assert.equal(req.reference,765);assert.equal(i.width,8);assert.equal(i.lines,4);assert.equal(i.dialogue.nextOffset,51264);
     assert.equal(i.dialogue.text,ev.text);
     const slot=req.slot,f=w.actors[slot].pose,cam=w.chnaCamera;
     const p=originalMapByteAnchor(m.grid,w.world.entry(w.entryId).entities.prefixValues[slot]);
     const anchor={x:p.pixelX-cam.x*8+f.offsetX,y:p.pixelY-cam.y*8,player:w.world.entry(w.entryId).entities.records[slot].field00===1};
     const before=JSON.stringify(i);
     const plan=projectOriginalSpeechBubble(i,anchor,{...(w.chnaPresentation?.screenTextStyle??res.initialScreenTextStyle),ink:0,shadow:0,plain:true,outline:undefined});
     assert(plan);assert.equal(plan.text.glyphs.length,30);
     assert.equal(JSON.stringify(i),before);
     assert(plan.text.glyphs.every(g=>res.chainFont.glyph(g.code,false)!==undefined));
     assert.deepEqual(plan.text.glyphs.map(g=>[g.x-plan.rectangle.x-10,g.y-plan.rectangle.y-4]),Array.from({length:30},(_,n)=>[n%8*16,Math.floor(n/8)*16]));
     const rgba=new Uint8ClampedArray(320*200*4);paintScreenText(rgba,Uint8Array.from(w.chnaPalette.current),res.chainFont,[plan.text]);
     speechWitnesses.push({scene:w.entryId,slot,reference:req.reference,offset:i.offset,chapter:w.activeChapter,nextOffset:i.dialogue.nextOffset,anchor,rectangle:plan.rectangle,glyphs:plan.text.glyphs.length,borderTiles:plan.glyphs.length,textSha256:createHash('sha256').update(ev.text).digest('hex'),glyphRasterSha256:createHash('sha256').update(rgba).digest('hex')});
     log('speech765',speechWitnesses.at(-1));
   }
   if(ev.kind==='dialogue'&&process.argv.includes('--dialogue-log'))log('dialogue',ev.text);
   if(ev.kind==='battle')settle();
   else{
     if(ev.kind==='wait'&&b.resultBattleFrame){
       const view=b.resultBattleFrame;
       if(!resultDraws.length){
         const image=renderOriginalBattleFrame(res,b.displayWorld,view,b.screenText);
         assert.equal(image.rgba.length,320*200*4);
       }
       resultDraws.push({actors:view.actors.length,...(view.palette?{paletteMax:Math.max(...view.palette.current),paletteSum:view.palette.current.reduce((a,b)=>a+b,0)}:{}),positions:view.actors.filter(a=>a.slot>=5).map(a=>({slot:a.slot,x:a.screenX,y:a.screenY}))});
     }
     let selected;
    if(ev.kind==='choice'){
      if(Array.isArray(choice)){assert(choice.length,'Missing explicit choice');selected=choice.shift();}
      else selected=choice;
      assert(Number.isInteger(selected)&&selected>=0&&selected<ev.options.length);
      log('choice',{index:selected,count:ev.options.length,target:ev.options[selected].target});
    }
    tape.push({kind:'ack',event:ev.kind,offset:ev.instruction?.offset,choice:selected});
    b.advance(selected);
   }
 }
 assert.equal(b.phase,'field',b.reason??'script budget');return kinds;
}
function input(d){
 const before=point(),n=b.completedScripts.length;
 tape.push({kind:'tick',direction:d??null});b.tick(d);invalidate();const kinds=drain(),after=point(),done=b.completedScripts.slice(n);
 moves.push({d,before,after,kinds,done});scripts.push(...done);
 if(Object.keys(kinds).length||before.scene!==after.scene)log('input',{d,before,after,kinds,done,flags:b.committedScript.flags.slice(-15)});
 return after;
}
function stable(){for(let i=0;!b.checkpointAvailable&&i<100;i++)input(undefined);assert(b.checkpointAvailable);}
function save(label){
 stable();const text=b.exportCheckpoint();assert.equal(res.restoreCheckpoint(text).exportCheckpoint(),text);
 fs.writeFileSync(output+'.'+label+'.checkpoint',text);
 log('checkpoint',{label,...state()});
}
function bfs(goal,optional=false){
 const {w,e,g,p}=current(),q=[{...p,dirs:[]}],seen=new Set([p.x+','+p.y]);
 for(let i=0;i<q.length;i++){
  const a=q[i];if(goal(a,w,e,g))return a.dirs;
  for(const [d,dx,dy] of delta){
   const x=a.x+dx,y=a.y+dy,k=x+','+y;
   if(seen.has(k)||!probeOriginalField(g,x,y,w.leader.width,w.leader.height,!!(w.chnaControls.control&8)).allowed)continue;
   seen.add(k);q.push({x,y,dirs:[...a.dirs,d]});
  }
 }
 if(optional)return undefined;throw Error('No route '+JSON.stringify(point()));
}
function go(kind,target){
 const start=point(),sc=start.scene,n=scripts.length;
 const budget=Number(process.argv.find(a=>a.startsWith('--route-budget='))?.slice(15)??150);
 if(!Number.isSafeInteger(budget)||budget<1||budget>10000)throw Error('Invalid route budget');
 for(let tries=0;tries<budget;tries++){
  if(kind==='portal'&&point().scene!==sc)return;
  if(kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;
  const {e,g}=current(),region=readSceneTriggers(res.catalog,e,g).find(r=>r.action.kind===kind&&(kind==='portal'?r.action.entryId:r.action.scriptId)===target);
  assert(region,'Missing original region '+target);
  const dirs=bfs((a,w,e,g)=>{
   const cell=firstRegionCell(g,a.x,a.y,w.leader.width,w.leader.height);return cell&&containsTile(region,cell.x,cell.y);
  },true);
  if(!dirs){input(undefined);continue;}
  log('route',{kind,target,point:point(),steps:dirs.length});
  if(!dirs.length){input(6);continue;}
  for(const d of dirs){const a=point(),q=input(d);if(q.scene!==sc||kind==='script'&&scripts.slice(n).some(q=>q.reference===target))return;if(q.p.x===a.p.x&&q.p.y===a.p.y)break;}
 }
 throw Error('Route budget '+kind+'/'+target);
}
function actor(id){
 const {w,e,g}=current(),slot=e.entities.records.findIndex((r,i)=>i>=5&&r.field00===id&&r.field08!==3);
 assert(slot>=5,'Actor not active '+id);return {slot,r:e.entities.records[slot],p:offsetToTile(g,e.entities.prefixValues[slot]),w};
}
function talkTo(id,choice=0){
 for(let n=0;n<100;n++){
  stable();const a=actor(id),c=a.w.chnaCamera,f=a.w.actors[a.slot].pose;
  if(f){
    const size=res.frame(f.spriteId,f.frameIndex),x=(a.p.x-c.x)*8+f.offsetX,y=(a.p.y-c.y)*8+f.offsetY;
    // Only normal in-viewport pointer interactions; check the engine
    // target before sending the actual click. No direct script request.
    for(let yy=Math.max(0,y);yy<Math.min(200,y+size.height);yy+=3)for(let xx=Math.max(0,x);xx<Math.min(320,x+size.width);xx+=3){
      const q=b.pointerTarget(xx,yy);
      if(q?.slot===a.slot){const before=point(),n0=b.completedScripts.length;tape.push({kind:'click',x:xx,y:yy});b.interact(xx,yy);invalidate();const kinds=drain(choice),done=b.completedScripts.slice(n0);scripts.push(...done);log('talk',{id,slot:a.slot,x:xx,y:yy,before,after:point(),kinds,done});return;}
    }
  }
  const dirs=bfs(q=>Math.abs(q.x-a.p.x)<=10&&Math.abs(q.y-a.p.y)<=3,true);
  if(!dirs?.length){input(undefined);continue;}
  for(const d of dirs.slice(0,8))input(d);
 }
 throw Error('Actor navigation budget '+id);
}

// Find an ordinary blocked step whose native contact scan selects the
// requested actor. The actual input and script dispatch remain in the engine.
function bump(id){
 for(let n=0;n<120;n++){
  const a=actor(id),{w,g,e}=current();let selected;
  function directionAt(p){
   const strict=!!(w.chnaControls.control&8),lead={...w.leader,offset:g.dataOffset+4*(p.y*g.width+p.x)};
   for(const [d,dx,dy] of delta){
    const probe=probeOriginalField(g,p.x+dx,p.y+dy,lead.width,lead.height,strict);
    if(probe.allowed||!(probe.flags&0x0a000000))continue;
    const hit=scanOriginalFieldContact(g,lead,d,strict);
    if(hit&&originalContactSlot(g,e.entities,hit.cell,i=>w.actors[i]?.contactWord??e.entities.records[i].field18)===a.slot)return d;
   }
  }
  const dirs=bfs(p=>{const d=directionAt(p);if(d===undefined)return false;selected=d;return true;},true);
  if(!dirs){input(undefined);continue;}
  if(dirs.length){for(const d of dirs.slice(0,8))input(d);continue;}
  const word=w.actors[a.slot]?.contactWord??a.r.field18,ref=(word&0x8000?word:a.r.field14)&0x7fff,old=scripts.length;
  input(selected);
  if(scripts.slice(old).some(q=>q.reference===ref)){log('bump',{id,ref,point:point()});return;}
 }
 throw Error('Contact navigation budget '+id);
}
function portal(target){
 const from=point().scene;go('portal',target);assert.equal(point().scene,target,'Portal from '+from);save('scene'+target);
}
function status(){const s=state(),party=current().w.chnaParty;return {...s,equipment:party.slots[4].equipment,calculated:party.slots[4].calculated,action:party.slots[4].actionId,cp:party.creativePoints};}

function report(error){
 const result={batch:187,scope:'Continuation of the new-game natural campaign checkpoint, ordinary movement, original contacts and combat inputs; no injected flags, items, position or result.',phase,error,traceTail:b.trace.slice(-12),initial,final:status(),steps:moves.length,completed:scripts.length,battles,scripts,resultDraws,zeroPowerWitnesses,menuOperations};
 fs.writeFileSync(output+'.tape.json',JSON.stringify({tape,speechWitnesses},null,2)+'\n');fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');log('result',{...result,scripts:undefined});
}

function finish(label){save(label);phase=label;report();}
function inspect(){
 const {w,e,g,p}=current();
 const triggers=readSceneTriggers(res.catalog,e,g).map(r=>({...r,name:r.action.kind==='portal'?res.catalog.entry(r.action.entryId).name:undefined}));
 console.log(JSON.stringify({scene:e.id,name:e.name,p,flags:b.committedScript.flags,records:b.committedScript.recordIds,triggers,actors:e.entities.records.map((r,i)=>({slot:i,id:r.field00,type:r.field08,script:r.field14,behavior:r.field12,gf:r.field16,contact:r.field18,foot:r.field06,liveContact:w.actors[i]?.contactWord,position:((off)=>{try{return offsetToTile(g,off)}catch{return null}})(e.entities.prefixValues[i])})).filter(a=>a.id&&a.slot>=5)},null,2));
}
try{
 phase=stage;
 if(stage==='inspect'){inspect();}
 else if(stage==='routes'){const {w,e,g}=current(); for(const r of readSceneTriggers(res.catalog,e,g).filter(r=>r.action.kind==='portal')){const d=bfs((a,w,e,g)=>{const c=firstRegionCell(g,a.x,a.y,w.leader.width,w.leader.height);return c&&containsTile(r,c.x,c.y)},true); console.log('reachable',r.action.entryId,d?.length??null)} console.log('leader',w.leader);}
 else {
  for(const operation of stage.split(',')){
   const [kind,value,...args]=operation.split(':');
   if(kind==='p')portal(Number(value));
   else if(kind==='s')go('script',Number(value));
   else if(kind==='b')bump(Number(value));
   else if(kind==='t')talkTo(Number(value),args.length?args.map(Number):0);
   else if(kind==='dev'||kind==='make'){
     stable();const mode=kind==='dev'?'development':'manufacture';const before=status();b.openFieldItems(mode);drain();
     const result=kind==='dev'?b.allocateDevelopment(Number(value),Number(args[0])):b.manufactureDevelopment(Number(value),Number(args[0]));
     b.closeFieldItems();invalidate();const after=status();assert.equal(before.point.frame,after.point.frame);
     const event={kind,value:Number(value),amount:Number(args[0]),result,before,after};menuOperations.push(event);log('field-menu',{kind,value,amount:args[0],money:after.money,cp:after.cp,inventory:after.inventory});
   }
   else if(kind==='move'){
     const d=Number(value),count=Number(args[0]??1);
     assert([0,2,4,6].includes(d)&&Number.isSafeInteger(count)&&count>0&&count<=10000,'Invalid cardinal input budget');
     for(let i=0;i<count;i++)input(d);
   }
   else if(kind==='wait')for(let i=0;i<Number(value);i++)input(undefined);
   else if(kind==='inspect')inspect();
   else throw Error('Unknown route step '+operation);
  }
  finish('continued');
 }
}catch(e){report(String(e));if(b.checkpointAvailable)save('partial');console.error(e.stack);process.exitCode=1;}
