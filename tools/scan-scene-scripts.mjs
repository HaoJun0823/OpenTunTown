import fs from 'node:fs';
import path from 'node:path';
import {SceneCatalog,offsetToTile,entityPlacement} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {loadSceneMap} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {SpriteArchive} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
import {ChapterScripts,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/scan-scene-scripts.mjs <TunTown>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const catalog=new SceneCatalog(read('MAPA.EXE')),world=new SceneWorld(catalog);
const animations=new AnimationCatalog(read('MAPZ.EXE')),maps=new LskArchive(read('MAP/SMMAP.LSK')),wsk=new LskArchive(read('WSK/WSK.LSK'));
const chapters=new Map();
for(const name of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)).sort())
  chapters.set(parseInt(name[4],36),new ChapterScripts(read(name)));
const seenHeaders=new Set(),cached=new Map(),frameSets=new Map();
const report={policy:'One representative per MAPA header; original initial NPC record reference; 1000 money, empty flags and inventory, scene audio seed, preview player ID 1; first menu option; skip unsupported graphics; acknowledge waits manually.',
  headers:0,entities:0,animation:{attempted:0,valid:0,unsupported:0},script:{references:0,empty:0,ended:0,stopped:0,errors:0,dialogue:0,endedWithDialogue:0,endedWithSceneMutation:0,battleRequests:0},examples:[],battles:[],stops:{}};
function checkFrame(sprite,index){
  let archive=frameSets.get(sprite);
  if(!archive){archive=new SpriteArchive(wsk.decode(sprite));frameSets.set(sprite,archive);}
  if(index>=archive.count)throw new Error('Frame index outside WSK group');
  // Decode, not just inspect dimensions.
  archive.frame(index);
}
for(const id of catalog.ids){
  const e=catalog.entry(id);if(seenHeaders.has(e.headerOffset))continue;
  seenHeaders.add(e.headerOffset);report.headers++;
  const seed=createScriptState(1000);seed.audio={current:[...e.musicIds,...e.musicParameters]};
  for(let i=5;i<e.entities.records.length;i++){
    const r=e.entities.records[i];if(!r.field00)continue;
    report.entities++;
    if(r.field16&&[0,2,4,6].includes(r.field10)){
      report.animation.attempted++;
      const key=[r.field16,r.field10,r.field00].join('/');
      if(!cached.has(key)){
        try{
          const seq=animations.sequence(r.field16&0x7fff,r.field10,r.field00);
          if(!seq.frames.length)throw new Error('Empty sequence');
          seq.frames.forEach(f=>checkFrame(f.spriteId,f.frameIndex));
          cached.set(key,true);
        }catch{cached.set(key,false);}
      }
      if(cached.get(key))report.animation.valid++;else report.animation.unsupported++;
    }
    const script=r.field14&0x7fff;
    if(!script||[3,8,13,14].includes(r.field08))continue;
    report.script.references++;
    try{
      // No original active chapter for direct offsets, do not guess.
      if(script>=0x898){report.script.stopped++;report.stops['Direct address needs original active chapter']=(report.stops['Direct address needs original active chapter']??0)+1;continue;}
      const a=resolveScriptId(script,e.headerByte14),ch=chapters.get(a.chapter);
      if(!ch)throw new Error('Missing referenced chapter');
      const off=a.kind==='index'?ch.entryOffset(a.value):a.value;
      if(ch.word(off)===0x4040){report.script.empty++;continue;}
      const vm=new ScriptVM(chapters,a,seed,{sceneChapter:e.headerByte14,instructionLimit:512,
        scene:{world,entryId:id,currentEntity:i,previewPlayerId:1,playerDirection:2,animations,validateFrame:f=>checkFrame(f.spriteId,f.frameIndex)}});
      let event=vm.run(),dialogues=0,done=false;
      for(let step=0;step<128;step++){
        if(event.kind==='dialogue'){dialogues++;event=vm.advance();}
        else if(event.kind==='choice')event=vm.choose(0);
        else if(event.kind==='wait')event=vm.advance();
        else if(event.kind==='battle'){
          report.script.battleRequests++;done=true;
          report.battles.push({scene:id,name:e.name,entity:i,script,chapter:a.chapter,dialogues,request:event,trace:vm.trace});
          break;
        }else if(event.kind==='end'){
          report.script.ended++;done=true;
          if(dialogues)report.script.endedWithDialogue++;
          const snap=vm.sceneSnapshot;
          if(snap.world.changedHeaders.length||snap.playerAnimation!==undefined||snap.playerDirection!==2)report.script.endedWithSceneMutation++;
          if((dialogues||snap.world.changedHeaders.length)&&report.examples.length<80){
            report.examples.push({scene:id,name:e.name,entity:i,script,chapter:a.chapter,dialogues,
              changedHeaders:snap.world.changedHeaders,playerAnimation:snap.playerAnimation??null,
              trace:vm.trace.map(x=>({opcode:x.opcode,detail:x.detail}))});
          }
          break;
        }else{
          report.script.stopped++;done=true;
          const key=event.reason;report.stops[key]=(report.stops[key]??0)+1;break;
        }
      }
      if(!done){report.script.stopped++;report.stops.eventLimit=(report.stops.eventLimit??0)+1;}
      if(dialogues)report.script.dialogue++;
    }catch(err){report.script.errors++;const key=String(err);report.stops[key]=(report.stops[key]??0)+1;}
  }
}
console.log(JSON.stringify(report,null,2));
