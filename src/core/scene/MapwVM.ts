import {MapwArchive,MAPW_HANDLERS,type MapwInstruction,type MapwScan} from './MapwArchive.js';
/** Original MAPW behavior PC is stored relative to the directory start,
 * low 16 bits sign-extended by @2819B before fetch. Keep that packed value. */
export interface MapwActorState {programId:number;pc:number;delay:number;remainingDelay:number}
export interface MapwPaletteRegisters {
  /** @1D072 writes 6CA3F/47/4F, conditional target 6CA41/49/51,
   * and the low byte at 6CA3C. Actual DAC application is separate. */
  base:[number,number,number];target:[number,number,number];transition:number;
}
export interface MapwGlobals {
  flags:number[];
  variables:number[];
  worldTime:{hour:number;minute:number};
  elapsedTime:{hours:number;minutes:number};
  mapFlags:number;
  palette:MapwPaletteRegisters;
}
export interface MapwOperandPatch {bank:'MAPW'|'MAPWA';address:number;target:number}
export interface MapwState {actor:MapwActorState;globals:MapwGlobals}
export const MAPW_EXECUTABLE_CONTROL_OPS=Object.freeze([0,1,4,5,6,8,9,14,15,20,21,22,23,24,25]);
export const MAPW_SERVICES=Object.freeze({
  2:'direction-animation',3:'marked-path-create',7:'marked-path-advance',
  10:'entity-type-occupancy',11:'record-edit',12:'direct-movement',
  13:'entity-transfer',16:'random-map-path',17:'script-dispatch',
  18:'live-bytecode-patch',19:'leader-path-reset-target',26:'leader-path',
  27:'animation-reset-advance',28:'accelerated-path',29:'animation-variant',
  30:'face-leader',31:'contact-script',32:'direct-movement-contact'
} as const);
type ServiceOpcode=keyof typeof MAPW_SERVICES;
type Detail={bank:'MAPW'|'MAPWA';programId:number;address:number;opcode:number;handler:number;operands:number[]};
export type MapwStep =
  | {kind:'advanced'|'waiting'|'stopped';state:MapwState;instruction:MapwInstruction;detail:Detail}
  | {kind:'inactive'|'delay';state:MapwState}
  | {kind:'service-required';state:MapwState;instruction:MapwInstruction;detail:Detail;service:typeof MAPW_SERVICES[ServiceOpcode]}
  | {kind:'blocked';state:MapwState;programId:number;address?:number;reason:string};

const uint=(v:number,max:number)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const signedWord=(n:number)=>(n<<16)>>16;
const reached=(h:number,m:number,a:number,b:number)=>h>a||h===a&&m>=b;
const validVar=(v:number)=>uint(v,0xffffffff);
function variableIndex(offset:number,variables:readonly number[]){
  if(!uint(offset,0xffff)||offset%4||offset/4>=variables.length)
    throw new Error('MAPW variable byte offset outside verified variable array');
  return offset/4;
}
function flagId(n:number){
  // Same conservative 50-dword range as ScriptVM, before variable base.
  if(!uint(n,1599))throw new Error('MAPW flag outside verified flag bank');
  return n;
}
function validate(s:MapwState){
  const a=s.actor,g=s.globals;
  if(!uint(a.programId,65535)||!uint(a.pc,65535)||!uint(a.delay,255)||!uint(a.remainingDelay,255))
    throw new Error('Invalid MAPW actor cursor or delay');
  if(g.variables.length!==15||g.variables.some(v=>!validVar(v))||
    g.flags.some(f=>!uint(f,1599))||new Set(g.flags).size!==g.flags.length||
    !uint(g.worldTime.hour,0xffffffff)||!uint(g.worldTime.minute,0xffffffff)||
    !uint(g.elapsedTime.hours,0xffffffff)||!uint(g.elapsedTime.minutes,0xffffffff)||!uint(g.mapFlags,0xffffffff)||
    g.palette.base.length!==3||g.palette.target.length!==3||
    [...g.palette.base,...g.palette.target].some(v=>!uint(v,65535))||!uint(g.palette.transition,255))
    throw new Error('Invalid MAPW global register state');
}
/** Shared pure interpreter for state-only MAPW/MAPWA instructions.
 * No story/actor whitelist and no compat import. Complex services
 * return the exact original operation and unchanged input state.
 * This is not a world scheduler or an implementation of those services. */
