import type {ItemCatalog} from '../src/core/item/ItemCatalog.js';
import {describe,expect,it} from 'vitest';
import {BattleRuntime,alive,checkOutcome,applyOriginalPartyDefeatScan,outcomeRoute,projectSavedParty} from '../src/core/battle/BattleRuntime.js';
import {OriginalRandom} from '../src/core/battle/OriginalRandom.js';
import type {BattleCatalog,EncounterDefinition,EnemyDefinition,ActionDefinition} from '../src/core/battle/BattleCatalog.js';
import type {DosSave} from '../src/core/save/DosSave.js';
import type {SceneEntry} from '../src/core/scene/SceneCatalog.js';

const action:ActionDefinition={id:1,offset:0,animation:1,basePower:0,field04:0,field06:0,flags:0x84000000,field0e:0,field10:0,field14:0};
// Deliberately synthetic fixture: validate algorithms, not retail character names/values.
function fixture(enemyRate=12,enemyAttack=6){
  const catalog={action:()=>({...action})} as unknown as BattleCatalog;
  const def:EnemyDefinition={offset:0,definitionId:0,name:'Test enemy',animation:1,attack:enemyAttack,
    defense:0,gaugeRate:enemyRate,normalAction:1,actionParameter:0,effectMask:0,hp:20,maxHp:20,
    rawDwords:Array(8).fill(0),field36:0,field38:0};
  const encounter={id:1,partyPositions:[4,8,12,16,20],bindings:[
    {entityId:100,definition:{...def},targetOffset:24,flags:0},
    {entityId:101,definition:{...def},targetOffset:28,flags:0},
  ]} as EncounterDefinition;
  const scene={id:78,entities:{records:[1,0,0,0,2,100,101].map(field00=>({field00}))}} as unknown as SceneEntry;
  const save={party:[{id:1}],followers:[{entityId:435}],entities:[
    {id:435,type:20},{id:0,type:3},{id:0,type:3},{id:0,type:3},{id:1,type:3}
  ],combatProfiles:Array.from({length:5},(_,slot)=>({slot,hp:20,maxHp:20,shownHp:20,gauge:0,gaugeCap:999,
    actionParameter:0,evadeWord:0,runtimeFlags:0,persistentFlags:0,effectMarker:0})),
  equipmentSlots:Array.from({length:5},(_,slot)=>({slot,calculated:[10,0,20],actionId:1,effectMask:0})),rngCursor:0} as unknown as DosSave;
  const stream=new Uint8Array(8192);
  return {catalog,encounter,scene,save,stream};
}
function make(f=fixture()){return new BattleRuntime(f.catalog,f.encounter,f.scene,f.save,f.stream);}
describe('Five-slot saved party projection',()=>{
  it('consumes five initial gauge draws including inactive slots before applying original swaps',()=>{
    const f=fixture(),view=new DataView(f.stream.buffer);
    [1,2,3,4,5].forEach((n,i)=>view.setUint32(i*4,n,true));
    const rng=new OriginalRandom(f.stream),p=projectSavedParty(f.save,rng,f.encounter);
    expect(rng.cursor).toBe(20);
    expect(p.actors.map(a=>a.sourceSlot)).toEqual([0,1,4,2,3]);
    expect(p.actors.map(a=>a.entityId)).toEqual([435,0,1,0,0]);
    expect(p.actors.map(a=>a.gauge)).toEqual([500,501,504,502,503]);
    expect(p.actors.map(a=>a.active)).toEqual([true,false,true,false,false]);
    expect(p.actors.map(a=>a.positionOffset)).toEqual([4,8,12,16,20]);
  });
  it('special entity 182 has gauge zero and does not consume a draw',()=>{
    const f=fixture();f.save.entities[0].id=0x182;
    const rng=new OriginalRandom(f.stream),p=projectSavedParty(f.save,rng,f.encounter);
    expect(rng.cursor).toBe(16);expect(p.actors[0].gauge).toBe(0);
    expect(p.initialization[0].draw).toBe(undefined);
  });
  it('rejects unsupported source roster statuses and saved caps',()=>{
    const f=fixture();f.save.combatProfiles[0].persistentFlags=0x1000000;
    expect(()=>make(f)).toThrow();
    const g=fixture();g.save.combatProfiles[4].gaugeCap=500;
    expect(()=>make(g)).toThrow();
  });
});
describe('Multi-actor runtime',()=>{
  it('binds distinct existing enemy slots and refuses special flags or missing entities',()=>{
    const r=make();expect(r.snapshot.enemies.map(a=>a.sceneEntityIndex)).toEqual([5,6]);
    expect(r.snapshot.rngCursor).toBe(28);
    const f=fixture();f.encounter.bindings[0].flags=0x1000000;expect(()=>make(f)).toThrow();
    const g=fixture();g.encounter.bindings[0].entityId=999;expect(()=>make(g)).toThrow();
    const h=fixture();h.encounter.bindings[0].entityId=101;expect(()=>make(h)).toThrow();
  });
  it('advances idle gauges until ready, never consumes inactive slots or skips a ready action',()=>{
    const r=make();expect(r.advance(1000)).toBe(100);
    expect(r.snapshot.ready.party).toBe('P0');
    expect(r.snapshot.party[1].gauge).toBe(499);
    expect(r.advance(1000)).toBe(0);
  });
  it('requires readiness, preserves state on invalid target, and does not expose mutable snapshots',()=>{
    const r=make();expect(()=>r.attackParty('E0')).toThrow();
    r.advance(1000);const before=r.snapshot;
    expect(()=>r.attackParty('E99')).toThrow();expect(r.snapshot).toEqual(before);
    before.party[0].hp=0;expect(r.snapshot.party[0].hp).toBe(20);
  });
  it('uses pending HP and completes the attack before another actor can act',()=>{
    const r=make();r.advance(1000);r.attackParty('E0');
    expect(r.snapshot.enemies[0].hp).toBe(20);expect(r.snapshot.enemies[0].shownHp).toBe(9);
    expect(r.snapshot.party[0].gauge).toBe(0);expect(r.advance(100)).toBe(0);
    expect(()=>r.attackParty('E1')).toThrow();
    expect(r.complete()).toBe(0);expect(r.snapshot.enemies[0].hp).toBe(9);
    expect(r.snapshot.counters.criticalCounter).toBe(1);expect(r.snapshot.ready.party).toBe('P2');
  });
  it('uses five-slot enemy target selection with persistent fallback from an inactive slot',()=>{
    const f=fixture(200,100),v=new DataView(f.stream.buffer);
    v.setUint32(28,1,true);
    const r=make(f);expect(r.advance(1000)).toBe(10);
    expect(r.snapshot.ready.enemy).toBe('E0');
    const a=r.attackEnemy();expect(a.targetDraw?.remainder).toBe(1);expect(a.target).toBe('P2');
    expect(a.result.lethal).toBe(true);expect(r.complete()).toBe(0);
    expect(r.snapshot.party[2].hp).toBe(0);expect(r.snapshot.ready.enemy).toBe('E1');
    const b=r.attackEnemy();expect(b.target).toBe('P0');
    expect(r.complete()).toBe(1);expect(r.advance(1000)).toBe(0);
    expect(()=>r.attackEnemy()).toThrow();
  });
  it('clears numeric HP in native defeat-scan order without rewriting the display or live survivor',()=>{
    const s=make().snapshot;
    const rows=s.party.map(a=>({...a}));
    rows[0].flags=(rows[0].flags|4)>>>0;rows[0].hp=12;rows[0].shownHp=0;
    const survivor=rows.findIndex((a,i)=>i>0&&alive(a));expect(survivor>0).toBe(true);
    const live={...rows[survivor]};
    const later=rows[survivor+1];later.flags=(later.flags|4)>>>0;later.hp=9;
    applyOriginalPartyDefeatScan(rows);
    expect(rows[0].hp).toBe(0);expect(rows[0].shownHp).toBe(0);
    expect(rows[survivor]).toEqual(live);expect(later.hp).toBe(9);
    rows[survivor].flags=(rows[survivor].flags|4)>>>0;
    applyOriginalPartyDefeatScan(rows);
    expect(later.hp).toBe(0);
    expect(rows[survivor].hp).toBe(0);
    expect(s.party[0].hp).toBe(20);
  });
  it('recognizes both original outcome codes and predicts the correct return route without executing it',()=>{
    const r=make(),s=r.snapshot;
    expect(checkOutcome(s.party,s.enemies)).toBe(0);
    const deadParty=s.party.map(a=>({...a,flags:(a.flags|4)>>>0}));
    const deadEnemy=s.enemies.map(a=>({...a,flags:(a.flags|4)>>>0}));
    expect(checkOutcome(deadParty,s.enemies)).toBe(1);expect(checkOutcome(s.party,deadEnemy)).toBe(2);
    expect(outcomeRoute(1,3458)).toEqual({kind:'call',scriptId:3458});
    expect(outcomeRoute(2,3458)).toEqual({kind:'continue'});
  });
});

