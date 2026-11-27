import {findDomo} from '../scene/SceneCatalog.js';
import {readDialogue} from '../script/ChapterScripts.js';
export interface ItemDefinition{
  id:number;offset:number;name:string;description:string;
  rawName:number[];rawDescription:number[];
  fields:number[];instructions:{opcode:number;offset:number;value:number|string}[];
  kind:'blank'|'category'|'definition';
}
/** @23E94: MAPZ +8 points to a dword directory of definition programs.
 * Handler table in the supplied LE executable: file 51AE5.
 * 0 and 9 copy text to $$; 5 reads a dword; remaining 1..12 read words.
 * Preserve unknown numeric semantics instead of assigning guessed gameplay effects.
 */
export class ItemCatalog{
  private readonly data:Uint8Array;
  private readonly view:DataView;
  private readonly offsets:number[]=[];
  constructor(exe:Uint8Array){
    this.data=findDomo(exe,4);
    this.view=new DataView(this.data.buffer,this.data.byteOffset,this.data.byteLength);
    const base=this.view.getUint32(8,true);
    if(base<20||base+4>this.data.length)throw new Error('Invalid item directory');
    let limit=this.data.length;
    for(let p=base;p+4<=limit;p+=4){
      const offset=this.view.getUint32(p,true);
      if(offset<p+4||offset>=this.data.length)throw new Error('Invalid item definition pointer');
      limit=Math.min(limit,offset);this.offsets.push(offset);
      if(this.offsets.length>65535)throw new Error('Item directory exceeds budget');
    }
    if(base+4*this.offsets.length!==limit)throw new Error('Unaligned item directory boundary');
    // Validate every distinct definition before exposing the catalog.
    const parsed=new Set<number>();
    for(let id=0;id<this.count;id++){
      const off=this.offsets[id];
      if(!parsed.has(off)){this.definition(id);parsed.add(off);}
    }
  }
  get count():number{return this.offsets.length;}
  get uniqueCount():number{return new Set(this.offsets).size;}
  definition(id:number):ItemDefinition{
    if(!Number.isSafeInteger(id)||id<0||id>=this.count)throw new RangeError('Item ID out of range');
    const offset=this.offsets[id],fields=Array<number>(13).fill(0);
    let p=offset,name='',description='',rawName:number[]=[],rawDescription:number[]=[];
    const instructions:ItemDefinition['instructions']=[];
    for(let i=0;i<128;i++){
      const pc=p,opcode=this.view.getUint16(p,true);p+=2;
      if(opcode===0x4040)return {id,offset,name,description,rawName,rawDescription,fields,instructions,
        kind:!name.trim()?'blank':fields[3]===0x2020&&name.includes('類')?'category':'definition'};
      if(opcode===0||opcode===9){
        // The original copy routines stop at the first '$' then copy the next byte.
        // Require a complete $$ terminator. Do not consume CHNA's optional ** suffix.
        let end=p;
        while(end<Math.min(this.data.length,p+4096)&&this.data[end]!==36)end++;
        if(this.data[end]!==36||this.data[end+1]!==36)throw new Error('Invalid item text terminator');
        const raw=Array.from(this.data.subarray(p,end));
        const text=readDialogue(this.data.subarray(0,end+2),p,4098).text.trim();
        if(opcode===0){name=text;rawName=raw;}else{description=text;rawDescription=raw;}
        instructions.push({opcode,offset:pc,value:text});p=end+2;
      }else if(opcode>=1&&opcode<=12){
        const value=opcode===5?this.view.getUint32(p,true):this.view.getUint16(p,true);
        p+=opcode===5?4:2;fields[opcode]=value;instructions.push({opcode,offset:pc,value});
      }else throw new Error(`Unknown item opcode 0x${opcode.toString(16)}`);
    }
    throw new Error('Item definition exceeds instruction budget');
  }
}
const signed16=(x:number)=>x<32768?x:x-65536;
export type StatTriplet=[number,number,number];
export interface EquipmentResult{stats:StatTriplet;effectMask:number;actionId:number}
/** Original @24CAB, 4 slots, signed 16-bit modifiers and uint32 accumulation.
 * Raw stat names retained until original UI/combat consumers establish each meaning.
 */
export function calculateEquipment(catalog:ItemCatalog,base:StatTriplet,ids:readonly number[]):EquipmentResult{
  if(ids.length!==4||base.length!==3||base.some(n=>!Number.isSafeInteger(n)||n<0||n>0xffffffff))throw new Error('Invalid equipment inputs');
  const stats=[...base] as StatTriplet;let effectMask=0,actionId=1;
  for(const id of ids){
    const f=catalog.definition(id).fields;
    for(let i=0;i<3;i++)stats[i]=(stats[i]+signed16(f[6+i]))>>>0;
    effectMask=(effectMask|f[5])>>>0;
    if(f[11])actionId=f[11];
  }
  for(let i=0;i<3;i++)if(stats[i]&0x08000000)stats[i]=0;
  return {stats,effectMask,actionId};
}
