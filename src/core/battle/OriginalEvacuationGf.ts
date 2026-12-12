import type {EvacuationReturnSample} from './BattleEntryGeometry.js';
import type {AnimationCatalog,AnimationCursor,AnimationFrame,AnimationStep,AnimationSound,BattleAnimationRegisters} from '../scene/Animation.js';

export interface EvacuationGfSeed {
 slot:number;id:number;animation:number;direction:number;frame:AnimationFrame;
 /** 2FEF7 sets highword 2. An explicit 1C instead supplies its own cursor. */
 phase2:boolean;cursor?:AnimationCursor;registers?:BattleAnimationRegisters;
}
export interface EvacuationGfActor {
 slot:number;id:number;position:number;direction:number;frame:AnimationFrame;draw:'none'|'move'|'release';
}
export interface EvacuationGfStage {
 phase:EvacuationReturnSample['phase'];sweep:number;actors:EvacuationGfActor[];
 /** Deferred requests from actually drawn return GF; never dispatched by a preview. */
 sounds?:{slot:number;sound:AnimationSound}[];
}
/** Validate and copy the exact unsigned F9/F8 operands. No device access. */
export function copyReturnGfSound(s:AnimationSound):AnimationSound{
 const word=(v:number)=>Number.isInteger(v)&&v>=0&&v<=65535;
 if(!s||!word(s.id)||(s.kind==='play'?!word(s.parameter):s.kind!=='stop'))
   throw Error('Original return GF sound operand unsupported');
 return s.kind==='play'?{kind:'play',id:s.id,parameter:s.parameter}:{kind:'stop',id:s.id};
}
/** Local FC/FB and, only under an explicit deferred owner, F9/F8. */
export function returnGfRegisters(q:AnimationStep,deferSounds=false):BattleAnimationRegisters{
 const r=q.battleRegisters;
 if(!r||q.cursor.flags||(!deferSounds&&q.sounds.length)||q.skippedBattleWords.length||q.fieldPresentation||r.tint||r.renderFlags||
    r.linkedScreen?.length||r.videoFills?.length||r.savedAnimation||r.restoredAnimation)
   throw Error('Original return GF side effect unsupported');
 if(deferSounds)q.sounds.forEach(copyReturnGfSound);
 return {phaseWord:r.phaseWord,movementWord:r.movementWord};
}
/** Read-only projection of the GF calls owned by the existing numeric
 * return path. 1D28A draws after a successful step; 2FE8F clears EE39
 * and 2FE99 draws once when the path descriptor is released. Neither
 * a failed search nor the final position write calls this GF stepper.
 * The phase2 seed is reconstructed, not a captured DOS entry pose.
 * 2FBC1 compound callbacks and hardware timeout belong to the caller.
 * F9/F8 requests are captured, not executed; all other side effects reject. */
export function projectOriginalEvacuationGf(samples:readonly EvacuationReturnSample[],seeds:readonly EvacuationGfSeed[],
 animations:Pick<AnimationCatalog,'battleStep'>,validate:(frame:AnimationFrame)=>unknown):EvacuationGfStage[]{
 if(samples.length<3||samples[0].phase!=='prepared'||samples[0].sweep!==0||samples.at(-1)?.phase!=='final'||
    !seeds.length||seeds.length>24||new Set(seeds.map(s=>s.slot)).size!==seeds.length)
   throw Error('Original return GF sample boundary mismatch');
 const bank=new Map(seeds.map(s=>[s.slot,structuredClone(s)]));
 const check=(f:AnimationFrame)=>{
   if(!f.spriteId||f.tileOffsetX||f.tileOffsetY||!Number.isInteger(f.offsetX)||!Number.isInteger(f.offsetY)||
      f.offsetX< -128||f.offsetX>127||f.offsetY< -128||f.offsetY>127||
      ![f.footprintWidth,f.footprintHeight].every(n=>Number.isInteger(n)&&n>=0&&n<=255))
     throw Error('Original return GF geometry unsupported');
   validate(f);
 };
 const result:EvacuationGfStage[]=[];
 for(let i=0;i<samples.length;i++){
   const sample=samples[i],prior=samples[i-1],last=i===samples.length-1;
   if(sample.phase!==(i===0?'prepared':last?'final':'sweep')||sample.sweep!==(last?i-1:i)||
      sample.actors.length!==seeds.length||new Set(sample.actors.map(a=>a.slot)).size!==seeds.length)
     throw Error('Original return GF sample sequence mismatch');
   const sounds:NonNullable<EvacuationGfStage['sounds']>=[];
   const actors=sample.actors.map((a,j):EvacuationGfActor=>{
     const seed=bank.get(a.slot),old=prior?.actors[j];
     if(!seed||seed.id!==a.id||!a.found||![0,2,4,6].includes(a.direction)||
        (i===0&&(!a.active||a.moves!==0))||old&&(old.slot!==a.slot||old.id!==a.id||old.target!==a.target||
          a.moves<old.moves||a.moves-old.moves>2||!old.active&&a.active))
       throw Error('Original return GF path/actor binding unsupported');
     let draw:EvacuationGfActor['draw']='none';
     if(i===0){
       check(seed.frame);
       if(!Number.isInteger(seed.animation)||seed.animation<0||seed.animation>65535||
          !(seed.animation&0x7fff)&&(!seed.phase2||seed.cursor||seed.registers))
         throw Error('Original static return GF seed mismatch');
       if(seed.cursor&&(seed.cursor.id!==seed.animation||seed.cursor.direction!==seed.direction))
         throw Error('Original return GF initial cursor mismatch');
     }else if(last){
       if(old!.active||a.active||a.position!==old!.position||a.position!==a.target||a.moves!==old!.moves)
         throw Error('Original return GF final write is not a walked path');
     }else{
       const moving=a.moves>old!.moves,released=old!.active&&!a.active;
       if(moving&&(!old!.active||released||a.position===old!.position)||!moving&&(a.position!==old!.position||a.direction!==old!.direction)||
          old!.active&&!moving&&!released)
         throw Error('Original return GF path transition mismatch');
       if(moving||released){
         draw=moving?'move':'release';
         const dir=moving?a.direction:seed.direction;
         const cursor=!released&&seed.cursor?.direction===dir?seed.cursor:undefined;
         if(!(seed.animation&0x7fff)){
           // @1C779 returns before GF lookup. Path owns direction and
           // position; no new image, sound or cursor is generated.
           if(!seed.phase2||seed.cursor||seed.registers)throw Error('Original static return GF seed mismatch');
         }else{
           const q=animations.battleStep(seed.animation,seed.phase2?2:0,dir,seed.frame,seed.registers??{phaseWord:0,movementWord:0},cursor),f=q.cursor.frame;
           seed.registers=returnGfRegisters(q,true);
           sounds.push(...q.sounds.map(sound=>({slot:a.slot,sound:copyReturnGfSound(sound)})));
           check(f);seed.cursor=q.cursor;seed.frame={...f};
         }
         seed.direction=dir;
       }
     }
     return {slot:a.slot,id:a.id,position:a.position,direction:seed.direction,frame:{...seed.frame},draw};
   });
   result.push({phase:sample.phase,sweep:sample.sweep,actors,...(sounds.length?{sounds}:{})});
 }
 return result;
}
