import {PdaDevelopmentCatalog} from '../core/item/PdaDevelopment.js';
import {PdaCombinationCatalog} from '../core/item/PdaCombination.js';
import {MovieLab} from './MovieLab.js';
import {MovieArchive} from '../core/graphics/MovieArchive.js';
import {ContinuousCampaign,type CampaignResources} from '../compat/campaign/save/ContinuousCampaign.js';
import {RiceBattleJourney} from '../compat/campaign/scene/RiceBattleJourney.js';
import {RiceReturnJourney} from '../compat/campaign/scene/RiceReturnJourney.js';
import {GhostBehaviorProgram} from '../compat/campaign/scene/GhostFollow445.js';
import {HouseExitJourney} from '../compat/campaign/scene/HouseExitJourney.js';
import {subtractVgaPalette} from '../core/graphics/PaletteEffect.js';
import {RiceWaypointProgram} from '../core/scene/MapWaypointBehavior.js';
import {RicePreludeJourney} from '../compat/campaign/scene/RicePreludeJourney.js';
import {RiceBehaviorProgram} from '../compat/campaign/scene/MapBehavior.js';
import {RiceBehaviorRehearsal} from '../compat/campaign/scene/RiceBehaviorRehearsal.js';
import {riceRecruitmentScenario,riceIntroductionScenario,RICE_RECRUITMENT_ENTRY} from '../compat/campaign/scene/RiceRecruitmentScenario.js';
import {readRecruitmentDefaults,readRiceSkillSlots,projectRecruitmentSeed} from '../core/battle/RecruitmentSeed.js';
import {projectSavedCinematicFollower} from '../core/save/SavedCinematicFollower.js';
import {savedEncounterCursors} from '../core/save/SavedAnimationCursors.js';
import type {CinematicCameraState} from '../core/scene/CinematicCamera.js';
import {projectSavedEncounterActors} from '../core/save/SavedEncounterActors.js';
import {verifyBattleOneScene,battleOneKey} from '../core/battle/BattleOneScope.js';
import {initialBattleProgress,projectProgressSave} from '../core/battle/WebBattleProgress.js';
import {WaveArchive} from '../core/resource/WaveArchive.js';
import {WaveLab} from './WaveLab.js';
import {selectOriginalInstall} from '../core/resource/OriginalInstall.js';
import {readInstallZip} from '../core/resource/InstallZip.js';
import {readRandomStream} from '../core/battle/OriginalRandom.js';
import {BattleCatalog} from '../core/battle/BattleCatalog.js';
import {BattleLab} from './BattleLab.js';
import {ItemCatalog,calculateEquipment} from '../core/item/ItemCatalog.js';
import {readDosPair,type DosSave,type SavedPartySlot} from '../core/save/DosSave.js';
import {fingerprint,makeCheckpoint,restoreCheckpoint} from '../core/save/WebCheckpoint.js';
import {LskArchive} from '../core/resource/LskArchive.js';
import {SpriteArchive,blitIndexedFrame,type IndexedFrame} from '../core/graphics/SpriteArchive.js';
import {expandVgaPalette} from '../core/graphics/MapGraphics.js';
import {SceneCatalog,offsetToTile,entityPlacement,type SceneEntry} from '../core/scene/SceneCatalog.js';
import {AnimationCatalog,sequenceFrame,type AnimationSequence,type AnimationFrame} from '../core/scene/Animation.js';
import {readSceneTriggers,enteredTriggers,containsTile,type TriggerRegion} from '../core/scene/SceneTriggers.js';
import {ChapterScripts,inspectScript,resolveScriptId,chapterFilename} from '../core/script/ChapterScripts.js';
import {SceneWorld,type SceneScriptSnapshot} from '../core/scene/SceneWorld.js';
import {ScriptLab} from './ScriptLab.js';
import {JournalCatalog} from '../core/script/JournalCatalog.js';
import {ChainFont} from '../core/graphics/ChainFont.js';
import {loadSceneMap,composeScene,markInitialOccupancy,probeFootprint,type SceneMap,type Viewport} from '../core/scene/SceneGraphics.js';

const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const canvas=el<HTMLCanvasElement>('screen'),ctx=canvas.getContext('2d')!;
const sceneSelect=el<HTMLSelectElement>('scene'),status=el('status'),log=el('debug');
type Direction=0|2|4|6;
type Actor={spriteId:number;frameIndex:number;flipX:boolean;x:number;y:number;depth:number};
let catalog:SceneCatalog|undefined,animations:AnimationCatalog|undefined,maps:LskArchive|undefined,wsk:LskArchive|undefined;
let scene:SceneEntry|undefined,map:SceneMap|undefined,collision:SceneMap['grid']|undefined;
let originalCatalog:SceneCatalog|undefined,resourceSource='',activeSource='';
let dosPair:{save:DosSave;catalog:SceneCatalog;source:string;battleSource:string;rawSM:Uint8Array}|undefined;
let loadedBattle:BattleCatalog|undefined;
let loadedBehavior:RiceBehaviorProgram|undefined;
let loadedRandomStream:Uint8Array|undefined;
let loadedWaypoints:RiceWaypointProgram|undefined;
let loadedGhost:GhostBehaviorProgram|undefined;
let battleAssetsSource='';
let campaignSource='';
let savedPose:SavedPartySlot|undefined,items:ItemCatalog|undefined;
let scriptOrigin:{entryId:number;player:{x:number;y:number;direction:Direction;step:number;moving:boolean};animation?:number;pose?:SavedPartySlot;world:SceneWorld}|undefined;
let renderedTransitions=0;
let saveEpoch=0;
const saveFiles=new Map<string,File>();
let regions:TriggerRegion[]=[];
let triggerNote='';let lastScriptId:number|undefined;
const chapters=new Map<number,ChapterScripts>();
let chainFont:ChainFont|undefined;
let world:SceneWorld|undefined,draftWorld:SceneWorld|undefined;
let scriptAnimation:number|undefined,draftAnimation:number|undefined;
let cinematicCamera:CinematicCameraState|undefined;
let temporaryErrandLead=false,errandPreview=false,errandPaletteSubtract=0;
let explicitFrames=new Map<number|'player',AnimationFrame>();
const waveLab=new WaveLab();
const movieLab=new MovieLab(c=>waveLab.dispatchCues([c]),()=>waveLab.resetScript(),(id,parameter)=>waveLab.playMovieSample(id,parameter));
let committedDirection:Direction|undefined,draftDirection:Direction|undefined;
const battleLab=new BattleLab((request,result)=>scriptLab.previewBattleResult(request,result),()=>scriptLab.battleProgress);
const scriptLab=new ScriptLab(chapters,applyScriptWorld,()=>{
  if(catalog){world=new SceneWorld(catalog);if(scene)loadScene(scene.id);}
},(request,snapshot,party)=>battleLab.showRequest(request,snapshot?.world.entry(snapshot.entryId),party),()=>battleLab.refreshProgress(),(snapshot,state)=>ContinuousCampaign.fromVictory(snapshot,state,campaignResources()),movieLab);
let animTick=0,lastAnim=0;
const npcSequences=new Map<string,AnimationSequence|null>();
let animReady=0;
let npc:Actor[]=[];let player={x:0,y:0,direction:2 as Direction,step:0,moving:false};
const groups=new Map<number,SpriteArchive>(),frames=new Map<string,IndexedFrame>();
const cycles=new Map<string,AnimationFrame[]>();
const files=new Map<string,File>();
let raf=0,lastMove=0,moveMessage='',loadEpoch=0;
const keys=new Set<string>();
let viewport:Viewport={x:0,y:0,width:320,height:200};
function say(s:string,error=false){status.textContent=s;status.classList.toggle('error',error);}
function frame(id:number,index:number){
  const key=`${id}:${index}`;let f=frames.get(key);if(f)return f;
  if(!wsk||id>=wsk.count)throw new Error('WSK resource ID outside archive');
  let group=groups.get(id);if(!group){group=new SpriteArchive(wsk.decode(id));groups.set(id,group);}
  f=group.frame(index);frames.set(key,f);return f;
}
function cycle(id:number,direction:Direction){
  const key=`${id}:${direction}`;
  if(!cycles.has(key)){const c=animations!.walkCycle(id,direction);if(!c.length)throw new Error('Empty animation cycle');cycles.set(key,c);}
  return cycles.get(key)!;
}
function playerFrame(){
  const explicit=explicitFrames.get('player');if(explicit)return explicit;
  if(savedPose&&!draftWorld){
    return {spriteId:savedPose.spriteId,frameIndex:savedPose.frameWord&0x3ff,frameWord:savedPose.frameWord,
      flipX:!!(savedPose.frameWord&0x8000),offsetX:savedPose.offsetX,offsetY:savedPose.offsetY,
      tileOffsetX:0,tileOffsetY:0,footprintWidth:savedPose.footprint>>>8,footprintHeight:savedPose.footprint&255};
  }
  const override=draftWorld?draftAnimation:scriptAnimation;
  const direction=draftDirection??player.direction;
  if(override){
    try{
      const key=`party:${override}:${direction}`;
      if(!npcSequences.has(key)){
        try{const seq=animations!.sequence(override&0x7fff,direction,1,true);seq.frames.forEach(f=>frame(f.spriteId,f.frameIndex));npcSequences.set(key,seq);}
        catch{npcSequences.set(key,null);}
      }
      const seq=npcSequences.get(key);if(!seq)throw new Error('Unsupported party preview animation');
      const f=sequenceFrame(seq,animTick);frame(f.spriteId,f.frameIndex);return f;
    }catch{/* unsupported graphics retain the ordinary preview pose */}
  }
  const c=cycle(player.moving?1:14,direction);
  return c[player.moving?player.step%c.length:0];
}
function camera(){
  if(!map)return;
  if(cinematicCamera){viewport={x:8*cinematicCamera.x,y:8*cinematicCamera.y,width:320,height:200};return;}
  const maxX=Math.max(0,map.grid.width-40),maxY=Math.max(0,map.grid.height-25);
  viewport={x:8*Math.max(0,Math.min(maxX,player.x-18)),y:8*Math.max(0,Math.min(maxY,player.y-12)),width:320,height:200};
}
function rebuildActors(){
  if(!scene||!map)return;
  const next:Actor[]=[];let animated=0;
  for(let i=cinematicCamera?0:5;i<scene.entities.records.length;i++){
    if(i<5&&(!explicitFrames.has(i)||(scene.flags&0x8000)&&scene.entities.records[i].field08===3))continue;
    const r=scene.entities.records[i];if(!r.field00||(r.field08===3&&(errandPreview||!explicitFrames.has(i))))continue;
    try{
      const e=entityPlacement(scene,i,map.grid);
      let actor:Actor={spriteId:e.spriteId,frameIndex:e.frameWord&0x3ff,flipX:!!(e.frameWord&0x8000),
        x:e.x,y:e.y,depth:e.tileY*8+8*e.footprintHeight};
      const explicit=explicitFrames.get(i);
      if(explicit){
        actor={spriteId:explicit.spriteId,frameIndex:explicit.frameIndex,flipX:explicit.flipX,
          x:(e.tileX+explicit.tileOffsetX)*8+explicit.offsetX,y:(e.tileY+explicit.tileOffsetY)*8+explicit.offsetY,
          depth:(e.tileY+explicit.tileOffsetY+explicit.footprintHeight)*8};
      }else if(el<HTMLInputElement>('animate-npc').checked&&e.animationId&&[0,2,4,6].includes(e.direction)){
        const key=`${e.animationId}:${e.direction}:${e.spriteId}`;
        if(!npcSequences.has(key)){
          try{
            const seq=animations!.sequence(e.animationId&0x7fff,e.direction,e.spriteId);
            for(const f of seq.frames)frame(f.spriteId,f.frameIndex);
            npcSequences.set(key,seq);
          }catch{npcSequences.set(key,null);}
        }
        const seq=npcSequences.get(key);
        if(seq){
          const f=sequenceFrame(seq,animTick);
          actor={spriteId:f.spriteId,frameIndex:f.frameIndex,flipX:f.flipX,
            x:(e.tileX+f.tileOffsetX)*8+f.offsetX,y:(e.tileY+f.tileOffsetY)*8+f.offsetY,
            depth:(e.tileY+f.tileOffsetY+f.footprintHeight)*8};
          animated++;
        }
      }
      frame(actor.spriteId,actor.frameIndex);next.push(actor);
    }catch{}
  }
  npc=next;animReady=animated;
}