describe('Integrated enemy AI and inventory',()=>{
  function items(actionId:number){
    return {definition:(id:number)=>({id,name:'Test stock',fields:[0,0,0,0,actionId]})} as unknown as ItemCatalog;
  }
  it('selects and consumes supported enemy stock once and updates target HP through the same pending boundary',()=>{
    const f=fixture(200),d=f.encounter.bindings[0].definition;
    d.rawDwords=[9,0x20118,0,0,0,0,0,0];
    f.catalog={action:(id:number)=>id===1?{...action}:{...action,id,flags:0xa1000000,basePower:10}} as unknown as BattleCatalog;
    const r=make(f);r.advance(1000);
    const turn=r.actEnemy(items(23));expect(turn.kind).toBe('action');
    if(turn.kind==='action'){
      expect(turn.action.stockUse).toEqual({itemId:280,name:'Test stock',actionId:23,before:2,after:1});
      expect(turn.action.result.amount).toBe(11);
    }
    expect(r.snapshot.rngCursor).toBe(48);expect(r.snapshot.enemies[0].stocks![0].count).toBe(1);
    expect(r.snapshot.party[0].hp).toBe(20);expect(r.snapshot.party[0].shownHp).toBe(9);
    expect(()=>r.actEnemy(items(23))).toThrow();
    r.complete();expect(r.snapshot.party[0].hp).toBe(9);
  });
  it('blocks unmigrated selected stock without committing inventory, RNG, damage or forced bypass',()=>{
    const f=fixture(200);f.encounter.bindings[0].definition.rawDwords=[9,0x2008d,0,0,0,0,0,0];
    f.catalog={action:(id:number)=>id===1?{...action}:{...action,id,flags:0x88480000,basePower:20}} as unknown as BattleCatalog;
    const r=make(f);r.advance(1000);const before=r.snapshot;
    const turn=r.actEnemy(items(67));expect(turn.kind).toBe('blocked');
    expect(r.snapshot.enemies).toEqual(before.enemies);expect(r.snapshot.party).toEqual(before.party);
    expect(r.snapshot.rngCursor).toBe(before.rngCursor);expect(r.snapshot.actions).toBe(0);
    expect(r.advance(1)).toBe(0);expect(()=>r.attackEnemy()).toThrow();expect(()=>r.complete()).toThrow();
  });
  it('selects a recovery stock, consumes the ordinary target draw, then overrides the target to itself',()=>{
    const f=fixture(4),v=new DataView(f.stream.buffer);
    v.setUint32(0,498,true);v.setUint32(20,497,true);
    f.save.equipmentSlots[0].calculated=[14,0,20];
    f.encounter.bindings[0].definition.rawDwords=[0,0,0,0,0,0,0,0x1014b];
    f.catalog={action:(id:number)=>id===1?{...action}:{...action,id,flags:0xe2000000,basePower:30}} as unknown as BattleCatalog;
    const r=make(f);expect(r.advance(1000)).toBe(1);r.attackParty('E0');r.complete();
    expect(r.snapshot.enemies[0].hp).toBe(5);expect(r.advance(1000)).toBe(2);
    const turn=r.actEnemy(items(21));expect(turn.kind).toBe('action');
    if(turn.kind==='action'){
      expect(turn.action.source).toBe('E0');expect(turn.action.target).toBe('E0');
      expect(turn.action.targetDraw?.divisor).toBe(5);expect(turn.action.result.kind).toBe('heal');
    }
    expect(r.snapshot.enemies[0].hp).toBe(20);expect(r.snapshot.enemies[0].stocks![6].count).toBe(0);
    expect(r.snapshot.enemies[0].gauge).toBe(0);expect(r.snapshot.party[0].hp).toBe(20);
    r.complete();
  });
});

