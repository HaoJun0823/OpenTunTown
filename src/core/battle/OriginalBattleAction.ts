import {AnimationCatalog,battleAnimationGate,type AnimationCursor,type AnimationFrame,type AnimationSound} from '../scene/Animation.js';
import {offsetToTile} from '../scene/SceneCatalog.js';
import type {TileGrid} from '../graphics/MapGraphics.js';
import type {ActionDefinition} from './BattleCatalog.js';
import {resolveScriptId,type ScriptAddress} from '../script/ChapterScripts.js';

/** Phase15 @335B6 invokes low word of ORC field06 via 1EF71.
 * Do not infer a CHNA action script from ordinary phase1/11 records. */
export function originalActionScript(action:ActionDefinition,sceneChapter:number,activeChapter?:number):ScriptAddress|undefined{
 return action.animation===15?resolveScriptId(action.field06&65535,sceneChapter,activeChapter):undefined;
}
export interface BattleActionActor{
 slot:number;id:number;type:number;position:number;target:number;home:number;
 direction:number;animation:number;variant:number;phaseWord:number;movementWord:number;flags:number;
 hp:number;maxHp:number;frame:AnimationFrame;cursor?:AnimationCursor;
 /** 14BF9 and 17179 influence the phase1 arrival GF selector. */
 actionKind:number;actionBits:number;actionWord:number;
}
export interface BattleActionState{
 actors:BattleActionActor[];currentSlot:number;targetSlot:number;
 partyDirection:number;enemyDirection:number;partyAnchor:number;enemyAnchor:number;
}
export type BattleActionOpcode=0x5a|0x5b|0x5c|0x5d|0x62|0x63|0x6d;
export type BattleActionContinuation={opcode:BattleActionOpcode;stage:'after-hit'|'after-frame'|'after-cleanup'};
export type BattleActionStep=
 |{kind:'advanced';state:BattleActionState;sounds:AnimationSound[];frames:AnimationFrame[]}
 |{kind:'frame-required'|'hit-required'|'cleanup-required';state:BattleActionState;continuation:BattleActionContinuation;sounds:AnimationSound[];frames:AnimationFrame[]}
 |{kind:'blocked';state:BattleActionState;reason:string;sounds:[];frames:[]};
const u32=(v:number)=>Number.isInteger(v)&&v>=0&&v<=0xffffffff;
const u16=(v:number)=>Number.isInteger(v)&&v>=0&&v<=65535;
const signed=(v:number)=>(v<<16)>>16;
const dir=(v:number)=>{if(![0,2,4,6].includes(v))throw new Error('Invalid original combat direction');return v;};
const phase=(a:BattleActionActor)=>a.phaseWord>>>16;
function setPhase(a:BattleActionActor,n:number){a.phaseWord=((a.phaseWord&65535)|(n<<16))>>>0;}
function setVariant(a:BattleActionActor,n:number){
 a.variant=n;a.phaseWord=(a.phaseWord&0xffff00ff)>>>0;delete a.cursor;
}
function relative(anchor:number,word:number,direction:number){
 if(!u16(word)||!u32(anchor))throw new Error('Invalid native relative target');
 return (anchor+(direction===4?-signed(word):signed(word)))>>>0;
}
/** One native command loop iteration. The caller owns actual combat
 * effects and 2FC56/2FBC1 frame processing. They are deliberately
 * exposed as requests rather than treated as successful no-ops.
 * A continuation is accepted only via the stateful session below.
 * Numeric-hit, full global callbacks, special target sentinels and
 * post-action cleanup are separate dependencies, not guessed. */
