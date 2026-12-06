import {projectMoviePortrait} from '../core/graphics/ScreenText.js';
import {OriginalGameResources,type OriginalGameSession} from '../core/scene/OriginalGame.js';
import {renderOriginalGameFrame,renderOriginalBattleFrame} from '../core/scene/OriginalGameFrame.js';
import {readInstallZip} from '../core/resource/InstallZip.js';
import {selectOriginalInstall} from '../core/resource/OriginalInstall.js';
import type {NativeBattleIntent} from '../core/scene/ChnaBattleSession.js';
import {alive,type RuntimeActor} from '../core/battle/BattleRuntime.js';
import type {PathDirection} from '../core/scene/CinematicPath.js';

import {OriginalAudioPlayer} from './OriginalAudioPlayer.js';

import type {OriginalBattleVisualFrame} from '../core/battle/OriginalBattleView.js';
import {animationAudioCue} from '../core/scene/OriginalAudio.js';

import {scale2xRgba} from './DisplayFilters.js';
import {checkPlayerInstall} from './PlayerInstallPreflight.js';
import type {BattleRewardOptions,RewardMultiplier} from '../core/battle/BattleSettlement.js';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const BUILD=Number(get('build-version').dataset.build);
const canvas=get<HTMLCanvasElement>('screen'),ctx=canvas.getContext('2d')!;
const filtered=get<HTMLCanvasElement>('filtered-screen'),filteredCtx=filtered.getContext('2d')!;
const filterBuffer=new Uint8ClampedArray(640*400*4);
if(!Number.isSafeInteger(BUILD)||BUILD<1)throw new Error('Invalid player build identity');
const overlay=get('screen-dialogue'),actions=get('actions'),dialogue=get('dialogue'),board=get('battle-board'),
 status=get('status'),notice=get('notice'),rooms=get<HTMLSelectElement>('rooms'),manualInput=get<HTMLInputElement>('manual'),
 folder=get<HTMLInputElement>('folder'),zip=get<HTMLInputElement>('zip'),boot=get<HTMLButtonElement>('boot'),
 diagnostic=get<HTMLButtonElement>('diagnostic'),developer=get<HTMLDetailsElement>('developer');