describe('Original Rice roll numeric scope (synthetic fixtures)',()=>{
  const riceItems={definition:()=>({name:'大米滾蛋',fields:[0,0,0,64,5]})} as unknown as ItemCatalog;
  function rice(mp:number,learned=true){
    const f=fixture(4);f.scene.id=222;f.encounter.id=4;
    f.catalog={action:(id:number)=>id===1?{...action}:{...action,id:5,animation:15,basePower:15,flags:0xa008000a}} as unknown as BattleCatalog;
    for(const p of f.save.combatProfiles)Object.assign(p,{mp:p.slot===0?mp:0,maxMp:p.slot===0?10:0});
    const seed={...f.save,skillSlots:[learned?[11,8]:[11],[],[],[],[]],inventory:[{id:331,count:1}]};
    seed.combatProfiles[0].actionParameter=5;
    return new BattleRuntime(f.catalog,f.encounter,f.scene,seed,f.stream);
  }
  it('refuses the learned skill with insufficient MP and leaves RNG, HP and gauge unchanged',()=>{
    const r=rice(7);r.advance(1000);const before=r.snapshot;
    expect(before.ready.party).toBe('P0');
    expect(()=>r.useRiceRoll(riceItems,'E0')).toThrow();
    expect(r.snapshot).toEqual(before);
  });
  it('requires a learned skill, a living target and readiness before consuming MP',()=>{
    const r=rice(10,false);r.advance(1000);const before=r.snapshot;
    expect(()=>r.useRiceRoll(riceItems,'E0')).toThrow();expect(r.snapshot).toEqual(before);
    const q=rice(10);expect(()=>q.useRiceRoll(riceItems,'E0')).toThrow();
    q.advance(1000);const s=q.snapshot;
    expect(()=>q.useRiceRoll(riceItems,'E99')).toThrow();expect(q.snapshot).toEqual(s);
  });
  it('uses base power and one random bonus, charges original ten MP exactly once, and settles target HP',()=>{
    const r=rice(10);r.advance(1000);const before=r.snapshot;
    const a=r.useRiceRoll(riceItems,'E0');
    expect(a.partySkillUse?.mpBefore).toBe(10);expect(a.partySkillUse?.mpAfter).toBe(0);
    expect(a.result.power).toBe(15);expect(a.result.amount).toBe(16);
    expect(a.result.random.map(d=>d.divisor)).toEqual([4]);
    expect(r.snapshot.party[0].mp).toBe(0);expect(r.snapshot.enemies[0].hp).toBe(20);
    expect(r.snapshot.enemies[0].shownHp).toBe(4);
    expect(r.snapshot.inventory).toEqual(before.inventory);
    expect(()=>r.useRiceRoll(riceItems,'E0')).toThrow();
    r.complete();expect(r.snapshot.enemies[0].hp).toBe(4);
  });
  it('returns isolated learned slot arrays in numeric snapshots',()=>{
    const r=rice(10);r.snapshot.party[0].skills!.length=0;
    expect(r.snapshot.party[0].skills).toEqual([11,8]);
  });
});

