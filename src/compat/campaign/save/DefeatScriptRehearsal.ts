import {inspectScript,type ChapterScripts} from '../../../core/script/ChapterScripts.js';
import {ScriptVM,type ScriptState} from '../../../core/script/ScriptVM.js';
/** Only the verified 4FB1..4FCD suffix, after a hypothetical restore.
 * This does NOT execute 25 or authorize a commit. The caller supplies
 * an isolated script state; all results remain a separate rehearsal. */
export function rehearseDefeatSuffix(chapters:ReadonlyMap<number,ChapterScripts>,draft:ScriptState){
 const c=chapters.get(2);
 if(!c||!draft.flags.includes(504)||[506,507,525,315].some(f=>draft.flags.includes(f))||
    draft.recordIds.join(',')!=='63'||draft.battle?.completed.join(',')!=='202/1')
   throw new Error('Unexpected original defeat suffix state');
 const rows=inspectScript(c,0x4fb1,3),audio=[4,0,0,0,0,4095,0,0,0,0];
 if(rows.length!==3||rows[0].kind!=='command'||rows[0].opcode!==0x2a||rows[0].offset!==0x4fb1||
    rows[0].operands.join(',')!==audio.join(',')||
    rows[1].kind!=='command'||rows[1].opcode!==0x0b||rows[1].offset!==0x4fc7||rows[1].operands.join(',')!=='507,1'||
    rows[2].kind!=='end'||rows[2].offset!==0x4fcd)throw new Error('Original defeat suffix bytecode mismatch');
 const vm=new ScriptVM(chapters,{chapter:2,kind:'offset',value:0x4fb1},draft,{sceneChapter:2,previewOnly:true,instructionLimit:3});
 const event=vm.run();
 if(event.kind!=='end'||!event.previewOnly||!event.state.flags.includes(507)||
    event.state.flags.includes(506)||event.state.audio?.current.join(',')!==audio.join(','))
   throw new Error('Original defeat suffix rehearsal did not complete');
 return {state:event.state,trace:vm.trace,complete:false as const,previewOnly:true as const};
}
