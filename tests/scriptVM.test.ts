import {cloneElapsedTaskClock,elapsedTaskAtLeast,resetElapsedTaskClock} from '../src/core/time/ElapsedTaskClock.js';
import {describe,expect,it} from 'vitest';
import {ChapterScripts,inspectScript} from '../src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState,cloneScriptState,type ScriptState} from '../src/core/script/ScriptVM.js';
const words=(...values:number[])=>{
  const b=new Uint8Array(values.length*2),v=new DataView(b.buffer);
  values.forEach((n,i)=>v.setUint16(i*2,n,true));return b;
};
function chapter(blocks:Uint8Array[]){
  const total=blocks.reduce((n,b)=>n+b.length,0);
  const b=new Uint8Array(512+3400+total+2),v=new DataView(b.buffer);
  b.set([77,90]);for(let i=0;i<1700;i++)v.setUint16(512+2*i,3400,true);
  let offset=3400;
  blocks.forEach((block,i)=>{
    v.setUint16(512+2*i,offset,true);b.set(block,512+offset);offset+=block.length;
  });
  v.setUint16(b.length-2,65535,true);return new ChapterScripts(b);
}
function vm(blocks:Uint8Array[],state=createScriptState(1000),instructionLimit=100){
  return new ScriptVM(new Map([[1,chapter(blocks)]]),{chapter:1,kind:'index',value:0},state,{sceneChapter:1,instructionLimit});
}
const END=0x4040;
describe('Original CHNA VM subset',()=>{
  it('64 replaces the ten audio words without modifying the saved 2A state',()=>{
    const a=[1,2,3,4,5,6,7,8,9,10],b=[11,12,13,14,15,16,17,18,19,20],c=[21,22,23,24,25,26,27,28,29,30];
    const state={...createScriptState(),audio:{current:a,saved:c}};
    const m=vm([words(0x64,...b,0x4040)],state);
    expect(m.run().kind).toBe('end');expect(m.snapshot.audio).toEqual({current:b,saved:c});
    expect(state.audio).toEqual({current:a,saved:c});
    const restored=vm([words(0x64,...b,0x2b,0x4040)],state);
    expect(restored.run().kind).toBe('end');expect(restored.snapshot.audio).toEqual({current:c,saved:c});
    expect(vm([words(0x64,...b,0x4040)]).run().kind).toBe('end');
  });
  it('does not infer an input sample or owner for main-loop exit in a standalone VM',()=>{
    expect(vm([words(0x69,0,END)]).run().kind).toBe('stopped');
    expect(vm([words(0x6e,END)]).run().kind).toBe('stopped');
  });
  it('spends money once and commits only after script end',()=>{
    const initial=createScriptState(450),machine=vm([words(0x31,450,1,END),words(END)],initial);
    const event=machine.run();
    expect(event.kind).toBe('end');expect(machine.snapshot.money).toBe(0);expect(initial.money).toBe(450);
    expect(machine.run()).toBe(event);expect(machine.trace.length).toBe(2);
  });
  it('jumps on insufficient funds without subtracting',()=>{
    const machine=vm([words(0x31,450,1,0x76),words(END)],createScriptState(449));
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.money).toBe(449);
  });
  it('caps additions at the original money ceiling',()=>{
    const machine=vm([words(0x32,100,END)],createScriptState(99950));
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.money).toBe(99999);
  });
  it('adds counted inventory through 33 without jumping on success',()=>{
    const machine=vm([words(0x33,0,39,1,0x33,6,39,1,END),words(0x76)]);
    expect(machine.run().kind).toBe('end');
    expect(machine.snapshot.recordIds).toEqual([]);
    expect(machine.snapshot.inventory).toEqual([{id:39,count:2}]);
  });
  it('jumps on missing inventory source without touching the record list',()=>{
    const initial=createScriptState();initial.recordIds=[39,40];
    const machine=vm([words(0x33,39,40,1,0x76),words(END)],initial);
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.recordIds).toEqual([39,40]);
    expect(machine.snapshot.inventory).toEqual([]);
  });
  it('replaces and removes counted items through 33',()=>{
    const initial=createScriptState();initial.inventory=[{id:39,count:1},{id:40,count:2}];
    const machine=vm([words(0x33,39,41,1,0x33,40,6,1,END),words(0x76)],initial);
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.inventory).toEqual([{id:40,count:1},{id:41,count:1}]);
    expect(initial.inventory).toEqual([{id:39,count:1},{id:40,count:2}]);
  });
  it('uses a separate counted inventory and branches on success',()=>{
    const machine=vm([words(0x28,6,7,1,0x76),words(0x28,0,7,2,0x76),words(END)]);
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.inventory).toEqual([{id:7,count:2}]);
    expect(machine.snapshot.recordIds).toEqual([]);
  });
  it('continues on a missing stackable item and caps count at 99',()=>{
    const initial=createScriptState();initial.inventory=[{id:7,count:99}];
    const machine=vm([words(0x28,8,7,1,0x28,0,7,2),words(0x76),words(END)],initial);
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.inventory).toEqual([{id:7,count:99}]);
  });
  it('decrements a stack and preserves initial state',()=>{
    const initial=createScriptState();initial.inventory=[{id:7,count:2}];
    const machine=vm([words(0x28,7,8,1,END),words(END)],initial);
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.inventory).toEqual([{id:7,count:1},{id:8,count:1}]);
    expect(initial.inventory).toEqual([{id:7,count:2}]);
  });
  it('sets and checks event flags and clears them',()=>{
    const machine=vm([words(0x0b,42,1,0x0c,42,1,0x76),words(0x0b,42,0,END)]);
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.flags).toEqual([]);
  });
  it('uses byte offsets for variable assignment and comparison',()=>{
    const machine=vm([words(0x1a,4,7,0x18,4,0x19,4,0x11,4,7,1,0x76),words(END)]);
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.variables[1]).toBe(7);
  });
  it('compares against another variable and preserves unsigned wraparound',()=>{
    const machine=vm([words(0x1a,0,65535,0x1a,4,65535,0x11,4,0x4141,1,0x76),words(0x19,8,END)]);
    expect(machine.run().kind).toBe('end');expect(machine.snapshot.variables[2]).toBe(0xffffffff);
  });
  it('pauses on dialogue, then waits for explicit menu choice',()=>{
    const machine=vm([words(0,8,1,0x40a4,0x2424,0x20,2,1,2),words(0x32,1,END),words(0x32,2,END)]);
    expect(machine.run().kind).toBe('dialogue');
    const next=machine.advance();expect(next.kind).toBe('choice');
    expect(()=>machine.choose(2)).toThrow();expect(machine.choose(1).kind).toBe('end');
    expect(machine.snapshot.money).toBe(1002);
  });
  it('keeps state isolated on unsupported instructions',()=>{
    const initial=createScriptState();
    const machine=vm([words(0x32,5,0x76)],initial);
    expect(machine.run().kind).toBe('stopped');expect(initial.money).toBe(0);
    expect(machine.snapshot.money).toBe(5);
  });
  it('bounds infinite jumps',()=>{
    const machine=vm([words(0x10,0)],createScriptState(),5);
    expect(machine.run().kind).toBe('stopped');expect(machine.trace.length).toBe(5);
  });
  it('rejects out-of-range flags, unaligned variables and invalid seed state',()=>{
    expect(vm([words(0x0b,1600,1,END)]).run().kind).toBe('stopped');
    expect(vm([words(0x1a,1,0,END)]).run().kind).toBe('stopped');
    expect(()=>createScriptState(-1)).toThrow();
    const invalid:ScriptState=createScriptState();invalid.recordIds=[39,39];
    expect(()=>cloneScriptState(invalid)).toThrow();
  });
});