describe('Original Bai Mei all-party stock action (synthetic fixtures)',()=>{
 const items={definition:()=>({id:23,name:'流星雨',fields:[0,0,0,64,31]})} as unknown as ItemCatalog;
 function meteor(actor=558,scene=222,hp=20){
   const f=fixture(200);f.scene.id=scene;f.encounter.id=4;
   f.encounter.bindings[0].entityId=actor;
   f.scene.entities.records[5].field00=actor;
   f.encounter.bindings[0].definition.rawDwords=[0x1009,0,0,0,0,0x20017,0,0];
   f.catalog={action:(id:number)=>id===1?{...action}:{...action,id:31,animation:15,basePower:6,flags:0xb0080008}} as unknown as BattleCatalog;
   f.save.combatProfiles[0].hp=hp;
   return make(f);
 }
 it('uses the original ABCD marker, no target draw, one stock debit, and ordered per-slot damage',()=>{
   const r=meteor();r.advance(1000);const before=r.snapshot;
   const turn=r.actEnemy(items);expect(turn.kind).toBe('action');
   if(turn.kind!=='action')throw new Error('Missing meteor action');
   const a=turn.action;
   expect(a.target).toBe('ABCD');expect(a.targetDraw).toBe(undefined);
   expect(a.areaHits?.map(h=>[h.target,h.result.amount,h.result.random.length])).toEqual([['P0',7,1],['P2',7,1]]);
   expect(a.decision?.draws.length).toBe(2);
   expect(r.snapshot.rngCursor-before.rngCursor).toBe(16);
   expect(r.snapshot.enemies[0].stocks![4].count).toBe(1);
   expect(r.snapshot.party[0].hp).toBe(20);expect(r.snapshot.party[0].shownHp).toBe(13);
   r.complete();expect(r.snapshot.party[0].hp).toBe(13);expect(r.snapshot.party[2].hp).toBe(13);
 });
 it('does not skip the second living target when the first target is defeated',()=>{
   const r=meteor(558,222,5);r.advance(1000);const a=r.actEnemy(items);
   if(a.kind!=='action')throw new Error('Missing meteor action');
   expect(a.action.areaHits?.map(h=>h.target)).toEqual(['P0','P2']);
   expect(r.complete()).toBe(0);expect(r.snapshot.party[0].hp).toBe(0);expect(r.snapshot.party[2].hp).toBe(13);
 });
 it('keeps the unsupported actor or scene blocked without debit or RNG consumption',()=>{
   for(const r of [meteor(100),meteor(558,78)]){
     r.advance(1000);const before=r.snapshot;
     expect(r.actEnemy(items).kind).toBe('blocked');
     expect(r.snapshot.rngCursor).toBe(before.rngCursor);
     expect(r.snapshot.party).toEqual(before.party);expect(r.snapshot.enemies).toEqual(before.enemies);
   }
 });
});

