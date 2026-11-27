import type {TileGrid} from '../graphics/MapGraphics.js';
import {offsetToTile} from './SceneCatalog.js';
import {scriptFootprintAllowed,type PathDirection} from './CinematicPath.js';
export class RiceWaypointProgram{
  readonly start=0x804c;
  readonly end=0x8072;
  private readonly targets:number[];
  private readonly carryTargets:ReadonlyMap<number,number>;
  constructor(exe:Uint8Array){
    const v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength),word=(p:number)=>v.getUint16(512+p,true);
    if(exe.length<512+this.end||v.getUint16(0,true)!==0x5a4d||word(2)!==8||
      word(8+2*437)!==this.start||word(8+2*438)!==this.end)
      throw new Error('Unverified MAPW438 directory');
    this.targets=[];
    for(let p=this.start;p<this.end-2;p+=6){
      if(word(p)!==12)throw new Error('Unverified MAPW438 waypoint opcode');
      this.targets.push(v.getUint32(512+p+2,true));
    }
    if(this.targets.length!==6||word(this.end-2)!==0)throw new Error('Unverified MAPW438 terminator');
    const carry=new Map<number,number>();
    if(exe.length>=512+0x8082){
      for(const [id,at] of [[439,0x8072],[440,0x807a]]){
        if(word(8+2*(id-1))!==at||word(8+2*id)!==at+8||word(at)!==12||word(at+6)!==1)
          throw new Error('Unverified MAPW carrying behavior '+id);
        carry.set(id,v.getUint32(512+at+2,true));
      }
    }
    this.carryTargets=carry;
  }
  carryTarget(id:number):number{
    const t=this.carryTargets.get(id);if(t===undefined)throw new Error('Original carrying behavior not available: '+id);
    return t;
  }
  get waypoints(){return this.targets.slice();}
  instruction(pc:number):{target:number;next:number}|undefined{
    if(pc===36)return undefined;
    if(!Number.isSafeInteger(pc)||pc<0||pc>=36||pc%6)throw new Error('Invalid MAPW438 cursor');
    return {target:this.targets[pc/6],next:pc+6};
  }
}
/** @1D9C6..1DB42 advances vertical then horizontal at most once
 * per invocation. This verified clear-path subset rejects either blocked
 * leg rather than imitating the original blocked/contact handler. */
export function clearWaypointStep(grid:TileGrid,position:number,target:number,width:number,height:number,
 direction:PathDirection):{position:number;direction:PathDirection;arrived:boolean}{
  const a=offsetToTile(grid,position),b=offsetToTile(grid,target);
  const offset=(x:number,y:number)=>grid.dataOffset+4*(y*grid.width+x);
  const allowed=(x:number,y:number)=>{
    if(!scriptFootprintAllowed(grid,offset(x,y),width,height))return false;
    for(let yy=y;yy<y+height;yy++)for(let xx=x;xx<x+width;xx++)
      if(grid.cells[yy*grid.width+xx]&0x20000000)return false;
    return true;
  };
  const dy=Math.sign(b.y-a.y),dx=Math.sign(b.x-a.x);
  if(dy){
    a.y+=dy;direction=dy<0?0:2;
    if(!allowed(a.x,a.y))throw new Error('MAPW438 vertical leg blocked');
  }
  if(dx){
    a.x+=dx;direction=dx<0?4:6;
    if(!allowed(a.x,a.y))throw new Error('MAPW438 horizontal leg blocked');
  }
  return {position:offset(a.x,a.y),direction,arrived:a.x===b.x&&a.y===b.y};
}