describe('Non-branching original record update',()=>{
  it('removes old record 71 and adds 62 without changing input',()=>{
    const seed=createScriptState();seed.recordIds=[70,71,72];
    const m=vm([words(0x34,71,0,1,0x34,0,62,1,END),words(0x76)],seed);
    expect(m.run().kind).toBe('end');expect(m.snapshot.recordIds).toEqual([70,72,62]);expect(seed.recordIds).toEqual([70,71,72]);
  });
  it('does not jump for absent source or alter an already existing replacement',()=>{
    const seed=createScriptState();seed.recordIds=[39,40];
    const m=vm([words(0x34,7,8,1,0x34,39,40,1,0x32,20,END),words(0x76)],seed);
    expect(m.run().kind).toBe('end');expect(m.snapshot.money).toBe(20);expect(m.snapshot.recordIds).toEqual([39,40]);
  });
  it('does not execute decoded recruitment as an unverified party change',()=>{
    const m=vm([words(0x43,435,381,0x0b,315,1,END)]);
    expect(m.run().kind).toBe('stopped');expect(m.snapshot.flags).toEqual([]);
  });
});

describe('Original menu help panel decoder',()=>{
  it('retains the pixel rectangle and raw terminator without consuming another command',()=>{
    const ch=chapter([words(0x6c,16,12,288,160,0x40a4,0x2424,0x14,600,END)]);
    const list=inspectScript(ch,ch.entryOffset(0),3);
    expect(list[0].kind).toBe('dialogue');
    if(list[0].kind==='dialogue'){
      expect(list[0].value.screenPosition).toEqual({x:16,y:12});
      expect(list[0].value.panelSize).toEqual({width:288,height:160});
    }
    expect(list[1].kind).toBe('command');
    expect(list[2].kind).toBe('end');
  });
  it('does not execute an unverified menu help panel as an ordinary conversation',()=>{
    expect(vm([words(0x6c,16,12,288,160,0x40a4,0x2424,END)]).run().kind).toBe('stopped');
  });
});

