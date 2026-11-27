import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {BattleRuntime,alive} from '../.lsk-check/src/core/battle/BattleRuntime.js';
import {BattleCatalog} from '../.lsk-check/src/core/battle/BattleCatalog.js';
import {ItemCatalog} from '../.lsk-check/src/core/item/ItemCatalog.js';
import {OriginalRandom,readRandomStream} from '../.lsk-check/src/core/battle/OriginalRandom.js';
import {planEnemyAction,unpackEnemyStocks,consumeEnemyStock} from '../.lsk-check/src/core/battle/EnemyAI.js';
import {supportsStockHit,newHitActor,resolveStockHit} from '../.lsk-check/src/core/battle/PhysicalHit.js';
import {readDosState} from '../.lsk-check/src/core/save/DosSave.js';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
const root=process.argv[2],read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const cat=new BattleCatalog(read('ORC.EXE')),items=new ItemCatalog(read('MAPZ.EXE')),scenes=new SceneCatalog(read('MAPA.EXE')),save=readDosState(read('SAVE/SM0.SAV')),stream=readRandomStream(read('TunTown.EXE'));
const defs=new Map();
for(let id=1;id<cat.encounterCount;id++)for(const b of cat.encounter(id).bindings)defs.set(b.definition.offset,b.definition);
const stocks=[];
for(const d of defs.values())for(const [i,s] of unpackEnemyStocks(d.rawDwords).entries())if(s.count){
  const item=items.definition(s.itemId),action=cat.action(item.fields[4]);
  stocks.push({definition:d.offset,name:d.name,index:i,...s,itemName:item.name,actionId:action.id,flags:action.flags,supported:supportsStockHit(action)});
}
const cases=[];
for(const [scene,encounter,cursor] of [[78,1,0],[692,141,0],[692,141,4],[306,6,0]]){
  const rt=new BattleRuntime(cat,cat.encounter(encounter),scenes.entry(scene),save,stream,cursor),initial=rt.snapshot,actions=[];
  for(let i=0;i<200&&!rt.snapshot.outcome&&!rt.snapshot.blocked;i++){
    const ticks=rt.advance(10000),s=rt.snapshot;
    if(!s.ready.party&&!s.ready.enemy)break;
    const turn=s.ready.party?{kind:'action',action:rt.attackParty(s.enemies.find(alive).key)}:rt.actEnemy(items);
    if(turn.kind==='blocked'){actions.push({ticks,blocked:turn.blocked});break;}
    const a=turn.action,outcome=rt.complete();
    actions.push({ticks,source:a.source,target:a.target,kind:a.result.kind,amount:a.result.amount,decision:a.decision,stockUse:a.stockUse,
      hpBefore:a.result.target.hp,hpAfter:a.result.target.shownHp,cursor:rt.snapshot.rngCursor,outcome});
  }
  cases.push({scene,encounter,cursor,initial,actions,final:rt.snapshot});
}

assert.equal(stocks.length,74);
assert.equal(new Set(stocks.map(s=>s.itemId)).size,55);
assert.equal(stocks.filter(s=>s.supported).length,41);
const [win,real,stock,blocked]=cases;
assert.equal(win.final.outcome,2);assert.equal(win.final.actions,10);
assert.equal(win.final.ticks,558);assert.equal(win.final.rngCursor,156);
assert.equal(real.final.outcome,1);assert.equal(real.final.actions,4);
assert.equal(real.final.ticks,75);assert.equal(real.final.rngCursor,92);
assert.deepEqual(real.actions.filter(a=>a.stockUse).map(a=>[a.source,a.target,a.stockUse.itemId,a.amount,a.hpAfter]),[['E1','P0',141,22,0]]);
assert.equal(real.final.enemies[1].stocks[3].count,3);
assert.equal(blocked.final.outcome,0);assert.equal(blocked.final.actions,4);
assert.equal(blocked.final.blocked.decision.itemId,126);
assert.equal(blocked.final.blocked.decision.before,99);
assert.equal(blocked.final.blocked.decision.nextCursor,100);
assert.equal(blocked.final.enemies[2].stocks[3].count,99);
assert.equal(blocked.final.rngCursor,88);
assert.deepEqual(stock.actions.map(a=>[a.source,a.target,a.stockUse.itemId,a.amount,a.hpAfter]),[['E0','P2',312,33,0],['E2','P0',312,29,0]]);
assert.equal(stock.final.enemies[0].stocks[0].count,1);
assert.equal(stock.final.enemies[2].stocks[0].count,1);
assert.equal(stock.final.actions,2);assert.equal(stock.final.ticks,19);
assert.equal(stock.final.outcome,1);assert.equal(stock.final.rngCursor,76);

// Independent real definition recovery vector. HP is deliberately set to
// the low-HP threshold; this is not a recorded original battle state.
const d=[...defs.values()].find(d=>d.name==='土頭'&&unpackEnemyStocks(d.rawDwords)[5].itemId===331);
assert(d);
const actor=newHitActor({name:d.name,hp:Math.floor(d.maxHp/3),maxHp:d.maxHp,attack:d.attack,defense:d.defense,
  actionId:d.normalAction,actionParameter:d.actionParameter,effectMask:d.effectMask,evadeWord:d.rawDwords[0],gauge:999});
const random=new OriginalRandom(stream),originalStocks=unpackEnemyStocks(d.rawDwords);
const choice=planEnemyAction({...actor,behaviorWord:actor.evadeWord,normalAction:actor.actionId,stocks:originalStocks},random);
assert.equal(choice.kind,'stock');assert.equal(choice.group,'recovery');assert.equal(choice.itemId,331);
for(const draw of choice.draws)assert.deepEqual(random.draw(draw.divisor),draw);
const targetDraw=random.draw(5); // original target draw precedes self-target override
const action=cat.action(items.definition(choice.itemId).fields[4]);
const recovery=resolveStockHit(actor,actor,action,random,{evadeCounter:0,criticalCounter:0,suppressRandom:false});
assert.equal(recovery.kind,'heal');
assert(recovery.target.hp>actor.hp);
assert.equal(consumeEnemyStock(originalStocks,choice)[5].count,0);
assert.equal(originalStocks[5].count,1);

// Blocked decision is inspectable, immutable and cannot be skipped.
const r=new BattleRuntime(cat,cat.encounter(6),scenes.entry(306),save,stream);
for(let i=0;i<4;i++){
  r.advance(10000);const snap=r.snapshot;
  if(snap.ready.party)r.attackParty(snap.enemies.find(alive).key);
  else assert.equal(r.actEnemy(items).kind,'action');
  r.complete();
}
r.advance(10000);
const before=r.snapshot;const stop=r.actEnemy(items);
assert.equal(stop.kind,'blocked');assert.equal(r.snapshot.rngCursor,before.rngCursor);
assert.deepEqual(r.snapshot.enemies,before.enemies);
assert.equal(r.advance(10),0);assert.throws(()=>r.attackEnemy());assert.throws(()=>r.actEnemy(items));assert.throws(()=>r.complete());

console.log(JSON.stringify({stockCount:stocks.length,uniqueItems:new Set(stocks.map(s=>s.itemId)).size,
  supportedStocks:stocks.filter(s=>s.supported).length,stocks,cases,
  recoveryVector:{source:'real ORC definition, artificially lowered HP, declared-base RNG; isolated numeric test',actor,choice,targetDraw,recovery},
  blockedTransactionVerified:true},null,2));
