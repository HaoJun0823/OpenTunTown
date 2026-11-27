import {crc32} from '../../../core/resource/InstallZip.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {ScriptVM,cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {buildTrainingMoviePlan} from '../../../core/script/TrainingMoviePlan.js';
import type {MovieAction} from '../../../core/script/BaseMoviePlan.js';
import {MoviePlayback} from '../../../core/graphics/MoviePlayback.js';
import {trainingApproach} from './LabRoute.js';
import {insertSkillSlot} from '../../../core/battle/RecruitmentSeed.js';
import {transferCampaignParty} from './CampaignExploration.js';
import {RiceBehaviorRehearsal} from '../scene/RiceBehaviorRehearsal.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function trainingArchiveIdentity(bytes:Uint8Array){
 return `${bytes.length}:${crc32(bytes).toString(16).padStart(8,'0')}`;
}
/** Stage real CHNA1/196 through the actor's actual scripted movement.
 * The original 26 clears the screen before V0004. This boundary is
 * deliberately isolated from the actual campaign until movie+suffix. */
export function prepareRiceTraining(s:SceneScriptSnapshot,state:ScriptState,res:CampaignResources){
 const ch=res.chapters.get(1),g=res.loadGrid?.(s.world.entry(476)),p=s.previewPlayerTile;
 if(!trainingApproach(s)||!g||!p||!ch||!res.trainingMovie||!s.recruitedFollower||
    !state.flags.includes(517)||state.battle?.completed.join(',')!=='202/1,202/2,202/2@517'||
    state.recordIds.join(',')!=='68')throw new Error('Reach actual A-Ji and install original V0004.LSK first');
 const vm=new ScriptVM(res.chapters,{chapter:1,kind:'index',value:196},state,{sceneChapter:1,previewOnly:true,instructionLimit:2048,
   scene:{world:s.world,entryId:476,currentEntity:8,previewPlayerId:1,previewPlayerTile:p,playerAnimation:23,playerDirection:s.playerDirection,
   playerFrame:s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,riceTraining:true,animations:res.animations,validateFrame:res.validateFrame,
   cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[],
     movement:{grid:g,leadOffset:g.dataOffset+4*(p.y*g.width+p.x)}}}});
 const opening:MovieAction[]=[];
 let ev=vm.run(),events=0;
 for(;events<256&&(ev.kind==='dialogue'||ev.kind==='wait');events++){
   if(ev.kind==='dialogue'){
     const trace=vm.trace.at(-1)!;
     opening.push({kind:'dialogue',offset:trace.offset,instruction:ev.instruction,text:ev.text});
   }
   ev=vm.advance();
 }
 const out=vm.sceneSnapshot!,next=out.world.entry(476),expected=cloneScriptState(state);
 expected.variables[0]=13;
 expected.audio={current:[14,15,0,0,0,1,1,0,0,0],saved:state.audio!.current.slice()};
 if(ev.kind!=='stopped'||vm.trace.at(-1)?.offset!==0x26b0||!ev.reason.includes('0x26')||
   next.entities.prefixValues[8]!==12484||!same(vm.snapshot,expected)||out.transitionCount)
   throw new Error('Original training approach failed: '+JSON.stringify(ev)+' '+JSON.stringify(vm.trace.slice(-5)));
 const plan=buildTrainingMoviePlan(ch,vm.trace,opening);
 return {plan,snapshot:{...s,world:out.world},state:vm.snapshot,events};
}
export function finishRiceTraining(s:SceneScriptSnapshot,state:ScriptState,skills:readonly number[],res:CampaignResources,played?:MoviePlayback){
 if(skills.includes(8)||skills.length!==10||!same(s.recruitedFollower?.skillSlots,skills))
   throw new Error('Original Rice skill list mismatch or already learned');
 const prepared=prepareRiceTraining(s,state,res);
 if(played&&!same(played.completedPlan,prepared.plan))throw new Error('Completed original training movie does not match the live script');
 // Replay uses actual resource frames, not a trusted imported boolean.
 const movie=new MoviePlayback(prepared.plan,res.trainingMovie!);
 let frames=0,events=0;
 while(!movie.status.complete&&events<512){const ev=movie.advance();events++;if(ev.kind==='frame')frames++;}
 if(!movie.status.complete||frames!==280)throw new Error('Original training movie is incomplete');
 const vm=new ScriptVM(res.chapters,{chapter:1,kind:'offset',value:0x2b12},prepared.state,{
   sceneChapter:1,previewOnly:true,trainingSkills:skills,scene:{world:prepared.snapshot.world,entryId:476,currentEntity:8,previewPlayerId:1,
      validateTransition:e=>{if(e.id!==481||e.headerOffset!==265310)throw new Error('Unexpected training destination');}}});
 const ev=vm.run(),out=vm.sceneSnapshot,learned=vm.trainingSkillSnapshot,expected=cloneScriptState(prepared.state);
 const dest=prepared.snapshot.world.entry(481);
 expected.audio={current:[...dest.musicIds,...dest.musicParameters],saved:expected.audio!.saved?.slice()};
 const world=prepared.snapshot.world.fork();
 world.editHeader(264792).records[8].field08=3;
 if(ev.kind!=='end'||!out||out.entryId!==481||out.transitionCount!==1||vm.trace.at(-1)?.offset!==0x2b30||
   !same(ev.state,expected)||!same(learned,insertSkillSlot(skills,8))||!same(out.world.exportEdits(),world.exportEdits()))
   throw new Error('Original Rice training suffix failed: '+JSON.stringify(ev)+' '+JSON.stringify(vm.trace.slice(-6)));
 const item=res.items.definition(8);
 if(item.name!=='大米滾蛋'||item.fields[3]!==64||item.fields[4]!==5)throw new Error('Original skill definition mismatch');
 const g=res.loadGrid!(dest),source={...prepared.snapshot,world:out.world};
 let final=transferCampaignParty(source,dest,g,res.animations,res.validateFrame,false,false,false,true);
 const f=res.animations.begin(23,final.playerDirection!,s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,true).cursor;
 res.validateFrame(f.frame);final.explicitFrames!.push({target:'player',cursor:f});
 final.recruitedFollower!.skillSlots=learned!;
 // Use the normal one-cycle follower restoration, as on every ordinary
 // portal. Source HP/MP remain untouched by the movie.
 const loop=new RiceBehaviorRehearsal(final,ev.state,res.program,g,res.animations,res.validateFrame,true,true,true);
 loop.advanceToCycle(1,12000);
 if(loop.status.cycles!==1||loop.status.pc!==0||loop.status.path)throw new Error('Training destination follower did not complete cycle');
 final=loop.sceneSnapshot;
 return {snapshot:final,state:ev.state,skills:learned!,trace:[...prepared.plan.prefixTrace,
   ...prepared.plan.actions.filter(a=>a.offset>=0x26b0&&a.kind!=='boundary').map(a=>({chapter:1,offset:a.offset,
     opcode:res.chapters.get(1)!.word(a.offset),detail:'Original training movie '+a.kind})),...vm.trace],
   dialogues:prepared.plan.actions.flatMap(a=>a.kind==='dialogue'?[a.text]:[]),
   frames,events,ticks:loop.status.tick,plan:prepared.plan};
}