const checkpointInput=get<HTMLInputElement>('checkpoint-file'),saveProgress=get<HTMLButtonElement>('save-progress'),loadProgress=get<HTMLButtonElement>('load-progress-file');
const audio=new OriginalAudioPlayer((text,state)=>{
 get('audio-status').textContent=text;
 get('audio-strip').dataset.state=state;
 get('sound').textContent=state==='muted'?'取消静音':state==='locked'?'开启声音':'静音';
});
let textSize=1;
const textSizes=[{label:'小',scene:3.4375,dialogue:14},{label:'标准',scene:4.0625,dialogue:17},{label:'大',scene:4.6875,dialogue:20}];
function applyTextSize(){
 const q=textSizes[textSize];
 document.documentElement.style.setProperty('--scene-font',q.scene+'cqw');
 document.documentElement.style.setProperty('--dialogue-font',q.dialogue+'px');
 get('text-size').textContent='文字：'+q.label;
}
get('text-size').onclick=()=>{textSize=(textSize+1)%textSizes.length;applyTextSize();if(session&&resources&&!busy)try{render();}catch(e){showError(e);}};
get('sound').onclick=()=>{
 const q=audio.snapshot();
 if(q.muted)audio.toggleMute();else if(q.state!=='running')audio.unlock();else audio.toggleMute();
};
get<HTMLInputElement>('volume').oninput=e=>audio.setVolume(Number((e.target as HTMLInputElement).value)/100);
applyTextSize();
window.setInterval(()=>audio.pump(),50);
let resources:OriginalGameResources|undefined,session:OriginalGameSession|undefined;
type DisplayFilter='pixel'|'scale2x'|'smooth'|'crt';
type MarkerStyle='subtle'|'native';
const preferenceKey='OpenTunTown.player.preferences.v1';
const defaults=()=>({filter:'pixel' as DisplayFilter,markers:'subtle' as MarkerStyle,rewards:{experience:1,money:1,creative:1} as BattleRewardOptions});
let preferences=defaults();
try{
 const p=JSON.parse(localStorage.getItem(preferenceKey)??'null');
 if(p){
   if(['pixel','scale2x','smooth','crt'].includes(p.filter))preferences.filter=p.filter;
   if(['subtle','native'].includes(p.markers))preferences.markers=p.markers;
   for(const key of ['experience','money','creative'] as const){
     if([1,2,3,5].includes(p.rewards?.[key]))preferences.rewards[key]=p.rewards[key];
   }
 }
}catch{/* file origins/private browsing may prohibit persistence */}
function persistPreferences(){try{localStorage.setItem(preferenceKey,JSON.stringify(preferences));}catch{/* optional device persistence */}}
function applyRewardPreferences(){
 if(resources)resources.battleResources.rewardOptions={...preferences.rewards};
}
function paintFilter(rgba?:Uint8ClampedArray){
 canvas.parentElement!.dataset.filter=preferences.filter;
 filtered.hidden=preferences.filter!=='scale2x';
 if(!filtered.hidden){
   scale2xRgba(rgba??ctx.getImageData(0,0,320,200).data,320,200,filterBuffer);
   filteredCtx.putImageData(new ImageData(filterBuffer,640,400),0,0);
 }
}
function syncPreferences(){
 get<HTMLSelectElement>('display-filter').value=preferences.filter;
 get<HTMLSelectElement>('material-markers').value=preferences.markers;
 for(const key of ['experience','money','creative'] as const)get<HTMLSelectElement>('reward-'+key).value=String(preferences.rewards[key]);
 applyRewardPreferences();paintFilter();
}
get<HTMLSelectElement>('display-filter').onchange=e=>{
 preferences.filter=(e.target as HTMLSelectElement).value as DisplayFilter;persistPreferences();paintFilter();
};
get<HTMLSelectElement>('material-markers').onchange=e=>{
 preferences.markers=(e.target as HTMLSelectElement).value as MarkerStyle;persistPreferences();
 if(session&&resources&&!busy)try{render();}catch(err){showError(err);}
};
for(const key of ['experience','money','creative'] as const)get<HTMLSelectElement>('reward-'+key).onchange=e=>{
 preferences.rewards[key]=Number((e.target as HTMLSelectElement).value) as RewardMultiplier;
 persistPreferences();applyRewardPreferences();record('下一场胜利收益设置 '+JSON.stringify(preferences.rewards));
};
get('reset-settings').onclick=()=>{
 preferences=defaults();persistPreferences();syncPreferences();
 if(session&&resources&&!busy)try{render();}catch(err){showError(err);}
};
syncPreferences();
function syncHitDisplay(){
 const button=get<HTMLButtonElement>('hit-display');
 button.disabled=!resources||!!session?.battle||busy;
 button.textContent='命中：'+(resources?.battleResources.registers.hitDisplayMode==='bars'?'血条':'数字');
}
get('hit-display').onclick=()=>{
 if(!resources||session?.battle||busy)return;
 const r=resources.battleResources.registers;
 r.hitDisplayMode=r.hitDisplayMode==='bars'?'numbers':'bars';
 syncHitDisplay();record('切换下场战斗命中显示：'+r.hitDisplayMode);
};
let busy=false,manual=false,paused=false,fast=false,failed:string|undefined,previewAuto=false;
let activeSelection=false;
get('battle-clock').onclick=()=>{
 activeSelection=!activeSelection;
 get('battle-clock').textContent=activeSelection?'战斗：持续':'战斗：等待';
 record('战斗选择时钟：'+(activeSelection?'持续':'等待'));
};
let actionKey='',titleKey='',recentAction='';
let battlePlayback:OriginalBattleVisualFrame[]=[],playbackIndex=0,shownBattleFrame:OriginalBattleVisualFrame|undefined;
function clearBattlePlayback(){battlePlayback=[];playbackIndex=0;shownBattleFrame=undefined;}
function advanceBattlePlayback(){
 if(playbackIndex>=battlePlayback.length){clearBattlePlayback();return;}
 shownBattleFrame=battlePlayback[playbackIndex++];
 audio.dispatch(shownBattleFrame.sounds.map(animationAudioCue));
}
let installLabel='',sequence=0;
const journal:{n:number;time:string;intent:string;before?:object;after?:object;error?:string}[]=[];
const heldKeys=new Map<string,PathDirection>();
let canvasPointerHeld=false,touchMoveMode=false;
const options={allMovies:true,excludeSaves:true} as const;
const yieldUI=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
const hex=(n:number)=>'0x'+n.toString(16).toUpperCase();
function position(){
 const s=session;
 if(!s)return undefined;
 const w=s.displayWorld,e=s.event,b=s.battle?.snapshot;
 return {mode:s.mode,phase:s.phase,scene:w.entryId,leader:w.leader?.offset,frames:s.frameCount,
   committedScripts:s.completedScripts.length,request:w.pendingScript??s.committedWorld.pendingScript,
   event:e?.kind,battle:b?{encounter:b.encounterId,ticks:b.ticks,actions:b.actions,outcome:b.outcome}:undefined};
}
function record(intent:string,before?:object,error?:string){
 journal.push({n:++sequence,time:new Date().toISOString(),intent,before,after:position(),error});
 if(journal.length>160)journal.shift();
}
function clearHeld(){
 heldKeys.clear();
 if(canvasPointerHeld&&session&&session.phase!=='stopped')try{session.sampleMouseButtons(0);}catch{/* old session is already stopping */}
 canvasPointerHeld=false;
}
function setManual(value:boolean){
 clearHeld();manual=value;manualInput.checked=value;paused=false;audio.setPaused(false);previewAuto=false;actionKey='';
}
function showError(error:unknown){
 failed=String(error);paused=true;audio.setPaused(true);previewAuto=false;clearHeld();
 notice.textContent='游戏已暂停\n'+failed+'\n可以导出问题报告，或返回标题。不会自动跳过未实现的逻辑。';
 notice.hidden=false;
}
function perform(intent:string,fn:()=>void,log=true){
 if(busy||!session||battlePlayback.length||session.battle?.actionRunning||paused&&!manual)return;
 const before=log?position():undefined;
 try{
   fn();
   audio.dispatch(session.drainAudio());
   if(battlePlayback.length&&playbackIndex===0)advanceBattlePlayback();
   if(session.phase==='stopped')showError(session.reason??'原引擎停止');
   if(log)record(intent,before,failed);
   render();
 }catch(e){showError(e);record(intent,before,String(e));renderFailure();}
}
function renderFailure(){
 saveProgress.disabled=true;
 actions.replaceChildren();actionKey='';
 get('game-context').textContent='游戏暂停 · 可导出问题报告';
 get('pause').textContent='继续游戏';
 status.textContent=(failed??'未知错误')+'\n'+JSON.stringify(position(),null,2);
}
function showGame(visible:boolean){
 if(!visible){setImmersive(false);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});}
 get('loader').hidden=visible;get('player').hidden=!visible;get('toolbar').hidden=!visible;
 get('checkpoint-status').hidden=true;
 get('help').hidden=!visible;get('audio-strip').hidden=!visible;get('player-settings').hidden=!visible;get('developer-toggle').hidden=!visible;
 developer.hidden=!visible;if(!visible)developer.open=false;
}
function resetSession(){
 get('checkpoint-status').hidden=true;checkpointInput.value='';
 audio.reset();clearBattlePlayback();clearHeld();paused=false;previewAuto=false;failed=undefined;notice.hidden=true;actionKey=titleKey='';
 overlay.hidden=true;overlay.replaceChildren();board.hidden=true;dialogue.hidden=true;
 actions.replaceChildren();recentAction='';journal.length=0;sequence=0;
}
function actionButton(label:string,fn:()=>void,primary=false,disabled=false){
 const b=document.createElement('button');b.textContent=label;b.disabled=disabled;
 if(primary)b.className='primary';
 b.onclick=()=>perform(label,fn);actions.append(b);return b;
}
function updateActions(key:string,build:()=>void){
 if(key===actionKey)return;
 actionKey=key;actions.replaceChildren();build();
}
function setDialogue(text?:string){
 dialogue.textContent=text??'';dialogue.hidden=!text;
}
function showTitle(){
 const menu=session!.titleMenu!,key=menu.labels.join('|');
 if(titleKey!==key||overlay.hidden){
   overlay.replaceChildren();overlay.className='title-menu';
   overlay.style.left=(99/320*100)+'%';overlay.style.top=(77/200*100)+'%';
   overlay.style.maxWidth='none';overlay.style.width='';overlay.style.height='';
   menu.labels.forEach((label,i)=>{
     const b=document.createElement('button');b.textContent=label;
     b.setAttribute('aria-label',i===0?'开始游戏':'继续旅程（读取本地进度）');
     b.title=i===0?'开始新的冒险':'读取 OpenTunTown 地图进度（非 DOS 存档）';
     b.onclick=()=>{audio.unlock();if(i===0)perform('开始游戏',()=>session!.selectTitle(0));else chooseCheckpoint();};overlay.append(b);
   });
   titleKey=key;
 }
 overlay.hidden=false;
}
function drawMovieDialogue(e:Extract<NonNullable<OriginalGameSession['event']>,{kind:'dialogue'}>){
 const pos=e.instruction.screenPosition;if(!pos)return;
 const width=Math.min(320,e.instruction.width*16),height=Math.min(200,e.instruction.lines*16);
 const portrait=e.instruction.opcode===0x4f&&e.instruction.portraitWords.length?projectMoviePortrait(e.instruction):undefined;
 overlay.className='movie-text';overlay.style.left=(Math.max(0,Math.min(320-width,portrait?.textX??pos.x-width/2))/320*100)+'%';
 overlay.style.top=(Math.max(0,Math.min(200-height,portrait?.textY??pos.y))/200*100)+'%';
 overlay.style.maxWidth=(width/320*100)+'%';overlay.style.width=(width/320*100)+'%';
 overlay.style.height=(height/200*100)+'%';overlay.textContent=e.text;overlay.hidden=false;
 // The original text uses a fixed glyph box. Keep an accessible
 // external dialogue when browser font metrics exceed that box.
 if(overlay.scrollHeight>overlay.clientHeight+2){overlay.hidden=true;setDialogue(e.text);}

}
function renderBattleBoard(roster:RuntimeActor[],ready:string|undefined,native:boolean){
 board.hidden=false;board.replaceChildren();
 const info=document.createElement('p');
 info.textContent=(recentAction?recentAction+' · ':'')+(native?'原动作战斗':'数值兼容战斗')+' · 原资源战斗画面预览';
 const columns=document.createElement('div');columns.className='combatants';board.append(info,columns);
 for(const [side,label] of [['party','我方'],['enemy','敌方']] as const){
   const col=document.createElement('section');col.className='combat-side';
   const h=document.createElement('h3');h.textContent=label;col.append(h);
   for(const a of roster.filter(a=>a.active&&a.side===side)){
     const card=document.createElement('div');card.className='combatant'+(a.key===ready?' ready':'')+(!alive(a)?' dead':'');
     const name=document.createElement('b');name.textContent=a.name||('角色 '+a.entityId);card.append(name);
     const hp=document.createElement('small');hp.textContent='HP '+a.hp+'/'+a.maxHp+(a.flags&8&&a.shownHp!==a.hp?' → '+a.shownHp:'')+(a.mp===undefined?'':' · MP '+a.mp+'/'+a.maxMp)+(a.nativeExit?' · 退出中':a.delayUpdates?' · 迟滞':!alive(a)?' · 离场':a.flags&0x40000?' · 防御':a.flags&0x20000?' · 休息':'');
     card.append(hp);
     for(const [value,max,cl] of [[a.hp,a.maxHp,'meter'],[a.gauge,a.gaugeCap,'meter gauge']] as const){
       const meter=document.createElement('div'),fill=document.createElement('span');
       meter.className=cl;fill.style.width=(Math.max(0,Math.min(1,max?value/max:0))*100)+'%';
       meter.append(fill);card.append(meter);
     }
     col.append(card);
   }
   columns.append(col);
 }
}
function describeAction(a:import('../core/battle/BattleRuntime.js').BattleAction,streamed=false){
 if(!streamed&&session!.battle?.nativeFramesEnabled){
   battlePlayback=session!.drainBattleVisuals();playbackIndex=0;shownBattleFrame=undefined;
 }
 const v=session!.battle!.snapshot,actors=[...v.party,...v.enemies],name=(key:string)=>actors.find(x=>x.key===key)?.name||key;
 const label=a.stance?(a.stance==='defend'?'防御':'休息'):a.sharedSkillUse?.name??a.partyItemUse?.name??a.stockUse?.name??(a.withdrawal?'撤退/迟滞':'攻击');
 recentAction=name(a.source)+' · '+label+(a.result.kind==='damage'?' · 伤害 '+a.result.amount:a.result.kind==='heal'?' · 恢复 '+a.result.amount:a.result.kind==='miss'?' · 未命中':'');
}
/** Native action ownership stays in the engine between timer
 * callbacks. No precomputed animation replay in normal play. */