describe('Original movie command decoding',()=>{
  it('retains original segment ranges and optional MT suffix',()=>{
    const ch=chapter([words(0x57,3,80,7,0x57,4,0,5,0x544d,END)]);
    const list=inspectScript(ch,ch.entryOffset(0),3);
    expect(list[0].kind).toBe('command');expect(list[1].kind).toBe('command');
    if(list[0].kind==='command'&&list[1].kind==='command'){
      expect(list[0].operands).toEqual([3,80,7]);
      expect(list[1].operands).toEqual([4,0,5,0x544d]);
    }
    expect(list[2].kind).toBe('end');
  });
  it('retains movie dialogue anchor, delay, dimensions and optional marker',()=>{
    const ch=chapter([words(0x4f,42,164,0,255,5,2,0x40a4,0x2424,0x14,500,END)]);
    const list=inspectScript(ch,ch.entryOffset(0),3);
    expect(list[0].kind).toBe('dialogue');
    if(list[0].kind==='dialogue'){
      expect(list[0].value.screenPosition).toEqual({x:42,y:164});
      expect(list[0].value.movieDelay).toBe(0);
      expect(list[0].value.width).toBe(5);expect(list[0].value.lines).toBe(2);expect(list[0].value.flags).toBe(2);
    }
    expect(list[1].kind).toBe('command');expect(list[2].kind).toBe('end');
  });
  it('stops ordinary VM execution on movie visual commands, never silently skips',()=>{
    for(const op of [0x26,0x3d,0x58,0x59,0x4e]){
      const m=vm([words(op,0x0b,504,1,END)]);
      expect(m.run().kind).toBe('stopped');expect(m.snapshot.flags).toEqual([]);
    }
    expect(vm([words(0x4f,42,164,0,5,2,0x40a4,0x2424,END)]).run().kind).toBe('stopped');
  });
});

describe('Original base return controls',()=>{
  it('decodes the two-word sample and operandless display restore without shifting the script cursor',()=>{
    const ch=chapter([words(0x49,113,1,0x4d,0x3e,END)]);
    const list=inspectScript(ch,ch.entryOffset(0),4);
    expect(list.map(x=>x.kind)).toEqual(['command','command','command','end']);
    if(list[0].kind==='command')expect(list[0].operands).toEqual([113,1]);
    if(list[1].kind==='command')expect(list[1].operands).toEqual([]);
    expect(list[3].kind).toBe('end');
  });
  it('does not execute base-only mode, display and automatic sample commands in ordinary scripts',()=>{
    for(const b of [words(0x49,113,1),words(0x4d),words(0x3e)]){
      const suffix=words(0x0b,504,1,END),input=new Uint8Array(b.length+suffix.length);
      input.set(b);input.set(suffix,b.length);
      const m=vm([input]);expect(m.run().kind).toBe('stopped');expect(m.snapshot.flags).toEqual([]);
    }
  });
});