function sceneWithExplicitOccupancy(entry:SceneEntry,grid:SceneMap['grid'],poses:ReadonlyMap<number|'player',AnimationFrame>):SceneEntry{
  const entities={...entry.entities,prefixValues:entry.entities.prefixValues.slice(),records:entry.entities.records.map(r=>({...r}))};
  for(const [target,pose] of poses){
    if(target==='player'||target<5||!entities.records[target])continue;
    const base=(entities.prefixValues[target]-grid.dataOffset)/4;
    if(!Number.isInteger(base)||base<0||base>=grid.cells.length)continue;
    const x=base%grid.width+pose.tileOffsetX,y=Math.floor(base/grid.width)+pose.tileOffsetY;
    if(x<0||y<0||x>=grid.width||y>=grid.height){entities.records[target].field06=0;continue;}
    entities.prefixValues[target]=grid.dataOffset+4*(y*grid.width+x);
    entities.records[target].field06=(pose.footprintWidth<<8)|pose.footprintHeight;
  }
  return {...entry,entities};
}
function applyScriptWorld(snapshot:SceneScriptSnapshot|undefined,commit:boolean){
  if(!scene||!map||!world)return;
  if(!snapshot){
    cinematicCamera=undefined;temporaryErrandLead=false;errandPreview=false;errandPaletteSubtract=0;el('errand-state').textContent='—';el('cinematic-state').textContent='—';el('cinematic-path').textContent='—';el('recruitment-state').textContent='—';el('scene-captions').textContent='—';explicitFrames.clear();waveLab.resetScript();el('explicit-animation').textContent='—';
    if(!commit&&scriptOrigin){
      const origin=scriptOrigin;scriptOrigin=undefined;renderedTransitions=0;
      draftWorld=undefined;draftAnimation=undefined;draftDirection=undefined;
      world=origin.world;
      if(scene.id!==origin.entryId)loadScene(origin.entryId,true,origin.world);
      player={...origin.player};scriptAnimation=origin.animation;savedPose=origin.pose;
      scene=world.entry(origin.entryId);collision=markInitialOccupancy(map!.grid,scene);battleLab.setScene(scene);render();
    }
    return;
  }
  if(!scriptOrigin){
    waveLab.resetScript();
    scriptOrigin={entryId:scene.id,player:{...player,moving:false},animation:scriptAnimation,pose:savedPose,world};
    renderedTransitions=0;
  }
  if(snapshot.entryId!==scene.id||snapshot.transitionCount!==renderedTransitions){
    loadScene(snapshot.entryId,true,snapshot.world);
    renderedTransitions=snapshot.transitionCount;
  }
  if(snapshot.previewPlayerTile){
    player={...player,...snapshot.previewPlayerTile,direction:(snapshot.playerDirection??player.direction) as Direction,moving:false};
  }
  animTick=0;savedPose=undefined;
  explicitFrames=new Map((snapshot.explicitFrames??[]).map(e=>[e.target,e.cursor.frame]));
  cinematicCamera=commit?undefined:snapshot.cinematicCamera;
  temporaryErrandLead=!commit&&!!snapshot.temporaryLead;
  errandPreview=!commit&&['errand','laboratory-walk','corridor','house-walk','return-walk','return-recruitment','battle-walk','continuous-battle','campaign','base-return','plot-247'].includes(snapshot.preludePhase??'');
  errandPaletteSubtract=errandPreview?snapshot.paletteSubtract??0:0;
  const temporary=snapshot.temporaryLead;
  const carry=errandPreview?snapshot.world.entry(snapshot.entryId).entities.records[44]:undefined;
  el('errand-state').textContent=errandPreview&&snapshot.entryId!==216?`原版连续剧情 · 场景 ${snapshot.entryId} · ${snapshot.preludePhase}`:errandPreview?`${temporary?`临时主角槽4 · 原始接近路径 ${temporary.pathIndex}/${temporary.pathLength} · 当前偏移 ${temporary.position}`:'原可控主角'} · 角色400行为 ${carry?.field12??0} · 原色板减量 ${errandPaletteSubtract}/63`:'—';
  const cam=cinematicCamera;
  el('cinematic-state').textContent=cam?`Frame ${snapshot.presentationFrames??0} · Camera ${cam.x},${cam.y} → ${cam.targetX},${cam.targetY} · Updates ${cam.frame} · Audio cues ${snapshot.audioCues?.length??0}`:'—';
  el('cinematic-path').textContent=(snapshot.cinematicPaths??[]).map(({target,path})=>{
    const a=offsetToTile(map!.grid,path.start),b=offsetToTile(map!.grid,path.target);
    const pos=offsetToTile(map!.grid,snapshot.world.entry(snapshot.entryId).entities.prefixValues[target]);
    return `ID ${snapshot.world.entry(snapshot.entryId).entities.records[target].field00} · (${a.x},${a.y}) → (${b.x},${b.y}) · 当前 (${pos.x},${pos.y}) · ${path.index}/${path.cells.length}`;
  }).join(' / ')||'—';
  const recruited=snapshot.recruitedFollower;
  el('recruitment-state').textContent=recruited?`ID ${recruited.entityId} · slot ${recruited.slot} · Lv${recruited.profile.level} · HP${recruited.profile.hp}/${recruited.profile.maxHp} · MP${recruited.profile.mp}/${recruited.profile.maxMp} · ATK/DEF/SPD ${recruited.profile.calculated.join('/')} · ${recruited.skillSlots.length} 个初始技能槽 · 行为 ${recruited.behavior}`:snapshot.dialogueMode?`未入队 · 原对白计时参数 ${snapshot.dialogueMode.timer}（手动预览）`:'—';
  waveLab.dispatch(snapshot.sounds??[]);
  waveLab.dispatchCues(snapshot.audioCues??[]);
  el('scene-captions').textContent=(snapshot.captions??[]).map(c=>`ID ${c.entityId} (${c.dx}, ${c.dy}) · ${c.text}`).join(' / ')||'—';
  el('explicit-animation').textContent=(snapshot.explicitFrames??[]).map(e=>`${e.target} · action ${e.cursor.id} · step ${e.cursor.steps} · WSK ${e.cursor.frame.spriteId}/${e.cursor.frame.frameIndex}`).join(' / ')||'—';
  if(commit){explicitFrames.clear();
    world=snapshot.world;scriptAnimation=snapshot.playerAnimation;
    committedDirection=snapshot.playerDirection as Direction|undefined;
    if(committedDirection!==undefined)player.direction=committedDirection;
    draftWorld=undefined;draftAnimation=undefined;draftDirection=undefined;
  }else{
    draftWorld=snapshot.world;draftAnimation=snapshot.playerAnimation;
    draftDirection=snapshot.playerDirection as Direction|undefined;
  }
  scene=(draftWorld??world).entry(snapshot.entryId);
  collision=markInitialOccupancy(map!.grid,scene);battleLab.setScene(scene);
  render();
  if(commit){scriptOrigin=undefined;renderedTransitions=0;}
}
function validateTransition(entry:SceneEntry){
  if(!maps)throw new Error('Map resources missing');
  const m=loadSceneMap(maps,entry);
  offsetToTile(m.grid,entry.spawnOffset);
  for(const d of [0,2,4,6] as const)for(const a of [1,14])for(const f of cycle(a,d))frame(f.spriteId,f.frameIndex);
}
function actors():Actor[]{
  if(temporaryErrandLead)return npc.slice().sort((a,b)=>a.depth-b.depth);
  const p=playerFrame();
  return [...npc,{spriteId:p.spriteId,frameIndex:p.frameIndex,flipX:p.flipX,
    x:(player.x+(explicitFrames.has('player')?p.tileOffsetX:0))*8+p.offsetX,y:(player.y+(explicitFrames.has('player')?p.tileOffsetY:0))*8+p.offsetY,depth:player.y*8+8}].sort((a,b)=>a.depth-b.depth);
}
function render(){
  if(!map||!scene)return;
  camera();
  rebuildActors();
  const drawActors=actors();
  const out=composeScene(map,viewport,pixels=>{
    for(const a of drawActors){
      try{blitIndexedFrame(pixels,320,200,frame(a.spriteId,a.frameIndex),
        a.x-viewport.x,a.y-viewport.y,map!.lookup.length>=256?map!.lookup.subarray(0,256):undefined,a.flipX);}
      catch{/* Invalid initial entity frame is counted during load, not guessed. */}
    }
  });
  const rgb=expandVgaPalette(errandPaletteSubtract?subtractVgaPalette(map.tiles.palette6,errandPaletteSubtract):map.tiles.palette6),image=ctx.createImageData(320,200);
  for(let i=0;i<out.length;i++){const d=i*4,j=out[i]*3;image.data[d]=rgb[j];image.data[d+1]=rgb[j+1];image.data[d+2]=rgb[j+2];image.data[d+3]=255;}
  ctx.putImageData(image,0,0);
  if(el<HTMLInputElement>('collision').checked&&collision){
    ctx.fillStyle='rgba(243,79,58,.38)';
    for(let y=0;y<25;y++)for(let x=0;x<40;x++){
      const cx=viewport.x/8+x,cy=viewport.y/8+y;
      if(cx<collision.width&&cy<collision.height&&!probeFootprint(collision,cx,cy,1,1).allowed)ctx.fillRect(x*8,y*8,8,8);
    }
    const f=playerFrame();ctx.strokeStyle='#64ffbd';ctx.lineWidth=1;
    ctx.strokeRect(player.x*8-viewport.x+.5,player.y*8-viewport.y+.5,8*f.footprintWidth-1,8*f.footprintHeight-1);
  }
  if(el<HTMLInputElement>('triggers').checked){
    for(const r of regions){
      const x=r.left*8-viewport.x,y=r.top*8-viewport.y,w=(r.right-r.left+1)*8,h=(r.bottom-r.top+1)*8;
      ctx.fillStyle=r.action.kind==='portal'?'rgba(75,211,176,.30)':'rgba(239,197,87,.22)';
      ctx.fillRect(x,y,w,h);
      ctx.strokeStyle=r.action.kind==='portal'?'#72e3bb':'#ebca75';ctx.lineWidth=1;
      ctx.strokeRect(x+.5,y+.5,w-1,h-1);
      if(r.action.kind==='portal'){ctx.font='8px monospace';ctx.textAlign='left';ctx.fillStyle='#effff7';ctx.fillText(String(r.action.entryId),x+1,y+8);}
    }
  }
  el('trigger-status').textContent=triggerNote||`${regions.filter(r=>r.action.kind==='portal').length} exits · ${regions.length} regions`;
  log.textContent=`Scene ${scene.id} · SMMAP ${scene.mapBlock} / grid ${scene.gridIndex} · Player (${player.x}, ${player.y}) · Camera (${viewport.x/8}, ${viewport.y/8}) · ${npc.length} actors (${animReady} animated preview)`;
  el('position').textContent=`${player.x}, ${player.y}`;
  el('motion').textContent=moveMessage||'Ready';
  const effective=draftWorld??world;
  el('world-status').textContent=`${draftWorld?'暂存':'已提交'}场景记录 · ${effective?.changedHeaders.length??0} 个编辑头 · ${animReady} 个动画预览 · 玩家动作 ${draftWorld?(draftAnimation??'默认'):(scriptAnimation??'默认')}`;
  const original=catalog?.entry(scene.id);
  const changes:string[]=[];
  if(original){
    for(let i=0;i<scene.entities.records.length;i++){
      const before=original.entities.records[i],after=scene.entities.records[i];
      for(const key of Object.keys(after) as (keyof typeof after)[]){
        if(before[key]!==after[key])changes.push(`Entity ${i} · ${key}: ${before[key]} → ${after[key]}`);
      }
      if(original.entities.prefixValues[i]!==scene.entities.prefixValues[i])changes.push(`Entity ${i} · position: ${original.entities.prefixValues[i]} → ${scene.entities.prefixValues[i]}`);
    }
  }
  el('world-diff').textContent=changes.join('\n')||'当前场景记录与原始数据一致。';
}
function loadScene(id:number,internal=false,sourceWorld?:SceneWorld){
  if(!internal&&scriptLab.campaignActive){if(scene)sceneSelect.value=String(scene.id);say('请先退出连续游戏；不要用实验场景切换覆盖已提交队伍。',true);return;}
  if(!catalog||!maps||!wsk||!animations)return;
  keys.clear();
  if(!internal){cinematicCamera=undefined;temporaryErrandLead=false;errandPreview=false;errandPaletteSubtract=0;el('errand-state').textContent='—';el('cinematic-state').textContent='—';el('cinematic-path').textContent='—';el('recruitment-state').textContent='—';el('scene-captions').textContent='—';scriptLab.cancel('切换场景：未完成脚本已取消，暂存状态未提交。');explicitFrames.clear();waveLab.resetScript();el('explicit-animation').textContent='—';}
  try{
    if(!internal){savedPose=undefined;scriptAnimation=undefined;draftAnimation=undefined;draftWorld=undefined;draftDirection=undefined;committedDirection=undefined;}animTick=0;
    const next=(sourceWorld??world??new SceneWorld(catalog)).entry(id),nextMap=loadSceneMap(maps,next);
    const start=offsetToTile(nextMap.grid,next.spawnOffset);
    const nextNPC:Actor[]=[];let skipped=0;
    for(let i=5;i<next.entities.records.length;i++){
      const r=next.entities.records[i];if(!r.field00||r.field08===3)continue;
      try{
        const e=entityPlacement(next,i,nextMap.grid);
        const frameIndex=e.frameWord&0x3ff;
        frame(e.spriteId,frameIndex);
        nextNPC.push({spriteId:e.spriteId,frameIndex,flipX:!!(e.frameWord&0x8000),x:e.x,y:e.y,depth:e.tileY*8+8*e.footprintHeight});
      }catch{skipped++;}
    }
    const dir=([0,2,4,6].includes(next.direction)?next.direction:2) as Direction;
    // Actual WSK 1 frames + MAPZ cycles 1/14 are used as the controllable preview actor.
    // This is not a claim that the original scene always starts with this actor.
    for(const d of [0,2,4,6] as const)for(const a of [1,14])for(const f of cycle(a,d))frame(f.spriteId,f.frameIndex);
    let nextRegions:TriggerRegion[]=[];let regionError='';
    try{nextRegions=readSceneTriggers(catalog,next,nextMap.grid);}catch(e){regionError=String(e);}
    scene=next;map=nextMap;collision=markInitialOccupancy(map.grid,scene);battleLab.setScene(scene);
    regions=nextRegions;triggerNote=regionError;lastScriptId=undefined;
    sceneSelect.value=String(id);
    if(chapters.has(next.headerByte14))el<HTMLSelectElement>('chapter').value=String(next.headerByte14);
    el('script-result').textContent='按 E 执行附近实体的原版脚本引用；检查器仍可只读查看。';
    player={...start,direction:dir,step:0,moving:false};npc=nextNPC;moveMessage='';
    el('scene-name').textContent=next.name||`Scene ${id}`;
    el('map-info').textContent=`${nextMap.grid.width} × ${nextMap.grid.height} tiles · ${next.entities.records.length} records · ${nextMap.overlays.length} overlays`;
    say(`已读取场景 ${id}。可见实体 ${npc.length} 个；未显示的非零精灵记录 ${skipped} 个。用方向键 / WASD 移动，按 R 回到入口。`);
    render();canvas.focus();return true;
  }catch(e){if(internal)throw e;scene=undefined;map=undefined;collision=undefined;ctx.clearRect(0,0,320,200);say(String(e),true);return false;}
}
function scriptPreview(chapter:number,index:number,kind:'index'|'offset'='index'){
  const box=el('script-result');box.replaceChildren();
  try{
    const ch=chapters.get(chapter);if(!ch)throw new Error(`缺少 ${chapterFilename(chapter)}，请选择完整游戏文件夹。`);
    const start=kind==='index'?ch.entryOffset(index):index;
    const ins=inspectScript(ch,start,80);
    const head=document.createElement('p');head.textContent=`${chapterFilename(chapter)} · ${kind} ${index} · +0x${start.toString(16)}`;box.append(head);
    for(const i of ins){
      const row=document.createElement('div');row.className='instruction';
      if(i.kind==='dialogue'){
        const label=document.createElement('small');label.textContent=`0x${i.value.offset.toString(16)} · 对话 / ${i.value.speaker}${i.value.entitySelector===undefined?'':' '+i.value.entitySelector}`;
        const text=document.createElement('p');text.className='dialogue';text.textContent=i.value.dialogue.text;
        row.append(label,text);
        if(chainFont){
          const codes=i.value.dialogue.tokens.filter(t=>t.raw?.length===2&&t.raw[0]>=128).slice(0,18).map(t=>t.raw![0]*256+t.raw![1]);
          if(codes.length){
            const bitmap=document.createElement('canvas');bitmap.width=codes.length*16;bitmap.height=15;bitmap.className='font-sample';
            bitmap.title='CHAIN.DSK 原版字形样本（忽略原版边框与颜色控制）';
            const bc=bitmap.getContext('2d')!;bc.fillStyle='#dfc496';
            codes.forEach((code,j)=>{const glyph=chainFont!.glyph(code);if(glyph)for(let y=0;y<15;y++)for(let x=0;x<16;x++)if(glyph[y*16+x])bc.fillRect(j*16+x,y,1,1);});
            row.append(bitmap);
          }
        }
      }else if(i.kind==='choice'||i.kind==='jump'){
        const targets=i.kind==='choice'?i.targets:[i.target];
        row.textContent=i.kind==='choice'?'原版选项分支（仅查看，不执行）：':'原版脚本跳转（仅查看）：';
        const actions=document.createElement('div');actions.className='branch-actions';
        targets.forEach((target,j)=>{
          const b=document.createElement('button');b.type='button';b.textContent=`${i.kind==='choice'?'选项 '+(j+1):'跳转'} · 0x${target.toString(16)}`;
          b.addEventListener('click',()=>{
            try{const address=resolveScriptId(target,scene?.headerByte14??chapter,chapter);
              el<HTMLSelectElement>('chapter').value=String(address.chapter);
              scriptPreview(address.chapter,address.value,address.kind);
            }catch(e){box.textContent=String(e);}
          });actions.append(b);
        });row.append(actions);
      }else if(i.kind==='command'){row.textContent=`0x${i.offset.toString(16)} · ${i.name} · ${i.operands.map(v=>'0x'+v.toString(16)).join(' ')}`;}
      else if(i.kind==='random'){row.textContent=`0x${i.offset.toString(16)} · 原随机分支 · ${i.count} 项 → ${i.targets.map(v=>'0x'+v.toString(16)).join(' / ')}`;}
      else if(i.kind==='end'){row.textContent='@@ · 脚本结束';}
      else{row.textContent=`0x${i.offset.toString(16)} · 未还原指令 0x${i.opcode.toString(16)}，安全停止`;row.classList.add('unsupported');}
      box.append(row);
    }
    if(!ins.length)throw new Error('No decoded instructions');
  }catch(e){box.textContent=String(e);}
}
function previewReference(id:number){
  if(!scene)return;
  try{
    // This is a static preview, so the selected chapter is explicitly used as the active chapter.
    const current=Number(el<HTMLSelectElement>('chapter').value);
    const address=resolveScriptId(id,scene.headerByte14,chapters.has(current)?current:undefined);
    el<HTMLSelectElement>('chapter').value=String(address.chapter);
    if(address.kind==='index')el<HTMLInputElement>('script-id').value=String(address.value);
    scriptPreview(address.chapter,address.value,address.kind);
  }catch(e){el('script-result').textContent=String(e);}
}
function inspectNearby(execute=false){
  if(!scene||!map)return;
  if(scriptLab.campaignActive){if(execute)scriptLab.talkCampaign();else el('vm-panel').scrollIntoView({block:'start'});return;}
  let closest:{id:number;distance:number;entity:number}|undefined;
  scene.entities.records.forEach((r,i)=>{
    if(i<5||!r.field14||[3,8,13,14].includes(r.field08))return;
    try{
      const e=entityPlacement(scene!,i,map!.grid);
      const dx=Math.max(e.tileX-player.x,0,player.x-(e.tileX+Math.max(1,e.footprintWidth)-1));
      const dy=Math.max(e.tileY-player.y,0,player.y-(e.tileY+Math.max(1,e.footprintHeight)-1));
      const distance=dx+dy;
      if(distance<=5&&(!closest||distance<closest.distance))closest={id:r.field14&0x7fff,distance,entity:i};
    }catch{}
  });
  if(closest){
    triggerNote=`Entity ${closest.entity} · script ${closest.id}${execute?' · scene VM':' · inspection'}`;
    if(execute&&world){
      keys.clear();player.moving=false;
      scriptLab.runReference(closest.id,scene.headerByte14,{world,entryId:scene.id,currentEntity:closest.entity,previewPlayerId:1,playerAnimation:scriptAnimation,playerDirection:player.direction,validateTransition,animations,validateFrame:f=>frame(f.spriteId,f.frameIndex),playerFrame:playerFrame()});
    }else previewReference(closest.id);
    render();return;
  }
  if(lastScriptId!==undefined){
    if(execute&&world){keys.clear();player.moving=false;scriptLab.runReference(lastScriptId,scene.headerByte14,{world,entryId:scene.id,previewPlayerId:1,playerAnimation:scriptAnimation,playerDirection:player.direction,validateTransition,animations,validateFrame:f=>frame(f.spriteId,f.frameIndex),playerFrame:playerFrame()});}
    else previewReference(lastScriptId);return;
  }
  el('script-result').textContent='附近没有可检查的静态对话引用。移动到 NPC 附近，或手动选择脚本。';
}
function move(d:Direction){
  if(!map||!collision||scriptLab.busy)return;
  savedPose=undefined;player.direction=d;scriptAnimation=undefined;committedDirection=undefined;
  const dx=d===6?1:d===4?-1:0,dy=d===0?-1:d===2?1:0;
  const x=player.x+dx,y=player.y+dy;
  const next=cycle(1,d)[(player.step+1)%cycle(1,d).length];
  const result=probeFootprint(collision,x+next.tileOffsetX,y+next.tileOffsetY,Math.max(1,next.footprintWidth),Math.max(1,next.footprintHeight));
  if(result.allowed){
    const entered=enteredTriggers(regions,player,{x,y});
    player.x=x;player.y=y;player.step++;player.moving=true;moveMessage='Moving';
    for(const r of entered){
      const a=r.action;
      if(a.kind==='portal'&&el<HTMLInputElement>('auto-portal').checked){
        const from=scene!.id;
        // Target ID is read from original region data; no hardcoded room links.
        if(catalog?.ids.includes(a.entryId)){
          loadScene(a.entryId);
          if(scene){triggerNote=`Portal ${from} → ${a.entryId}`;render();}
          return;
        }
        triggerNote=`Unavailable portal target ${a.entryId}`;
      }else if(a.kind==='script'){
        lastScriptId=a.scriptId;triggerNote=`Script trigger ${a.scriptId} · E to inspect`;
        if(el<HTMLInputElement>('auto-script').checked&&world&&scene){
          keys.clear();player.moving=false;
          scriptLab.runReference(a.scriptId,scene.headerByte14,{world,entryId:scene.id,previewPlayerId:1,playerAnimation:scriptAnimation,playerDirection:player.direction,validateTransition,animations,validateFrame:f=>frame(f.spriteId,f.frameIndex),playerFrame:playerFrame()});
          render();return;
        }
      }
      else if(a.kind==='actor')triggerNote=`Actor trigger ${a.entityIndex} · not executed`;
      else if(a.kind==='cameraY')triggerNote=`Camera trigger y=${a.tileY} · not executed`;
    }
  }
  else{player.moving=false;moveMessage=`Blocked · 0x${result.flags.toString(16).padStart(8,'0')}`;}
  render();
}
const directions:Record<string,Direction>={ArrowUp:0,w:0,ArrowDown:2,s:2,ArrowLeft:4,a:4,ArrowRight:6,d:6};
function press(key:string){if(!map||importing)return;
  if(scriptLab.campaignActive){scriptLab.moveCampaign(directions[key]);return;}
  if(scriptLab.busy)return;keys.add(key);lastMove=performance.now();move(directions[key]);}
