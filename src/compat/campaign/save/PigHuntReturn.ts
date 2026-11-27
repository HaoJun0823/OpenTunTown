import type {CampaignResources} from './ContinuousCampaign.js';
import {ScriptVM,cloneScriptState,type ScriptState} from '../../../core/script/ScriptVM.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import {exchangeInventory} from '../../../core/item/InventoryExchange.js';
import {huntElapsed,huntExpired,type PigHuntRun} from './PigHuntRuntime.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function canReportPigHunt(s:SceneScriptSnapshot,state:ScriptState){
 if(![202,223].includes(s.entryId)||!state.recordIds.includes(65)||state.flags.includes(511))return false;
 const e=s.world.entry(202),r=e.entities.records[24],p=s.previewPlayerTile!;
 // Exact Xiao Qin anchor in the original street header.
 return e.headerOffset===58358&&r.field00===427&&r.field08===0&&r.field14===237&&
   Math.abs(p.x-101)+Math.abs(p.y-20)<=5&&p.x!==101;
}
/** Original CHNA2/237. Scope the host to the current actual task and
 * validate the VM's complete state/world mutation before committing.
 * The old V4 flags leave 524 unset, so the gift branch is the actual
 * supported branch (no invented call to A-Ji). */
export function reportPigHunt(s:SceneScriptSnapshot,state:ScriptState,run:PigHuntRun,res:CampaignResources){
 if(!canReportPigHunt(s,state)||state.flags.includes(524)||state.variables[4]!==run.captured.length||
   (state.inventory.find(x=>x.id===90)?.count??0)!==run.captured.length)throw new Error('Reach original Xiao Qin report actor with verified hunt progress');
 const ch=res.chapters.get(2);
 if(!ch||ch.entryOffset(237)!==0x2533)throw new Error('Original hunt report script mismatch');
 const g=res.grid,p=s.previewPlayerTile!,vm=new ScriptVM(res.chapters,{chapter:2,kind:'index',value:237},state,{
   sceneChapter:2,previewOnly:true,elapsedTaskClock:huntElapsed(run),instructionLimit:2048,scene:{
     world:s.world,entryId:s.entryId,currentEntity:24,previewPlayerId:1,previewPlayerTile:p,playerAnimation:23,
     playerDirection:s.playerDirection,playerFrame:s.explicitFrames?.find(f=>f.target==='player')?.cursor.frame,
     animations:res.animations,validateFrame:res.validateFrame,huntDialogue:true,
     cinematic:{camera:s.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},initialCursors:[],
       movement:{grid:g,leadOffset:g.dataOffset+4*(p.y*g.width+p.x)}}
   }});
 const expired=huntExpired(run),success=!expired&&run.captured.length===7;
 let ev=vm.run();const lines:string[]=[];
 for(let i=0;i<180&&ev.kind!=='end';i++){
   if(ev.kind==='dialogue'){lines.push(ev.text);ev=vm.advance();}
   else if(ev.kind==='wait')ev=vm.advance();
   else throw new Error('Original hunt report stopped: '+JSON.stringify(ev));
 }
 if(ev.kind!=='end')throw new Error('Original hunt report did not terminate');
 const expected=cloneScriptState(state);
 const w=s.world.fork(),street=w.editHeader(58358),npc=street.records[24];
 const out=vm.sceneSnapshot!;
 if(success||expired){
   expected.recordIds=expected.recordIds.filter(id=>id!==65);
   if(success){
     expected.inventory=exchangeInventory(expected.inventory,0,92)!;
     expected.flags.push(511,307);expected.flags.sort((a,b)=>a-b);
     npc.field12=423;npc.field20=0;
     const pig=street.records.find(r=>r.field00===443)!;pig.field12=401;pig.field20=0;
     // Original 55 changes direction, then later script leaves it set.
     npc.field10=p.x>=101?6:4;
   }
   npc.field14=236;
   for(let i=0;i<8;i++){const inv=exchangeInventory(expected.inventory,90,0);if(inv)expected.inventory=inv;}
   expected.variables[4]=0;
   // 28A? and common 24C1 tail each set the same music config.
   expected.audio={current:[4,0,0,0,0,4095,0,0,0,0],saved:[4,0,0,0,0,4095,0,0,0,0]};
   w.setHuntMusic(400,4);w.setHuntMusic(424,4);
   if(vm.trace.at(-1)?.offset!==0x2531)throw new Error('Original hunt report common tail mismatch');
 }else if(vm.trace.at(-1)?.offset!==0x25ad)throw new Error('Original incomplete hunt branch mismatch');
 if(!same(ev.state,expected)||!same(out.world.exportEdits(),w.exportEdits())||!same(out.world.exportHuntMusic(),w.exportHuntMusic()))
   throw new Error('Unexpected original hunt report mutation: '+JSON.stringify({actual:ev.state,expected,trace:vm.trace.slice(-8)}));
 const direction=out.playerDirection??s.playerDirection!,lead=res.animations.begin(23,direction,s.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,true).cursor;
 res.validateFrame(lead.frame);
 return {state:ev.state,snapshot:{...s,world:out.world,playerDirection:direction,playerAnimation:23,
   explicitFrames:[...s.explicitFrames!.filter(f=>f.target!=='player'),{target:'player' as const,cursor:lead}],sounds:[],audioCues:[]},
   trace:vm.trace,dialogues:lines,outcome:success?'success' as const:expired?'expired' as const:'incomplete' as const};
}
