import type {CampaignResources} from './ContinuousCampaign.js';
import {cloneScriptState,ScriptVM,type ScriptState} from '../../../core/script/ScriptVM.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {inspectScript} from '../../../core/script/ChapterScripts.js';
import {resetElapsedTaskClock} from '../../../core/time/ElapsedTaskClock.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function pigHuntApproach(s:SceneScriptSnapshot,state:ScriptState,res:CampaignResources){
 if(![202,223].includes(s.entryId)||!state.flags.includes(506)||[17,23,511,514,516,517,877].some(f=>state.flags.includes(f)))return false;
 const e=s.world.entry(202),r=e.entities.records[24],p=s.previewPlayerTile!,q=offsetToTile(res.grid,e.entities.prefixValues[24]);
 return e.headerOffset===58358&&r.field00===427&&r.field08===0&&r.field14===236&&
   Math.abs(p.x-q.x)+Math.abs(p.y-q.y)<=5&&p.x!==q.x;
}
/** Original 236 choice, not a simulated success at catching pigs.
 * Only the explicit decision is Web input. Time reset is exact; time
 * advancement / moving pig collisions remain separate future migration. */
export function runPigHuntStart(s:SceneScriptSnapshot,state:ScriptState,choice:0|1,res:CampaignResources){
 if(!pigHuntApproach(s,state,res)||![0,1].includes(choice)||state.recordIds.includes(65))throw new Error('Reach original Xiao Qin task actor');
 const ch=res.chapters.get(2);
 if(!ch||ch.entryOffset(236)!==0x1fe5||ch.entryOffset(237)!==0x2533)throw new Error('Original hunt entry mismatch');
 const sig=[[0x1ffd,0x55,[427,1]],[0x2003,0x55,[1,427]],[0x2219,0x2f,[]],[0x221b,0x0a,[237]],
   [0x2235,0x15,[400,9999,16,40]],[0x223f,0x15,[424,9999,16,40]]] as const;
 for(const [off,opcode,args] of sig){
   const i=inspectScript(ch,off,1)[0];if(i.kind!=='command'||i.opcode!==opcode||!same(i.operands,args))throw new Error('Original hunt signature mismatch');
 }
 const g=res.grid,p=s.previewPlayerTile!,vm=new ScriptVM(res.chapters,{chapter:2,kind:'index',value:236},state,{
   sceneChapter:2,previewOnly:true,elapsedTaskClock:{hours:0,minutes:0,subtick:0},scene:{
     world:s.world,entryId:s.entryId,currentEntity:24,previewPlayerId:1,previewPlayerTile:p,playerAnimation:23,
     playerDirection:s.playerDirection,playerFrame:s.explicitFrames?.find(f=>f.target==='player')?.cursor.frame,
     animations:res.animations,validateFrame:res.validateFrame,huntDialogue:true,
     cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[],
       movement:{grid:g,leadOffset:g.dataOffset+4*(p.y*g.width+p.x)}}
   }});
 let ev=vm.run(),chosen=false;const dialogues:string[]=[];
 for(let n=0;n<100&&ev.kind!=='end';n++){
   if(ev.kind==='dialogue'){dialogues.push(ev.text);ev=vm.advance();}
   else if(ev.kind==='wait')ev=vm.advance();
   else if(ev.kind==='choice'&&!chosen){
     if(!same(ev.options.map(o=>o.target),[0x211f,0x2249]))throw new Error('Original hunt menu mismatch');
     chosen=true;ev=vm.choose(choice);
   }else throw new Error('Original hunt event stopped: '+JSON.stringify(ev));
 }
 if(ev.kind!=='end'||!chosen||vm.trace.at(-1)?.offset!==0x2249)throw new Error('Original hunt did not terminate');
 const expected=cloneScriptState(state);
 if(choice===0){expected.recordIds.push(65);expected.variables[4]=0;
   expected.audio={current:[40,4,0,0,0,1,4095,0,0,0],saved:state.audio!.current.slice()};
 }
 if(!same(ev.state,expected))throw new Error('Unexpected original hunt script state');
 const out=vm.sceneSnapshot!,e=out.world.entry(202),before=s.world.entry(202),road=out.world.entry(222);
 if(choice===0){
   if(e.entities.records[24].field14!==237||road.musicIds[0]!==40||e.musicIds[0]!==40||
     !same(vm.elapsedTaskClock,resetElapsedTaskClock())||!vm.trace.some(t=>t.offset===0x2219&&t.opcode===0x2f))
     throw new Error('Original hunt setup mismatch');
   const pigs=road.entities.records.filter(r=>r.field00===443||r.field00===460);
   if(pigs.length!==7||pigs.some(r=>r.field08!==16||r.field18!==(r.field00===443?33003:33222)||r.field20!==0))
     throw new Error('Original hunt seven-pig binding mismatch');
 }else if(e.entities.records[24].field14!==before.entities.records[24].field14||
   !same(out.world.exportHuntMusic(),s.world.exportHuntMusic()))throw new Error('Declined hunt changed task activation');
 // Stable native party geometry is retained. NPC direction from actual
 // 55 is persisted; the source actor's static animation/position is retained.
 const direction=out.playerDirection??s.playerDirection!,frame=s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame;
 const lead=res.animations.begin(23,direction,frame,true).cursor;res.validateFrame(lead.frame);
 if(lead.frame.tileOffsetX||lead.frame.tileOffsetY)throw new Error('Hunt idle displacement unsupported');
 return {state:ev.state,snapshot:{...s,world:out.world,playerDirection:direction,playerAnimation:23,
   explicitFrames:[...s.explicitFrames!.filter(f=>f.target!=='player'),{target:'player' as const,cursor:lead}],sounds:[],audioCues:[]},
   trace:vm.trace,dialogues,clock:choice===0?vm.elapsedTaskClock:undefined};
}
