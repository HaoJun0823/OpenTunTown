import fs from 'node:fs';
import path from 'node:path';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/scan-vm.mjs <TunTown directory>');
const chapters=new Map();
for(const name of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).sort()){
  chapters.set(parseInt(name[4],36),new ChapterScripts(new Uint8Array(fs.readFileSync(path.join(root,name)))));
}
const report={policy:'1000 money, empty flags/variables/items, selected chapter as scene chapter, first option, 512 instructions, 128 UI events',entries:0,ended:0,stopped:0,battleRequests:0,eventLimit:0,constructorErrors:0,withDialogue:0,withChoice:0,stopOpcodes:{},chapters:[]};
for(const [id,c] of chapters){
  const starts=new Set(Array.from({length:1700},(_,i)=>c.entryOffset(i)));
  const summary={chapter:id,entries:starts.size,ended:0,stopped:0,battleRequests:0,eventLimit:0,constructorErrors:0};
  for(const offset of starts){
    report.entries++;
    try{
      const vm=new ScriptVM(chapters,{chapter:id,kind:'offset',value:offset},createScriptState(1000),{sceneChapter:id,instructionLimit:512});
      let event=vm.run(),dialogue=false,choice=false,finished=false;
      for(let step=0;step<128;step++){
        if(event.kind==='dialogue'){dialogue=true;event=vm.advance();}
        else if(event.kind==='wait'){event=vm.advance();}
        else if(event.kind==='choice'){choice=true;event=vm.choose(0);}
        else if(event.kind==='end'){summary.ended++;report.ended++;finished=true;break;}
      else if(event.kind==='battle'){summary.battleRequests++;report.battleRequests++;finished=true;break;}
        else{
          summary.stopped++;report.stopped++;finished=true;
          const last=vm.trace.at(-1);
          const key=last?'0x'+last.opcode.toString(16).padStart(2,'0'):'before-trace';
          report.stopOpcodes[key]=(report.stopOpcodes[key]??0)+1;break;
        }
      }
      if(!finished){summary.eventLimit++;report.eventLimit++;}
      if(dialogue)report.withDialogue++;if(choice)report.withChoice++;
    }catch{summary.constructorErrors++;report.constructorErrors++;}
  }
  report.chapters.push(summary);
}
console.log(JSON.stringify(report,null,2));
