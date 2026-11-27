import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {SceneCatalog} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {ChapterScripts,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/verify-scene-vm.mjs <TunTown>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const cat=new SceneCatalog(read('MAPA.EXE')),world=new SceneWorld(cat);
const chapters=new Map();
for(const name of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)))
  chapters.set(parseInt(name[4],36),new ChapterScripts(read(name)));
function start(scene,entity,sourceWorld=world,state=createScriptState(1000)){
  const e=sourceWorld.entry(scene),ref=e.entities.records[entity].field14&0x7fff;
  const a=resolveScriptId(ref,e.headerByte14);
  const seed={...state,audio:{current:[...e.musicIds,...e.musicParameters]}};
  return new ScriptVM(chapters,a,seed,{sceneChapter:e.headerByte14,scene:{world:sourceWorld,entryId:scene,currentEntity:entity,previewPlayerId:1,playerDirection:2}});
}
const machine=start(309,8);
let event=machine.run();assert.equal(event.kind,'dialogue');
const draft=machine.sceneSnapshot;
assert.equal(draft.world.entry(309).entities.records[8].field16,1278);
assert.equal(draft.playerAnimation,1044);
assert.deepEqual(machine.snapshot.flags,[892,948]);
assert.deepEqual(world.changedHeaders,[]);
let dialogues=1;
while(event.kind==='dialogue'){event=machine.advance();if(event.kind==='dialogue')dialogues++;}
assert.equal(event.kind,'end');assert.equal(dialogues,3);
assert.equal(machine.sceneSnapshot.world.entry(309).entities.records[8].field16,1348);
assert.equal(machine.sceneSnapshot.playerAnimation,1);
const second=start(484,14,machine.sceneSnapshot.world,event.state);
assert.equal(second.run().kind,'end');
const persisted=second.sceneSnapshot.world;
assert.equal(persisted.entry(484).entities.records[14].field08,3);
assert.equal(persisted.entry(487).entities.records[14].field08,3);
assert.equal(world.entry(484).entities.records[14].field08,16);
assert.deepEqual(second.snapshot.flags,[892,948]);
console.log(JSON.stringify({
  realDialogue:{scene:309,entity:8,script:473,chapter:4,index:73,dialogues,flags:[892,948],
    draftNPCAnimation:1278,restoredNPCAnimation:1348,trace:machine.trace},
  sharedHeader:{entry:484,alias:487,entity:14,field:'field08',original:16,updated:3,trace:second.trace},
  sourceWorldUnchanged:true},null,2));
