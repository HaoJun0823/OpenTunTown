import {inspectScript,type ChapterScripts,type DialogueInstruction} from './ChapterScripts.js';
import {ScriptVM,cloneScriptState,type ScriptState,type ScriptTrace} from './ScriptVM.js';
import type {SceneCatalog} from '../scene/SceneCatalog.js';
export type MovieAction=
 | {kind:'display';offset:number;operation:'clear'|'save-palette'|'restore-palette'|'prepare'|'black'}
 | {kind:'mode';offset:number;opcode:number;value?:number}
 | {kind:'frames';offset:number;movie:3|4;start:number;count:number;cadence:number}
 | {kind:'dialogue';offset:number;instruction:DialogueInstruction;text:string}
 | {kind:'hold';offset:number;ticks:number}
 | {kind:'sound';offset:number;bank:number;id:number;channel:number;parameter:number}
 | {kind:'sample';offset:number;id:number;parameter:number}
 | {kind:'stop-sound';offset:number;channel:number}
 | {kind:'music';offset:number;words:number[]}
 | {kind:'boundary';offset:number;entryId:511;suffix:0x5354}
 | {kind:'boundary';offset:number;entryId:481;suffix:0};
export interface BaseMoviePlan{
 reference:197;chapter:1;movie:3;actions:MovieAction[];prefixTrace:ScriptTrace[];
 frameCount:number;archiveCount:475;omittedFrames:number[];dialogueCount:number;
 draftFlags:number[];nextEntry:511;nextOffset:number;
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Reuses the original VM for flag-dependent control flow and draft
 * clearing of 525. The remaining known prefix is a read-only
 * audiovisual projection. No new quest state or DOS runtime bits are
 * fabricated. Stop before original special transition 27 TS. */
export function buildBaseMoviePlan(chapters:ReadonlyMap<number,ChapterScripts>,state:ScriptState,catalog:SceneCatalog):BaseMoviePlan{
 const ch=chapters.get(1);
 if(!ch||ch.entryOffset(197)!==0x38cf||!state.flags.includes(525)||state.flags.includes(504)||
   state.battle?.source!=='continuous-campaign-v30'||!same(state.battle.completed,['202/1']))
   throw new Error('Original first-victory region197 context required');
 const vm=new ScriptVM(chapters,{chapter:1,kind:'index',value:197},cloneScriptState(state),{sceneChapter:1,previewOnly:true});
 const stopped=vm.run(),prefixTrace=vm.trace;
 if(stopped.kind!=='stopped'||!stopped.reason.includes('0x26')||
   !same(prefixTrace.map(t=>[t.chapter,t.offset,t.opcode]),[[1,0x38cf,0x0c],[1,0x38d7,0x0b],[1,0x38dd,0x26]])||
   !same(vm.snapshot,{...cloneScriptState(state),flags:state.flags.filter(n=>n!==525)}))
   throw new Error('Unexpected original region197 branch');
 const actions:MovieAction[]=[],frames:number[]=[];
 let p=0x38dd,cadence=0,finished=false;
 const fail=():never=>{throw new Error('Unverified region197 audiovisual instruction at '+p.toString(16));};
 const exact=(actual:unknown,expected:unknown)=>{if(!same(actual,expected))fail();};
 for(let i=0;i<160;i++){
   const x=inspectScript(ch,p,1)[0],offset=p;
   if(x.kind==='dialogue'){
     if(x.value.opcode!==0x4f||!frames.length||x.value.dialogue.tokens.some(t=>t.kind==='unknown'||t.kind==='variable'||t.kind==='choice'))fail();
     actions.push({kind:'dialogue',offset,instruction:structuredClone(x.value),text:x.value.dialogue.text});
   }else if(x.kind==='command'){
     const op=x.opcode,v=x.operands;
     switch(op){
       case 0x26:
         if(offset!==0x38dd&&offset!==0x3c59)fail();
         actions.push({kind:'display',offset,operation:'clear'});break;
       case 0x58:exact(offset,0x38e1);actions.push({kind:'display',offset,operation:'save-palette'});break;
       case 0x59:exact(offset,0x3c5b);actions.push({kind:'display',offset,operation:'restore-palette'});break;
       case 0x4e:exact(offset,0x38e3);actions.push({kind:'display',offset,operation:'prepare'});break;
       case 0x02:exact(v,[0,768,70]);exact(offset,0x3c5d);actions.push({kind:'display',offset,operation:'black'});break;
       case 0x3d:exact(offset,0x38df);actions.push({kind:'mode',offset,opcode:op});break;
       case 0x3c:actions.push({kind:'mode',offset,opcode:op});break;
       case 0x42:exact(v,[60]);actions.push({kind:'mode',offset,opcode:op,value:v[0]});break;
       case 0x07:
         if(![65,75,87].includes(v[0]))fail();cadence=v[0];actions.push({kind:'mode',offset,opcode:op,value:cadence});break;
       case 0x57:{
         const [movie,start,count]=v;
         if(v.length!==3||movie!==3||!cadence||count<1||start+count>475||start<=(frames.at(-1)??-1))fail();
         for(let f=start;f<start+count;f++)frames.push(f);
         actions.push({kind:'frames',offset,movie:3,start,count,cadence});break;
       }
       case 0x14:
         if(v[0]!==400&&v[0]!==500)fail();
         actions.push({kind:'hold',offset,ticks:v[0]});break;
       case 0x2d:{
         const [bank,id,channel,parameter]=v;
         if(![[0,108,0,4],[1,106,1,1],[4,113,4,1],[2,107,2,1]].some(a=>same(v,a)))fail();
         actions.push({kind:'sound',offset,bank,id,channel,parameter});break;
       }
       case 0x2e:exact(v,[0]);actions.push({kind:'stop-sound',offset,channel:0});break;
       case 0x2a:
         if(![[9,0,0,0,0,1,0,0,0,0],[11,0,0,0,0,1,0,0,0,0]].some(a=>same(v,a)))fail();
         actions.push({kind:'music',offset,words:v.slice()});break;
       case 0x27:
         exact(offset,0x3c65);exact(v,[1022,0x5354]);
         if(catalog.entry(511).id!==511)fail();
         actions.push({kind:'boundary',offset,entryId:511,suffix:0x5354});finished=true;break;
       default:fail();
     }
   }else throw new Error('Unexpected control flow in original movie prefix');
   p=x.nextOffset;
   if(finished)break;
 }
 const omittedFrames=Array.from({length:475},(_,i)=>i).filter(i=>!frames.includes(i));
 const dialogueCount=actions.filter(a=>a.kind==='dialogue').length;
 if(!finished||p!==0x3c6b||frames[0]!==0||frames.at(-1)!==474||!same(omittedFrames,[104,105,465,466])||
   dialogueCount!==15||actions.filter(a=>a.kind==='sound').length!==4)
   throw new Error('Original V0003 movie prefix signature mismatch');
 return {reference:197,chapter:1,movie:3,actions,prefixTrace,frameCount:frames.length,archiveCount:475,
   omittedFrames,dialogueCount,draftFlags:vm.snapshot.flags,nextEntry:511,nextOffset:p};
}