describe('Original learned duel skill projections',()=>{
 function skillSeed(mp:number,skillId:9|11,actor:number){
   const f=fixture(4);f.scene.id=222;f.encounter.id=4;
   const rice=skillId===11;
   const name=rice?'大米罵人':'呼叫灰灰',actionId=rice?9:7;
   const items={definition:()=>({name,fields:[0,0,0,64,actionId]})} as unknown as ItemCatalog;
   f.catalog={action:(id:number)=>id===1?{...action}:{...action,id:actionId,animation:rice?15:11,basePower:8,flags:rice?0x80080005:0x80000005}} as unknown as BattleCatalog;
   for(const p of f.save.combatProfiles)Object.assign(p,{mp:p.slot===actor?mp:0,maxMp:p.slot===actor?8:0});
   f.save.combatProfiles[actor].actionParameter=3;
   f.save.equipmentSlots[0].calculated=[8,5,actor===0?200:1];
   f.save.equipmentSlots[4].calculated=[10,7,actor===4?200:1];
   const slots=Array.from({length:5},()=>[] as number[]);slots[actor]=[skillId];
   const r=new BattleRuntime(f.catalog,f.encounter,f.scene,{...f.save,skillSlots:slots,inventory:[]},f.stream);
   r.advance(1000);return {r,items,skillId};
 }
 it('uses the learned Rice skill at cost five, with original base power',()=>{
   const {r,items}=skillSeed(7,11,0);
   expect(r.snapshot.ready.party).toBe('P0');
   const a=r.useDuelSkill(items,11,'E0');
   expect(a.partySkillUse?.mpAfter).toBe(2);
   expect(a.result.power).toBe(8);expect(a.result.amount).toBe(9);
   r.complete();expect(r.snapshot.enemies[0].hp).toBe(11);
 });
 it('rejects wrong actor and insufficient MP without modifying the numeric state',()=>{
   const {r,items}=skillSeed(4,11,0);const before=r.snapshot;
   expect(()=>r.useDuelSkill(items,11,'E0')).toThrow();
   expect(()=>r.useDuelSkill(items,9,'E0')).toThrow();
   expect(r.snapshot).toEqual(before);
 });
});

