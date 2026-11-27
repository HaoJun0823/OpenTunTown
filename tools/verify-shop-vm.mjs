import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {ChapterScripts} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
import {JournalCatalog} from '../.lsk-check/src/core/script/JournalCatalog.js';
const root=process.argv[2];
if(!root)throw new Error('Usage: node tools/verify-shop-vm.mjs <original TunTown directory>');
const chapters=new Map();
for(const name of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n))){
  chapters.set(parseInt(name[4],36),new ChapterScripts(new Uint8Array(fs.readFileSync(path.join(root,name)))));
}
const journal=new JournalCatalog(new Uint8Array(fs.readFileSync(path.join(root,'MAPZ.EXE'))));
const results=[];
function run(state,choice){
  const before=structuredClone(state);
  const vm=new ScriptVM(chapters,{chapter:1,kind:'index',value:71},state,{sceneChapter:1});
  let event=vm.run(),messages=[],chosen=false;
  for(let i=0;i<30;i++){
    if(event.kind==='dialogue'){messages.push(event.text);event=vm.advance();}
    else if(event.kind==='choice'){assert(!chosen);chosen=true;assert.equal(event.options.length,6);event=vm.choose(choice);}
    else if(event.kind==='end'){
      assert.deepEqual(state,before);return {state:event.state,messages,trace:vm.trace};
    }else throw new Error(event.reason);
  }
  throw new Error('Script did not finish');
}
// The following expected values are fixtures read from the original script, not engine constants.
const prices=[450,660,230,880,50];
for(let i=0;i<5;i++){
  const successful=run(createScriptState(1000),i);
  assert.equal(successful.state.money,1000-prices[i]);
  assert.deepEqual(successful.state.recordIds,[]);
  assert.deepEqual(successful.state.inventory,[{id:39+i,count:1}]);
  results.push({case:`buy-${i+1}`,initial:1000,final:successful.state.money,recordIds:successful.state.recordIds,inventory:successful.state.inventory,trace:successful.trace});
  const exact=run(createScriptState(prices[i]),i);
  assert.equal(exact.state.money,0);assert.deepEqual(exact.state.recordIds,[]);assert.deepEqual(exact.state.inventory,[{id:39+i,count:1}]);
  results.push({case:`exact-${i+1}`,initial:prices[i],final:0,recordIds:exact.state.recordIds,inventory:exact.state.inventory});
  const denied=run(createScriptState(prices[i]-1),i);
  assert.equal(denied.state.money,prices[i]-1);assert.deepEqual(denied.state.recordIds,[]);assert.deepEqual(denied.state.inventory,[]);
  results.push({case:`insufficient-${i+1}`,initial:prices[i]-1,final:denied.state.money,recordIds:denied.state.recordIds});
}
const cancel=run(createScriptState(1000),5);
assert.equal(cancel.state.money,1000);assert.deepEqual(cancel.state.recordIds,[]);assert.deepEqual(cancel.state.inventory,[]);
results.push({case:'no-purchase',initial:1000,final:1000,recordIds:[]});
const first=run(createScriptState(1000),0);
const repeat=run(first.state,0);
assert.equal(repeat.state.money,100);assert.deepEqual(repeat.state.recordIds,[]);assert.deepEqual(repeat.state.inventory,[{id:39,count:2}]);
results.push({case:'repeat-purchase-increments-stack',initial:550,final:100,recordIds:[],inventory:repeat.state.inventory});
assert.equal(journal.count,250);
assert.deepEqual([39,40,41,42,43].map(id=>journal.text(id)),['','','','','']);
console.log(JSON.stringify({chapterCount:chapters.size,journalEntries:journal.count,blankRecordIds:[39,40,41,42,43],
  verificationCases:17,results},null,2));