function beginAction(intent:NativeBattleIntent){
 clearBattlePlayback();session!.beginNativeBattleAction(intent);
}
function stepAction(){
 // A bounded batch of non-rendering continuations may precede
 // the next owned global frame. Timers remain separate barriers.
 for(let n=0;n<64;n++){
   const progress=session!.stepNativeBattleAction();
   if(progress.views.length)shownBattleFrame=progress.views.at(-1);
   if(progress.kind==='finished'){
     if(progress.turn.kind==='blocked'){shownBattleFrame=undefined;throw new Error(progress.turn.blocked.reason);}
     describeAction(progress.turn.action,true);session!.battle!.complete();
     shownBattleFrame=undefined;record('原动作续接完成');break;
   }
   if(progress.boundary.kind==='global-frame'||progress.boundary.kind==='timer')break;
 }
 audio.dispatch(session!.drainAudio());
}
function render(){
 if(!session||!resources)return;
 syncHitDisplay();
 saveProgress.disabled=!session.checkpointAvailable||!!failed||!!battlePlayback.length;
 loadProgress.disabled=!resources;
 const s=session.displayWorld,e=session.event,layers=session.screenText,view=shownBattleFrame??session.battle?.battleVisualFrame??session.resultBattleFrame;
 const frame=view?renderOriginalBattleFrame(resources,s,view,layers):renderOriginalGameFrame(resources,s,session.movieFrame,layers,true,session.scrollFrame,e?.kind==='dialogue'?e.instruction:undefined,preferences.markers);
 get('player').dataset.renderMode=frame.mode;
 get('player').dataset.playback=session.battle?.actionRunning?'continuation':battlePlayback.length?'action':'idle';
 ctx.putImageData(new ImageData(new Uint8ClampedArray(frame.rgba),320,200),0,0);
 paintFilter(frame.rgba);
 const p=s.chnaParty!.slots[4],c=s.globals.worldTime;
 const message=[session.mode==='boot'?'原启动':'独立地图诊断',
   '场景 '+s.entryId+' · '+s.world.entry(s.entryId).name,'时间 '+c.hour+':'+String(c.minute).padStart(2,'0'),
   'HP '+p.hp+'/'+p.maxHp+' · MP '+p.mp+'/'+p.maxMp+' · 金钱 '+session.displayScript.money,
   '已提交脚本 '+session.completedScripts.length+' · 普通帧 '+session.frameCount];
 if(frame.mode==='scroll'&&frame.unknownPixels)message.push('滚动画面预览：'+frame.unknownPixels+' 个原缓冲区像素未确定');
 if(frame.mode==='battle'){
   message.push('原索引色绘制 '+JSON.stringify(frame.rasterModes)+' · 查表像素 '+frame.mappedPixels+' · 数字图元 '+frame.hitGlyphs+' · 血条图元 '+frame.barGlyphs+' · 状态图元 '+frame.statusGlyphs);
   for(const reason of frame.partial)message.push('绘制预览缺口：'+reason);
 }
 for(const l of layers)message.push(l.text);
 if(frame.unprepared)message.push('未初始化可见演员 '+frame.unprepared+'（仅绘制已验证姿态）');
 if('screenTextPartial' in frame)for(const reason of frame.screenTextPartial??[])message.push('绘制预览缺口：'+reason);
 if(frame.mode==='map'&&frame.rejectedFrames?.length)for(const q of frame.rejectedFrames)
   message.push(`原绘制拒绝 @${q.entry.toString(16)}：slot ${q.slot} / WSK ${q.spriteId} frame ${q.frameIndex} / 0x${q.offset.toString(16)}（${q.numericDiagnostic?'已绘制原数值诊断':'无已验证数值诊断'}；${q.diagnostic.enabled?'原版需确认：'+q.diagnostic.message+'（中途等待未迁移）':'EXE 初始配置不显示错误文本'}）`);
 const loc=s.world.entry(s.entryId).name;
 get('game-context').textContent=session.mode==='diagnostic'?'独立地图诊断 · '+loc:session.phase==='menu'?'阿猫阿狗 · 开始游戏':session.phase==='field'?loc:session.phase==='stopped'?'原引擎停止':e?.kind==='battle'?'战斗 · '+loc:'冒险进行中';
 get('player').dataset.phase=session.phase;get('player').dataset.mode=session.mode;
 const time=String(c.hour).padStart(2,'0')+':'+String(c.minute).padStart(2,'0');
 get('clock-label').textContent=session.phase==='menu'?'':session.phase==='field'?
   'HP '+p.hp+'/'+p.maxHp+' · '+session.displayScript.money+' 元 · '+time:time;
 get('pause').textContent=paused?'继续游戏':'暂停';
 get('quick-pause').textContent=paused?'▶':'Ⅱ';
 get('speed').textContent='加速演出：'+(fast?'开':'关');
 get('help').hidden=session.phase==='menu';
 get('field-controls').hidden=session.phase!=='field'||manual||!!failed||session.fieldItemMenuOpen;
 setDialogue();board.hidden=true;
 if(session.phase!=='menu'){overlay.hidden=true;titleKey='';}
 if(session.phase==='stopped'||failed){
   overlay.hidden=true;get('field-controls').hidden=true;
   message.push('安全停止：'+(failed??session.reason));
   setDialogue('当前进度已保留，请导出问题报告。');
   updateActions('failed',()=>{});
 }else if(session.phase==='menu'){
   showTitle();
   message.push('原标题菜单；可开始游戏或读取 OpenTunTown 本地进度。原 DOS 存档不兼容。');
   updateActions('menu:'+manual,()=>{
     if(manual){actionButton(session!.titleMenu!.labels[0],()=>session!.selectTitle(0),true);
       actionButton(session!.titleMenu!.labels[1],chooseCheckpoint);}
     else setDialogue('选择「'+session!.titleMenu!.labels[0]+'」开始新游戏，或选择继续旅程读取本地进度。');
   });
   if(!manual)setDialogue('选择「'+session.titleMenu!.labels[0]+'」开始新游戏，或选择继续旅程读取本地进度。');
 }else if(session.phase==='field'&&session.fieldItemMenu){
   const menu=session.fieldItemMenu;
   message.push('PDA · 现代操作面板（原数值规则） · '+menu.creativePoints+' 创意点 · '+menu.money+' 元');
   setDialogue(menu.inventory.length?'背包：'+menu.inventory.map(s=>s.name+' ×'+s.count).join('、'):'背包为空');
   updateActions('field-items:'+JSON.stringify(menu),()=>{
     const button=(label:string,fn:()=>void,disabled=false)=>actionButton(label,fn,false,disabled);
     button('返回地图',()=>session!.closeFieldItems());
     button('装备',()=>session!.selectFieldItemMode('equipment'),menu.mode==='equipment'||!menu.modes.includes('equipment'));
     button('开发',()=>session!.selectFieldItemMode('development'),menu.mode==='development'||!menu.modes.includes('development'));
     button('制造',()=>session!.selectFieldItemMode('manufacture'),menu.mode==='manufacture'||!menu.modes.includes('manufacture'));
     button('组合',()=>session!.selectFieldItemMode('combination'),menu.mode==='combination'||!menu.modes.includes('combination'));
     if(menu.mode==='development'){
       menu.state.groups.forEach((g,i)=>{
         const cost=g.stage<6?menu.thresholds[i][g.stage]-g.progress:0;
         button('研究 '+(i+1)+' · 阶段 '+g.stage+(cost?' · 尚需 '+cost:' · 完成'),
           ()=>session!.allocateDevelopment(i,1),!cost||menu.creativePoints<1);
       });
     }else if(menu.mode==='manufacture'){
       for(const q of menu.products){
         const ready=q.price<=menu.money&&q.materials.every(m=>(menu.inventory.find(s=>s.id===m.id)?.count??0)>=m.count)&&
           (menu.inventory.find(s=>s.id===q.product.id)?.count??0)<99;
         const mats=q.materials.map(m=>resources!.battleResources.items.definition(m.id).name+' ×'+m.count).join('、');
         button(q.product.name+' · '+q.price+' 元'+(mats?' · '+mats:''),()=>session!.manufactureDevelopment(q.product.row),!ready);
         if(q.repeated&&q.price===0)button(q.product.name+' ×5 · 免费补充',()=>session!.manufactureDevelopment(q.product.row,5),
           (menu.inventory.find(s=>s.id===q.product.id)?.count??0)>94);
       }
     }else if(menu.mode==='combination'){
       if(!menu.combinations.length){
         const line=document.createElement('small');line.textContent='当前背包中没有可组合的材料对。';actions.append(line);
       }
       for(const r of menu.combinations){
         const label=r.firstName+' + '+r.secondName+' → '+r.resultName+
           (r.requiredLevel>menu.leadLevel?' · 需要等级 '+r.requiredLevel:'');
         button(label,()=>session!.combineFieldItems(r.first,r.second),r.requiredLevel>menu.leadLevel);
       }
     }else{
       for(const a of menu.party){
         const label=a.slot===4?'乐乐':'队员 '+(a.slot+1)+' / ID '+a.id;
         const line=document.createElement('small');
         line.textContent=label+' · 攻/防/速 '+a.calculated.join('/')+' · HP '+a.hp+'/'+a.maxHp;
         actions.append(line);
         a.candidates.forEach((cs,i)=>{
           const slotLabel=['武器','衣服','配件1','配件2'][i];
           const row=document.createElement('small');row.textContent=slotLabel+'：'+a.equipment[i].name;actions.append(row);
           for(const c of cs)button(label+' · '+slotLabel+' · '+(c.id===6?'卸下':c.name),
             ()=>session!.equipFieldItem(a.slot,i,c.id),a.equipment[i].id===c.id);
         });
       }
     }
   });
 }else if(session.phase==='field'){
   message.push('左键交谈，空格面向交谈，右键单轴移动。');
   const hit=session.events.find(e=>e.kind==='region-contact');
   if(hit?.kind==='region-contact')message.push('原区域 '+hit.scene+' / '+hit.region.index+' · '+hit.region.action.kind);
   updateActions('field:'+manual+':'+session!.fieldItemsAvailable,()=>{
     if(session!.fieldItemsAvailable)actionButton('装备 / PDA',()=>{clearHeld();session!.openFieldItems();},true);
     if(manual){
       actionButton('更新一帧',()=>session!.tick());
       actionButton('面向交谈',()=>session!.talk());
       for(const [label,dir] of [['↑',0],['←',4],['↓',2],['→',6]] as const)actionButton(label,()=>session!.tick(dir));
     }
   });
 }else if(e?.kind==='movie'||e?.kind==='map-image'){
   message.push(e.kind==='movie'?'原影片 V'+String(e.archive).padStart(4,'0')+' · 下一帧 '+e.nextFrame+' · 剩余 '+e.remaining:
     '原图像组 '+e.archive+' · 下一帧 '+e.nextFrame+' · 剩余 '+e.remaining);
   updateActions('media:'+e.kind+':'+manual+':'+previewAuto,()=>{
     if(manual){
       actionButton(e.kind==='movie'?'下一影片帧':'下一图像帧',()=>session!.advance());
       actionButton(previewAuto?'暂停自动更新':'连续播放（预览）',()=>{previewAuto=!previewAuto;});
     }
   });
   if(!manual)setDialogue('剧情演出'+(paused?' · 已暂停':'…'));
 }else if(e?.kind==='dialogue'){
   previewAuto=false;message.push(e.text);setDialogue(e.text);
   if((frame.mode==='movie'||frame.mode==='map-image')&&e.instruction.screenPosition){
     drawMovieDialogue(e);
     if(!manual&&!overlay.hidden)setDialogue(); // the original screen position carries the text
   }
   updateActions('dialogue:'+manual,()=>actionButton('继续',()=>session!.advance(),true));
 }else if(e?.kind==='wait'){
   const confirmPanel=!!e.inputInterruptible;
   const panel=layers.some(l=>l.panel);
   message.push(e.demo?'原版展示图 '+(e.demo.index+1)+' / '+e.demo.count+' · '+e.ticks+' 原计时单位':e.frame==='present'?'原索引画面刷新':e.requiresWorldUpdate?'原脚本地图更新':'原计时等待 '+e.ticks+'（逻辑预览节拍）');
   if(confirmPanel)previewAuto=false;
   updateActions('wait:'+manual+':'+confirmPanel+':'+previewAuto,()=>{
     if(confirmPanel)actionButton(panel?'确认面板':'继续',()=>session!.advance(),true);
     else if(manual){actionButton('继续',()=>session!.advance());if(!layers.some(l=>l.panel))
       actionButton(previewAuto?'暂停自动更新':'连续更新（预览）',()=>{previewAuto=!previewAuto;});}
   });
   if(!manual)setDialogue(confirmPanel?(panel?'阅读完毕后按 Enter 或确认继续。':'按 Enter 或点击继续。'):'剧情进行中'+(paused?' · 已暂停':'…'));
 }else if(e?.kind==='battle-action'&&session.battle?.timedCallbackEvent){
   message.push('原战斗内剧情帧 · 外层战斗暂停');
   setDialogue('战斗剧情演出…');
   updateActions('timed-frame:'+manual+':'+previewAuto,()=>{
     if(manual){actionButton('下一剧情帧',()=>session!.advance(),true);
       actionButton(previewAuto?'暂停自动更新':'连续演出',()=>{previewAuto=!previewAuto;});}
   });
 }else if(e?.kind==='choice'){
   previewAuto=false;setDialogue('请选择');
   updateActions('choice:'+JSON.stringify(e.options),()=>e.options.forEach((o,i)=>actionButton(o.label,()=>session!.advance(i),i===0)));
 }else if(e?.kind==='battle'){
   const b=session.battle;
   message.push('原战斗 '+e.encounterId+' · 原资源战斗画面预览');
   if(b?.timedBattleStatus)message.push('原剧情计数 '+b.timedBattleStatus.state.counter+' · 串行战斗时钟');
   if(!b){
     setDialogue('准备进入战斗…');
     updateActions('battle-entry:'+manual,()=>{
       actionButton(manual?'进入原动作战斗（连续GF）':'进入战斗',()=>session!.beginBattle().enableNativeFrames(true),true);
       if(manual&&!e.interlude?.counter)actionButton('进入战斗（数值兼容）',()=>{session!.beginBattle();});
     });
   }else{
     const v=b.snapshot,roster=[...v.party,...v.enemies];
     message.push(roster.filter(a=>a.active).map(a=>a.key+' / '+a.entityId+' HP '+a.hp).join(' · '));
     // Large GF journals are only cloned when the developer drawer is open.
     if(developer.open&&b.nativeFramesEnabled){
       const c=b.nativeFrameSnapshot!;
       message.push('连续GF · 等待更新 '+c.idleUpdates+' / 动作更新 '+c.actionUpdates+' / GF '+(c.idleDraws+c.actionDraws)+' / 命中特效槽 '+c.impacts.length);
     }
     const native=b.lastPhase15Action;
     if(native)message.push('最近原动作 '+native.actionId+' · '+native.callbacks+'次续接 / '+native.frames+'个GF帧 / '+native.hits+'次命中');
     renderBattleBoard(roster,v.ready.party??v.ready.enemy,b.nativeFramesEnabled);
     if(b.actionRunning||battlePlayback.length){
       setDialogue(b.actionRunning?'原动作执行中…':'动作演出中…');updateActions('action-playback',()=>{});
       board.hidden=true; // do not expose final HP during earlier visual frames
     }else if(v.blocked){
       showError(v.blocked.reason);message.push(v.blocked.reason);updateActions('blocked',()=>{});
     }else if(v.outcome){
       setDialogue(v.outcome===2?'战斗胜利！':'战斗结束 · 我方败北');
       updateActions('result:'+v.outcome+':'+manual,()=>actionButton(manual?'执行原战果续演':'继续冒险',()=>session!.resumeBattle(),true));
     }else if(v.ready.party){
       const menu=b.commandMenuSnapshot,command=b.selectedCommand,stock=b.stockMenuSnapshot;
       const enemies=v.enemies.filter(alive),source=v.party.find(a=>a.key===v.ready.party)!;
       const prompt=stock?(stock.chosenId!==undefined?'选择有效目标':'原版六行列表 · 选择条目后确认'):menu?'选择原版战斗图标（上攻击、左技能、右道具、下防御/休息）':
         command==='attack'?'点击画面中的敌人，或使用下方攻击按钮':
         command==='skill'?'选择技能':command==='item'?'选择道具':command==='stance'?'选择防御或休息':'';
       setDialogue((source.name||'我方角色')+' 的回合'+(prompt?' · '+prompt:''));
       if(stock){
         const label=(key:string)=>key==='FALL'?'全体敌方':key==='ABCD'?'全体我方':roster.find(a=>a.key===key)?.name||key;
         const targets=b.stockTargetChoices;
         updateActions('stock:'+JSON.stringify(stock)+':'+JSON.stringify(targets),()=>{
           actionButton('返回行动选择',()=>b.closeCommandMenu());
           if(stock.chosenId!==undefined){
             actionButton('返回列表',()=>b.cancelStockTarget());
             if(!targets.length){const m=document.createElement('span');m.textContent='当前无有效目标，请返回列表';actions.append(m);}
             for(const q of targets)actionButton(label(q.target),()=>{const intent=b.stockIntent(q.target);if(intent)beginAction(intent);},true);
             return;
           }
           const list=document.createElement('div');list.className='stock-list';actions.append(list);
           const tabs=document.createElement('div');tabs.className='stock-tabs';list.append(tabs);
           for(const [tab,label] of [[0,'道具'],[1,'技能'],[2,'其他']] as const){
             const button=document.createElement('button');button.textContent=label;button.className=stock.tab===tab?'primary':'';
             button.onclick=()=>perform('原列表分类 '+tab,()=>b.moveStockMenu({kind:'tab',tab}));tabs.append(button);
           }
           const rows=document.createElement('div');rows.className='stock-rows';list.append(rows);
           stock.rows.forEach((r,i)=>{
             const button=document.createElement('button');button.className=stock.cursor.row===i?'primary':'';
             const why=r?.reason==='mp-insufficient'?' · MP不足':r?.reason==='battle-disabled'?' · 战斗不可用':r?.reason?' · 未支持或无有效目标':'';
             button.textContent=r?r.name+(stock.skill?' · MP '+r.mpCost:' ×'+(r.count??0)+(r.itemDebit===0?' · 不消耗':'')+(r.requiredMp?' · 需MP '+r.requiredMp:''))+why:'—';
             button.onclick=()=>perform('原列表行 '+i,()=>b.moveStockMenu({kind:'row',row:i}));rows.append(button);
           });
           const selected=stock.rows[stock.cursor.row];
           const details=document.createElement('small');details.textContent=selected?.description??'空条目';list.append(details);
           actionButton('↑',()=>b.moveStockMenu({kind:'up'}),false,!stock.canUp);
           actionButton('↓',()=>b.moveStockMenu({kind:'down'}),false,!stock.canDown);
           actionButton('确认条目',()=>b.confirmStockMenu(),true,!selected||!!selected.reason||!selected.targets.length);
         });
       }else{
       const choices=b.phase15StockChoices(true).filter(c=>command==='skill'?c.skill:command==='item'?!c.skill:true);
       const canCycle=b.canCyclePartySelection;
       updateActions('turn:'+v.actions+':'+v.ready.party+':'+manual+':'+b.nativeFramesEnabled+':'+canCycle+':'+!!menu+':'+command+':'+JSON.stringify(enemies.map(a=>a.key))+':'+JSON.stringify(choices),()=>{
         if(b.commandMenuAvailable){
           if(menu||command)actionButton('返回行动选择',()=>b.closeCommandMenu());
           else actionButton('原版战斗菜单',()=>b.openCommandMenu(148,88),true);
         }
         if(b.nativeFramesEnabled){
           if(canCycle)actionButton('下一位队员',()=>{b.cyclePartySelection();});
           actionButton('防御',()=>{describeAction(b.chooseStance('defend'),true);b.complete();});
           actionButton('休息',()=>{describeAction(b.chooseStance('rest'),true);b.complete();});
         }
         if(manual){
           for(const a of enemies){
             if(b.phase15Available)actionButton('原动作 · 攻击 '+a.entityId,()=>{if(b.nativeFramesEnabled)beginAction({kind:'attack',target:a.key});else{const q=b.scriptedAttack(a.key);describeAction(q);b.complete();}});
             if(!b.nativeFramesEnabled)actionButton('攻击（数值模式） '+a.entityId,()=>{describeAction(b.attack(a.key));b.complete();});
           }
           for(const c of choices)actionButton('原动作 '+c.name+' → '+c.target,()=>{if(b.nativeFramesEnabled)beginAction({kind:'stock',id:c.id,target:c.target,skill:c.skill});else{describeAction(b.scriptedStock(c.id,c.target,c.skill,true));b.complete();}});
         }else{
           // Standard entry always uses the native continuous owner.
           // If a developer deliberately chose numeric mode, retain its
           // explicit manual ownership rather than silently mixing paths.
           for(const a of enemies)actionButton('攻击 '+(a.name||a.entityId),()=>{
             beginAction({kind:'attack',target:a.key});},true);
           if(choices.length){
             const select=document.createElement('select');select.setAttribute('aria-label','选择技能或道具');
             const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='技能 / 道具';select.append(placeholder);
             choices.forEach((c,i)=>{
               const o=document.createElement('option');o.value=String(i);
               const label=c.target==='FALL'?'全体敌方':c.target==='ABCD'?'全体我方':roster.find(a=>a.key===c.target)?.name||c.target;
               o.textContent=c.name+' → '+label+(c.skill&&c.mpCost?'（MP '+c.mpCost+'）':'');select.append(o);
             });
             actions.append(select);const use=actionButton('使用',()=>{
               if(select.value==='')return;const c=choices[Number(select.value)];
               beginAction({kind:'stock',id:c.id,target:c.target,skill:c.skill});
             },false,true);select.onchange=()=>{use.disabled=select.value==='';};
           }
         }
       });
       }
     }else if(v.ready.enemy){
       setDialogue('敌方行动中…');
       updateActions('enemy:'+v.actions+':'+manual,()=>{
         if(manual){
           if(b.phase15Available)actionButton('原动作 · 敌方 AI',()=>{if(b.nativeFramesEnabled)beginAction({kind:'enemy'});else{const q=b.scriptedEnemy(true,true);if(q.kind==='action'){describeAction(q.action);b.complete();}}});
           if(!b.nativeFramesEnabled)actionButton('执行敌方行动（数值模式）',()=>{const q=b.enemy();if(q.kind==='action'){describeAction(q.action);b.complete();}});
         }
       });
     }else{
       setDialogue('等待行动…');
       updateActions('battle-wait:'+manual,()=>{if(manual)actionButton('推进计量槽',()=>{b.advance(10000);});});
     }
   }
 }else{
   updateActions('other',()=>{});
 }
 if(paused&&!failed&&session.phase!=='menu')message.push('玩家时钟已暂停');
 if(failed)message.push('安全停止：'+failed);
 status.textContent=message.join('\n');
}
function loadStatus(text:string,value?:number,max?:number){
 get('load-status').textContent=text;status.textContent=text;
 const progress=get<HTMLProgressElement>('load-progress');progress.hidden=false;
 if(value===undefined)progress.removeAttribute('value');else{progress.max=max??1;progress.value=value;}
}
/** Evaluate the original boot callbacks to its real title menu.
 * Acknowledge splash waits (including the optional 60000-tick
 * intro pause) without wall-clock sleep. Never choose a dialogue,
 * panel confirmation, branch or inject a prebuilt scene. */