describe('Reviewed all-enemy learned skill',()=>{
  function areaFixture(frontHp=20,mp=24){
    const f=fixture(4,1),d=f.encounter.bindings[0].definition;
    f.encounter={...f.encounter,id:18,bindings:Array.from({length:5},(_,i)=>({
      entityId:6000+i,definition:{...d,hp:i<2?frontHp:20,maxHp:i<2?frontHp:20},targetOffset:24+4*i,flags:i<2?0:0x01000000
    }))} as EncounterDefinition;
    f.scene={id:306,headerOffset:117892,entities:{records:[435,0,0,0,1,6000,6001,6002,6003,6004].map(field00=>({field00}))}} as unknown as SceneEntry;
    f.catalog={action:(id:number)=>id===1?{...action}:{...action,id:8,animation:15,basePower:7,flags:0xb008000c}} as unknown as BattleCatalog;
    f.save.combatProfiles=f.save.combatProfiles.map(p=>({...p,mp:mp,maxMp:mp}));
    f.save.equipmentSlots[4].calculated=[10,0,200];
    const seed={...f.save,inventory:[],skillSlots:[[8],[],[],[],[10]]};
    const r=new BattleRuntime(f.catalog,f.encounter,f.scene,seed,f.stream);
    const items={definition:()=>({id:10,name:'炸氣球',fields:[0,0,0,64,8]})} as unknown as ItemCatalog;
    r.advance(1000);
    expect(r.snapshot.ready.party).toBe('P2');
    return {r,items};
  }
  it('spends MP once, follows original enemy order and protects rear row',()=>{
    const {r,items}=areaFixture(),before=r.snapshot;
    const a=r.useDuelSkill(items,10,'FALL');
    expect(a.areaHits!.map(h=>[h.target,h.result.amount])).toEqual([['E0',8],['E1',8],['E2',4],['E3',4],['E4',4]]);
    expect(a.areaHits!.map(h=>h.result.random.length)).toEqual([1,1,1,1,1]);
    expect(r.snapshot.rngCursor-before.rngCursor).toBe(20);
    expect(r.snapshot.party[2].mp).toBe(12);expect(r.snapshot.actions).toBe(1);
    expect(r.complete()).toBe(0);expect(r.snapshot.enemies.map(e=>e.hp)).toEqual([12,12,16,16,16]);
  });
  it('recomputes front-row protection after each pending defeat bit',()=>{
    const {r,items}=areaFixture(8);
    const a=r.useDuelSkill(items,10,'FALL');
    expect(a.areaHits!.map(h=>h.result.amount)).toEqual([8,8,8,8,8]);
    r.complete();expect(r.snapshot.enemies.map(e=>e.hp)).toEqual([0,0,12,12,12]);
  });
  it('rejects wrong target marker or insufficient MP without consuming RNG',()=>{
    const {r,items}=areaFixture(),before=r.snapshot;
    expect(()=>r.useDuelSkill(items,10,'E0')).toThrow();expect(r.snapshot).toEqual(before);
    const q=areaFixture(20,11),old=q.r.snapshot;
    expect(()=>q.r.useDuelSkill(q.items,10,'FALL')).toThrow();expect(q.r.snapshot).toEqual(old);
  });
});

