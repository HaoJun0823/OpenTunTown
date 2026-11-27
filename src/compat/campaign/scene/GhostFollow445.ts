import type {AnimationCatalog,AnimationCursor,AnimationFrame} from '../../../core/scene/Animation.js';
import type {SceneScriptSnapshot,SceneWorld} from '../../../core/scene/SceneWorld.js';
import type {TileGrid} from '../../../core/graphics/MapGraphics.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy} from '../../../core/scene/SceneGraphics.js';
import {planStraightScriptPath,nextScriptPathCell,scriptFootprintAllowed,type ScriptPath,type PathPoint} from '../../../core/scene/CinematicPath.js';
export class GhostBehaviorProgram{
 private readonly commands:ReadonlyMap<number,{opcode:number;next:number;displacement?:number}>;
 constructor(exe:Uint8Array){
   const v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength),word=(p:number)=>v.getUint16(512+p,true);
   if(exe.length<512+0x8218||v.getUint16(0,true)!==0x5a4d||word(2)!==8||
     word(8+2*444)!==0x8206||word(8+2*445)!==0x8218)
     throw new Error('Unverified MAPW445 directory');
   const commands=new Map<number,{opcode:number;next:number;displacement?:number}>();
   for(const at of [0,8]){
     const p=0x8206+at,delta=(word(p+4)<<16)>>16;
     if(word(p)!==19||word(p+2)!==65535||word(p+6)!==28||delta!==(at===0?16:-20))
       throw new Error('Unverified MAPW445 relative path');
     commands.set(at,{opcode:19,next:at+6,displacement:delta});
     commands.set(at+6,{opcode:28,next:at+8});
   }
   if(word(0x8216)!==0)throw new Error('Unverified MAPW445 loop');
   commands.set(16,{opcode:0,next:0});this.commands=commands;
 }
 instruction(pc:number){const c=this.commands.get(pc);if(!c)throw new Error('Invalid MAPW445 cursor');return {...c};}
 get instructions(){return [...this.commands].map(([pc,c])=>({pc,...c}));}
}
export interface GhostFollowStatus{tick:number;pc:number;cycles:number;delayWord:number;position:number;last:string;path?:ScriptPath}
/** The actual type11, 0x0-footprint actor after corridor107.
 * 13/1C/00 and the original AH delay counter. Straight paths, including
 * bounded offscreen advancement. Explicit ticks, not DOS realtime. */
export class GhostFollow445{
 private cursor:AnimationCursor;
 private data:GhostFollowStatus;
 constructor(snapshot:SceneScriptSnapshot,private readonly grid:TileGrid,private readonly program:GhostBehaviorProgram,
   private readonly animations:AnimationCatalog,private readonly validateFrame:(f:AnimationFrame)=>void){
   const entry=snapshot.world.entry(snapshot.entryId),r=entry.entities.records[13],
     cursor=snapshot.explicitFrames?.find(f=>f.target===13)?.cursor,delay=snapshot.animationDelays?.find(d=>d.target===13)?.word;
   if(snapshot.entryId!==495||snapshot.preludePhase!=='corridor'||r.field00!==395||r.field08!==11||r.field12!==445||
     !cursor||cursor.id!==33344||cursor.frame.footprintWidth!==0||cursor.frame.footprintHeight!==0||delay!==2)
     throw new Error('MAPW445 requires actual corridor107 completion');
   this.cursor=structuredClone(cursor);
   this.data={tick:0,pc:0,cycles:0,delayWord:delay,position:entry.entities.prefixValues[13],last:'Original MAPW445 ready'};
 }
 get status(){return structuredClone(this.data);}
 get frame(){return structuredClone(this.cursor);}
 project(world:SceneWorld){
   const section=world.editHeader(world.entry(495).headerOffset),r=section.records[13],f=this.cursor.frame;
   section.prefixValues[13]=this.data.position;
   Object.assign(r,{field02:f.frameWord,signed04:f.offsetY,signed05:f.offsetX,field06:0,field10:this.cursor.direction,field11:this.data.delayWord&255});
 }
 advance(world:SceneWorld,lead:PathPoint,camera:PathPoint){
   const d=structuredClone(this.data);let cursor=structuredClone(this.cursor);
   if(++d.tick>4096)throw new Error('MAPW445 update budget exceeded');
   if(d.delayWord>>>8){d.delayWord-=256;d.last='AH countdown';this.data=d;return this.status;}
   const period=d.delayWord&255;d.delayWord=period|(period<<8);
   const c=this.program.instruction(d.pc),pc=d.pc;d.pc=c.next;
   const g=markInitialOccupancy(this.grid,world.entry(495));
   if(c.opcode===19){
     if(d.path)throw new Error('MAPW445 previous path still active');
     let x=lead.x+c.displacement!/4;
     // @1D71D unsigned row-bound comparison leaves lead address as
     // target on underflow or >row width. Reject equality wrap.
     if(x===g.width)throw new Error('MAPW445 exact row-end wrap not migrated');
     if(x<0||x>g.width)x=lead.x;
     d.path=planStraightScriptPath(g,d.position,g.dataOffset+4*(lead.y*g.width+x),0,0,true);
     d.last='13 relative target '+d.path.target;
   }else if(c.opcode===28){
     if(!d.path)throw new Error('MAPW445 missing original path');
     for(let i=0;i<20;i++){
       if(d.path.index===d.path.cells.length){d.path=undefined;d.pc=c.next;d.last='1C path terminator';break;}
       const n=nextScriptPathCell(d.path,d.position),p=offsetToTile(g,n.offset),sx=(p.x-camera.x)*8;
       if(!scriptFootprintAllowed(g,n.offset,0,0,true))throw new Error('MAPW445 blocked anchor');
       const step=cursor.direction===d.path.direction?this.animations.step(cursor):this.animations.begin(cursor.id,d.path.direction,cursor.frame);
       const f=step.cursor.frame;
       if(f.spriteId!==395||f.footprintWidth||f.footprintHeight||f.tileOffsetX||f.tileOffsetY||step.sounds.length)
         throw new Error('Unverified MAPW445 frame');
       this.validateFrame(f);cursor=step.cursor;d.position=n.offset;d.path=n.path;d.pc=pc;d.last='1C step '+d.path.index+'/'+d.path.cells.length;
       // Original unsigned comparisons: negative values > -80 and
       // nonnegative <=400 are visible. Repeat only outside this span.
       if(sx> -80&&sx<=400)break;
     }
   }else{d.cycles++;d.last='00 restart original program';}
   this.cursor=cursor;this.data=d;this.project(world);return this.status;
 }
}
