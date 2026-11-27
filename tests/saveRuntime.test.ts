import {describe,expect,it} from 'vitest';
import {SceneCatalog} from '../src/core/scene/SceneCatalog.js';
import {SceneWorld,SceneScriptDraft} from '../src/core/scene/SceneWorld.js';
import {ChapterScripts,inspectScript} from '../src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState,cloneScriptState} from '../src/core/script/ScriptVM.js';
import {SM_BASE,SM_LENGTH,readDosState,readDosPair,readDosMap} from '../src/core/save/DosSave.js';
import {fingerprint,makeCheckpoint,restoreCheckpoint} from '../src/core/save/WebCheckpoint.js';

function mapBytes(){
  const b=new Uint8Array(256),v=new DataView(b.buffer);
  v.setUint32(0,252,true);v.setUint32(252,65535,true);b.set([68,79,77,79],12);
  v.setUint32(16,20,true);v.setUint32(20,56,true);v.setUint32(42,100,true);
  v.setUint16(100+36,1,true);v.setUint32(138,56,true);
  v.setUint16(142,7,true);b[142+8]=16;v.setUint16(142+14,42,true);
  return b;
}
function smBytes(){
  const b=new Uint8Array(SM_LENGTH),v=new DataView(b.buffer);
  const set=(address:number,value:number)=>v.setUint32(address-SM_BASE,value,true);
  set(0x6e141,0x24242424);set(0x5ac11,16);set(0x6ca1e,500);
  set(0x6ca55,95);set(0x6ca59,96);set(0x6ca5d,96);set(0x6ca55+4*293,65535);
  set(0x6ceed,1);set(0x6ceed+4,0);set(0x6ceed+8,2);
  set(0x6d491,62);set(0x6d491+4*204,65535);
  set(0x6d38d,0x80000001);set(0x6d391,0x80000000);
  set(0x6d455,150);set(0x6d459,39);
  set(0x5a73d,1);set(0x5a741,1);set(0x5a8c1,56);set(0x5a801,6);
  set(0x5ab81,23);set(0x5a9c1,0x10000);set(0x5a7c1,0x800e);
  set(0x5aa81,0xfffffffa);set(0x5aac1,0xffffffcb);set(0x5ab01,769);
  set(0x5ac95,1);
  return b;
}
const words=(...values:number[])=>{
  const b=new Uint8Array(values.length*2),v=new DataView(b.buffer);
  values.forEach((n,i)=>v.setUint16(i*2,n,true));return b;
};
function chapter(blocks:Uint8Array[]){
  const bodyLength=blocks.reduce((n,b)=>n+b.length,0);
  const b=new Uint8Array(512+3400+bodyLength+2),v=new DataView(b.buffer);
  b.set([77,90]);for(let i=0;i<1700;i++)v.setUint16(512+2*i,3400,true);
  let p=3400;blocks.forEach((block,i)=>{v.setUint16(512+2*i,p,true);b.set(block,512+p);p+=block.length;});
  v.setUint16(b.length-2,65535,true);return new ChapterScripts(b);
}
describe('DOS save boundaries and real slot semantics',()=>{
  it('reads MSB-first event flags, signed offsets and ordered inventory including duplicates and zero counts',()=>{
    const d=readDosState(smBytes());
    expect(d.state.flags).toEqual([0,31,32]);expect(d.state.money).toBe(500);
    expect(d.state.variables.slice(0,2)).toEqual([150,39]);
    expect(d.state.inventory).toEqual([{id:95,count:1},{id:96,count:0},{id:96,count:2}]);
    expect(d.party[0]).toEqual({id:1,positionOffset:56,direction:6,animation:23,spriteId:1,frameWord:0x800e,offsetX:-6,offsetY:-53,footprint:769});
  });
  it('rejects truncated, wrong-magic and missing-sentinel SM files',()=>{
    const b=smBytes();expect(()=>readDosState(b.subarray(1))).toThrow();
    const v=new DataView(b.buffer);v.setUint32(0x6e141-SM_BASE,0,true);expect(()=>readDosState(b)).toThrow();
    const c=smBytes();new DataView(c.buffer).setUint32(0x6ca55-SM_BASE+293*4,0,true);expect(()=>readDosState(c)).toThrow();
  });
  it('reconstructs the omitted MA sentinel only in a private copy and validates the original catalog',()=>{
    const b=mapBytes(),original=new SceneCatalog(b),ma=b.slice(0,252);
    const d=readDosPair(smBytes(),ma,original);
    expect(d.catalog.ids).toEqual([4]);expect(d.save.sceneId).toBe(4);expect(ma.length).toBe(252);
    const broken=ma.slice();new DataView(broken.buffer).setUint16(108,3,true);
    expect(()=>readDosMap(broken,original)).toThrow();
  });
  it('removes only the first matching duplicate slot when its saved quantity is zero',()=>{
    const ch=chapter([words(0x28,96,0,1,0x76),words(0x4040)]);
    const state=readDosState(smBytes()).state;
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},state,{sceneChapter:1});
    expect(vm.run().kind).toBe('end');
    expect(vm.snapshot.inventory).toEqual([{id:95,count:1},{id:96,count:2}]);
    expect(state.inventory.length).toBe(3);
  });
});
describe('Versioned Web checkpoints',()=>{
  it('round trips state, position and validated sparse records without modifying base data',()=>{
    const b=mapBytes(),catalog=new SceneCatalog(b),world=new SceneWorld(catalog);
    world.editHeader(100).records[0].field08=3;
    const state=readDosState(smBytes()).state,source=fingerprint(b);
    const c=makeCheckpoint(source,world,4,{x:1,y:2,direction:6,animation:23},state);
    const restored=restoreCheckpoint(JSON.stringify(c),source,catalog);
    expect(restored.world.entry(4).entities.records[0].field08).toBe(3);
    expect(catalog.entry(4).entities.records[0].field08).toBe(16);
    expect(restored.state).toEqual(state);
    expect(restored.player).toEqual({x:1,y:2,direction:6,animation:23});
  });
  it('rejects incompatible resources, malformed records, duplicate headers and invalid direction',()=>{
    const b=mapBytes(),catalog=new SceneCatalog(b),world=new SceneWorld(catalog);
    world.editHeader(100).records[0].field08=3;
    const source=fingerprint(b);
    const c=makeCheckpoint(source,world,4,{x:1,y:2,direction:6},createScriptState());
    expect(()=>restoreCheckpoint(JSON.stringify(c),'different',catalog)).toThrow();
    expect(()=>restoreCheckpoint(JSON.stringify({...c,edits:[...c.edits,...c.edits]}),source,catalog)).toThrow();
    expect(()=>restoreCheckpoint(JSON.stringify({...c,player:{x:1,y:2,direction:7}}),source,catalog)).toThrow();
    c.edits[0].records[0].field08=256;
    expect(()=>restoreCheckpoint(JSON.stringify(c),source,catalog)).toThrow();
  });
});
describe('New original instruction layouts',()=>{
  it('branches on ALL and ANY flag sets without consuming the wrong number of operands',()=>{
    const ch=chapter([words(0x3f,1,2,0,31,0x76),words(0x40,2,2,2,32,0x76),words(0x32,10,0x4040)]);
    const s=createScriptState();s.flags=[0,31,32];
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},s,{sceneChapter:1});
    expect(vm.run().kind).toBe('end');expect(vm.snapshot.money).toBe(10);
  });
  it('falls through when an ALL condition fails or an ANY condition has no match',()=>{
    const ch=chapter([words(0x3f,1,2,0,31,0x40,1,2,4,5,0x32,7,0x4040),words(0x76)]);
    const s=createScriptState();s.flags=[0];
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},s,{sceneChapter:1});
    expect(vm.run().kind).toBe('end');expect(vm.snapshot.money).toBe(7);
  });
  it('sets an explicitly selected entity type through the scene context',()=>{
    const w=new SceneWorld(new SceneCatalog(mapBytes())),ch=chapter([words(1,0x8000,3,0x4040)]);
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,scene:{world:w,entryId:4}});
    expect(vm.run().kind).toBe('end');
    expect(vm.sceneSnapshot!.world.entry(4).entities.records[0].field08).toBe(3);
    expect(w.entry(4).entities.records[0].field08).toBe(16);
  });
  it('decodes transition MT and GO suffixes and requires scene context',()=>{
    const ch=chapter([words(0x27,8,0x544d,1,2,3,0x4040),words(0x27,8,0x474f,0,0x4040)]);
    expect(inspectScript(ch,ch.entryOffset(0))[0]).toEqual({kind:'command',opcode:0x27,offset:3400,operands:[8,0x544d,1,2,3],name:'Scene transition',nextOffset:3412});
    const ins=inspectScript(ch,ch.entryOffset(1))[0];
    expect(ins.kind).toBe('command');if(ins.kind==='command')expect(ins.operands).toEqual([8,0x474f,0]);
    const vm=new ScriptVM(new Map([[1,ch]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1});
    expect(vm.run().kind).toBe('stopped');
  });
});

describe('Battle-progress checkpoints',()=>{
  it('writes version 2 for a native battle payload and retains version 1 without it',()=>{
    const catalog=new SceneCatalog(mapBytes()),world=new SceneWorld(catalog),position={x:1,y:2,direction:6};
    const state=createScriptState(1020);
    state.battle={source:'test',rngCursor:156,creativePoints:3,completed:['78/1'],
      slots:Array.from({length:5},(_,i)=>({slot:i,entityId:i===4?1:0,active:i===4,hp:19,maxHp:21,
        mp:5,maxMp:5,level:1,experience:2,base:[8,6,25]}))};
    const v2=makeCheckpoint('source',world,4,position,state);
    expect(v2.version).toBe(2);
    expect(restoreCheckpoint(JSON.stringify(v2),'source',catalog).state).toEqual(state);
    expect(()=>restoreCheckpoint(JSON.stringify({...v2,version:1}),'source',catalog)).toThrow();
    expect(()=>restoreCheckpoint(JSON.stringify({...v2,state:createScriptState()}),'source',catalog)).toThrow();
    expect(makeCheckpoint('source',world,4,position,createScriptState()).version).toBe(1);
  });
});