describe('Shared original zero-HP eligibility',()=>{
  it('keeps zero-HP roster slots active and uses the same initial gauge draws, while the legacy constructor stays bounded',()=>{
    const f=fixture(12);f.save.combatProfiles[0].hp=0;f.save.combatProfiles[0].shownHp=0;
    expect(()=>make(f)).toThrow();
    const r=new BattleRuntime(f.catalog,f.encounter,f.scene,f.save,f.stream,0,undefined,'shared-ordinary');
    expect(r.snapshot.rngCursor).toBe(28);expect(r.snapshot.party[0].hp).toBe(0);
    expect(alive(r.snapshot.party[0])).toBe(true);
    expect(r.snapshot.party[0].flags).toBe(0x80000000);expect(r.advance(1000)).toBe(100);
    expect(r.snapshot.ready.party).toBe('P0');
    const hit=r.attackParty('E0');expect(hit.result.source.hp).toBe(0);expect(hit.result.kind).toBe('damage');
    expect(r.complete()).toBe(0);expect(r.snapshot.party[0].hp).toBe(0);
  });
  it('allows the native enemy target selection to hit and set the actual defeat bit on a zero-HP active slot',()=>{
    const f=fixture(200,100);f.save.combatProfiles[0].hp=0;f.save.combatProfiles[0].shownHp=0;
    const r=new BattleRuntime(f.catalog,f.encounter,f.scene,f.save,f.stream,0,undefined,'shared-ordinary');
    expect(r.advance(1000)).toBe(10);
    const a=r.attackEnemy();expect(a.target).toBe('P0');expect(a.result.lethal).toBe(true);
    expect(r.complete()).toBe(0);expect(r.snapshot.party[0].hp).toBe(0);
    expect(alive(r.snapshot.party[0])).toBe(false);expect(r.snapshot.party[0].flags&4).toBe(4);
  });
});

describe('Original attack-reduction effect lifetime',()=>{
  it('allocates phase25, halves current attack, and restores the backed-up attack at the next callback after countdown',()=>{
    const f=fixture(1,37),v=new DataView(f.stream.buffer);
    f.encounter.bindings[1].definition.hp=1000;f.encounter.bindings[1].definition.maxHp=1000;
    // Ready P0 after 25 ticks, then consume mod2 bonus, mod3 and mod120.
    v.setUint32(32,2,true);v.setUint32(36,0,true);
    const catalog={action:(id:number)=>id===2?{...action,id:2,basePower:1,flags:0xa0020000,field10:5}:{...action}} as unknown as BattleCatalog;
    const items={definition:()=>({kind:'definition',name:'Synthetic reduction',fields:[0,0,0,128,2]})} as unknown as ItemCatalog;
    const save={...f.save,combatProfiles:f.save.combatProfiles.map(p=>({...p,mp:5,maxMp:5})),inventory:[{id:10,count:1}],skillSlots:[[],[],[],[],[]]};
    // Slow gauges hold the actual phase25 countdown without combat
    // interference. A second party member at cap must first act.
    const b=new BattleRuntime(catalog,f.encounter,f.scene,save,f.stream,0,undefined,'shared-ordinary');
    b.advance(1000);
    const hit=b.useSharedStock(items,10,'E0',false);
    expect(hit.result.status).toEqual({kind:'attack-reduce',selector:5,roll:2,applied:true,repeats:100});
    expect(b.snapshot.enemies[0].attack).toBe(18);
    expect(b.snapshot.enemies[0].hp).toBe(20);expect(b.snapshot.statusEffects?.[0].remaining).toBe(100);
    b.complete();
    // The other party member and subsequent ready actions select E1;
    // do not alter the status target during the countdown.
    for(let i=0;i<12&&b.snapshot.statusEffects?.length&&!b.snapshot.outcome;i++){
      if(b.snapshot.ready.party){b.attackParty('E1');b.complete();}
      else if(b.snapshot.ready.enemy){b.attackEnemy();b.complete();}
      else b.advance(1000);
    }
    expect(b.snapshot.statusEffects?.length).toBe(0);
    expect(b.snapshot.enemies[0].attack).toBe(37);expect(b.snapshot.enemies[0].statusBits).toBe(0);
  });
});

