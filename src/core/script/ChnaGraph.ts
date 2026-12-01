import {ChapterScripts,inspectScript,resolveScriptId, type ScriptInstruction} from './ChapterScripts.js';
import {CHNA_CONDITIONAL_TARGETS} from './ChnaOpcodes.js';
export interface ChnaCursor{chapter:number;sceneChapter:number;offset:number}
export interface ChnaNode extends ChnaCursor{opcode:number;nextOffset:number;successors:ChnaCursor[]}
export interface ChnaIssue extends ChnaCursor{opcode?:number;reason:string}
export interface ChnaGraph{nodes:ChnaNode[];issues:ChnaIssue[];complete:boolean}
const key=(c:ChnaCursor)=>`${c.chapter}/${c.sceneChapter}/${c.offset}`;
/** Static over-approximation of both branch outcomes. A battle return
 * is not simulated and no world state is mutated. Context-sensitive
 * scene transitions are resolved only by an explicit original map lookup.
 * Directory audit seeds sceneChapter=chapter; actual scene references can
 * use their original local chapter instead. */
export function scanChna(chapters:ReadonlyMap<number,ChapterScripts>,start:ChnaCursor,
    sceneChapterForRaw?:(raw:number)=>number,budget=8192):ChnaGraph{
  if(!Number.isSafeInteger(budget)||budget<1||budget>65536)throw new Error('Invalid CHNA graph budget');
  const queue=[start],seen=new Set<string>(),nodes:ChnaNode[]=[],issues:ChnaIssue[]=[];
  for(let at=0;at<queue.length;at++){
    const c=queue[at],k=key(c);if(seen.has(k))continue;
    if(seen.size>=budget){issues.push({...c,reason:'graph budget exhausted'});break;}
    seen.add(k);let opcode:number|undefined;
    try{
      const ch=chapters.get(c.chapter);if(!ch)throw new Error('Missing active chapter');
      opcode=ch.word(c.offset);
      const i=inspectScript(ch,c.offset,1)[0];
      if(!i||i.kind==='unsupported')throw new Error(i?.reason??'No instruction decoded');
      const successors:ChnaCursor[]=[];
      const fall=(sceneChapter=c.sceneChapter)=>successors.push({...c,sceneChapter,offset:i.nextOffset});
      const jump=(ref:number,sceneChapter=c.sceneChapter)=>{
        try{
          const a=resolveScriptId(ref,sceneChapter,c.chapter),target=chapters.get(a.chapter);
          if(!target)throw new Error('Missing referenced chapter '+a.chapter);
          const offset=a.kind==='index'?target.entryOffset(a.value):a.value;
          target.word(offset);
          successors.push({chapter:a.chapter,sceneChapter,offset});
        }catch(error){issues.push({...c,opcode,reason:'reference '+ref+': '+String(error)});}
      };
      if(i.kind==='jump')jump(i.target);
      else if(i.kind==='choice')i.targets.forEach(ref=>jump(ref));
      else if(i.kind==='random')i.targets.forEach(ref=>jump(ref));
      else if(i.kind==='end'){}
      else if(i.kind==='dialogue')fall();
      else if(i.opcode===0x6e){} // original nonreturning stack reset
      else if(i.opcode===0x1f||i.opcode===0x70){
        fall();jump(i.operands.at(-1)!); // victory continuation / loss reference
        // 30285: 901B=0/1 cannot reach the DEC-to-1 trigger.
        // A larger countdown may call 901F during combat. This
        // edge is an over-approximation, not a simulated result.
        if(i.opcode===0x70&&i.operands[0]>=2)jump(i.operands[1]);
      }else if(i.opcode===0x27){
        if(!sceneChapterForRaw)throw new Error('Scene transition needs original map chapter lookup');
        const scene=sceneChapterForRaw(i.operands[0]);
        if(i.operands[1]===0x474f)jump(i.operands[2],scene);
        else fall(scene);
      }else{
        fall();for(const pos of CHNA_CONDITIONAL_TARGETS[i.opcode]??[])jump(i.operands[pos]);
      }
      nodes.push({...c,opcode,nextOffset:i.nextOffset,successors});
      queue.push(...successors);
    }catch(error){issues.push({...c,...(opcode===undefined?{}:{opcode}),reason:String(error)});}
  }
  return {nodes,issues,complete:issues.length===0};
}