function release(key:string){keys.delete(key);if(!keys.size&&player.moving){player.moving=false;moveMessage='Ready';render();}}
window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)return;
  const key=e.key.length===1?e.key.toLowerCase():e.key;
  if(movieLab.active)return;
  if(scriptLab.campaignActive){
    if(key in directions){e.preventDefault();if(!e.repeat)press(key);}
    else if(key==='f'&&!scriptLab.campaignInDialogue){e.preventDefault();if(!e.repeat)scriptLab.searchCampaign();}
    else if(key==='e'||key==='Enter'&&scriptLab.campaignInDialogue){e.preventDefault();if(!e.repeat)scriptLab.talkCampaign();}
    else if(key==='Escape'&&scriptLab.campaignInDialogue){e.preventDefault();scriptLab.cancelCampaignTalk();}
    return;
  }
  if(scriptLab.busy)return;
  if(key in directions){e.preventDefault();if(!keys.has(key))press(key);}
  else if(key==='e'&&scene){e.preventDefault();stageInteract();}
  else if(key==='r'&&scene){e.preventDefault();loadScene(scene.id);}
});
window.addEventListener('keyup',e=>release(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>{keys.clear();player.moving=false;render();});
function tick(t:number){
  if(scene&&t-lastAnim>=160){lastAnim=t;animTick++;if(animReady||draftAnimation||scriptAnimation)render();}
  if(!importing&&!scriptLab.busy&&keys.size&&t-lastMove>=110){lastMove=t;const key=[...keys].at(-1)!;move(directions[key]);}
  raf=requestAnimationFrame(tick);
}
raf=requestAnimationFrame(tick);
for(const b of document.querySelectorAll<HTMLButtonElement>('[data-key]')){
  const key=b.dataset.key!;
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(key);});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>release(key));
}
el('reset').addEventListener('click',()=>{if(scene)loadScene(scene.id);});
el('inspect-nearby').addEventListener('click',()=>{inspectNearby(false);canvas.focus();});
el('talk-nearby').addEventListener('click',()=>{inspectNearby(true);});
function startBattle1(commit:boolean){
  if(scriptLab.busy||!world||!scene||!battleOneKey(scene.id)){say('请先恢复原版存档（入口498），或选择旧实验入口78。',true);return;}
  try{
    const ch=chapters.get(2);
    const slots=verifyBattleOneScene(scene);
    if(!ch||ch.word(0x384a)!==0x1f||ch.word(0x384c)!==1||ch.word(0x384e)!==0x3854)
      throw new Error('Original replay signature differs from the verified CHS case');
    if(scene.id===498&&(!dosPair||activeSource!==dosPair.source||dosPair.save.sceneId!==498||
      slots.some((i,j)=>dosPair!.save.entities[i]?.id!==465+j||dosPair!.save.entities[i]?.type!==2||scene!.entities.records[i].field08!==2)))
      throw new Error('请先恢复匹配的原版 SM0/MA0 存档；此入口复现保存状态，不是自然触发整段战前剧情。');
    const context={world,entryId:scene.id,currentEntity:slots[0],previewPlayerId:1,
      playerAnimation:scriptAnimation,playerDirection:player.direction,validateTransition,animations,
      validateFrame:(f:AnimationFrame)=>frame(f.spriteId,f.frameIndex),playerFrame:playerFrame()};
    keys.clear();player.moving=false;
    if(commit){
      if(!dosPair||!items||!battleAssetsSource)throw new Error('需要匹配的原版队伍、ORC 和随机流数据。');
      if(scriptLab.committedState.flags.includes(525)||scriptLab.committedState.battle?.completed.length)
        throw new Error('本实验胜利已经完成或原剧情标志已设置。');
      const progress=scriptLab.committedState.battle??initialBattleProgress(dosPair.save,dosPair.battleSource);
      projectProgressSave(dosPair.save,dosPair.battleSource,progress,items);
      scriptLab.runOffsetCommit(context,progress);
    }else scriptLab.runOffsetPreview(2,0x384a,context);
  }catch(e){say(String(e),true);}
}
el('vm-introduction').addEventListener('click',()=>{
  if(scriptLab.busy||!originalCatalog||!maps||!animations||!loadedWaypoints||!loadedGhost||!world||!scene){
    say('请先载入完整原版资源（含MAPW.EXE）及原始地图基线。',true);return;
  }
  if(catalog!==originalCatalog||activeSource!==resourceSource){
    say('请先返回原始地图基线。初识重演不修改已入队的原版存档。',true);return;
  }
  try{
    const grid=loadSceneMap(maps,originalCatalog.entry(RICE_RECRUITMENT_ENTRY)).grid,
      anim=animations,waypoints=loadedWaypoints,ghost=loadedGhost,validate=(f:AnimationFrame)=>frame(f.spriteId,f.frameIndex);
    const context=riceIntroductionScenario(originalCatalog,grid,anim,validate);
    context.riceWaypoints=waypoints;
    keys.clear();player.moving=false;
    const behavior=loadedBehavior,raw=dosPair?.rawSM,bc=loadedBattle,ic=items;
    // The introduction/house visit is still available without a save.
    // Only the next phase requires the original read-only recruitment tables.
    const canRecruit=!!(raw&&bc&&ic&&behavior&&chapters.has(12)&&chapters.has(14));
    scriptLab.runIntroductionPreview(context,(snapshot,state)=>new RicePreludeJourney(snapshot,state,grid,anim,waypoints,validate,e=>loadSceneMap(maps!,e).grid),
      (snapshot,state,chapters)=>new HouseExitJourney(snapshot,state,e=>loadSceneMap(maps!,e).grid,ghost,anim,validate,chapters),
      canRecruit?(snapshot,state,chapters)=>{
        const defaults=readRecruitmentDefaults(raw!,435);
        if(!defaults)throw new Error('缺少原版大米初始数值');
        const recruitment={profile:projectRecruitmentSeed(defaults,bc!.growth(),ic!),skillSlots:readRiceSkillSlots(raw!)};
        return new RiceReturnJourney(snapshot,state,grid,recruitment,anim,validate,chapters);
      }:undefined,canRecruit?(snapshot,state)=>new RiceBehaviorRehearsal(snapshot,state,behavior!,grid,anim,validate):undefined,
      canRecruit&&battleAssetsSource?(run,chapters)=>new RiceBattleJourney(run,grid,anim,validate,chapters):undefined,
      canRecruit&&battleAssetsSource?run=>run.battleContext(bc!.growth(),ic!):undefined);
  }catch(e){say(String(e),true);}
});
el('vm-recruitment').addEventListener('click',()=>{
  if(scriptLab.busy||!originalCatalog||!maps||!animations||!items||!loadedBattle||!dosPair||!world||!scene){
    say('请先载入原版游戏资源与匹配的 SM/MA 存档（用于读取原始招募数值）。',true);return;
  }
  if(catalog!==originalCatalog||activeSource!==resourceSource){
    say('请先点击返回原始地图基线。入队重演不会反向修改已经入队的原版存档。',true);return;
  }
  try{
    const raw=dosPair.rawSM,defaults=readRecruitmentDefaults(raw,435);
    if(!defaults)throw new Error('缺少原版大米初始数值');
    const recruitment={profile:projectRecruitmentSeed(defaults,loadedBattle.growth(),items),skillSlots:readRiceSkillSlots(raw)};
    const grid=loadSceneMap(maps,originalCatalog.entry(RICE_RECRUITMENT_ENTRY)).grid;
    const context=riceRecruitmentScenario(originalCatalog,grid,animations,recruitment,f=>frame(f.spriteId,f.frameIndex));
    const behavior=loadedBehavior,original=originalCatalog,anim=animations;
    keys.clear();player.moving=false;scriptLab.runRecruitmentPreview(context,behavior?(snapshot,state)=>{
      if(originalCatalog!==original||loadedBehavior!==behavior||activeSource!==resourceSource)
        throw new Error('原始资源基线已改变，请重新执行入队重演');
      return new RiceBehaviorRehearsal(snapshot,state,behavior,grid,anim,f=>frame(f.spriteId,f.frameIndex));
    }:undefined);
  }catch(e){say(String(e),true);}
});
el('vm-cinematic').addEventListener('click',()=>{
  if(scriptLab.busy||!dosPair||!world||!scene||!map||!animations||scene.id!==498||activeSource!==dosPair.source){
    say('请先恢复匹配的原版场景498存档，再开始战前演出实验。',true);return;
  }
  try{
    const save=dosPair.save,lead=save.party[0],pos=offsetToTile(map.grid,lead.positionOffset);
    if(!items||!battleAssetsSource)throw new Error('完整胜利重演需要原版 ORC、MAPZ、随机流与配对存档。');
    const progress=scriptLab.committedState.battle??initialBattleProgress(save,dosPair.battleSource);
    projectProgressSave(save,dosPair.battleSource,progress,items);
    if(player.x!==pos.x||player.y!==pos.y||scriptLab.committedState.flags.includes(525)||scriptLab.committedState.battle?.completed.length)
      throw new Error('请重新恢复原版战前存档，保持保存位置和未结算状态。');
    const initialCursors=savedEncounterCursors(save,world,animations,frame);
    const follower=projectSavedCinematicFollower(save,world,map.grid,animations,frame);
    initialCursors.push(follower.initialCursor);
    keys.clear();player.moving=false;
    scriptLab.runCinematicPreview({world:follower.world,entryId:498,previewPlayerId:1,playerAnimation:scriptAnimation,
      playerDirection:player.direction,validateTransition,animations,validateFrame:f=>frame(f.spriteId,f.frameIndex),playerFrame:playerFrame(),
      cinematic:{camera:save.camera,bounds:{x:map.grid.width-40,y:map.grid.height-25},initialCursors,movement:{grid:map.grid,leadOffset:lead.positionOffset}}},progress);
  }catch(e){say(String(e),true);}
});
el('vm-battle1-replay').addEventListener('click',()=>startBattle1(false));
el('vm-battle1-commit').addEventListener('click',()=>startBattle1(true));
el('vm-run-scene').addEventListener('click',()=>{
  if(!world||!scene||scriptLab.busy)return;
  keys.clear();player.moving=false;
  scriptLab.runSelectedInScene(Number(el<HTMLSelectElement>('chapter').value),Number(el<HTMLInputElement>('script-id').value),
    {world,entryId:scene.id,previewPlayerId:1,playerAnimation:scriptAnimation,playerDirection:player.direction,validateTransition,animations,validateFrame:f=>frame(f.spriteId,f.frameIndex),playerFrame:playerFrame()});
});
el('animate-npc').addEventListener('change',()=>{render();canvas.focus();});
el('read-script').addEventListener('click',()=>{
  scriptPreview(Number(el<HTMLSelectElement>('chapter').value),Number(el<HTMLInputElement>('script-id').value));
});
el('triggers').addEventListener('change',()=>{render();canvas.focus();});
el('collision').addEventListener('change',()=>{render();canvas.focus();});
sceneSelect.addEventListener('change',()=>loadScene(Number(sceneSelect.value)));

