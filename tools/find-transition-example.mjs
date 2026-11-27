import fs from 'node:fs';
import path from 'node:path';
import {SceneCatalog,offsetToTile} from '../.lsk-check/src/core/scene/SceneCatalog.js';
import {SceneWorld} from '../.lsk-check/src/core/scene/SceneWorld.js';
import {AnimationCatalog} from '../.lsk-check/src/core/scene/Animation.js';
import {loadSceneMap,markInitialOccupancy,probeFootprint} from '../.lsk-check/src/core/scene/SceneGraphics.js';
import {readSceneTriggers,enteredTriggers} from '../.lsk-check/src/core/scene/SceneTriggers.js';
import {LskArchive} from '../.lsk-check/src/core/resource/LskArchive.js';
import {ChapterScripts,resolveScriptId} from '../.lsk-check/src/core/script/ChapterScripts.js';
import {ScriptVM,createScriptState} from '../.lsk-check/src/core/script/ScriptVM.js';
const root=process.argv[2];if(!root)throw new Error('Usage: node tools/find-region-example.mjs <TunTown>');
const read=n=>new Uint8Array(fs.readFileSync(path.join(root,n)));
const catalog=new SceneCatalog(read('MAPA.EXE')),world=new SceneWorld(catalog),maps=new LskArchive(read('MAP/SMMAP.LSK'));
const animations=new AnimationCatalog(read('MAPZ.EXE')),chapters=new Map();
for(const n of fs.readdirSync(root).filter(n=>/^CHNA[0-9A-Z]\.EXE$/i.test(n)))
  chapters.set(parseInt(n[4],36),new ChapterScripts(read(n)));
const dirs=[{key:'ArrowRight',d:6,dx:1,dy:0},{key:'ArrowLeft',d:4,dx:-1,dy:0},{key:'ArrowUp',d:0,dx:0,dy:-1},{key:'ArrowDown',d:2,dx:0,dy:1}];
const cycles=new Map(dirs.map(d=>[d.d,animations.walkCycle(1,d.d)]));
const examples=[];
for(const id of catalog.ids){
  if(examples.length>=8)break;
  try{
    const e=catalog.entry(id),m=loadSceneMap(maps,e),start=offsetToTile(m.grid,e.spawnOffset),collision=markInitialOccupancy(m.grid,e);
    const regions=readSceneTriggers(catalog,e,m.grid);
    if(!regions.some(r=>r.action.kind==='script'))continue;
    const q=[{...start,keys:[]}],seen=new Set([`${start.x},${start.y}`]);let found=false;
    for(let qi=0;qi<q.length&&!found;qi++){
      const p=q[qi];if(p.keys.length>=10)continue;
      for(const d of dirs){
        const next={x:p.x+d.dx,y:p.y+d.dy,keys:[...p.keys,d.key]},key=`${next.x},${next.y}`;
        if(seen.has(key))continue;
        const c=cycles.get(d.d),f=c[next.keys.length%c.length];
        if(!probeFootprint(collision,next.x+f.tileOffsetX,next.y+f.tileOffsetY,Math.max(1,f.footprintWidth),Math.max(1,f.footprintHeight)).allowed)continue;
        seen.add(key);
        const hits=enteredTriggers(regions,p,next);
        if(hits.length){
          const action=hits[0].action;
          if(action.kind!=='script'||action.scriptId>=0x898)continue;
          const address=resolveScriptId(action.scriptId,e.headerByte14);
          const state=createScriptState(1000);state.audio={current:[...e.musicIds,...e.musicParameters]};
          const vm=new ScriptVM(chapters,address,state,{sceneChapter:e.headerByte14,scene:{world,entryId:id,previewPlayerId:1,playerDirection:d.d},instructionLimit:256});
          let ev=vm.run(),dialogues=0,first='';
          for(let j=0;j<30;j++){
            if(ev.kind==='dialogue'){if(!dialogues)first=ev.text;dialogues++;ev=vm.advance();}
            else if(ev.kind==='wait')ev=vm.advance();
            else break;
          }
          if(ev.kind==='end'&&vm.sceneSnapshot.transitionCount>0){
            examples.push({scene:id,name:e.name,start,position:{x:next.x,y:next.y},keys:next.keys,script:action.scriptId,dialogues,firstText:first,destination:vm.sceneSnapshot.entryId,trace:vm.trace,result:ev.kind,reason:ev.kind==='stopped'?ev.reason:undefined});
            found=true;break;
          }
          continue;
        }
        q.push(next);
      }
    }
  }catch{}
}
console.log(JSON.stringify(examples,null,2));