async function bootToTitle(){
 if(!resources)throw new Error('未载入游戏资源');
 resetSession();setManual(false);session=resources.boot(true);
 let n=0;
 while(session.phase==='boot'&&n<4096){
   const e=session.event;
   if(!(e?.kind==='movie'||e?.kind==='map-image'||e?.kind==='wait'&&!session.screenText.some(l=>l.panel)))break;
   session.advance();session.drainAudio();n++;
   if(n%12===0){loadStatus('正在启动原游戏 · '+n+' 次原始回调');await yieldUI();}
 }
 if(session.phase!=='menu')throw new Error(session.reason??'原标题启动未到达菜单：'+(session.event?.kind??session.phase));
 session.drainAudio(); // skipped splash is not replayed on title
 if(session.displayScript.audio)audio.configure(session.displayScript.audio.current);
 record('原标题启动完成（'+n+'次回调）');
}
async function loadInstallation(label:string,read:()=>Promise<{name:string;blob:Blob}[]>){
 if(busy)return;audio.unlock();busy=true;clearHeld();session=undefined;resources=undefined;audio.setResources();resetSession();
 installLabel=label;showGame(false);folder.disabled=zip.disabled=boot.disabled=diagnostic.disabled=true;rooms.replaceChildren();
 ctx.clearRect(0,0,canvas.width,canvas.height);
 try{
   loadStatus('读取游戏资源…');
   const source=await read();checkPlayerInstall(source);
   const data=new Map<string,Uint8Array>();let n=0;
   for(const f of source){loadStatus('读取原资源 '+(++n)+'/'+source.length+' · '+f.name,n,source.length);
     data.set(f.name,new Uint8Array(await f.blob.arrayBuffer()));}
   const loaded=new OriginalGameResources(data);
   for(const id of loaded.catalog.ids){
     const en=loaded.catalog.entry(id),o=document.createElement('option');o.value=String(id);o.textContent=id+' · '+en.name;rooms.append(o);
   }
   resources=loaded;applyRewardPreferences();audio.setResources(loaded);rooms.value='200';boot.disabled=diagnostic.disabled=false;
   await bootToTitle();showGame(true);render();canvas.focus({preventScroll:true});
 }catch(err){
   if(resources&&session){showGame(true);showError(err);renderFailure();}
   else{showGame(false);get('load-status').textContent='载入失败：'+String(err);}
 }finally{busy=false;folder.disabled=zip.disabled=false;folder.value=zip.value='';get('load-progress').hidden=true;}
}
folder.onchange=()=>{
 const files=Array.from(folder.files??[]);if(!files.length)return;
 void loadInstallation('本地安装目录',async()=>selectOriginalInstall(files.map(f=>({path:f.webkitRelativePath||f.name,value:f})),options)
   .files.map(f=>({name:f.name,blob:f.value})));
};
zip.onchange=()=>{
 const file=zip.files?.[0];if(!file)return;
 void loadInstallation(file.name,async()=>{
   loadStatus('检查 ZIP 目录…');
   return (await readInstallZip(file,(done,total,name)=>loadStatus('校验 ZIP 原资源 '+done+'/'+total+' · '+name,done,total),options)).files;
 });
};
function confirmDiscard(){return !session||session.phase==='menu'||window.confirm('尚未导出的游戏进度可能丢失。确定离开当前进度？');}
function checkpointStatus(text:string){
 const el=get('checkpoint-status');el.textContent=text;el.hidden=false;
}
function chooseCheckpoint(){
 if(busy||!resources)return;
 clearHeld();checkpointInput.value='';checkpointInput.click();
}
loadProgress.onclick=chooseCheckpoint;
saveProgress.onclick=()=>{
 if(busy||!session?.checkpointAvailable||failed||battlePlayback.length)return;
 try{
   const text=session.exportCheckpoint(),blob=new Blob([text+'\n'],{type:'application/json'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download='OpenTunTown-progress-'+session.committedWorld.entryId+'-'+session.frameCount+'.json';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   checkpointStatus('已导出地图进度。请保留 JSON 文件和相同的原版游戏资源。');
   record('导出游戏进度');
 }catch(e){checkpointStatus('保存失败，当前游戏未改变：'+String(e));}
};
checkpointInput.onchange=()=>{
 const file=checkpointInput.files?.[0];
 if(!file||busy||!resources)return;
 void (async()=>{
   busy=true;
   try{
     if(file.size>16*1024*1024)throw new Error('进度文件过大');
     const loaded=resources!.restoreCheckpoint(await file.text(),true);
     // Check the actual renderable destination before replacing
     // the current session; import errors do not stop a valid game.
     renderOriginalGameFrame(resources!,loaded.displayWorld,loaded.movieFrame,loaded.screenText);
     if(!confirmDiscard())return;
     resetSession();setManual(loaded.mode==='diagnostic');session=loaded;
     paused=true;audio.dispatch(session.drainAudio());audio.setPaused(true);
     showGame(true);record('读取游戏进度');render();
     checkpointStatus('已读取进度 · 当前已暂停。点击继续游戏恢复时钟。');
     canvas.focus({preventScroll:true});
   }catch(e){checkpointStatus('读取失败，当前游戏未改变：'+String(e));}
   finally{busy=false;checkpointInput.value='';syncHitDisplay();}
 })();
};
async function returnTitle(){
 if(busy||!resources||!confirmDiscard())return;
 busy=true;showGame(false);folder.disabled=zip.disabled=true;
 try{await bootToTitle();showGame(true);render();canvas.focus({preventScroll:true});}
 catch(err){showGame(true);showError(err);renderFailure();}
 finally{busy=false;folder.disabled=zip.disabled=false;get('load-progress').hidden=true;}
}
get('return-title').onclick=()=>void returnTitle();
get('replace-install').onclick=()=>{
 if(busy||!confirmDiscard())return;session=undefined;resources=undefined;audio.setResources();resetSession();
 boot.disabled=diagnostic.disabled=true;rooms.replaceChildren();showGame(false);
 get('load-status').textContent='请选择新的游戏 ZIP 或安装目录。';
};
get('developer-toggle').onclick=()=>{developer.open=!developer.open;if(developer.open)developer.scrollIntoView({block:'nearest'});};
manualInput.onchange=()=>{
 if(!session)return;
 if(!manualInput.checked&&session.battle&&!session.battle.nativeFramesEnabled){
   manualInput.checked=true;notice.textContent='当前战斗使用开发者数值模式，请结束该战斗或重新启动后再切换。';notice.hidden=false;return;
 }
 setManual(manualInput.checked);record(manual?'手动帧模式':'自动玩家时钟');render();
};
boot.onclick=()=>{
 if(!resources||busy||!confirmDiscard())return;
 resetSession();setManual(true);session=resources.boot(true);audio.dispatch(session.drainAudio());record('开发者原启动逐帧');render();canvas.focus();
};
diagnostic.onclick=()=>{
 if(!resources||busy||!confirmDiscard())return;
 resetSession();setManual(true);session=resources.diagnosticRoom(Number(rooms.value),true);audio.dispatch(session.drainAudio());record('独立地图诊断 '+rooms.value);render();canvas.focus();
};
get('pause').onclick=()=>{
 if(!session||busy)return;
 if(failed){if(session.phase==='stopped')return;failed=undefined;notice.hidden=true;}
 paused=!paused;audio.setPaused(paused);previewAuto=false;clearHeld();record(paused?'暂停':'继续游戏');render();
};
get('speed').onclick=()=>{fast=!fast;get('speed').textContent='加速演出：'+(fast?'开':'关');};
function setImmersive(value:boolean){
 get('player').classList.toggle('immersive',value);document.body.classList.toggle('immersive-mode',value);
}
get('quick-pause').onclick=()=>get('pause').click();
get('quick-fullscreen').onclick=()=>get('fullscreen').click();
get('fullscreen').onclick=()=>{
 const p=get('player');clearHeld();
 if(p.classList.contains('immersive')){setImmersive(false);return;}
 if(document.fullscreenElement){void document.exitFullscreen().catch(()=>setImmersive(false));return;}
 if(p.requestFullscreen)void p.requestFullscreen().catch(()=>setImmersive(true));
 else setImmersive(true);
};
function reportData(){
 const s=session,w=s?.displayWorld,b=s?.battle?.snapshot;
 return {format:'OpenTunTown-player-issue',build:BUILD,created:new Date().toISOString(),installation:installLabel,
   browser:navigator.userAgent,mode:s?.mode,manual,paused,position:position(),failure:failed??s?.reason,audio:audio.snapshot(),preferences:structuredClone(preferences),displayCache:resources?.displayCacheStats(),visualPlayback:{index:playbackIndex,length:battlePlayback.length,continuation:!!s?.battle?.actionRunning,mode:get('player').dataset.renderMode},
   event:s?.event,trace:s?.trace.slice(-120),recentWorldEvents:s?.events.slice(-80),
   committedScripts:s?.completedScripts.slice(-100),inputJournal:journal.slice(),
   world:w?{scene:w.entryId,leader:w.leader,camera:w.chnaCamera,randomCursor:w.randomCursor,globals:w.globals,
     pendingScript:w.pendingScript,party:w.chnaParty}:undefined,
   script:s?.displayScript,battle:b?{encounter:b.encounterId,ticks:b.ticks,actions:b.actions,outcome:b.outcome,
     ready:b.ready,selection:b.selection,activeSelection,commandMenu:s?.battle?.commandMenuSnapshot,selectedCommand:s?.battle?.selectedCommand,stockMenu:s?.battle?.stockMenuSnapshot,targetPreview:s?.battle?.targetPreviewSnapshot,blocked:b.blocked,party:b.party,enemies:b.enemies,statusEffects:b.statusEffects,rngCursor:b.rngCursor}:undefined,
   notice:'Diagnostic report only. Not a loadable save or a copy of the original installation.'};
}
get('report').onclick=()=>{
 if(!session)return;
 try{
   const blob=new Blob([JSON.stringify(reportData(),null,2)+'\n'],{type:'application/json'}),
     url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download='OpenTunTown-issue-'+BUILD+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch(e){showError(e);}
};
function nativePointer(e:MouseEvent){
 const r=canvas.getBoundingClientRect();
 return {x:Math.max(0,Math.min(319,Math.floor((e.clientX-r.left)*320/r.width))),
   y:Math.max(0,Math.min(199,Math.floor((e.clientY-r.top)*200/r.height)))};
}
canvas.addEventListener('pointerdown',e=>{
 if(!session||session.phase==='stopped'||busy||paused||failed||session.fieldItemMenuOpen&&session.phase==='field')return;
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
window.addEventListener('pointercancel',clearHeld);
window.addEventListener('blur',clearHeld);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearHeld();});
function advanceInput(){
 const e=session?.event;
 if(e?.kind==='dialogue'||e?.kind==='wait'&&e.inputInterruptible){
   perform('确认/继续',()=>session!.advance());return true;
 }
 return false;
}
function canInput(){return !!session&&!busy&&!failed&&!battlePlayback.length&&!session.battle?.actionRunning&&
  !(session.fieldItemMenuOpen&&session.phase==='field')&&(!paused||manual);}
canvas.addEventListener('click',e=>{
 if(!canInput())return;
 const {x,y}=nativePointer(e);
 if(session!.phase==='menu'){
   if(x>=99&&x<=212&&y>=77&&y<97){audio.unlock();perform('开始游戏',()=>session!.selectTitle(0));}
   else if(x>=99&&x<=212&&y>=97&&y<117)chooseCheckpoint();
 }else if(session!.phase==='field'){
   if(!session!.fieldInputReady)perform('续接地图帧',()=>session!.tick(),false);
   if(session!.fieldInputReady){if(touchMoveMode)perform('点击移动 '+x+','+y,()=>session!.mouseMove(x,y));else perform('左键 '+x+','+y,()=>session!.interact(x,y));}
 }else if(session!.battle?.commandMenuSnapshot){
   perform('原菜单图标 '+x+','+y,()=>session!.battle!.selectCommandMenu(x,y));
 }else if(session!.battle?.stockMenuSnapshot){
   const b=session!.battle,stock=b.stockMenuSnapshot!;
   if(stock.chosenId!==undefined){
     const intent=b.stockTargetAt(x,y);if(intent)perform('原列表目标 '+intent.target,()=>beginAction(intent));
   }else perform('原列表点击 '+x+','+y,()=>b.stockMenuClick(x,y));
 }else if(session!.battle?.selectedCommand==='attack'){
   const target=session!.battle.attackTargetAt(x,y);
   if(target)perform('原菜单目标 '+target,()=>beginAction({kind:'attack',target}));
 }else advanceInput();
});
canvas.addEventListener('contextmenu',e=>{
 e.preventDefault();if(!canInput())return;
 const {x,y}=nativePointer(e),b=session!.battle;
 if(b?.commandMenuAvailable&&b.snapshot.ready.party){
   perform('战斗菜单 '+x+','+y,()=>{
     if(b.stockMenuSnapshot?.chosenId!==undefined)b.cancelStockTarget();
     else if(b.commandMenuSnapshot||b.selectedCommand)b.closeCommandMenu();
     else b.openCommandMenu(x,y);
   });
 }else if(session!.fieldInputReady)perform('右键 '+x+','+y,()=>session!.mouseMove(x,y));
});
canvas.addEventListener('pointermove',e=>{
 const b=session?.battle;
 if(!canInput()||!b)return;
 const {x,y}=nativePointer(e);
 if(b.commandMenuSnapshot?b.pointCommandMenu(x,y):b.pointTargetPreview(x,y))try{render();}catch(error){showError(error);renderFailure();}
});
canvas.addEventListener('pointerleave',()=>{
 const b=session?.battle;
 if(canInput()&&b&&(b.commandMenuSnapshot?b.pointCommandMenu(-1,-1):b.pointTargetPreview(-1,-1)))
   try{render();}catch(error){showError(error);renderFailure();}
});
function move(dir:PathDirection){
 if(canInput()&&session!.phase==='field'){
   perform('移动 '+dir,()=>session!.tick(dir));
   if(!manual)canvas.focus({preventScroll:true});
 }
}
get('talk').onclick=()=>{
 if(canInput()&&session!.phase==='field'){
   if(!session!.fieldInputReady)perform('续接地图帧',()=>session!.tick(),false);
   if(session!.fieldInputReady)perform('交谈',()=>session!.talk());
   if(!manual)canvas.focus({preventScroll:true});
 }
};
get('touch-mode').onclick=()=>{
 touchMoveMode=!touchMoveMode;get('touch-mode').textContent=touchMoveMode?'点击：移动':'点击：交谈';
 get('touch-mode').setAttribute('aria-pressed',String(touchMoveMode));clearHeld();
};
for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dir]'))){
 const dir=Number(b.dataset.dir) as PathDirection;
 b.addEventListener('pointerdown',e=>{
   if(e.button!==0||!canInput()||session!.phase!=='field')return;
   e.preventDefault();b.setPointerCapture(e.pointerId);move(dir);
   if(canInput()&&session!.phase==='field'&&!manual)heldKeys.set('pointer:'+e.pointerId,dir);
 });
 const release=(e:PointerEvent)=>heldKeys.delete('pointer:'+e.pointerId);
 b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);
 // Keyboard/assistive technology activation has no preceding pointerdown.
 b.onclick=e=>{if(e.detail===0)move(dir);};
}
const directions:Record<string,PathDirection>={ArrowUp:0,ArrowDown:2,ArrowLeft:4,ArrowRight:6,w:0,s:2,a:4,d:6};
window.addEventListener('keydown',e=>{
 if(!session||busy||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='Escape'){
   if(get('player').classList.contains('immersive')){e.preventDefault();setImmersive(false);return;}
   if(session.fieldItemMenu&&session.phase==='field'){e.preventDefault();perform('关闭PDA',()=>session!.closeFieldItems());return;}
   if(canInput()&&(session.battle?.commandMenuSnapshot||session.battle?.selectedCommand)){
     e.preventDefault();perform('取消原菜单',()=>{
       const b=session!.battle!;
       if(b.stockMenuSnapshot?.chosenId!==undefined)b.cancelStockTarget();else b.closeCommandMenu();
     });return;
   }
   if(document.fullscreenElement)return;e.preventDefault();get('pause').click();return;
 }
 if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||e.target instanceof HTMLButtonElement)return;
 if(!canInput())return;
 if(session.phase==='menu'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(!e.repeat){audio.unlock();perform('开始游戏',()=>session!.selectTitle(0));}return;}
 const stock=session.battle?.stockMenuSnapshot;
 if(stock&&stock.chosenId===undefined){
   const b=session.battle!;
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){
     e.preventDefault();perform('原列表方向',()=>b.moveStockMenu({kind:e.key==='ArrowUp'?'up':'down'}));return;
   }
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault();perform('原列表分类',()=>b.moveStockMenu({kind:'tab',tab:Math.max(0,Math.min(2,stock.tab+(e.key==='ArrowLeft'?-1:1))) as 0|1|2}));return;
   }
   if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)perform('确认原列表条目',()=>b.confirmStockMenu());return;}
 }
 if((e.key==='Enter'||e.key===' ')&&session.phase!=='field'){
   if(!e.repeat&&advanceInput())e.preventDefault();return;
 }
 if(session.phase!=='field')return;
 if(e.key===' '){e.preventDefault();if(!e.repeat)get('talk').click();return;}
 const key=e.key.length===1?e.key.toLowerCase():e.key,dir=directions[key];
 if(dir!==undefined){
   e.preventDefault();
   if(!e.repeat){heldKeys.set(key,dir);move(dir);}
   else if(manual)move(dir);
 }
});
window.addEventListener('keyup',e=>heldKeys.delete(e.key.length===1?e.key.toLowerCase():e.key));
function atPhase(...phases:OriginalGameSession['phase'][]){return !!session&&phases.includes(session.phase);}
let demoWaitEvent:object|undefined,demoWaitSteps=0;
function autoStep(){
 if(!session||busy||paused||failed||document.hidden||session.phase==='menu'||session.phase==='stopped')return;
 if(session.battle?.actionRunning){
   stepAction();render();return;
 }
 if(battlePlayback.length){
   advanceBattlePlayback();render();return;
 }
 // Menu presentation has its own callback; waiting mode animates
 // it without advancing battle gauges, RNG, or MAPW.
 const menuChanged=(session.battle?.advanceCommandMenu()??false)||(session.battle?.advanceTargetPreview()??false);
 if(manual&&!previewAuto){if(menuChanged)render();return;}
 const e=session.event;
 if(session.phase==='field'){
   previewAuto=false;if(manual||session.fieldItemMenuOpen)return;
   const dir=Array.from(heldKeys.values()).at(-1);
   const before=dir===undefined?undefined:position();
   session.tick(dir);audio.dispatch(session.drainAudio());
    if(session.phase!=='field')heldKeys.clear();
   // Only keep an input journal, not millions of idle frames.
   if(dir!==undefined||session.phase!=='field')record(dir===undefined?'自动地图更新':'持续移动 '+dir,before);
 }else if(e?.kind==='movie'||e?.kind==='map-image'||e?.kind==='wait'&&!e.inputInterruptible){
   const count=fast?8:1;
   for(let i=0;i<count;i++){
     const q=session.event;
     if(atPhase('menu','stopped')||!(q?.kind==='movie'||q?.kind==='map-image'||q?.kind==='wait'&&!q.inputInterruptible))break;
     if(q.kind==='wait'&&(q.demo||(session.battle?.battlePresentationEvent||session.fieldItemTutorialActive)&&q.ticks>0)){
       if(demoWaitEvent!==q){demoWaitEvent=q;demoWaitSteps=0;}
       if(!fast&&++demoWaitSteps<Math.ceil(q.ticks/512*500/60))break;
     }
     session.advance();audio.dispatch(session.drainAudio());
     const next=session.event;if(next?.kind==='wait'&&next.frame==='present')break;
   }
 }else if(e?.kind==='battle-action'&&session.battle?.timedCallbackEvent){
   for(let i=0;i<(fast?8:1)&&session.event?.kind==='battle-action';i++){
     session.advance();audio.dispatch(session.drainAudio());
   }
 }else if(e?.kind==='battle'&&!manual){
   if(!session.battle){session.beginBattle().enableNativeFrames(true);record('自动进入原动作战斗');}
   else{
     const b=session.battle,v=b.snapshot;
     if(v.outcome||v.blocked||v.ready.party&&!activeSelection){if(menuChanged)render();return;}
     if(v.ready.enemy){
       beginAction({kind:'enemy',whilePartySelecting:activeSelection});record('敌方 AI 选择');
     }else if(activeSelection)b.advanceWhileSelecting(1);
     else b.advance(fast?20:5);
   }
 }else{previewAuto=false;return;}
 audio.dispatch(session.drainAudio());
 if(battlePlayback.length&&playbackIndex===0)advanceBattlePlayback();
 if(atPhase('stopped'))showError(session.reason??'原引擎停止');
 render();
}
window.setInterval(()=>{
 try{autoStep();}catch(e){showError(e);record('自动更新失败',undefined,String(e));renderFailure();}
},60);
