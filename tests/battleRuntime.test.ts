import {describe,expect,it} from 'vitest';
import {BattleCatalog,matchEncounter} from '../src/core/battle/BattleCatalog.js';
import {normalAttackPower,physicalDefenseStage,resistanceStage,initialGauge,advanceGauge} from '../src/core/battle/BattleMath.js';
import type {SceneEntry} from '../src/core/scene/SceneCatalog.js';
import {ChapterScripts,inspectScript} from '../src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../src/core/script/ScriptVM.js';

/** Minimal synthetic ORC layout; these values are not original game data. */
function orc(){
  const exe=new Uint8Array(1024+232),v=new DataView(exe.buffer,1024);
  exe.set([77,90]);exe[8]=64;
  const w=(p:number,n:number)=>v.setUint16(p,n,true);
  const d=(p:number,n:number)=>v.setUint32(p,n,true);
  w(0,204);w(2,230);w(20,24);w(22,32);
  d(32,6);d(36,4);d(32+11*4,123);d(32+16*4,127);
  d(116,6000);d(120,140);d(124,0x80000008);d(128,20);d(132,0x01000000);d(136,65535);
  w(140,0);w(142,401);w(144,40);w(146,25);w(148,21);w(150,0);w(152,1);
  d(154,0x80000000);w(158,92);w(160,92);d(162,0x12345678);w(194,8);w(196,10);
  exe.set([0xa4,0x40,36,36],1024+198);
  d(204,208);
  w(208,1);w(210,5);w(212,6);d(214,0x12345678);d(218,0x04000000);w(222,1071);d(224,0x89abcdef);w(228,4);
  w(230,65535);
  return exe;
}
function chapter(words:number[]){
  const b=new Uint8Array(512+3400+words.length*2+2),v=new DataView(b.buffer);
  b.set([77,90]);for(let i=0;i<1700;i++)v.setUint16(512+2*i,3400,true);
  words.forEach((n,i)=>v.setUint16(512+3400+i*2,n,true));v.setUint16(b.length-2,65535,true);
  return new ChapterScripts(b);
}
describe('ORC original battle data layout',()=>{
  it('reads the word directory, 21 dword header and optional position field',()=>{
    const c=new BattleCatalog(orc()),e=c.encounter(1);
    expect(c.encounterCount).toBe(2);expect(c.actionCount).toBe(1);
    expect(e.partyDirection).toBe(6);expect(e.enemyDirection).toBe(4);
    expect(e.partyPositions[0]).toBe(120);expect(e.alternatePartyPositions[0]).toBe(124);
    const b=e.bindings[0],d=b.definition;
    expect([b.entityId,b.initialOffset,b.targetOffset,b.flags]).toEqual([6000,8,20,0x01000000]);
    expect([d.name,d.attack,d.defense,d.gaugeRate,d.hp,d.maxHp]).toEqual(['一',40,25,21,92,92]);
    expect(d.rawDwords[0]).toBe(0x12345678);expect(d.effectMask).toBe(0x80000000);
  });
  it('reads all action fields including the caller-consumed trailing word',()=>{
    const a=new BattleCatalog(orc()).action(0);
    expect(a).toEqual({id:0,offset:208,animation:1,basePower:5,field04:6,field06:0x12345678,flags:0x04000000,field0e:1071,field10:0x89abcdef,field14:4});
  });
  it('matches the first scene entity by ID and reports missing without spawning',()=>{
    const e=new BattleCatalog(orc()).encounter(1);
    const scene={entities:{records:[{field00:1},{field00:6000},{field00:6000}]}} as SceneEntry;
    expect(matchEncounter(e,scene)[0].index).toBe(1);
    expect(matchEncounter(e,{entities:{records:[]}} as unknown as SceneEntry)[0].index).toBe(-1);
  });
  it('rejects unsupported legacy entry, invalid IDs, truncated data and invalid directories',()=>{
    const c=new BattleCatalog(orc());expect(()=>c.encounter(0)).toThrow();expect(()=>c.encounter(2)).toThrow();expect(()=>c.action(1)).toThrow();
    expect(()=>new BattleCatalog(orc().subarray(0,1100))).toThrow();
    const bad=orc();new DataView(bad.buffer,1024).setUint32(204,209,true);expect(()=>new BattleCatalog(bad)).toThrow();
  });
  it('rejects malformed enemy pointer and missing name terminator',()=>{
    const bad=orc();new DataView(bad.buffer,1024).setUint32(120,5000,true);expect(()=>new BattleCatalog(bad)).toThrow();
    const text=orc();text[1024+200]=32;expect(()=>new BattleCatalog(text)).toThrow();
  });
});
describe('Original battle arithmetic fragments',()=>{
  it('normal attack uses low word and explicit doubled branch',()=>{
    const a=new BattleCatalog(orc()).action(0);
    expect(normalAttackPower(a,0x10028)).toBe(45);expect(normalAttackPower(a,40,true)).toBe(85);
    expect(physicalDefenseStage(45,25)).toBe(20);expect(physicalDefenseStage(5,25)).toBe(0);
  });
  it('uses resistance group precedence and original integer shifts',()=>{
    const bit=0x80000000;
    const run=(mask:number)=>resistanceStage(9,mask,bit);
    expect(run(0xc0000000)).toEqual({amount:0,heal:false,suppressRandom:true});
    expect(run(0x40000000)).toEqual({amount:4,heal:false,suppressRandom:false});
    expect(run(0x20000000)).toEqual({amount:27,heal:false,suppressRandom:false});
    expect(run(0x10000000)).toEqual({amount:13,heal:false,suppressRandom:false});
    expect(run(0x08000000)).toEqual({amount:9,heal:true,suppressRandom:false});
    expect(run(0x04000000)).toEqual({amount:4,heal:true,suppressRandom:false});
    expect(run(0)).toEqual({amount:9,heal:false,suppressRandom:false});
    expect(resistanceStage(0xffffffff,0x20000000,bit).amount).toBe(0xfffffffd);
  });
  it('initial gauge uses half cap and supplied remainder, special ID 0x182 is zero',()=>{
    expect(initialGauge(999,0,6000)).toBe(499);expect(initialGauge(999,498,6000)).toBe(997);
    expect(initialGauge(999,0,0x182)).toBe(0);expect(()=>initialGauge(999,499,6000)).toThrow();
    expect(()=>initialGauge(1,0,6000)).toThrow();
  });
  it('eligible idle gauge increases by floor(rate/4) and caps at original limit',()=>{
    expect(advanceGauge(499,999,21)).toBe(504);expect(advanceGauge(997,999,21)).toBe(999);
    expect(advanceGauge(999,999,21)).toBe(999);expect(advanceGauge(10,999,3)).toBe(10);
  });
});
describe('CHNA battle request suspension',()=>{
  it('decodes ordinary and TS requests, preserving actual return references',()=>{
    for(const special of [false,true]){
      const c=chapter([0x1f,119,...(special?[0x5354]:[]),0xd82,0x4040]);
      const ins=inspectScript(c,c.entryOffset(0),10);
      expect(ins.length).toBe(1);
      const i=ins[0];expect(i.kind).toBe('command');
      if(i.kind==='command')expect(i.operands).toEqual(special?[119,0x5354,0xd82]:[119,0xd82]);
    }
  });
  it('suspends without treating battle as victory or applying later bytecode',()=>{
    const c=chapter([0x32,5,0x1f,119,0xd82,0x32,400,0x4040]),seed=createScriptState(1000);
    const vm=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},seed,{sceneChapter:1});
    const event=vm.run();
    expect(event.kind).toBe('battle');
    if(event.kind==='battle'){expect(event.encounterId).toBe(119);expect(event.returnScript).toBe(0xd82);expect(event.special).toBe(false);}
    expect(vm.snapshot.money).toBe(1005);expect(seed.money).toBe(1000);
    expect(vm.run()).toBe(event);expect(()=>vm.advance()).toThrow();expect(()=>vm.choose(0)).toThrow();
  });
});