describe('Original elapsed task clock @2026B/@2028A',()=>{
 it('compares hours before minutes, including exact threshold',()=>{
   const c={hours:2,minutes:59,subtick:17};
   expect(elapsedTaskAtLeast(c,3,0)).toBe(false);
   expect(elapsedTaskAtLeast({hours:3,minutes:0,subtick:0},3,0)).toBe(true);
   expect(elapsedTaskAtLeast({hours:4,minutes:0,subtick:0},3,59)).toBe(true);
   expect(elapsedTaskAtLeast({hours:3,minutes:14,subtick:17},3,15)).toBe(false);
   expect(elapsedTaskAtLeast({hours:3,minutes:15,subtick:0},3,15)).toBe(true);
 });
 it('resets all elapsed fields without mutating input',()=>{
   const c={hours:5,minutes:19,subtick:4},q=cloneElapsedTaskClock(c);q.hours=0;
   expect(c.hours).toBe(5);expect(resetElapsedTaskClock()).toEqual({hours:0,minutes:0,subtick:0});
   expect(()=>cloneElapsedTaskClock({...c,subtick:18})).toThrow();
   expect(()=>cloneElapsedTaskClock({...c,minutes:60})).toThrow();
 });
 it('executes threshold jump only with explicit elapsed seed',()=>{
   const c=chapter([words(0x30,3,0,1,0x32,20,END),words(0x32,40,END)]);
   const make=(hours:number,minutes:number)=>new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,previewOnly:true,elapsedTaskClock:{hours,minutes,subtick:0}});
   const a=make(2,59),b=make(3,0);
   expect(a.run().kind).toBe('end');expect(a.snapshot.money).toBe(20);
   expect(b.run().kind).toBe('end');expect(b.snapshot.money).toBe(40);
   expect(new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,previewOnly:true}).run().kind).toBe('stopped');
 });
 it('runs original reset before threshold check and requires explicit preview',()=>{
   const c=chapter([words(0x2f,0x30,3,0,1,0x32,20,END),words(0x32,40,END)]);
   const seed={hours:3,minutes:1,subtick:17};
   const a=new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,previewOnly:true,elapsedTaskClock:seed});
   expect(a.run().kind).toBe('end');expect(a.snapshot.money).toBe(20);expect(a.elapsedTaskClock).toEqual({hours:0,minutes:0,subtick:0});
   expect(seed).toEqual({hours:3,minutes:1,subtick:17});
   expect(()=>new ScriptVM(new Map([[1,c]]),{chapter:1,kind:'index',value:0},createScriptState(),{sceneChapter:1,elapsedTaskClock:seed})).toThrow();
 });
 it('decodes facing arguments without executing an unverified scene',()=>{
   const c=chapter([words(0x55,427,1,END)]),i=inspectScript(c,3400,1)[0];
   expect(i.kind).toBe('command');if(i.kind==='command')expect(i.operands).toEqual([427,1]);
   expect(vm([words(0x55,427,1,END)]).run().kind).toBe('stopped');
 });
});

it('decodes original 61 four operands but stops outside the scoped lab transaction',()=>{
 const c=chapter([words(0x61,1,151,6,3400,END)]),i=inspectScript(c,3400,1)[0];
 expect(i.kind).toBe('command');if(i.kind==='command')expect(i.operands).toEqual([1,151,6,3400]);
 expect(vm([words(0x61,1,151,6,3400,END)]).run().kind).toBe('stopped');
});

it('decodes 6A actor/skill operands but rejects use outside the verified training',()=>{
 const c=chapter([words(0x6a,435,8,END)]),i=inspectScript(c,3400,1)[0];
 expect(i.kind).toBe('command');if(i.kind==='command')expect(i.operands).toEqual([435,8]);
 expect(vm([words(0x6a,435,8,END)]).run().kind).toBe('stopped');
});