describe('Original phase23 and phase26 runtime boundaries',()=>{
 it('keeps the actual phase23 timer after a cure clears bit1, resetting gauge until the original countdown ends',()=>{
   const f=fixture(1,1),v=new DataView(f.stream.buffer);
   f.encounter.bindings[1].definition.hp=1000;f.encounter.bindings[1].definition.maxHp=1000;
   v.setUint32(32,2,true);
   const catalog={action:(id:number)=>id===2?{...action,id:2,basePower:1,flags:0xa0020000,field10:2}:
     id===3?{...action,id:3,basePower:1,flags:0xa2020000,field10:0x8002}:{...action}} as unknown as BattleCatalog;
   const items={definition:(id:number)=>({kind:'definition',name:'Synthetic status',fields:[0,0,0,128,id===10?2:3]})} as unknown as ItemCatalog;
   const save={...f.save,combatProfiles:f.save.combatProfiles.map(p=>({...p,mp:5,maxMp:5})),inventory:[{id:10,count:1},{id:11,count:1}],skillSlots:[[],[],[],[],[]]};
   const b=new BattleRuntime(catalog,f.encounter,f.scene,save,f.stream,0,undefined,'shared-ordinary');
   b.advance(1000);
   expect(b.snapshot.ready.party).toBe('P0');
   const lock=b.useSharedStock(items,10,'P0',false);expect(lock.result.status).toEqual({kind:'gauge-lock',selector:2,immune:false,roll:2,applied:true,repeats:100});
   b.complete();expect(b.snapshot.ready.party).toBe('P2');
   const cure=b.useSharedStock(items,11,'P0',false);
   expect(cure.result.status).toEqual({kind:'clear-status',mask:2,before:2,after:0});
   b.complete();expect(b.snapshot.statusEffects?.length).toBe(1);
   expect(b.advance(100)).toBe(100);expect(b.snapshot.party[0].gauge).toBe(0);
   expect(b.snapshot.statusEffects?.[0].remaining).toBe(0);
   expect(b.snapshot.ready.party).toBe(undefined);
   expect(b.advance(1)).toBe(1);expect(b.snapshot.statusEffects?.length).toBe(0);
   expect(b.snapshot.party[0].gauge).toBe(5);
   expect(b.snapshot.statusEvents?.at(-1)?.kind).toBe('expired');
 });
 it('uses recovery stock haste on the enemy itself, preserves the original discarded mod5 target draw and doubles the backed-up rate',()=>{
   const f=fixture(200,1),def=f.encounter.bindings[0].definition;
   def.hp=20;def.maxHp=90;def.rawDwords[6]=(1<<16)|10;
   const catalog={action:(id:number)=>id===2?{...action,id:2,basePower:1,flags:0xa0020000,field10:11}:{...action}} as unknown as BattleCatalog;
   const items={definition:()=>({id:10,kind:'definition',name:'Synthetic haste',fields:[0,0,0,64,2]})} as unknown as ItemCatalog;
   const b=new BattleRuntime(catalog,f.encounter,f.scene,f.save,f.stream,0,undefined,'shared-ordinary');
   expect(b.advance(1000)).toBe(10);
   const q=b.actEnemy(items);expect(q.kind).toBe('action');if(q.kind!=='action')throw Error('Expected original stock');
   expect(q.action.source).toBe('E0');expect(q.action.target).toBe('E0');
   expect(q.action.targetDraw?.divisor).toBe(5);
   expect(q.action.result.status).toEqual({kind:'haste',selector:11,repeats:300});
   expect(b.snapshot.enemies[0].gaugeRate).toBe(400);
   expect(b.snapshot.enemies[0].hp).toBe(20);
   expect(b.snapshot.enemies[0].stocks?.[5].count).toBe(0);
   expect(b.snapshot.party[0].gaugeRate).toBe(20);
 });
});
