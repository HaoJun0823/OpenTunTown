/** MAPW behaviors used by the seven original quest pigs.
 * The directory is word-indexed, non-monotone; 424 is a loop with
 * absolute jumps and a cross-header transfer rather than a terminator.
 * Read only actual reachable bytecode, with exact CHS entry signatures. */
export type PigCommand={offset:number;next:number;opcode:number;args:number[]};
const entries:Record<number,number>={415:0x7efc,416:0x7f0e,424:0x7f5c,425:0x7f3c,426:0x7f4e};
const widths:Record<number,number>={0:0,3:2,7:0,8:1,12:2,13:4,20:1,22:2,23:3};
export class PigBehaviorProgram{
 private readonly commands=new Map<number,Map<number,PigCommand>>();
 constructor(exe:Uint8Array){
   const v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength),w=(p:number)=>v.getUint16(p+512,true);
   if(v.getUint16(0,true)!==0x5a4d||w(2)!==8)throw new Error('Unverified pig MAPW header');
   for(const [idString,start] of Object.entries(entries)){
     const id=Number(idString);
     if(w(8+2*(id-1))!==start)throw new Error('Original pig MAPW entry mismatch');
     const map=new Map<number,PigCommand>(),queue=[start];
     while(queue.length){
       const p=queue.shift()!;
       if(map.has(p-start))continue;
       if(map.size>=64||p<start||p>=start+160)throw new Error('Pig MAPW branch outside verified range');
       const opcode=w(p),n=widths[opcode];
       if(n===undefined)throw new Error('Unsupported pig MAPW opcode '+opcode);
       const args=Array.from({length:n},(_,i)=>w(p+2+2*i)),next=p+2+2*n-start;
       map.set(p-start,{offset:p-start,next,opcode,args});
       if(opcode===0)continue;
       if(opcode===8){queue.push(args[0]);continue;}
       if(opcode===23)queue.push(args[2]);
       queue.push(start+next);
     }
     this.commands.set(id,map);
   }
 }
 instruction(id:number,pc:number):PigCommand{
   const c=this.commands.get(id)?.get(pc);
   if(!c)throw new Error('Pig behavior PC outside original instruction boundaries');
   return {...c,args:c.args.slice()};
 }
 start(id:number){const p=entries[id];if(p===undefined)throw new Error('Unknown pig behavior');return p;}
}
