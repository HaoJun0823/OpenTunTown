/** MAPW 6/8/13 handlers @1D0C9, @1D330, @1D3C7.
 * Only 542/543, with boundaries verified before exposing instructions.
 * Jump words are absolute offsets within the MAPW data segment. */
export interface ResidentCommand{
 pc:number;next:number;opcode:0|3|6|7|8|13;args:number[];jump?:number;
}
export class ResidentBehaviorProgram{
 private readonly maps=new Map<number,Map<number,ResidentCommand>>();
 constructor(exe:Uint8Array){
   const v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength),word=(p:number)=>v.getUint16(512+p,true);
   if(v.getUint16(0,true)!==0x5a4d||word(2)!==8)throw new Error('Invalid resident MAPW directory');
   for(const id of [542,543]){
     const start=word(8+2*(id-1)),end=word(8+2*id),map=new Map<number,ResidentCommand>();
     for(let p=start;p<end;){
       const opcode=word(p),n=opcode===3?2:opcode===6?3:opcode===8?1:opcode===13?4:opcode===7||opcode===0?0:-1;
       if(n<0||p+2+2*n>end)throw new Error('Unreviewed resident MAPW instruction');
       const args=Array.from({length:n},(_,i)=>word(p+2+2*i)),next=p+2+2*n-start;
       const jump=opcode===6?args[2]-start:opcode===8?args[0]-start:undefined;
       if(opcode===6&&(args[0]>23||args[1]>59))throw new Error('Invalid MAPW time branch');
       if(opcode===13&&(args[0]%2||args[2]%2||args[1]!==id-542+1034||args[3]!==args[1]||
         ![660,606,602,600].includes(args[0])||![660,606,602,600].includes(args[2])))
         throw new Error('Unreviewed resident room transfer');
       map.set(p-start,{pc:p-start,next:opcode===0?0:next,opcode:opcode as ResidentCommand['opcode'],args,...(jump===undefined?{}:{jump})});
       p=start+next;
     }
     if([...map.values()].at(-1)?.opcode!==0||[...map.values()].some(c=>c.jump!==undefined&&!map.has(c.jump)))
       throw new Error('Invalid original resident program boundaries');
     this.maps.set(id,map);
   }
 }
 instruction(id:number,pc:number){
   const q=this.maps.get(id)?.get(pc);if(!q)throw new Error('Unreviewed resident PC boundary');return {...q,args:q.args.slice()};
 }
}
export function residentTimeReached(clock:{hour:number;minute:number},hour:number,minute:number){
 return clock.hour>hour||clock.hour===hour&&clock.minute>=minute;
}
