import type {MapwArchive} from './MapwArchive.js';
import type {EntityRecord,EntitySection} from './EntityRecords.js';
import type {MapwGlobals,MapwOperandPatch} from './MapwVM.js';

/** Original second MAPW dispatch table @1E8E7 (file 4F33C).
 * These are packed-room effects, NOT the active entity dispatcher. */
export const PACKED_MAPW_HANDLERS=Object.freeze([
  0x1e900,0x1e909,0x1e916,0x1e933,0x1e908,0x1e945,0x1e957,0x1e908,
  0x1e9a0,0x1e9b1,0x1e9f5,0x1ea3a,0x1e933,0x1ea53,0x1ea64,0x1ea75,
  0x1e908,0x1eaba,0x1eac7,0x1ead4,0x1eaef,0x1eb01,0x1eb13,0x1eb25,
  0x1eb57,0x1eba0,0x1e908,0x1ebe4,0x1e908,0x1eaba,0x1e908,0x1e908,0x1e933
]);
const uint=(v:number,max:number)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const atLeast=(h:number,m:number,a:number,b:number)=>h>a||h===a&&m>=b;
export interface PackedMapwServices{
  edit(args:number[]):void;
  transfer(args:number[]):void;
  forceNextSweep():void;
}
export interface PackedMapwStep{program:number;address:number;opcode:number;operands:number[];nextPc:number;stopped:boolean}
/** Execute one native off-map instruction on an already isolated world
 * draft. No GF, path search, contact, or CHNA calls are performed by
 * this dispatcher. Some entries are true native RET/operand skips. */
export function stepPackedMapw(archive:MapwArchive,sec:EntitySection,slot:number,g:MapwGlobals,svc:PackedMapwServices,patches:readonly MapwOperandPatch[]=[]):PackedMapwStep{
  const r:EntityRecord=sec.records[slot],program=r.field12;
  if(!program||r.field08===3)throw new Error('Inactive packed MAPW record');
  const start=archive.start(program),address=start+((r.field20<<16)>>16),opcode=archive.codeWord(address);
  if(opcode>=PACKED_MAPW_HANDLERS.length)throw new Error('Unknown packed MAPW opcode '+opcode);
  let pc=address+2;
  const operands:number[]=[];
  const word=()=>{const v=archive.codeWord(pc);pc+=2;operands.push(v);return v;};
  const setPc=(p:number)=>{if(!archive.isCode(p)||start+(((p-start)<<16)>>16)!==p)
    throw new Error('Packed MAPW next PC outside original bank');r.field20=(p-start)&65535;};
  // Native callbacks that edit other records observe the post-consumption PC.
  const varIndex=(off:number)=>{if(off%4||off/4>=g.variables.length)throw new Error('Packed MAPW variable byte offset outside bank');return off/4;};
  const flag=(f:number)=>{if(!uint(f,1599))throw new Error('Packed MAPW flag outside bank');return f;};
  let stopped=false;
  switch(opcode){
    case 0:pc=start;break;
    case 1:r.field12=0;r.field20=0;stopped=true;break;
    case 2:r.field10=word()&255;svc.forceNextSweep();break;
    case 3:case 12:case 32:{const lo=word(),hi=word(),patch=patches.find(p=>p.bank===archive.bank&&p.address===address);sec.prefixValues[slot]=patch?.target??lo+hi*65536;break;}
    case 4:case 7:case 16:case 26:case 28:case 30:case 31:break; // native RET
    case 5:{const x=word(),y=word(),z=word(),w=word();g.palette.base=[x,y,z];g.palette.transition=w&255;
      if(!(g.mapFlags&0x4000))g.palette.target=[x,y,z];break;}
    case 6:{const h=word(),m=word(),to=word();if(atLeast(g.worldTime.hour,g.worldTime.minute,h,m))pc=to;break;}
    case 8:pc=word();break;
    case 9:{const h=word(),m=word();if(!atLeast(g.worldTime.hour,g.worldTime.minute,h,m))pc=address;break;}
    case 10:{const x=word(),target=x&0x8000?x&0x7fff:slot,type=x&0x8000?word():x;
      if(!sec.records[target])throw new Error('Packed MAPW type slot outside original header');sec.records[target].field08=type&255;break;}
    case 11:{const selector=word(),field=word(),actor=word(),value=word(),args=[selector,field,actor,value];
      if(field===65535)args.push(word());
      // 1EA3A calls 1F5E3, then adds the actual consumed byte count
      // to the *possibly edited* source record PC.
      r.field20=(address+2-start)&65535;
      const consumed=pc-address-2;svc.edit(args);
      const updated=sec.records[slot];updated.field20=(updated.field20+consumed)&65535;
      return {program,address,opcode,operands,nextPc:updated.field20,stopped:!updated.field12};}
    case 13:{const args=[word(),word(),word(),word()];setPc(pc);svc.transfer(args);
      return {program,address,opcode,operands,nextPc:sec.records[slot].field20,stopped:!sec.records[slot].field12};}
    case 14:{const f=flag(word()),on=word();g.flags=g.flags.filter(n=>n!==f);if(on)g.flags.push(f);g.flags.sort((a,b)=>a-b);break;}
    case 15:{const f=flag(word()),to=word();if(g.flags.includes(f))pc=to;break;}
    case 17:case 29:word();break; // packed dispatcher skips one operand
    case 18:word();word();word();break; // native 1EAC7 skips the next 6 bytes
    case 19:if(archive.codeWord(pc)===65535){word();word();}break;
    case 20:case 21:case 22:{const n=varIndex(word());g.variables[n]=opcode===22?word():(g.variables[n]+(opcode===20?1:-1))>>>0;break;}
    case 23:{const n=varIndex(word()),v=word(),to=word();if(g.variables[n]===v)pc=to;break;}
    case 24:{const h=word(),m=word(),to=word();if(atLeast(g.elapsedTime.hours,g.elapsedTime.minutes,h,m))pc=to;break;}
    case 25:{const h=word(),m=word();if(!atLeast(g.elapsedTime.hours,g.elapsedTime.minutes,h,m))pc=address;break;}
    case 27:r.field16=word();break;
    default:throw new Error('Missing packed MAPW handler');
  }
  if(!stopped)setPc(pc);
  return {program,address,opcode,operands,nextPc:r.field20,stopped};
}