export class OriginalBattleActionRuntime{
 constructor(private readonly animations:AnimationCatalog,private readonly grid:TileGrid,
   private readonly validateFrame:(f:AnimationFrame)=>void){}
 private actor(s:BattleActionState,slot=s.currentSlot){
  const a=s.actors.find(x=>x.slot===slot);
  if(!a||!a.id||a.type===3)throw new Error('Native combat slot is not bound');
  if(![a.position,a.target,a.home,a.phaseWord,a.movementWord,a.flags,a.hp,a.maxHp,a.actionKind,a.actionBits,a.actionWord].every(u32)||!a.maxHp||a.hp>a.maxHp)
    throw new Error('Invalid original combat actor registers');
  dir(a.direction);offsetToTile(this.grid,a.position);return a;
 }
 private formationDirection(s:BattleActionState,a:BattleActionActor){return dir(a.slot<5?s.partyDirection:s.enemyDirection);}
 private targetDirection(s:BattleActionState){
  // ABCD/FALL and other original sentinels are not slot indices.
  if(!Number.isInteger(s.targetSlot)||s.targetSlot<0||s.targetSlot>=200)
    throw new Error('Original all-target combat direction not migrated');
  this.actor(s,s.targetSlot);
  return dir(s.targetSlot<5?s.enemyDirection:s.partyDirection);
 }
 private draw(a:BattleActionActor,frames:AnimationFrame[],sounds:AnimationSound[]){
  // 1CBD9 resolves variant2/7 using current HP, even when the
  // caller wrote variant2. Preserve this native highword update.
  if((a.variant===2||a.variant===7)&&this.animations.isBattleRemap(a.animation))a.variant=a.hp<=(a.maxHp>>>2)?7:2;
  const q=this.animations.battleStep(a.animation,a.variant,a.direction,a.frame,
    {phaseWord:a.phaseWord,movementWord:a.movementWord},a.cursor);
  const f=q.cursor.frame;
  this.validateFrame(f);
  // 1CA79 replaces the old GF tile displacement, not accumulates
  // the same displacement on repeated image records.
  const p=offsetToTile(this.grid,a.position);
  const x=p.x-a.frame.tileOffsetX+f.tileOffsetX,y=p.y-a.frame.tileOffsetY+f.tileOffsetY;
  if(x<0||x>=this.grid.width||y<0||y>=this.grid.height)throw new Error('Native GF displacement outside decoded combat map');
  a.position=this.grid.dataOffset+4*(y*this.grid.width+x);
  a.frame={...f};a.cursor=q.cursor;a.phaseWord=q.battleRegisters!.phaseWord;a.movementWord=q.battleRegisters!.movementWord;
  a.flags=((a.flags&0xbfffffff)|q.cursor.flags|(q.cursor.cycleEnd?0x40000000:0))>>>0;
  frames.push({...f});sounds.push(...q.sounds);
 }
 private movement(a:BattleActionActor,frames:AnimationFrame[],sounds:AnimationSound[]){
  // 31F6C calls the alternate direct-movement entry 1D9C8
  // movementWord.low16 times, retaining the old relative GF PC.
  // Combat mode bypasses occupancy (1DBD1). No map pointer wrap.
  const count=a.movementWord&65535;
  if(count<1||count>64)throw new Error('Original battle movement word outside bounded native loop');
  const prior=a.cursor?structuredClone(a.cursor):undefined;
  for(let n=0;n<count;n++){
    const p=offsetToTile(this.grid,a.position),t=offsetToTile(this.grid,a.target);
    if(p.y!==t.y){const dy=Math.sign(t.y-p.y);p.y+=dy;a.direction=dy<0?0:2;}
    if(p.x!==t.x){const dx=Math.sign(t.x-p.x);p.x+=dx;a.direction=dx<0?4:6;}
    a.position=this.grid.dataOffset+4*(p.y*this.grid.width+p.x);
    this.draw(a,frames,sounds);
  }
  // Restore only the original relative cursor. The visible frame,
  // delay/movement/flags and direction side effects are retained.
  if(prior)a.cursor={...prior,direction:a.direction,frame:{...a.frame}};
  else delete a.cursor;
  this.draw(a,frames,sounds);
 }
 /** The two simple CHNA GF instructions used by action scripts.
  * Selector FFFF is current slot only for 1C; other selectors are
  * first matching map IDs. Unbound row returns the native skip. */
 animation(source:BattleActionState,id:number,animation?:number):BattleActionStep{
  try{
    const s=structuredClone(source),a=id===65535&&animation!==undefined?s.actors.find(x=>x.slot===s.currentSlot):s.actors.slice().sort((a,b)=>a.slot-b.slot).find(x=>x.id===id);
    const sounds:AnimationSound[]=[],frames:AnimationFrame[]=[];
    if(a){
      if(animation!==undefined){
        if(!u16(animation)||!(animation&0x7fff))throw new Error('Unsupported native battle animation word');
        a.animation=animation;a.variant=0;delete a.cursor;
      }
      this.draw(a,frames,sounds);
    }
    return {kind:'advanced',state:s,sounds,frames};
  }catch(error){return {kind:'blocked',state:source,reason:String(error),sounds:[],frames:[]};}
 }
 /** Start a new opcode or resume after a completed real dependency.
  * Direct use is for deterministic core diagnostics; the owner
  * must not claim a requested hit/frame has completed by itself. */
 step(source:BattleActionState,op:BattleActionOpcode,args:readonly number[],continuation?:BattleActionContinuation):BattleActionStep{
  try{
    if(![0x5a,0x5b,0x5c,0x5d,0x62,0x63,0x6d].includes(op)||args.length!==([0x5a,0x62].includes(op)?1:op===0x63?2:0)||args.some(n=>!u16(n)))
      throw new Error('Invalid native battle action operands');
    if(continuation&&continuation.opcode!==op)throw new Error('Native battle continuation mismatch');
    const s=structuredClone(source),a=this.actor(s),sounds:AnimationSound[]=[],frames:AnimationFrame[]=[];
    const done=():BattleActionStep=>({kind:'advanced',state:s,sounds,frames});
    const request=(kind:'frame-required'|'hit-required'|'cleanup-required',stage:BattleActionContinuation['stage']):BattleActionStep=>
      ({kind,state:s,continuation:{opcode:op,stage},sounds,frames});
    const gate=()=>{const q=battleAnimationGate(a.phaseWord);a.phaseWord=q.word;return q.ready;};
    if(op===0x6d){a.flags=(a.flags|0x20000000)>>>0;return done();}
    if(op===0x63){
      const target=this.actor(s,s.targetSlot),anchor=args[0]===1?s.enemyAnchor:args[0]===2?s.partyAnchor:target.position;
      a.target=relative(anchor,args[1],a.direction);offsetToTile(this.grid,a.target);
      a.position=a.target;this.draw(a,frames,sounds);
      a.target=target.position;return done();
    }
    if(op===0x5c)return continuation?done():request('frame-required','after-frame');
    if(continuation?.stage==='after-cleanup'){
      if(op!==0x5d||phase(a)!==0)throw new Error('Original cleanup must return phase zero');
      a.direction=this.formationDirection(s,a);this.draw(a,frames,sounds);
      return request('frame-required','after-frame');
    }
    if(op===0x5a&&!continuation){a.target=relative(a.target,args[0],a.direction);offsetToTile(this.grid,a.target);}
    if(op===0x62&&!continuation){
      a.direction=this.formationDirection(s,a);a.target=relative(a.position,args[0],a.direction);offsetToTile(this.grid,a.target);
      setVariant(a,1);
    }
    if(op===0x5b){
      if(continuation?.stage!=='after-hit'){
        a.direction=this.targetDirection(s);a.flags=(a.flags&0xbfffffff)>>>0;
        if(gate())this.draw(a,frames,sounds);
        // 332B8 propagates the FA hit marker into the original
        // hit callback; without an owner the request stays pending.
        if(a.flags&0x20000000)return request('hit-required','after-hit');
      }else if(a.flags&0x20000000)throw new Error('Original hit callback has not consumed FA marker');
      if(a.flags&0x40000000){
        setVariant(a,4);setPhase(a,3);a.target=a.home;a.type=0;return done();
      }
      return request('frame-required','after-frame');
    }
    if(op===0x62){
      if(a.position===a.target){a.direction=this.formationDirection(s,a);return done();}
      this.movement(a,frames,sounds);return request('frame-required','after-frame');
    }
    // 5A/5D test completion *after* both global frame callbacks,
    // whereas 62 checks equality before the next movement.
    if(continuation?.stage==='after-frame'&&(op===0x5a?phase(a)===2:phase(a)===0))return done();
    if(gate()){
      if(a.position===a.target){
        if(op===0x5a){
          a.direction=this.targetDirection(s);
          const alternate=!!(a.actionBits&0x10000000);
          const variant=a.actionKind===1?(alternate?(a.actionWord>>>8)&255:a.actionWord&255):alternate?9:3;
          setVariant(a,variant);setPhase(a,2);a.type=20;this.draw(a,frames,sounds);
        }else{
          // 326E9 -> 33B3F: ordinary cleanup only. The native
          // special marker selects phase21 and other side effects.
          setVariant(a,2);
          if(a.actionBits&0x08000000||a.flags&0x10000000)return request('cleanup-required','after-cleanup');
          // The no-target-lock/no-special branch exits 33B3F
          // after these three writes. Other target lock effects
          // require their actual owner before the draw can occur.
          setPhase(a,0);a.flags=(a.flags&0xd168001f)>>>0;a.actionBits=(a.actionBits&0xfdffffff)>>>0;
          a.direction=this.formationDirection(s,a);this.draw(a,frames,sounds);
        }
      }else this.movement(a,frames,sounds);
    }
    return request('frame-required','after-frame');
  }catch(error){return {kind:'blocked',state:source,reason:String(error),sounds:[],frames:[]};}
 }
}
