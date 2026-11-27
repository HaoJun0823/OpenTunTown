/**
 * Original MAPW.EXE data container.
 * @14482..144C3: load MZ+512; @1CFB5: word-offset directory, ID-1.
 * The directory is not sorted; the lowest nonzero program address
 * determines its end. Multiple IDs may share the same program.
 * The supplied build also has a backward directory entry (ID 200).
 * Retain it in the inventory, but do not treat directory words as code.
 * All 33 dispatch layouts are represented from original handlers.
 * A decoded instruction is NOT proof of execution support.
 */
export interface MapwInstruction {
  address:number;
  opcode:number;
  operands:number[];
  next:number;
  targets:number[];
}
export type MapwFlow='loop'|'stop'|'jump'|'branch'|'wait';
type Layout={words:number;flow?:MapwFlow;target?:number;variable?:'type'|'edit'|'relative'};
/** Widths and control-flow from TunTown.EXE's original 33-entry
 * dispatcher at file +0x4F2B8. Width is in words after the opcode.
 * Variable widths follow the actual operand tests in the handlers. */
export const MAPW_LAYOUTS:Readonly<Record<number,Layout>>=Object.freeze({
  0:{words:0,flow:'loop'},1:{words:0,flow:'stop'},2:{words:1},
  3:{words:2},4:{words:0},5:{words:4},
  6:{words:3,flow:'branch',target:2},7:{words:0},
  8:{words:1,flow:'jump',target:0},9:{words:2,flow:'wait'},
  10:{words:1,variable:'type'},11:{words:4,variable:'edit'},12:{words:2},
  13:{words:4},14:{words:2},15:{words:2,flow:'branch',target:1},
  16:{words:0},17:{words:1},18:{words:0},19:{words:0,variable:'relative'},
  20:{words:1},21:{words:1},22:{words:2},23:{words:3,flow:'branch',target:2},
  24:{words:3,flow:'branch',target:2},25:{words:2,flow:'wait'},
  26:{words:0,variable:'relative'},27:{words:1},28:{words:0},
  29:{words:1},30:{words:0},31:{words:0},32:{words:2}
});
/** Original handler addresses, not runtime dispatch addresses. */
export const MAPW_HANDLERS:readonly number[]=Object.freeze([
  0x1d039,0x1d044,0x1d059,0x1dcc7,0x1d043,0x1d072,0x1d0c9,0x1d10f,
  0x1d330,0x1d343,0x1d37d,0x1d3b5,0x1d9c6,0x1d3c7,0x1d5d5,0x1d5e1,
  0x1d623,0x1d697,0x1d6b6,0x1d6d0,0x1d74e,0x1d75b,0x1d768,0x1d775,
  0x1d7a4,0x1d7ea,0x1d6e0,0x1d824,0x1d847,0x1d8df,0x1d904,0x1d935,0x1d9ba
]);
export type MapwIssue={address:number;reason:'unknown-layout'|'invalid-target'|'overlap'|'budget'|'truncated';opcode?:number};
export interface MapwScan{ id:number;start:number;instructions:MapwInstruction[];issues:MapwIssue[];complete:boolean }
export class MapwArchive {
  private readonly view:DataView;
  private readonly starts:number[]=[];
  readonly codeStart:number;
  readonly codeEnd:number;
  constructor(exe:Uint8Array,readonly bank:'MAPW'|'MAPWA'='MAPW'){
    if(exe.length<526||exe[0]!==0x4d||exe[1]!==0x5a)throw new Error('Invalid MAPW MZ container');
    const data=exe.slice(512);
    this.view=new DataView(data.buffer);
    const end=this.word(0),directory=this.word(2);
    if(directory!==8||this.word(4)!==end||this.word(6)!==0xffff||
      end+2!==data.length||end%2||this.word(end)!==0xffff)
      throw new Error('Unverified MAPW container boundary');
    this.codeEnd=end;
    let first=end;
    for(let p=directory;p<first;p+=2){
      const start=this.word(p);
      if(this.bank==='MAPWA'&&p+2===first&&start===1){first=p;break;}
      if(start%2||start>=end)throw new Error('Invalid MAPW directory entry');
      // Some unused/reserved entries point back into the table itself.
      // Only a forward candidate can delimit the directory.
      if(start>p)first=Math.min(first,start);
      this.starts.push(start);
    }
    if(directory+this.starts.length*2!==first)throw new Error('Invalid MAPW directory extent');
    this.codeStart=first;
  }
  private word(p:number){
    if(!Number.isSafeInteger(p)||p<0||p%2||p+2>this.view.byteLength)
      throw new Error('MAPW word outside data');
    return this.view.getUint16(p,true);
  }
  get count(){return this.starts.length;}
  get ids(){return this.starts.map((_,i)=>i+1+(this.bank==='MAPWA'?5000:0));}
  start(id:number){
    const i=id-(this.bank==='MAPWA'?5001:1);
    if(!Number.isSafeInteger(i)||i<0||i>=this.count)throw new Error('MAPW ID outside directory');
    return this.starts[i];
  }
  isCode(address:number){
    return Number.isSafeInteger(address)&&address>=this.codeStart&&address<this.codeEnd&&address%2===0;
  }
  /** Off-map 1E80A has a different native dispatch table. Expose
   * checked code words rather than borrowing the live control graph. */
  codeWord(address:number):number{
    if(!this.isCode(address))throw new Error('Off-map MAPW code address outside original bank');
    return this.word(address);
  }
  /** Read one original instruction, without any actor/scene whitelist.
   * @1D37D: type high bit selects a slot and consumes a second word.
   * @1F5E3: FFFF field writes a dword; 270F on non-current headers
   * writes a raw header word and keeps the four-word layout.
   * @1D6E0: relative leader path consumes two words ONLY for FFFF. */
  instruction(id:number,address:number):MapwInstruction{
    const start=this.start(id);
    if(!this.isCode(address))throw new Error('invalid-target');
    const opcode=this.word(address),layout=MAPW_LAYOUTS[opcode];
    if(!layout)throw new Error('unknown-layout');
    const operand=(i:number)=>{
      const p=address+2+2*i;
      if(!this.isCode(p))throw new Error('truncated');
      return this.word(p);
    };
    let n=layout.words;
    if(layout.variable==='type')n=operand(0)&0x8000?2:1;
    if(layout.variable==='edit')n=operand(1)===0xffff?5:4;
    if(layout.variable==='relative')n=operand(0)===0xffff?2:0;
    const next=address+2+2*n;
    if(next>this.codeEnd)throw new Error('truncated');
    const operands=Array.from({length:n},(_,i)=>operand(i));
    const targets=layout.flow==='loop'?[start]:layout.flow==='stop'?[]:
      layout.flow==='jump'?[operands[layout.target!]]:layout.flow==='branch'?[next,operands[layout.target!]]:
      layout.flow==='wait'?[address,next]:[next];
    return {address,opcode,operands,next,targets};
  }
  /** Follow original absolute branches, including shared program tails.
   * Stop at an unknown layout instead of guessing its operand length.
   * Local graph overlap detection prevents a branch into known operands. */
  scan(id:number,budget=4096):MapwScan{
    if(!Number.isSafeInteger(budget)||budget<1||budget>65536)throw new Error('Invalid MAPW scan budget');
    const start=this.start(id),queue=[start],decoded=new Map<number,MapwInstruction>(),visited=new Set<number>();
    const occupied=new Map<number,number>(),issues:MapwIssue[]=[];
    for(let i=0;i<queue.length;i++){
      const address=queue[i];
      if(visited.has(address))continue;
      if(visited.size>=budget){issues.push({address,reason:'budget'});break;}
      visited.add(address);
      if(!this.isCode(address)){issues.push({address,reason:'invalid-target'});continue;}
      if(occupied.has(address)&&occupied.get(address)!==address){issues.push({address,reason:'overlap'});continue;}
      let command:MapwInstruction;
      try{command=this.instruction(id,address);}
      catch(error){
        const reason=(error as Error).message;
        if(reason!=='unknown-layout'&&reason!=='truncated'&&reason!=='invalid-target')throw error;
        issues.push({address,opcode:this.word(address),reason});continue;
      }
      const {opcode,next,targets}=command;
      let overlap=false;
      for(let p=address;p<next;p+=2)
        if((occupied.has(p)&&occupied.get(p)!==address)||(p!==address&&visited.has(p))){overlap=true;break;}
      if(overlap){issues.push({address,opcode,reason:'overlap'});continue;}
      for(let p=address;p<next;p+=2)occupied.set(p,address);
      decoded.set(address,command);
      queue.push(...targets);
    }
    return {id,start,instructions:[...decoded.values()].sort((a,b)=>a.address-b.address),issues,complete:issues.length===0};
  }
}