const stage=el('game-stage');
function updateDisplay(){
  const mode=el<HTMLSelectElement>('zoom').value,filter=el<HTMLSelectElement>('pixel-filter').value;
  stage.dataset.zoom=mode;canvas.dataset.filter=filter;
  canvas.style.width=mode==='fit'?'':`${320*Number(mode)}px`;
  canvas.style.height=mode==='fit'?'':`${200*Number(mode)}px`;
}
el('zoom').addEventListener('change',updateDisplay);el('pixel-filter').addEventListener('change',updateDisplay);
updateDisplay();
function focusDisplay(){
  keys.clear();player.moving=false;
  const on=stage.classList.toggle('focus-view');
  document.body.classList.toggle('focus-view-open',on);
  el('focus-view').textContent=on?'退出大屏':'大屏模式';
  el('exit-focus').hidden=!on;
  if(on)canvas.focus();
}
el('focus-view').addEventListener('click',focusDisplay);el('exit-focus').addEventListener('click',()=>{if(stage.classList.contains('focus-view'))focusDisplay();});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage.classList.contains('focus-view'))focusDisplay();});
function stageInteract(){
  if(scriptLab.campaignActive){scriptLab.talkCampaign();return;}
  if(stage.classList.contains('focus-view'))focusDisplay();
  inspectNearby(true);
  if(scriptLab.busy)el('vm-panel').scrollIntoView({block:'start'});
}
el('stage-talk').addEventListener('click',stageInteract);
el('export-frame').addEventListener('click',()=>{
  if(!scene)return;
  // Lossless integer 4x scale; no AI enhancement or invented texture.
  const output=document.createElement('canvas');output.width=1280;output.height=800;
  const c=output.getContext('2d')!;c.imageSmoothingEnabled=false;c.drawImage(canvas,0,0,1280,800);
  output.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`OpenTunTown-scene-${scene?.id??'frame'}-4x.png`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');
});