export class MapwVM {
  private readonly scans=new Map<number,MapwScan>();
  constructor(private readonly mapw:MapwArchive,private readonly mapwa?:MapwArchive){
    if(mapw.bank!=='MAPW'||mapwa&&mapwa.bank!=='MAPWA')throw new Error('Invalid MAPW bank binding');
  }
  archive(id:number){
    const a=id>5000?this.mapwa:this.mapw;
    if(!a)throw new Error('Original MAPWA bank not loaded');
    a.start(id);return a;
  }
  /** Exactly one dispatcher invocation, not an elapsed real-time tick. */
  step(state:MapwState,patches:readonly MapwOperandPatch[]=[]):MapwStep{
    const s=structuredClone(state);
    let address:number|undefined;
    try{
      validate(s);
      const a=s.actor,g=s.globals,id=a.programId;
      if(id===0)return {kind:'inactive',state:s};
      const archive=this.archive(id),start=archive.start(id);
      address=start+signedWord(a.pc);
      let scan=this.scans.get(id);
      if(!scan){scan=archive.scan(id);this.scans.set(id,scan);}
      const original=scan.instructions.find(i=>i.address===address);
      if(!original)throw new Error(scan.issues.find(q=>q.address===address)?.reason??'MAPW PC not at a scanned instruction boundary');
      const i=structuredClone(original),patch=patches.find(p=>p.bank===archive.bank&&p.address===address);
      if(patch){
        if(![3,12,32].includes(i.opcode)||i.operands.length!==2||!uint(patch.target,0xffffffff))
          throw new Error('Unsupported original runtime patch target layout');
        i.operands=[patch.target&65535,patch.target>>>16];
      }
      const detail:Detail={bank:archive.bank,programId:id,address,opcode:i.opcode,handler:MAPW_HANDLERS[i.opcode],operands:i.operands.slice()};
      const instruction=structuredClone(i),[x,y,z,w]=i.operands;
      // A decoded layout is not an executed operation. Leave PC and
      // all world/actor state unchanged on missing services.
      if(Object.hasOwn(MAPW_SERVICES,i.opcode))
        return {kind:'service-required',state:s,instruction,detail,service:MAPW_SERVICES[i.opcode as ServiceOpcode]};
      let next=i.next,kind:'advanced'|'waiting'|'stopped'='advanced';
      switch(i.opcode){
        case 0:next=start;break; // @1D039
        case 1: // @1D044: disables program and clears its cursor
          a.programId=0;a.pc=0;
          return {kind:'stopped',state:s,instruction,detail};
        case 4:break; // @1D043 is a bare RET
        case 5: // @1D072: raw palette parameter registers
          g.palette.base=[x,y,z];g.palette.transition=w&255;
          if(!(g.mapFlags&0x4000))g.palette.target=[x,y,z];
          break;
        case 6:if(reached(g.worldTime.hour,g.worldTime.minute,x,y))next=z;break;
        case 8:next=x;break;
        case 9:
          if(!reached(g.worldTime.hour,g.worldTime.minute,x,y)){next=address;kind='waiting';}
          break;
        case 14:{
          const f=flagId(x);
          g.flags=g.flags.filter(n=>n!==f);if(y!==0)g.flags.push(f);g.flags.sort((a,b)=>a-b);
          break;
        }
        case 15:if(g.flags.includes(flagId(x)))next=y;break;
        case 20:case 21:case 22:{
          const index=variableIndex(x,g.variables);
          g.variables[index]=i.opcode===22?y:(g.variables[index]+(i.opcode===20?1:-1))>>>0;
          break;
        }
        case 23: // Original compares unsigned dword to literal word.
          if(g.variables[variableIndex(x,g.variables)]===y)next=z;
          break;
        case 24:if(reached(g.elapsedTime.hours,g.elapsedTime.minutes,x,y))next=z;break;
        case 25:
          if(!reached(g.elapsedTime.hours,g.elapsedTime.minutes,x,y)){next=address;kind='waiting';}
          break;
        default:throw new Error('Missing MAPW execution handler');
      }
      const relative=(next-start)&0xffff;
      if(!archive.isCode(next)||start+signedWord(relative)!==next)
        throw new Error('MAPW next PC outside original signed relative address range');
      a.pc=relative;
      return {kind,state:s,instruction,detail};
    }catch(error){
      return {kind:'blocked',state:structuredClone(state),programId:state.actor.programId,
        ...(address===undefined?{}:{address}),reason:error instanceof Error?error.message:String(error)};
    }
  }
  /** @1CEEF..1CF18 only: delay high byte decrements, or reload
   * low byte and execute one instruction. Missing external services
   * leave input state unchanged for atomic retry. Full actor activation,
   * type2/5 animation and world tick ordering remain outside this method. */
  tickControl(state:MapwState):MapwStep{
    const s=structuredClone(state);
    try{validate(s);}catch(error){return {kind:'blocked',state:s,programId:s.actor.programId,reason:String(error)};}
    if(!s.actor.programId)return {kind:'inactive',state:s};
    if(s.actor.remainingDelay){s.actor.remainingDelay--;return {kind:'delay',state:s};}
    s.actor.remainingDelay=s.actor.delay;
    const q=this.step(s);
    if(q.kind==='blocked'||q.kind==='service-required')return {...q,state:structuredClone(state)};
    return q;
  }
}
