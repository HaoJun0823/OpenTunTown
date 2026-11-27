import {inspectScript,type ChapterScripts} from '../../../core/script/ChapterScripts.js';
import {ScriptVM,type ScriptState} from '../../../core/script/ScriptVM.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
import type {RecoveryWalkResources} from './DefeatRecoveryWalk.js';
const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** The actual 247 branch on flag507. All nine remote/live patches
 * and music words are executed by the normal VM, not fabricated. */
export function beginDefeatRetry(chapters:ReadonlyMap<number,ChapterScripts>,state:ScriptState,snapshot:SceneScriptSnapshot,res:RecoveryWalkResources){
 const c=chapters.get(2),p=snapshot.previewPlayerTile;
 if(!c||!p||p.x!==57||p.y<24||p.y>28||!state.flags.includes(507)||
   snapshot.recruitedFollower?.entityId!==435||snapshot.cinematicPaths?.length)
   throw new Error('Reach actual region18 with the recovered party');
 const first=c.entryOffset(247);
 const expected=[
   [0x477d,12,[0,0x8991]],[0x4783,12,[507,0x4bf1]],
   ...[6000,6001,6002,6003].map((id,i)=>[0x4bf1+10*i,21,[402,32776,id,22]]),
   ...[6000,6001,6002,6004,6007].map((id,i)=>[0x4c19+10*i,21,[400,32776,id,22]]),
   [0x4c4b,42,[43,0,0,0,0,4095,0,0,0,0]],[0x4c61,31,[2,0x4f91]]
 ] as [number,number,number[]][];
 if(first!==0x477d)throw new Error('Original 247 directory mismatch');
 for(const [offset,opcode,operands] of expected){
   const i=inspectScript(c,offset,1)[0];
   if(i.kind!=='command'||i.opcode!==opcode||!eq(i.operands,operands))throw new Error('Original 507 branch signature mismatch');
 }
 const g=res.grid;
 const cursors=(snapshot.explicitFrames??[]).filter(f=>f.target!=='player').map(f=>({...f,delayWord:f.target===0?snapshot.recruitedFollower!.delayWord:
   snapshot.animationDelays?.find(d=>d.target===f.target)?.word??snapshot.world.entry(202).entities.records[f.target as number].field11}));
 const vm=new ScriptVM(chapters,{chapter:2,kind:'index',value:247},state,{sceneChapter:2,previewOnly:true,scene:{
   world:snapshot.world,entryId:202,previewPlayerId:1,previewPlayerTile:p,playerAnimation:23,playerDirection:snapshot.playerDirection,
   playerFrame:snapshot.explicitFrames?.find(f=>f.target==='player')?.cursor.frame,plot247:snapshot.recruitedFollower,plot247Retry:true,
   animations:res.animations,validateFrame:res.validateFrame,cinematic:{camera:snapshot.cinematicCamera!,bounds:{x:g.width-40,y:g.height-25},
     initialCursors:cursors,movement:{grid:g,leadOffset:g.dataOffset+4*(p.y*g.width+p.x)}}}});
 const event=vm.run(),trace=vm.trace;
 if(event.kind!=='battle'||event.sceneId!==202||event.encounterId!==2||event.special||event.returnScript!==0x4f91||
   !eq(trace.map(t=>[t.offset,t.opcode]),expected.map(([offset,opcode])=>[offset,opcode])))
   throw new Error('Original 507 branch did not reach exact retry battle request: '+(event.kind==='stopped'?event.reason:event.kind));
 return vm;
}
