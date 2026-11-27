import {inspectScript,resolveScriptId,type ChapterScripts} from '../script/ChapterScripts.js';
import type {SceneEntry} from '../scene/SceneCatalog.js';
import type {ItemCatalog} from './ItemCatalog.js';

export interface SimpleDiscoveryProgram{
 header:number;slot:number;rawReference:number;reference:number;chapter:number;
 start:number;itemId:number;name:string;positionOffset:number;waitTicks:number;
 transferOffset:number;hideOffset:number;endOffset:number;failureOffset:number;
}
/** Recognize original data, not invented grants. This deliberately
 * narrow recognizer proves the bytecode shape of a simple type7
 * discovery, NOT that its tile or original input event is reachable.
 * A separate runtime policy must authorize an interaction. */
export function inspectSimpleDiscovery(entry:SceneEntry,slot:number,chapters:ReadonlyMap<number,ChapterScripts>,items:ItemCatalog):SimpleDiscoveryProgram|undefined{
 const r=entry.entities.records[slot];
 if(slot<5||!r||r.field00!==0||r.field08!==7||r.field06!==0||!(r.field14&0x8000)||r.field16!==1256)return;
 const reference=r.field14&0x7fff;
 if(reference>=0x898)return;
 const address=resolveScriptId(reference,entry.headerByte14),ch=chapters.get(address.chapter);
 if(!ch||address.kind!=='index')return;
 const start=ch.entryOffset(address.value),first=inspectScript(ch,start,4);
 if(first.length!==3)return;
 const [line,wait,transfer]=first;
 if(line.kind!=='dialogue'||line.value.opcode!==0||line.value.speaker!=='current-entity'||
   wait.kind!=='command'||wait.opcode!==0x41||wait.operands[0]!==300||
   transfer.kind!=='command'||transfer.opcode!==0x33||transfer.operands[0]!==0||
   transfer.operands[2]<0x898)return;
 const itemId=transfer.operands[1];
 if(itemId===0||itemId===6||itemId>=items.count)return;
 const def=items.definition(itemId);
 if(def.kind!=='definition'||line.value.dialogue.text!=='發現'+def.name)return;
 const tail=inspectScript(ch,transfer.nextOffset,3),failure=inspectScript(ch,transfer.operands[2],3);
 if(tail.length!==2||tail[0].kind!=='command'||tail[0].opcode!==1||tail[0].operands[0]!==3||tail[1].kind!=='end'||
   failure.length!==2||failure[0].kind!=='dialogue'||failure[0].value.dialogue.text!=='物品欄已滿！'||failure[1].kind!=='end')return;
 return {header:entry.headerOffset,slot,rawReference:r.field14,reference,chapter:address.chapter,start,itemId,name:def.name,
   positionOffset:entry.entities.prefixValues[slot],waitTicks:wait.operands[0],transferOffset:transfer.offset,
   hideOffset:tail[0].offset,endOffset:tail[1].offset,failureOffset:transfer.operands[2]};
}
