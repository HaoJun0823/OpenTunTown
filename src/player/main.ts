import {OriginalGameResources,type OriginalGameSession} from '../core/scene/OriginalGame.js';
import {renderOriginalGameFrame} from '../core/scene/OriginalGameFrame.js';
import {readInstallZip} from '../core/resource/InstallZip.js';
import {selectOriginalInstall} from '../core/resource/OriginalInstall.js';
import {alive} from '../core/battle/BattleRuntime.js';
import type {PathDirection} from '../core/scene/CinematicPath.js';
const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const canvas=get<HTMLCanvasElement>('screen'),ctx=canvas.getContext('2d')!;
canvas.tabIndex=0;
const overlay=get('screen-dialogue');
const status=get('status'),actions=get('actions'),rooms=get<HTMLSelectElement>('rooms');
let resources:OriginalGameResources|undefined,session:OriginalGameSession|undefined,busy=false,auto=false;
function button(label:string,fn:()=>void){const b=document.createElement('button');b.textContent=label;
 b.onclick=()=>perform(fn);actions.append(b);}
function perform(fn:()=>void){
 try{fn();render();}catch(e){auto=false;status.textContent=String(e);}
}
function start(mode:'boot'|'diagnostic'){
 if(!resources)return;auto=false;
 session=mode==='boot'?resources.boot():resources.diagnosticRoom(Number(rooms.value));
}
function render(){
 actions.replaceChildren();overlay.hidden=true;if(!session||!resources)return;
 const s=session.displayWorld,e=session.event,layers=session.screenText,frame=renderOriginalGameFrame(resources,s,session.movieFrame,layers);
 if(layers.some(l=>l.panel))auto=false;
 ctx.putImageData(new ImageData(new Uint8ClampedArray(frame.rgba),320,200),0,0);
 const p=s.chnaParty!.slots[4],c=s.globals.worldTime;
 const message=[session.mode==='boot'?'原启动':'独立地图诊断',
  '场景 '+s.entryId+' · '+s.world.entry(s.entryId).name,'时间 '+c.hour+':'+String(c.minute).padStart(2,'0'),
  'HP '+p.hp+'/'+p.maxHp+' · MP '+p.mp+'/'+p.maxMp+' · 金钱 '+session.displayScript.money,
  '已提交脚本 '+session.completedScripts.length+' · 普通帧 '+session.frameCount];
 for(const layer of layers)message.push(layer.text);
 if(frame.unprepared)message.push('未初始化可见演员 '+frame.unprepared+'（仅绘制已验证姿态）');
 if(session.phase==='stopped'){auto=false;message.push('安全停止：'+session.reason);}
 else if(session.phase==='menu'){
  auto=false;const menu=session.titleMenu!;
  overlay.style.left=(99/320*100)+'%';overlay.style.top=(77/200*100)+'%';
  overlay.style.maxWidth='none';overlay.textContent=menu.labels.join('\n');overlay.hidden=false;
  message.push('原标题菜单；新游戏可选，原存档选择尚未迁移。');
  button(menu.labels[0],()=>session!.selectTitle(0));
  const unavailable=document.createElement('button');unavailable.textContent=menu.labels[1];unavailable.disabled=true;actions.append(unavailable);
 }
 else if(session.phase==='field'){
  button('更新一帧',()=>session!.tick());
  message.push('左键点击可交谈人物，空格面向交谈，右键单轴移动；对话后先更新一帧。');
  button('面向交谈',()=>session!.talk());
  const hit=session.events.find(e=>e.kind==='region-contact');
  if(hit?.kind==='region-contact')message.push('原区域 '+hit.scene+' / '+hit.region.index+' · '+hit.region.action.kind);
  for(const [label,dir] of [['↑',0],['←',4],['↓',2],['→',6]] as const)button(label,()=>session!.tick(dir));
 }else if(e?.kind==='map-image'){
  message.push('原图像组 '+e.archive+' · 下一帧 '+e.nextFrame+' · 剩余 '+e.remaining);
  button('下一图像帧',()=>session!.advance());
  button(auto?'暂停自动更新':'连续播放（预览）',()=>{auto=!auto;});
 }else if(e?.kind==='movie'){
  message.push('原影片 V'+String(e.archive).padStart(4,'0')+' · 下一帧 '+e.nextFrame+' · 剩余 '+e.remaining);
  button('下一影片帧',()=>session!.advance());
  button(auto?'暂停自动更新':'连续播放（预览）',()=>{auto=!auto;});
 }else if(e?.kind==='dialogue'){
  auto=false;message.push(e.text);
  if((frame.mode==='map-image'||frame.mode==='movie')&&e.instruction.screenPosition){
   const {x,y}=e.instruction.screenPosition;
   const width=Math.min(320,e.instruction.width*16),height=Math.min(200,e.instruction.lines*16);
   overlay.style.left=(Math.max(0,Math.min(320-width,x-width/2))/320*100)+'%';
   overlay.style.top=(Math.max(0,Math.min(200-height,y))/200*100)+'%';
   overlay.style.maxWidth=(width/320*100)+'%';
   overlay.textContent=e.text;overlay.hidden=false;
   button('继续',()=>session!.advance());
  }else button('继续',()=>session!.advance());
 }
 else if(e?.kind==='wait'){
  message.push(e.requiresWorldUpdate?'原脚本地图更新':'原计时等待 '+e.ticks+'（手动或预览节拍）');
  if(layers.some(l=>l.panel)&&e.inputInterruptible)button('确认面板',()=>session!.advance());
  else button('继续',()=>session!.advance());
  if(!layers.some(l=>l.panel))button(auto?'暂停自动更新':'连续更新（预览）',()=>{auto=!auto;});
 }else if(e?.kind==='choice'){auto=false;e.options.forEach((o,i)=>button(o.label,()=>session!.advance(i)));}
 else if(e?.kind==='battle'){
  auto=false;message.push('原战斗 '+e.encounterId+' · 数值界面 / 原动作脚本实验入口（尚非完整战斗动画）');
  const b=session.battle;
  if(!b){
   button('进入原动作战斗（连续GF）',()=>{session!.beginBattle().enableNativeFrames();});
   button('进入战斗（数值兼容）',()=>{session!.beginBattle();});
  }
  else{
   const v=b.snapshot;
   message.push([...v.party,...v.enemies].filter(a=>a.active).map(a=>a.key+' / '+a.entityId+' HP '+a.hp).join(' · '));
   if(b.nativeFramesEnabled){
     const c=b.nativeFrameSnapshot!;
     message.push('连续GF · 等待更新 '+c.idleUpdates+' / 动作更新 '+c.actionUpdates+' / GF '+(c.idleDraws+c.actionDraws));
   }
   const native=b.lastPhase15Action;
   if(native)message.push('最近原动作 '+native.actionId+' · '+native.callbacks+'次续接 / '+native.frames+'个GF帧 / '+native.hits+'次命中');
   if(v.blocked)message.push(v.blocked.reason);
   else if(v.outcome)button('执行原战果续演',()=>session!.resumeBattle());
   else if(v.ready.party){
    for(const a of v.enemies.filter(alive)){
      if(b.phase15Available)button('原动作 · 攻击 '+a.entityId,()=>{b.scriptedAttack(a.key);b.complete();});
      if(!b.nativeFramesEnabled)button('攻击（数值模式） '+a.entityId,()=>{b.attack(a.key);b.complete();});
    }
    // Experimental, explicit original phase15 route. Labels use
    // the actual item directory; no scene, skill or actor allowlist.
    for(const c of b.phase15StockChoices(true)){
      const label=c.target==='FALL'?'全体敌方':c.target==='ABCD'?'全体我方':c.target;
      button('原动作 '+c.name+' → '+label+(c.skill?'（MP '+c.mpCost+'）':''),()=>{b.scriptedStock(c.id,c.target,c.skill,true);b.complete();});
    }
    // The original PDA/menu and real frame pacing are still pending.
   }else if(v.ready.enemy){
     if(b.phase15Available)button('原动作 · 敌方 AI',()=>{const q=b.scriptedEnemy(true,true);if(q.kind!=='blocked')b.complete();});
     if(!b.nativeFramesEnabled)button('执行敌方行动（数值模式）',()=>{const q=b.enemy();if(q.kind!=='blocked')b.complete();});
   }
   else button('推进计量槽',()=>{b.advance(10000);});
  }
 }
 status.textContent=message.join('\n');
}
const folder=get<HTMLInputElement>('folder'),zip=get<HTMLInputElement>('zip');
const boot=get<HTMLButtonElement>('boot'),diagnostic=get<HTMLButtonElement>('diagnostic');
const options={allMovies:true,excludeSaves:true} as const;
async function loadInstallation(read:()=>Promise<{name:string;blob:Blob}[]>){
 if(busy)return;busy=true;auto=false;session=undefined;resources=undefined;
 folder.disabled=zip.disabled=boot.disabled=diagnostic.disabled=true;
 actions.replaceChildren();overlay.hidden=true;rooms.replaceChildren();ctx.clearRect(0,0,canvas.width,canvas.height);
 try{
  const source=await read(),data=new Map<string,Uint8Array>();let n=0;
  for(const f of source){status.textContent='读取原资源 '+(++n)+'/'+source.length+' · '+f.name;data.set(f.name,new Uint8Array(await f.blob.arrayBuffer()));}
  const loaded=new OriginalGameResources(data);
  for(const id of loaded.catalog.ids){
   const en=loaded.catalog.entry(id),o=document.createElement('option');o.value=String(id);o.textContent=id+' · '+en.name;rooms.append(o);
  }
  resources=loaded;rooms.value='200';boot.disabled=diagnostic.disabled=false;
  status.textContent='已读取原资源；请选择原启动流程，或明确的独立地图诊断。';
 }catch(err){status.textContent=String(err);}
 finally{busy=false;folder.disabled=zip.disabled=false;folder.value=zip.value='';}
}
folder.onchange=()=>{
 const files=Array.from(folder.files??[]);if(!files.length)return;
 void loadInstallation(async()=>selectOriginalInstall(files.map(f=>({path:f.webkitRelativePath||f.name,value:f})),options)
   .files.map(f=>({name:f.name,blob:f.value})));
};
zip.onchange=()=>{
 const file=zip.files?.[0];if(!file)return;
 void loadInstallation(async()=>{
  status.textContent='检查 ZIP 目录…';
  return (await readInstallZip(file,(done,total,name)=>{
   status.textContent='校验 ZIP 原资源 '+done+'/'+total+' · '+name;
  },options)).files;
 });
};
get('boot').onclick=()=>perform(()=>start('boot'));
get('diagnostic').onclick=()=>perform(()=>start('diagnostic'));
function nativePointer(e:MouseEvent){
 const r=canvas.getBoundingClientRect();
 return {x:Math.floor((e.clientX-r.left)*320/r.width),y:Math.floor((e.clientY-r.top)*200/r.height)};
}
let canvasPointerHeld=false;
canvas.addEventListener('pointerdown',e=>{
 if(!session||session.phase==='stopped')return;
 canvasPointerHeld=true;session.sampleMouseButtons(e.buttons&7);
});
window.addEventListener('pointermove',e=>{
 if(canvasPointerHeld&&session&&session.phase!=='stopped')session.sampleMouseButtons(e.buttons&7);
});
window.addEventListener('pointerup',e=>{
 if(!canvasPointerHeld)return;
 if(session&&session.phase!=='stopped')session.sampleMouseButtons(e.buttons&7);
 canvasPointerHeld=!!(e.buttons&7);
});
function releaseCanvasPointer(){
 if(canvasPointerHeld&&session&&session.phase!=='stopped')session.sampleMouseButtons(0);
 canvasPointerHeld=false;
}
window.addEventListener('pointercancel',releaseCanvasPointer);
window.addEventListener('blur',releaseCanvasPointer);
canvas.addEventListener('click',e=>{
 if(!session)return;
 const {x,y}=nativePointer(e);
 if(session.phase==='menu'){
  // Original title hit range at 14698..146DF, upper row only.
  if(x>=99&&x<=212&&y>=77&&y<97)perform(()=>session!.selectTitle(0));
 }else if(session.phase==='field')perform(()=>session!.interact(x,y));
});
canvas.addEventListener('contextmenu',e=>{
 e.preventDefault();
 if(session?.phase!=='field')return;
 const {x,y}=nativePointer(e);perform(()=>session!.mouseMove(x,y));
});
window.addEventListener('keydown',e=>{
 if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||e.target instanceof HTMLButtonElement)return;
 if(session?.event?.kind==='wait'&&session.event.inputInterruptible&&session.screenText.some(l=>l.panel)&&
    (e.key==='Enter'||e.key===' ')){e.preventDefault();perform(()=>session!.advance());return;}
 if(session?.phase!=='field')return;
 if(e.key===' '){e.preventDefault();perform(()=>session!.talk());return;}
 const d:Record<string,PathDirection>={ArrowUp:0,ArrowDown:2,ArrowLeft:4,ArrowRight:6};
 if(d[e.key]!==undefined){e.preventDefault();perform(()=>session!.tick(d[e.key]));}
});
window.setInterval(()=>{
 if(!auto||!session||busy)return;
 const e=session.event;
 if(session.phase!=='stopped'&&(e?.kind==='movie'||e?.kind==='map-image'||e?.kind==='wait'))perform(()=>session!.advance());
 else auto=false;
},60);
