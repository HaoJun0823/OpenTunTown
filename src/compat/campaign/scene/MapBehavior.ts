import {ChickBehaviorProgram} from './ChickBehaviorProgram.js';
import {ResidentBehaviorProgram} from './ResidentBehaviorProgram.js';
import {ContactBehaviorProgram} from './ContactBehaviorProgram.js';
import {PigBehaviorProgram} from './PigBehaviorProgram.js';
/** Original MAPW behavior 381, @14482..144C3 and @1CFB5.
 * MAPW is loaded at MZ+512; word +2 points to a word-offset directory.
 * This bounded decoder accepts only the identified five opcodes and
 * exact ordinary script layout of the supplied CHS build. */
export type RiceBehaviorInstruction =
  | {offset:number;next:number;opcode:0}
  | {offset:number;next:number;opcode:2;direction:0|2|4|6}
  | {offset:number;next:number;opcode:11;field:16|0x800b;value:number}
  | {offset:number;next:number;opcode:19;displacement:number}
  | {offset:number;next:number;opcode:28};
export class RiceBehaviorProgram{
  readonly start=0x72ea;
  readonly end=0x74da;
  private readonly commands:ReadonlyMap<number,RiceBehaviorInstruction>;
  private readonly source:Uint8Array;
  private pigProgram?:PigBehaviorProgram;
  private contactProgram?:ContactBehaviorProgram;
  private residentProgram?:ResidentBehaviorProgram;
  private chickProgram?:ChickBehaviorProgram;
  chick(){return this.chickProgram??=new ChickBehaviorProgram(this.source);}
  residents(){return this.residentProgram??=new ResidentBehaviorProgram(this.source);}
  contacts(){return this.contactProgram??=new ContactBehaviorProgram(this.source);}
  /** Lazy: older isolated behavior fixtures do not need quest data. */
  pigs(){return this.pigProgram??=new PigBehaviorProgram(this.source);}
  /** Original MAPW454: two marked routes followed by stop, used
   * while the lead walks away from Bai Mei in CHNA2/250. */
  roadReturnTargets():readonly [number,number]{
    const v=new DataView(this.source.buffer,this.source.byteOffset,this.source.byteLength),w=(p:number)=>v.getUint16(p+512,true);
    const start=w(8+2*453),end=w(8+2*454);
    if(start!==0x870a||end!==0x871c||[3,26804,0,7,3,28020,0,7,1].some((n,i)=>w(start+2*i)!==n))
      throw new Error('Original MAPW454 signature mismatch');
    return [w(start+2),w(start+10)];
  }


  constructor(exe:Uint8Array){
    this.source=exe.slice();
    const v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength),word=(p:number)=>v.getUint16(512+p,true);
    if(exe.length<512+this.end||v.getUint16(0,true)!==0x5a4d||word(2)!==8||
      word(8+2*380)!==this.start||word(8+2*381)!==this.end)
      throw new Error('Unverified original MAPW behavior 381 directory');
    const map=new Map<number,RiceBehaviorInstruction>();
    let at=this.start;
    while(at<this.end){
      const offset=at-this.start,opcode=word(at);at+=2;
      let command:RiceBehaviorInstruction;
      if(opcode===0){
        if(at!==this.end)throw new Error('Unexpected early behavior terminator');
        command={offset,next:0,opcode};
      }else if(opcode===2){
        const direction=word(at);at+=2;
        if(![0,2,4,6].includes(direction))throw new Error('Unsupported behavior direction');
        command={offset,next:at-this.start,opcode,direction:direction as 0|2|4|6};
      }else if(opcode===11){
        if(word(at)!==0x8000||word(at+4)!==435)throw new Error('Unexpected behavior actor selector');
        const field=word(at+2),value=word(at+6);at+=8;
        if(!((field===16&&[242,246,247,248,254].includes(value))||(field===0x800b&&value<=2)))
          throw new Error('Unsupported behavior field write');
        command={offset,next:at-this.start,opcode,field:field as 16|0x800b,value};
      }else if(opcode===19){
        if(word(at)!==65535)throw new Error('Unsupported behavior absolute path target');
        const displacement=(word(at+2)<<16)>>16;at+=4;
        if(displacement%4)throw new Error('Unaligned behavior relative target');
        command={offset,next:at-this.start,opcode,displacement};
      }else if(opcode===28)command={offset,next:at-this.start,opcode};
      else throw new Error('Unsupported behavior opcode '+opcode);
      if(at>this.end)throw new Error('Truncated behavior command');
      map.set(offset,command);
    }
    if(map.get(this.end-this.start-2)?.opcode!==0)throw new Error('Missing behavior loop terminator');
    this.commands=map;
  }
  get instructions(){return [...this.commands.values()].map(c=>({...c}));}
  instruction(offset:number):RiceBehaviorInstruction{
    const c=this.commands.get(offset);if(!c)throw new Error('Behavior cursor is not an original instruction boundary');
    return {...c};
  }
}
