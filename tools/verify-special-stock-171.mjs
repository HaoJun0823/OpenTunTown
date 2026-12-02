/** Explicit original-resource diagnostic, not a natural inventory acquisition.
 * Usage: npm run build:core; node tools/verify-special-stock-171.mjs <TunTown> <report.json> --witness-only
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
const [dir,output]=process.argv.slice(2);assert(dir&&output);
assert(process.argv.includes('--witness-only'),'This direct battle-entry diagnostic requires --witness-only; the natural prelude is not loaded.');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const res=new OriginalGameResources(new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))])));
const game=res.diagnosticRoom(307,true),{world,script}=res.seedRoom(307);
// Diagnostic materials and level only. Use the original combination table.
const recipe=res.combinationCatalog.combine([{id:122,count:1},{id:123,count:1}],122,123,8);
assert.equal(recipe.recipe.result,124);assert.equal(recipe.recipe.requiredLevel,5);
const party=structuredClone(world.chnaParty);party.slots[4].hp=party.slots[4].maxHp=2000;party.slots[4].base[0]=200;party.slots[4].calculated[0]=201;party.slots[4].level=8;
game.state={...world,chnaParty:party,pendingScript:{scene:307,slot:0,reference:42301,cause:'region'}};
game.script={...script,inventory:recipe.inventory};
const report={batch:171,scope:'Diagnostic lead HP2000/attack201/level8 and seeded material pair; real scene307 CHNA2 offset42301 (ORC5 request inside ref320), original ORC and GF. No natural acquisition claim.',recipe:recipe.recipe,actions:[]};
try{
 game.openScript();let combat;let used=false;
 for(let i=0;i<3000&&game.phase==='script';i++){
   const e=game.event;assert(e);
   if(e.kind!=='battle'){game.advance(e.kind==='choice'?0:undefined);continue;}
   assert.equal(e.encounterId,5);combat=game.beginBattle();combat.enableNativeFrames();
   for(let turn=0;turn<150&&!combat.snapshot.outcome;turn++){
     combat.advance(10000);let n=0;while((combat.battlePresentationEvent||combat.battleCallbackPending)&&n++<2000)game.advance();
     assert(n<2000);const v=combat.snapshot;assert(!v.blocked,v.blocked?.reason);if(v.outcome)break;
     let a;
     if(v.ready.party){
       if(!used){
         const target=v.enemies.find(x=>x.entityId===560);assert(target);assert.equal(target.hp,36896);
         a=combat.scriptedStock(124,target.key,false,true);
         const t=combat.snapshot.enemies.find(x=>x.key===target.key),h=a.result.target;
         assert.equal(t.maxHp,5);assert.equal(h.maxHp,5);assert.equal(t.effectMask>>>31,0);
         assert.deepEqual(t.stocks[3],{itemId:0,count:0});assert.deepEqual(t.stocks.filter((_,i)=>i!==3),target.stocks.filter((_,i)=>i!==3));
         assert.equal(a.partyItemUse.before,a.partyItemUse.after);assert.equal(a.phase15.phase,11);
         assert(a.phase15.temporary.released);assert.equal(a.phase15.state.numeric.hits.length,1);
         report.special={before:{hp:target.hp,maxHp:target.maxHp,shownHp:target.shownHp,previousHp:target.previousHp,stocks:target.stocks},hit:{hp:h.hp,maxHp:h.maxHp,shownHp:h.shownHp,previousHp:h.previousHp,amount:a.result.amount},after:{hp:t.hp,maxHp:t.maxHp,shownHp:t.shownHp,previousHp:t.previousHp,stocks:t.stocks,flags:t.flags},callbacks:a.phase15.callbacks,frames:a.phase15.state.frameUpdates,itemUse:a.partyItemUse,temporary:a.phase15.temporary};
         console.log('special',JSON.stringify(report.special));used=true;
       }else{
         const target=v.enemies.filter(x=>x.active&&x.hp>0&&x.entityType!==3&&!(x.flags&0x200004)).sort((a,b)=>a.hp-b.hp)[0];assert(target);a=combat.scriptedAttack(target.key);
       }
     }else if(v.ready.enemy){const q=combat.scriptedEnemy(true,true);assert.equal(q.kind,'action',q.blocked?.reason);a=q.action;}
     else continue;
     report.actions.push({source:a.source,target:a.target,amount:a.result.amount,kind:a.result.kind,phase:a.phase15?.phase});
     combat.complete();
   }
   assert(used);const result=combat.result();report.outcome=result.outcome;report.ticks=combat.snapshot.ticks;report.reward=result.reward;assert.equal(result.outcome,2);
   report.battleSettlementOnly=true;report.worldCommitted=false;break;
 }
 assert.equal(report.outcome,2);assert(report.special);
}catch(e){report.error=String(e);report.trace=game.trace.slice(-15);console.error(e.stack);process.exitCode=1;}
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,actions:report.actions.length}));