describe('Original movie event ownership',()=>{
 it('suspends at 57 and advances only through owned frame callbacks',()=>{
  const calls:number[][]=[];
  const machine=new ScriptVM(new Map([[1,chapter([words(0x57,56,0,2,0x32,10,END)])]]),
    {chapter:1,kind:'index',value:0},createScriptState(500),{sceneChapter:1,worldService:{
      sceneId:5,command:()=>undefined,frame:()=>({flags:[],variables:Array(15).fill(0)}),cameraValue:()=>0,
      beginMovie:a=>calls.push(a),movieFrame:(id,index)=>calls.push([id,index])}});
  expect(machine.run()).toEqual({kind:'movie',archive:56,start:0,count:2,nextFrame:0,remaining:2});
  expect(machine.snapshot.money).toBe(500);
  expect(()=>machine.advance()).toThrow();
  expect(machine.advanceMovieFrame()).toEqual({kind:'movie',archive:56,start:0,count:2,nextFrame:1,remaining:1});
  expect(machine.snapshot.money).toBe(500);
  expect(machine.advanceMovieFrame().kind).toBe('end');
  expect(machine.snapshot.money).toBe(510);expect(calls).toEqual([[56,0,2],[56,0],[56,1]]);
  expect(()=>machine.advanceMovieFrame()).toThrow();
 });
 it('leaves the pending frame intact if decoding fails and refuses unbound movie execution',()=>{
  const words57=words(0x57,56,0,1,END);
  const machine=new ScriptVM(new Map([[1,chapter([words57])]]),{chapter:1,kind:'index',value:0},
    createScriptState(),{sceneChapter:1,worldService:{sceneId:5,command:()=>undefined,
      frame:()=>({flags:[],variables:Array(15).fill(0)}),cameraValue:()=>0,beginMovie:()=>{},
      movieFrame:()=>{throw new Error('decode failure');}}});
  const pending=machine.run();expect(pending.kind).toBe('movie');expect(()=>machine.advanceMovieFrame()).toThrow();
  expect(machine.event).toEqual(pending);expect(vm([words57]).run().kind).toBe('stopped');
 });
});

describe('Owned CHNA 4B map image frames',()=>{
  function imageVM(count:number,fail=false){
    const frames:number[]=[];
    const m=new ScriptVM(new Map([[1,chapter([words(0x4b,count,0x32,1,END)])]]),
      {chapter:1,kind:'index',value:0},createScriptState(10),
      {sceneChapter:1,worldService:{sceneId:0,command:()=>undefined,cameraValue:()=>0,
        frame:()=>({flags:[],variables:[]}),
        beginMapImages:n=>{if(n!==2)throw new Error('range');return {archive:9,start:3};},
        mapImageFrame:(id,index)=>{if(fail)throw new Error('draw');if(id!==9)throw new Error('ownership');frames.push(index);}
      }});
    return {m,frames};
  }
  it('suspends once per native frame before any subsequent script mutation',()=>{
    const {m,frames}=imageVM(2),e=m.run();
    expect(e).toEqual({kind:'map-image',archive:9,start:3,count:2,nextFrame:3,remaining:2});
    expect(m.run()).toBe(e);expect(m.snapshot.money).toBe(10);
    expect(m.advanceMapImageFrame()).toEqual({...e,nextFrame:4,remaining:1});
    expect(frames).toEqual([3]);expect(m.snapshot.money).toBe(10);
    expect(m.advanceMapImageFrame().kind).toBe('end');
    expect(frames).toEqual([3,4]);expect(m.snapshot.money).toBe(11);
    expect(()=>m.advanceMapImageFrame()).toThrow();
  });
  it('stops before executing later operations when the archive range is rejected',()=>{
    const {m,frames}=imageVM(3);
    expect(m.run().kind).toBe('stopped');expect(frames).toEqual([]);expect(m.snapshot.money).toBe(10);
  });
  it('does not advance an event whose owned frame failed',()=>{
    const {m,frames}=imageVM(2,true),e=m.run();
    expect(()=>m.advanceMapImageFrame()).toThrow('draw');expect(m.run()).toBe(e);
    expect(frames).toEqual([]);expect(m.snapshot.money).toBe(10);
  });
  it('keeps 4B unsupported without the original presentation service',()=>{
    const m=vm([words(0x4b,1,0x32,1,END)]);
    expect(m.run().kind).toBe('stopped');expect(m.snapshot.money).toBe(1000);
  });
});
