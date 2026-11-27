import {inspectScript,type ChapterScripts} from './ChapterScripts.js';
import type {MovieAction} from './BaseMoviePlan.js';
import type {ScriptTrace} from './ScriptVM.js';
export interface TrainingMoviePlan{
 reference:196;chapter:1;movie:4;actions:MovieAction[];prefixTrace:ScriptTrace[];
 frameCount:280;archiveCount:280;omittedFrames:[];dialogueCount:number;
 nextEntry:481;nextOffset:0x2b12;
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Read the actual original V0004 commands in order. All 280 requested
 * frames must be decoded, and no game state is granted by the plan. */
export function buildTrainingMoviePlan(ch:ChapterScripts,prefixTrace:ScriptTrace[],opening:MovieAction[]):TrainingMoviePlan{
 if(ch.entryOffset(196)!==0x25f4||prefixTrace.at(-1)?.offset!==0x26b0||
    opening.length!==2||opening.some(a=>a.kind!=='dialogue'))throw new Error('Original training movie prefix mismatch');
 const actions:MovieAction[]=structuredClone(opening);
 let p=0x26b0,frame=0,cadence=0,dialogs=0,samples=0;
 const fail=():never=>{throw new Error('Unexpected original training movie instruction at '+p.toString(16));};
 const exact=(a:unknown,b:unknown)=>{if(!same(a,b))fail();};
 for(let i=0;i<160&&p<0x2b12;i++){
   const r=inspectScript(ch,p,1)[0],offset=p;
   if(r.kind==='dialogue'){
     if(!frame||r.value.dialogue.tokens.some(t=>['unknown','variable','choice'].includes(t.kind)))fail();
     actions.push({kind:'dialogue',offset,instruction:structuredClone(r.value),text:r.value.dialogue.text});dialogs++;
   }else if(r.kind==='command'){
     const v=r.operands,op=r.opcode;
     if(op===0x57){
       const [movie,start,count]=v;if(movie!==4||start!==frame||count<1||frame+count>280||cadence!==60||v.length!==3)fail();
       actions.push({kind:'frames',offset,movie:4,start,count,cadence});frame+=count;
     }else if(op===0x49){
       if(v.length!==2||![35,36,37,38,39,40,114].includes(v[0])||v[1]!==1)fail();
       actions.push({kind:'sample',offset,id:v[0],parameter:v[1]});samples++;
     }else if(op===0x07){exact(offset,0x26b8);exact(v,[60]);cadence=60;actions.push({kind:'mode',offset,opcode:op,value:60});}
     else if(op===0x14){exact(offset,0x28fe);exact(v,[200]);actions.push({kind:'hold',offset,ticks:200});}
     else if(op===0x26){if(![0x26b0,0x2b0c].includes(offset))fail();actions.push({kind:'display',offset,operation:'clear'});}
     else if(op===0x58){exact(offset,0x26b4);actions.push({kind:'display',offset,operation:'save-palette'});}
     else if(op===0x4e){exact(offset,0x26b6);actions.push({kind:'display',offset,operation:'prepare'});}
     else if(op===0x4d){exact(offset,0x2b0e);actions.push({kind:'display',offset,operation:'clear'});}
     else if([0x3d,0x3e,0x3c,0x42].includes(op)){
       exact(offset,({0x3d:0x26b2,0x3e:0x2b10,0x3c:0x28e4,0x42:0x2b08} as Record<number,number>)[op]);exact(v,op===0x42?[0]:[]);
       actions.push({kind:'mode',offset,opcode:op,...(op===0x42?{value:0}:{})});
     }else fail();
   }else throw new Error('Unexpected original training movie control flow');
   p=r.nextOffset;
 }
 if(p!==0x2b12||frame!==280||dialogs!==21||samples!==9)throw new Error('Original training movie coverage mismatch: '+[p,frame,dialogs,samples]);
 actions.push({kind:'boundary',offset:p,entryId:481,suffix:0});
 return {reference:196,chapter:1,movie:4,actions,prefixTrace:structuredClone(prefixTrace),frameCount:280,archiveCount:280,
   omittedFrames:[],dialogueCount:dialogs+opening.length,nextEntry:481,nextOffset:0x2b12};
}
