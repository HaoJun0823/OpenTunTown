import type {CampaignResources} from './ContinuousCampaign.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {cloneScriptState,ScriptVM,type ScriptState} from '../../../core/script/ScriptVM.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {scriptFootprintAllowed} from '../../../core/scene/CinematicPath.js';
import {markInitialOccupancy} from '../../../core/scene/SceneGraphics.js';

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Actual first-time CHNA2/248 or /250 at the road region, not a
 * fabricated radio call or arbitrary flag assignment. Each scene draft
 * is committed only at the original terminal instruction. */
export function runRoadPlot(s:SceneScriptSnapshot,state:ScriptState,id:248|250,res:CampaignResources){
 const p=s.previewPlayerTile!,e=s.world.entry(s.entryId),g=res.loadGrid!(e),ch=res.chapters.get(2);
 if(s.entryId!==222||e.headerOffset!==67828||!state.flags.includes(506)||!state.flags.includes(511)||
   state.flags.includes(0)||!state.recordIds.includes(63)||state.recordIds.includes(65)||
   !state.inventory.some(i=>i.id===92&&i.count>0)||p.x!==(id===248?158:67)||
   (id===248?[509,510,524,934].some(f=>state.flags.includes(f)):
    !state.flags.includes(509)||[510,524,516,517].some(f=>state.flags.includes(f)))||
   ch?.entryOffset(id)!==(id===248?0x552c:0x5e12)||
   !s.recruitedFollower||e.entities.records[0].field00!==435||e.entities.records[4].field00!==0)
   throw new Error('Original road plot entry preconditions not satisfied');
 const follower=s.explicitFrames!.find(f=>f.target===0)!;
 const vm=new ScriptVM(res.chapters,{chapter:2,kind:'index',value:id},state,{
   sceneChapter:2,previewOnly:true,instructionLimit:4096,scene:{
     world:s.world,entryId:222,previewPlayerId:1,previewPlayerTile:p,
     playerDirection:s.playerDirection,playerAnimation:s.playerAnimation,
     playerFrame:s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,
     animations:res.animations,validateFrame:res.validateFrame,roadPlot:{reference:id,follower:s.recruitedFollower,...(id===250?{returnTargets:res.program.roadReturnTargets()}:{})},
     cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},
       initialCursors:[{...follower,delayWord:s.recruitedFollower.delayWord}],
       movement:{grid:g,leadOffset:g.dataOffset+4*(p.y*g.width+p.x)}}
   }});
 let ev=vm.run(),events=0;const dialogues:string[]=[];
 for(;events<1600&&ev.kind!=='end';events++){
   if(ev.kind==='dialogue'){dialogues.push(ev.text);ev=vm.advance();}
   else if(ev.kind==='wait')ev=vm.advance();
   else throw new Error('Original road plot stopped: '+JSON.stringify(ev)+' at '+JSON.stringify(vm.trace.slice(-5)));
 }
 if(ev.kind!=='end'||vm.trace.at(-1)?.offset!==(id===248?0x5da4:0x7386))
   throw new Error('Original road plot did not reach expected terminator');
 const out=vm.sceneSnapshot!,next=out.world.entry(222),expected=cloneScriptState(state);
 expected.flags.push(id===248?509:510);if(id===250)expected.flags.push(524);
 expected.flags.sort((a,b)=>a-b);
 if(id===250){expected.recordIds=expected.recordIds.filter(i=>i!==63);expected.recordIds.push(64,68);}
 expected.audio={current:[4,0,0,0,0,4095,0,0,0,0],saved:id===248?[27,37,27,0,0,1,1,1,0,0]:[12,0,0,0,0,1,0,0,0,0]};
 if(!same(ev.state,expected))throw new Error('Unexpected original road plot state: '+JSON.stringify({actual:ev.state,expected}));
 const rice=next.entities.records[0],lead=out.explicitFrames?.find(f=>f.target==='player'),rf=out.explicitFrames?.find(f=>f.target===0);
 if(out.transitionCount||out.temporaryLead||!lead||!rf||out.playerAnimation!==23||rice.field12!==381||
   next.entities.records[4].field00!==0||next.entities.records[4].field08!==3||
   next.entities.records[32].field08!==(id===248?2:3)||
   next.entities.records[34].field08!==0||next.entities.records[36].field08!==0||
   !out.previewPlayerTile||!out.recruitedFollower||!out.cinematicCamera||
   (id===248?next.entities.prefixValues[0]!==29240:
      next.entities.prefixValues[0]!==28020||out.previewPlayerTile.x!==153||out.previewPlayerTile.y!==22)||
   (id===248?next.entities.records[32].field14!==249:
    !out.world.entry(out.world.catalog.entryForHeader(out.world.catalog.headerForSelector(180)).id).entities.records.some(r=>r.field00===10&&r.field14===199)))
   throw new Error('Unexpected original road plot terminal geometry '+JSON.stringify({rice,p:out.previewPlayerTile,lead:lead?.cursor.id,records:[4,32,34,36].map(i=>next.entities.records[i])}));
 // Full scripted pose is retained for subsequent exploration; resume
 // ordinary follower with its verified delay and actual final position.
 const world=out.world.fork(),r=world.editHeader(67828).records[0];
 const riceFrame=res.animations.begin(242,r.field10,rf.cursor.frame).cursor;
 res.validateFrame(riceFrame.frame);
 if(riceFrame.frame.tileOffsetX||riceFrame.frame.tileOffsetY)throw new Error('Unsupported road follower idle displacement');
 // Original 381 is the ordinary follower behavior. Type17 is the stable
 // Web runtime carried slot representation, as used by previous transfers.
 Object.assign(r,{field08:17,field16:242,field02:riceFrame.frame.frameWord,signed04:riceFrame.frame.offsetY,signed05:riceFrame.frame.offsetX,
   field06:riceFrame.frame.footprintWidth*256+riceFrame.frame.footprintHeight});
 const final:SceneScriptSnapshot={...out,world,preludePhase:'campaign',temporaryLead:undefined,cinematicPaths:[],
   recruitedFollower:{...out.recruitedFollower,animation:242,positionOffset:next.entities.prefixValues[0],delayWord:r.field11},
   explicitFrames:[...out.explicitFrames!.filter(f=>f.target!==0&&f.target!==4),{target:0,cursor:riceFrame}],
   captions:[],sounds:[],audioCues:[]};
 return {snapshot:final,state:ev.state,trace:vm.trace,dialogues,events};
}
