export interface ChickCommand{pc:number;next:number;opcode:0|3|7|8|11|12|15;args:number[];jump?:number}
/** MAPW500: @1D5E1 flag branch, @1D9C6 direct walk,
 * @1D3B5 live record edit, @1DCC7/1D10F marked path,
 * @1D330 jump. Addresses relative to original MAPW data segment. */
export class ChickBehaviorProgram{
 private readonly instructions=new Map<number,ChickCommand>();
 constructor(exe:Uint8Array){
   const v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength),w=(p:number)=>v.getUint16(512+p,true);
   if(v.getUint16(0,true)!==0x5a4d||w(2)!==8)throw new Error('Invalid original chick MAPW directory');
   const start=w(8+2*499),end=w(8+2*500);
   if(end-start!==138)throw new Error('Unreviewed original chick program length');
   for(let p=start;p<end;){
     const op=w(p),n=op===0||op===7?0:op===8?1:op===3||op===12||op===15?2:op===11?4:-1;
     if(n<0||p+2+2*n>end)throw new Error('Unreviewed chick instruction');
     const args=Array.from({length:n},(_,i)=>w(p+2+2*i)),next=p+2+2*n-start;
     if(op===15&&args[0]!==702||op===11&&(args[0]!==602||args[1]!==0x800b||args[2]!==438||![0,4].includes(args[3])))
       throw new Error('Unreviewed chick flag or self-delay edit');
     const jump=op===8?args[0]-start:op===15?args[1]-start:undefined;
     this.instructions.set(p-start,{pc:p-start,next:op===0?0:next,opcode:op as ChickCommand['opcode'],args,...(jump===undefined?{}:{jump})});
     p=start+next;
   }
   if([...this.instructions.values()].some(c=>c.jump!==undefined&&!this.instructions.has(c.jump)))throw new Error('Invalid chick jump boundary');
 }
 instruction(pc:number){const c=this.instructions.get(pc);if(!c)throw new Error('Unreviewed chick PC');return {...c,args:c.args.slice()};}
}
/** Original direct step checks vertical then horizontal; a blocked
 * horizontal move does not roll back the already accepted vertical move.
 * Caller uses the original terrain and lead footprint, not a teleport. */
export function directChickStep(p:{x:number;y:number},target:{x:number;y:number},allowed:(x:number,y:number)=>boolean){
 let x=p.x,y=p.y,direction:0|2|4|6|undefined,blocked=false;
 if(y!==target.y){
   const dy=Math.sign(target.y-y);
   if(allowed(x,y+dy)){y+=dy;direction=dy>0?2:0;}else blocked=true;
 }
 if(x!==target.x){
   const dx=Math.sign(target.x-x);
   if(allowed(x+dx,y)){x+=dx;direction=dx>0?6:4;}else blocked=true;
 }
 return {x,y,direction,blocked,reached:!blocked&&x===target.x&&y===target.y};
}