const wanted=['MAPA.EXE','MAPZ.EXE','SMMAP.LSK','WSK.LSK'];
function saveStatus(message:string,error=false){
  const e=el('save-status');e.textContent=message;e.classList.toggle('error',error);
}
function populateScenes(){
  if(!catalog)return;
  sceneSelect.replaceChildren();
  for(const id of catalog.ids){
    const e=catalog.entry(id),o=document.createElement('option');
    o.value=String(id);o.textContent=`${id} · ${e.name||'(unnamed)'} [${e.mapBlock}/${e.gridIndex}]`;sceneSelect.append(o);
  }
  sceneSelect.disabled=false;
}

function showItem(){
  const box=el('item-result');
  try{
    if(!items)throw new Error('请先读取 MAPZ.EXE');
    const id=Number(el<HTMLInputElement>('item-id').value),item=items.definition(id);
    el('item-title').textContent=`#${id} · ${item.name||'(空白)'}${item.kind==='category'?' · 分类标题':item.kind==='blank'?' · 空白占位':''}`;
    el('item-description').textContent=item.description||'原版未提供说明。';
    const signed=(n:number)=>n<32768?n:n-65536;
    box.textContent=[
      `MAPZ +0x${item.offset.toString(16)}`,
      `属性修正 06/07/08: ${item.fields.slice(6,9).map(signed).join(' / ')}`,
      `分类标志 03: 0x${item.fields[3].toString(16).padStart(4,'0')}`,
      `效果位 05: 0x${item.fields[5].toString(16).padStart(8,'0')}`,
      `图标资源 0A: ${item.fields[10]} · 0B: ${item.fields[11]} · 0C: ${item.fields[12]}`,
      ...item.instructions.map(op=>`+0x${op.offset.toString(16)} [${op.opcode.toString(16).padStart(2,'0')}] ${typeof op.value==='number'?'0x'+op.value.toString(16):op.value}`),
    ].join('\n');
  }catch(e){el('item-title').textContent='无法读取';el('item-description').textContent='';box.textContent=String(e);}
}
function showEquipment(){
  const box=el('equipment-result');box.replaceChildren();
  if(!items||!dosPair){box.textContent='读取配对 DOS 存档后，显示五组原始装备槽及属性计算对照。';return;}
  for(const slot of dosPair.save.equipmentSlots){
    const row=document.createElement('div');row.className='equipment-row';
    try{
      const result=calculateEquipment(items,slot.base,slot.equipment);
      const match=result.stats.every((n,i)=>n===slot.calculated[i])&&result.actionId===slot.actionId&&result.effectMask===slot.effectMask;
      const heading=document.createElement('strong');heading.textContent=`角色槽 ${slot.slot} · ${match?'与原存档一致':'存在差异'}`;
      const desc=document.createElement('p');desc.textContent=`${slot.equipment.map(id=>`#${id} ${items!.definition(id).name||'空白'}`).join(' / ')} · 基础 ${slot.base.join('/')} → 计算 ${result.stats.join('/')} · 存档 ${slot.calculated.join('/')} · 选择值 ${result.actionId} (6D885)`;
      row.append(heading,desc);
    }catch(e){row.textContent=String(e);}
    box.append(row);
  }
}
el('item-read').addEventListener('click',showItem);
el('item-id').addEventListener('change',showItem);
function showDosInfo(){
  showEquipment();
  const box=el('dos-info');
  if(!dosPair){box.textContent='尚未读取配对存档。选择 SM*.SAV 与 MA*.SAV，或完整游戏文件夹中的 SAVE 子目录。';return;}
  const d=dosPair.save;
  box.textContent=[
    `原版场景 ${d.sceneId} · ${d.sceneName}`,
    `金钱 ${d.state.money} · 已设置标志 ${d.state.flags.length} · 独立记录 ${d.state.recordIds.join(', ')||'—'}`,
    `可控队伍 ${d.party.length} · 随行记录 ${d.followers.length} · 运行时实体 ${d.entities.length}`,
    `原始道具槽 ${d.state.inventory.length}（保留重复 ID 和数量为 0 的记录）`,
    ...d.party.map((p,i)=>`Party ${i}: ID ${p.id} · offset ${p.positionOffset} · direction ${p.direction} · action ${p.animation} · WSK ${p.spriteId}/${p.frameWord&0x3ff}`),
    ...d.followers.map(p=>`Follower ${p.rosterIndex}: entity ID ${p.entityId} · animation ${p.animation}`),
  ].join('\n');
}
async function inspectDosFiles(){
  const ticket=++saveEpoch;
  dosPair=undefined;battleLab.setSave(undefined);showDosInfo();el<HTMLButtonElement>('resume-dos').disabled=true;
  if(!originalCatalog)return;
  // Pair only matching slot numbers. If several slots were selected, choose the
  // lowest matching slot deterministically, and display it before applying.
  const pairs=[...saveFiles.keys()].filter(n=>/^SM\d+\.SAV$/.test(n)&&saveFiles.has(n.replace(/^SM/,'MA'))).sort((a,b)=>Number(a.match(/\d+/)![0])-Number(b.match(/\d+/)![0]));
  if(!pairs.length)return;
  const smName=pairs[0],maName=smName.replace(/^SM/,'MA'),original=originalCatalog;
  try{
    const [sm,ma]=await Promise.all([smName,maName].map(n=>saveFiles.get(n)!.arrayBuffer().then(b=>new Uint8Array(b))));
    if(ticket!==saveEpoch||original!==originalCatalog)return;
    const parsed=readDosPair(sm,ma,original);
    dosPair={...parsed,rawSM:sm,source:resourceSource+'|MA:'+fingerprint(ma),battleSource:battleAssetsSource+'|SM:'+fingerprint(sm)};battleLab.setSave(parsed.save,dosPair.battleSource);
    showDosInfo();el<HTMLButtonElement>('resume-dos').disabled=false;
    saveStatus(`已验证 ${smName} / ${maName}。尚未更改当前场景。`);
  }catch(e){if(ticket===saveEpoch)saveStatus(String(e),true);}
}
let loadedDevelopment:PdaDevelopmentCatalog|undefined,loadedCombination:PdaCombinationCatalog|undefined,loadedTrainingMovie:Uint8Array|undefined;
function campaignResources():CampaignResources{
  if(!originalCatalog||!maps||!animations||!items||!loadedBehavior||!loadedBattle||!campaignSource||
    catalog!==originalCatalog||activeSource!==resourceSource||![2,7,12,14].every(n=>chapters.has(n)))
    throw new Error('V3 连续游戏需要匹配的原始 MAPA/MAPZ/SMMAP/WSK、MAPW、ORC、随机流与章节资源；恢复不需要 SM/MA。');
  const archive=maps,cache=new Map<number,ReturnType<typeof loadSceneMap>['grid']>();
  return {source:campaignSource,catalog:originalCatalog,grid:loadSceneMap(maps,originalCatalog.entry(202)).grid,
    loadGrid:e=>{let g=cache.get(e.headerOffset);if(!g){g=loadSceneMap(archive,e).grid;cache.set(e.headerOffset,g);}return g;},
    wideExploration:true,baseApproach:true,baseReturn:true,baseExit:true,plot247:true,battleCatalog:loadedBattle,randomStream:loadedRandomStream,npcInteraction:true,discoveryInteraction:true,equipmentInteraction:true,development:loadedDevelopment,combination:loadedCombination,trainingMovie:loadedTrainingMovie,
    animations,items,program:loadedBehavior,chapters,growth:loadedBattle.growth(),frameSize:f=>frame(f.spriteId,f.frameIndex),validateFrame:f=>frame(f.spriteId,f.frameIndex)};
}
function assertRestorable(id:number,world:SceneWorld,p:{x:number;y:number;direction:number}){
  if(!maps||!animations||!wsk)throw new Error('请先读取原版地图和精灵资源。');
  const m=loadSceneMap(maps,world.entry(id));
  if(!Number.isInteger(p.x)||!Number.isInteger(p.y)||p.x<0||p.y<0||p.x>=m.grid.width||p.y>=m.grid.height||![0,2,4,6].includes(p.direction))
    throw new Error('存档角色位置或朝向不支持');
  // Ensure the existing movement preview is available before changing state.
  for(const d of [0,2,4,6] as const)for(const a of [1,14])for(const f of cycle(a,d))frame(f.spriteId,f.frameIndex);
}
el('resume-dos').addEventListener('click',()=>{
  if(!dosPair||!maps||scriptLab.busy){saveStatus('请先结束或取消当前脚本，并载入配对存档。',true);return;}
  try{
    const d=dosPair.save,lead=d.party[0];
    if(!lead||lead.id!==1||d.party.length!==1)throw new Error('当前只支持单人 ID 1 可控队伍的部分恢复；其余存档仍可检查。');
    let nextWorld=new SceneWorld(dosPair.catalog);const nextMap=loadSceneMap(maps,nextWorld.entry(d.sceneId));
    let encounterPose='';
    if(d.sceneId===498&&!d.state.flags.includes(525)){
      try{nextWorld=projectSavedEncounterActors(nextWorld,d,nextMap.grid,frame);encounterPose=' 已恢复战斗1两名原版场景演员的SM坐标/帧/类型。';}
      catch(e){encounterPose=' 两名演员恢复未通过：'+String(e);}
    }
    const p=offsetToTile(nextMap.grid,lead.positionOffset);
    assertRestorable(d.sceneId,nextWorld,{...p,direction:lead.direction});
    frame(lead.spriteId,lead.frameWord&0x3ff);
    catalog=dosPair.catalog;world=nextWorld;activeSource=dosPair.source;
    populateScenes();
    if(!loadScene(d.sceneId))throw new Error('存档场景初始化失败');
    player={...p,direction:lead.direction as Direction,step:0,moving:false};
    scriptAnimation=lead.animation;savedPose=lead;
    scriptLab.restoreState(d.state);el<HTMLInputElement>('vm-seed').value=String(d.state.money);
    render();canvas.focus();
    saveStatus('已部分恢复 DOS 存档：MA 场景基线、主角坐标/朝向/初始帧、金钱、事件标志、变量与原始物品槽。未恢复随行 AI、全部 SM 实体运行时、音频、完整时序。'+encounterPose);
  }catch(e){saveStatus(String(e),true);}
});
el('return-original').addEventListener('click',()=>{
  if(!originalCatalog||scriptLab.busy)return;
  catalog=originalCatalog;world=new SceneWorld(catalog);activeSource=resourceSource;
  populateScenes();loadScene(catalog.ids.includes(27)?27:catalog.ids[0]);
  scriptLab.restoreState({money:1000,flags:[],variables:Array(15).fill(0),recordIds:[],inventory:[]});
  el<HTMLInputElement>('vm-seed').value='1000';saveStatus('已返回原始 MAPA 数据和实验初始状态。');
});
el('export-checkpoint').addEventListener('click',()=>{
  if(!world||!scene||(scriptLab.campaignInDialogue||scriptLab.busy&&!scriptLab.campaignActive)){saveStatus('仅在脚本结束后保存已提交的状态。',true);return;}
  try{
    const checkpoint=scriptLab.campaignCheckpoint??makeCheckpoint(activeSource,world,scene.id,{x:player.x,y:player.y,direction:player.direction,animation:scriptAnimation},scriptLab.committedState);
    const url=URL.createObjectURL(new Blob([JSON.stringify(checkpoint,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=checkpoint.version===3?'OpenTunTown-campaign-v3.json':`OpenTunTown-scene-${scene.id}.json`;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    saveStatus(checkpoint.version===3?'已生成 V3 连续游戏存档：队伍、战后属性、地图、旗标、随行姿态与位置（不是 DOS SAV）。':'已生成 Web JSON 存档（不是 DOS SAV 文件）。');
  }catch(e){saveStatus(String(e),true);}
});
el<HTMLInputElement>('import-checkpoint').addEventListener('change',async e=>{
  const input=e.target as HTMLInputElement,file=input.files?.[0];input.value='';
  if(!file)return;
  if(!catalog||!world||(scriptLab.campaignInDialogue||scriptLab.busy&&!scriptLab.campaignActive)){saveStatus('请先载入相同的资源基线，并结束当前脚本。',true);return;}
  const expectedCatalog=catalog,expectedSource=activeSource,expectedCampaign=JSON.stringify(scriptLab.campaignCheckpoint??null);
  try{
    if(file.size>12*1024*1024)throw new Error('Web 存档文件过大');
    const text=await file.text();
    if(catalog!==expectedCatalog||activeSource!==expectedSource||(scriptLab.campaignInDialogue||scriptLab.busy&&!scriptLab.campaignActive)||
      JSON.stringify(scriptLab.campaignCheckpoint??null)!==expectedCampaign)throw new Error('读取期间场景基线或脚本状态已改变，请重试。');
    const parsed=JSON.parse(text);
    if(parsed?.format==='OpenTunTown-checkpoint'&&parsed.version===4){
      const campaign=ContinuousCampaign.restorePostBattleTwo(text,campaignResources());
      assertRestorable(campaign.status.sceneId,campaign.sceneSnapshot.world,campaign.status.player);
      scriptLab.loadCampaign(campaign);canvas.focus();saveStatus('V4 已恢复：真实第二战胜利、战后操作日志、队伍与物品。');return;
    }
    if(parsed?.format==='OpenTunTown-battle2-victory'){
      const campaign=ContinuousCampaign.restoreBattleTwoVictory(text,campaignResources());
      assertRestorable(campaign.status.sceneId,campaign.sceneSnapshot.world,campaign.status.player);
      scriptLab.loadCampaign(campaign);canvas.focus();saveStatus('独立第二战胜利记录已重放至原 @@；正式 V3 仍保留战前基线。');return;
    }
    if(parsed?.format==='OpenTunTown-recovery-branch'){
      const campaign=ContinuousCampaign.restoreRecoveryBranch(text,campaignResources());
      assertRestorable(campaign.status.sceneId,campaign.sceneSnapshot.world,campaign.status.player);
      scriptLab.loadCampaign(campaign);canvas.focus();saveStatus('独立恢复分支已通过原战斗命令、时钟及步行日志重放；不是正式 V3 存档。');return;
    }
    if(parsed?.version===3){
      const campaign=ContinuousCampaign.restore(text,campaignResources());
      assertRestorable(campaign.status.sceneId,campaign.sceneSnapshot.world,campaign.status.player);
      scriptLab.loadCampaign(campaign);canvas.focus();saveStatus('V3 连续游戏已恢复：真实队伍、战后数值、地图与原旗标、随行位置及姿态。');return;
    }
    if(scriptLab.campaignActive)throw new Error('请先退出连续游戏再读取旧版存档。');
    const restored=restoreCheckpoint(text,expectedSource,expectedCatalog);
    if(restored.state.battle){
      if(!dosPair||!items||!battleAssetsSource)throw new Error('Web 战斗存档需要匹配的原版 SM/ORC/随机流资源。');
      projectProgressSave(dosPair.save,dosPair.battleSource,restored.state.battle,items);
      const key=restored.state.battle.completed[0];
      if(key){
        const e=restored.world.entry(key==='498/1'?498:78),slots=verifyBattleOneScene(e);
        if(slots.some(i=>e.entities.records[i].field08!==3)||!restored.state.flags.includes(525))
          throw new Error('Web 战斗存档的剧情标志或实体状态不一致。');
      }
    }
    assertRestorable(restored.sceneId,restored.world,restored.player);
    world=restored.world;
    if(!loadScene(restored.sceneId))throw new Error('Web 存档场景初始化失败');
    player={x:restored.player.x,y:restored.player.y,direction:restored.player.direction as Direction,step:0,moving:false};
    scriptAnimation=restored.player.animation;
    scriptLab.restoreState(restored.state);el<HTMLInputElement>('vm-seed').value=String(restored.state.money);
    render();canvas.focus();saveStatus('Web 存档已恢复：角色位置、游戏变量、物品、金钱与已提交的场景编辑。');
  }catch(err){saveStatus(String(err),true);}
});
el<HTMLInputElement>('dos-files').addEventListener('change',e=>{
  saveFiles.clear();
  for(const f of Array.from((e.target as HTMLInputElement).files??[])){
    const name=f.name.toUpperCase();if(/^(SM|MA)\d+\.SAV$/.test(name))saveFiles.set(name,f);
  }
  void inspectDosFiles();
});

const resourceInputs=['folder','install-zip','mapa','mapz','smmap','wsk','chapter-files','orc-file','rng-file','wave-file','dos-files'];
let importing=false;
function setImporting(value:boolean){
  importing=value;if(value){keys.clear();player.moving=false;}
  for(const id of resourceInputs)el<HTMLInputElement>(id).disabled=value;
  el('install-progress').textContent=value?'正在验证本地资源…':'';
}
function showFileList(){
  el('file-list').textContent=wanted.map(n=>`${files.has(n)?'✓':'○'} ${n}`).join('   ');
}
async function addFiles(list:readonly File[],replace=false,sourceLabel='手动选择'){
  const nextFiles=new Map(replace?[]:files),nextSaves=new Map(replace?[]:saveFiles);
  for(const f of list){
    const name=f.name.toUpperCase();
    if(wanted.includes(name)||/^CHNA[0-9A-Z]\.EXE$/.test(name)||['CHAIN.DSK','MAPW.EXE','ORC.EXE','TUNTOWN.EXE','WAV.LSK','V0003.LSK','V0004.LSK'].includes(name))nextFiles.set(name,f);
    else if(/^(SM|MA)\d+\.SAV$/.test(name))nextSaves.set(name,f);
  }
  if(wanted.some(n=>!nextFiles.has(n))){
    if(!replace&&!originalCatalog){for(const [name,f] of nextFiles)files.set(name,f);for(const [name,f] of nextSaves)saveFiles.set(name,f);showFileList();}
    throw new Error('还需要选择：'+wanted.filter(n=>!nextFiles.has(n)).join('、'));
  }
  const ticket=++loadEpoch;say('正在验证本地文件…');
  const b=await Promise.all(wanted.map(n=>nextFiles.get(n)!.arrayBuffer().then(a=>new Uint8Array(a))));
  const nextCatalog=new SceneCatalog(b[0]),nextAnimations=new AnimationCatalog(b[1]),nextMaps=new LskArchive(b[2]),nextWsk=new LskArchive(b[3]);
  const nextId=nextCatalog.ids.includes(27)?27:nextCatalog.ids[0];
  const entry=nextCatalog.entry(nextId),initialMap=loadSceneMap(nextMaps,entry);
  offsetToTile(initialMap.grid,entry.spawnOffset);
  // Preflight the preview actor before touching the current game session.
  for(const d of [0,2,4,6] as const)for(const a of [1,14])for(const f of nextAnimations.walkCycle(a,d))
    new SpriteArchive(nextWsk.decode(f.spriteId)).frame(f.frameIndex);
  const fingerprints=wanted.map((n,i)=>n+':'+fingerprint(b[i]));
  let nextDevelopment:PdaDevelopmentCatalog|undefined,nextCombination:PdaCombinationCatalog|undefined;
  let nextItems:ItemCatalog|undefined,nextJournal:JournalCatalog|undefined,nextFont:ChainFont|undefined;
  let nextWave:WaveArchive|undefined,waveError:string|undefined,nextMovie:Uint8Array|undefined,nextTrainingMovie:Uint8Array|undefined;
  let orcHash='',rngHash='',mapwHash='';
  let nextBehavior:RiceBehaviorProgram|undefined,nextWaypoints:RiceWaypointProgram|undefined,nextGhost:GhostBehaviorProgram|undefined;
  let nextBattle:BattleCatalog|undefined,nextStream:Uint8Array|undefined,battleError:string|undefined,rngError:string|undefined,itemError:string|undefined;
  const nextChapters=new Map<number,ChapterScripts>(),warnings:string[]=[];
  try{nextItems=new ItemCatalog(b[1]);}catch(e){itemError=String(e);warnings.push('MAPZ items: '+itemError);}
  if(nextItems){try{nextCombination=new PdaCombinationCatalog(b[1],nextItems);}catch(e){warnings.push('MAPZ combination: '+String(e));}}
  try{nextJournal=new JournalCatalog(b[1]);}catch(e){warnings.push('MAPZ journal: '+String(e));}
  for(const [name,file] of [...nextFiles].sort((a,b)=>a[0].localeCompare(b[0]))){
    if(wanted.includes(name))continue;
    try{
      const data=new Uint8Array(await file.arrayBuffer());
      if(/^CHNA[0-9A-Z]\.EXE$/.test(name)){
        nextChapters.set(parseInt(name[4],36),new ChapterScripts(data));fingerprints.push(name+':'+fingerprint(data));
      }else if(name==='WAV.LSK')nextWave=new WaveArchive(data);
      else if(name==='V0003.LSK'){const m=new MovieArchive(data);if(m.count!==475)throw new Error('Unexpected V0003 frame count');m.next(0);nextMovie=data;}
      else if(name==='V0004.LSK'){const m=new MovieArchive(data);if(m.count!==280)throw new Error('Unexpected V0004 frame count');m.next(0);nextTrainingMovie=data;}
      else if(name==='TUNTOWN.EXE'){nextStream=readRandomStream(data);rngHash=fingerprint(nextStream);if(nextItems){try{nextDevelopment=new PdaDevelopmentCatalog(data,nextItems);}catch(e){warnings.push('PDA development: '+String(e));}}}
      else if(name==='MAPW.EXE'){nextBehavior=new RiceBehaviorProgram(data);nextWaypoints=new RiceWaypointProgram(data);nextGhost=new GhostBehaviorProgram(data);mapwHash=fingerprint(data);}
      else if(name==='ORC.EXE'){nextBattle=new BattleCatalog(data);orcHash=fingerprint(data);}
      else if(name==='CHAIN.DSK'){nextFont=new ChainFont(data);fingerprints.push(name+':'+fingerprint(data));}
    }catch(e){
      warnings.push(name+': '+String(e));
      if(name==='TUNTOWN.EXE')rngError=String(e);
      if(name==='ORC.EXE')battleError=String(e);
      if(name==='WAV.LSK')waveError=String(e);
    }
  }
  if(ticket!==loadEpoch)return;
  // Commit the staged installation only after required-resource preflight.
  // Optional unsupported files are reported, not mixed with previous assets.
  ++saveEpoch;
  scriptLab.cancel('重新载入资源：本轮脚本已取消。');
  files.clear();saveFiles.clear();for(const [n,f] of nextFiles)files.set(n,f);for(const [n,f] of nextSaves)saveFiles.set(n,f);
  showFileList();
  catalog=nextCatalog;originalCatalog=nextCatalog;world=new SceneWorld(nextCatalog);
  draftWorld=undefined;scene=undefined;map=undefined;collision=undefined;npcSequences.clear();
  loadedDevelopment=nextDevelopment;loadedCombination=nextCombination;
  animations=nextAnimations;maps=nextMaps;wsk=nextWsk;items=nextItems;chainFont=nextFont;
  waveLab.setArchive(nextWave,waveError);movieLab.setArchive(nextMovie,nextTrainingMovie);loadedTrainingMovie=nextTrainingMovie;scriptLab.setItems(items);battleLab.setItems(items);scriptLab.setJournal(nextJournal);
  el('item-info').textContent=items?`${items.count} 个目录项 · ${items.uniqueCount} 个不同定义`:itemError??'未读取';
  if(items)showItem();
  chapters.clear();for(const [id,ch] of nextChapters)chapters.set(id,ch);
  loadedBehavior=nextBehavior;loadedWaypoints=nextWaypoints;loadedGhost=nextGhost;loadedBattle=nextBattle;loadedRandomStream=nextStream;battleLab.setCatalog(nextBattle,battleError);battleLab.setRandom(nextStream,rngError);
  const select=el<HTMLSelectElement>('chapter');select.replaceChildren();
  for(const chapter of [...chapters.keys()].sort((a,b)=>a-b)){
    const o=document.createElement('option');o.value=String(chapter);o.textContent=chapterFilename(chapter);select.append(o);
  }
  resourceSource=fingerprints.join('|');activeSource=resourceSource;
  battleAssetsSource=orcHash&&rngHash?'ORC:'+orcHash+'|RNG:'+rngHash:'';
  campaignSource=mapwHash&&battleAssetsSource?resourceSource+'|MAPW:'+mapwHash+'|'+battleAssetsSource:'';
  scriptLab.restoreState({money:1000,flags:[],variables:Array(15).fill(0),recordIds:[],inventory:[]});scriptLab.refreshResources();
  el('script-info').textContent=`${chapters.size} chapters · ${chainFont?chainFont.count+' bitmap glyphs':'no CHAIN.DSK'}`;
  groups.clear();frames.clear();cycles.clear();sceneSelect.replaceChildren();
  for(const id of catalog.ids){const e=catalog.entry(id),o=document.createElement('option');o.value=String(id);o.textContent=`${id} · ${e.name||'(unnamed)'} [${e.mapBlock}/${e.gridIndex}]`;sceneSelect.append(o);}
  sceneSelect.disabled=false;sceneSelect.value=String(nextId);loadScene(nextId);
  el<HTMLButtonElement>('return-original').disabled=false;
  el<HTMLButtonElement>('export-checkpoint').disabled=false;
  el<HTMLInputElement>('import-checkpoint').disabled=false;
  el('install-source').textContent=`${sourceLabel} · 已读取 ${files.size} 个引擎资源 · ${saveFiles.size} 个存档文件${warnings.length?' · '+warnings.length+' 个可选资源警告':''}`;
  el('install-warnings').textContent=warnings.join('\n');
  await inspectDosFiles();
}
async function importSelection(input:HTMLInputElement,mode:'folder'|'zip'|'manual'){
  if(importing||!input.files?.length)return;
  const chosen=Array.from(input.files);input.value='';
  setImporting(true);
  try{
    if(mode==='folder'){
      const selected=selectOriginalInstall(chosen.map(f=>({path:f.webkitRelativePath||f.name,value:f})));
      await addFiles(selected.files.map(f=>f.value),true,'文件夹：'+(selected.root||'根目录'));
    }else if(mode==='zip'){
      const selected=await readInstallZip(chosen[0],(done,total,name)=>{el('install-progress').textContent=`ZIP 校验 ${done}/${total} ${name}`;});
      const resources=selected.files.map(f=>new File([f.blob],f.name));
      await addFiles(resources,true,'ZIP：'+chosen[0].name);
    }else await addFiles(chosen);
  }catch(e){say(String(e),true);el('install-warnings').textContent=String(e);}
  finally{setImporting(false);}
}
el<HTMLInputElement>('folder').addEventListener('change',e=>void importSelection(e.target as HTMLInputElement,'folder'));
el<HTMLInputElement>('install-zip').addEventListener('change',e=>void importSelection(e.target as HTMLInputElement,'zip'));
for(const id of ['mapa','mapz','smmap','wsk','chapter-files','orc-file','rng-file','wave-file'])
  el<HTMLInputElement>(id).addEventListener('change',e=>void importSelection(e.target as HTMLInputElement,'manual'));
ctx.fillStyle='#1f2e2a';ctx.fillRect(0,0,320,200);
ctx.fillStyle='#e6c285';ctx.font='12px monospace';ctx.textAlign='center';ctx.fillText('OpenTunTown / Scene Lab',160,94);
ctx.fillStyle='#b2bcb2';ctx.font='9px monospace';ctx.fillText('Load your original game files',160,110);

canvas.addEventListener('click',event=>{
 if(!scriptLab.campaignActive)return;
 const rect=canvas.getBoundingClientRect();
 const x=Math.floor((event.clientX-rect.left)*320/rect.width),y=Math.floor((event.clientY-rect.top)*200/rect.height);
 if(scriptLab.clickCampaign70(x,y))event.preventDefault();
});
