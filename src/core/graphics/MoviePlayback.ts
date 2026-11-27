import type {TrainingMoviePlan} from '../script/TrainingMoviePlan.js';
import type {BaseMoviePlan,MovieAction} from '../script/BaseMoviePlan.js';
import {MovieArchive,type IndexedMovieFrame} from './MovieArchive.js';
export type MoviePlaybackEvent=Exclude<MovieAction,{kind:'frames'}>|{
 kind:'frame';offset:number;cadence:number;frame:IndexedMovieFrame;
};
export class MoviePlayback{
 private readonly plan:BaseMoviePlan|TrainingMoviePlan;
 private readonly archive:MovieArchive;
 private action=0;
 private within=0;
 private shown=0;
 private ended=false;
 constructor(plan:BaseMoviePlan|TrainingMoviePlan,bytes:Uint8Array){
   this.plan=structuredClone(plan);this.archive=new MovieArchive(bytes);
   if(this.archive.count!==plan.archiveCount)throw new Error('Original movie frame count mismatch');
 }
 get status(){return {actions:this.action,totalActions:this.plan.actions.length,shown:this.shown,total:this.plan.frameCount,
   frame:this.archive.index,complete:this.ended};}
 get completedPlan(){if(!this.ended)throw new Error('Finish the original movie before TS');return structuredClone(this.plan);}
 reset(){this.archive.reset();this.action=0;this.within=0;this.shown=0;this.ended=false;}
 advance():MoviePlaybackEvent{
   if(this.ended)throw new Error('Movie preview already stopped at the original transition boundary');
   const a=this.plan.actions[this.action];
   if(!a)throw new Error('Missing movie presentation action');
   if(a.kind==='frames'){
     const frame=this.archive.next(a.start+this.within);
     this.within++;this.shown++;
     if(this.within===a.count){this.action++;this.within=0;}
     return {kind:'frame',offset:a.offset,cadence:a.cadence,frame};
   }
   if(a.kind==='boundary'){
     if(this.shown!==this.plan.frameCount||this.archive.index!==this.plan.archiveCount-1)throw new Error('Movie prefix incomplete');
     this.ended=true;
   }
   this.action++;return structuredClone(a);
 }
}
