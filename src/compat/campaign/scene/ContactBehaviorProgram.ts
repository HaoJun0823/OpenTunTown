/** Original MAPW dispatch table at executable 4F2B8, entries
 * 0,29,30,31,32 = @1D039,@1D8DF,@1D904,@1D935,@1D9BA.
 * Directory offsets are not monotone: stop at reachable 00, not
 * the next directory entry. Only this proven ordinary subset. */
export type ContactCommand={offset:number;next:number;opcode:0|3|7|19|28|29|30|31|32;args:number[]};
export class ContactBehaviorProgram{
 private readonly entries=new Map<number,Map<number,ContactCommand>>();
 private readonly exe:Uint8Array;
 constructor(exe:Uint8Array){this.exe=exe.slice();}
 instruction(id:number,pc:number):ContactCommand{
   let map=this.entries.get(id);
   if(!map){
     if(!Number.isSafeInteger(id)||id<1||id>=5000)throw new Error('Invalid ordinary contact behavior ID');
     const v=new DataView(this.exe.buffer,this.exe.byteOffset,this.exe.byteLength);
     const word=(p:number)=>v.getUint16(512+p,true);
     if(v.getUint16(0,true)!==0x5a4d||word(2)!==8)throw new Error('Invalid original MAPW contact directory');
     const start=word(8+2*(id-1));map=new Map();
     let p=start;
     for(let i=0;i<128;i++){
       const op=word(p),n=op===29?1:op===32||op===19||op===3?2:[0,7,28,30,31].includes(op)?0:-1;
       if(n<0)throw new Error('Unreviewed contact behavior opcode '+op);
       const args=Array.from({length:n},(_,i)=>word(p+2+2*i));
       if((op===3||op===7)&&![509,510,535,536,537,538,539,540].includes(id))throw new Error('Unreviewed ambient path opcode');
       if(op===19&&(id!==445||args[0]!==65535||!([16,0xffec].includes(args[1]))))throw new Error('Unreviewed contact relative target');
       if(op===28&&id!==445)throw new Error('Unreviewed contact path execution');
       if(op===29&&args[0]!==2)throw new Error('Unreviewed noncombat GF variant');
       const next=op===0?0:p-start+2+2*n;
       map.set(p-start,{offset:p-start,next,opcode:op as ContactCommand['opcode'],args});
       if(op===0)break;p+=2+2*n;
     }
     if([...map.values()].at(-1)?.opcode!==0)throw new Error('Contact behavior loop budget exceeded');
     this.entries.set(id,map);
   }
   const c=map.get(pc);if(!c)throw new Error('Contact behavior PC not at an original boundary');
   return {...c,args:c.args.slice()};
 }
}
