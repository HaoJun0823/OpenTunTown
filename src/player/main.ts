import {renderOriginalVictorySequence,skippedPostRestoreReleases,type VictorySequenceFrame,type PostRestorePlaybackFrame} from '../core/scene/OriginalVictorySequence.js';
import {createTravelPlayback,advanceTravelPlayback,fadeTravelRgba,advanceDefeatFade,type OriginalTravelPlayback,type OriginalTravelTiming} from '../core/graphics/OriginalTravelPlayback.js';
import {createResultPlayback,advanceResultPlayback,skipResultPlayback,creativeResultGlyphs,enteredGrowthPage,type ResultPlaybackState,type ResultPlaybackEvent} from '../core/graphics/OriginalResultPlayback.js';
import {originalResultPages,type OriginalResultPage} from '../core/graphics/OriginalResultUi.js';
import {heldFieldMovement,vitalBarPixels} from '../core/scene/FieldSystemSettings.js';
import {originalPdaMapOffset,originalPdaMapHit,originalPdaMapMarker,originalPdaMapCenter} from '../core/graphics/OriginalJournalUi.js';
import {originalTargetBoxOrigin} from '../core/battle/OriginalCommandMenu.js';
import {battleRingControls,battleRingFooterY,battleStockControls,battlePartyStatus,battleResultSummary,type BattleControlRect} from '../core/battle/OriginalBattleControls.js';
import {normalizeCombinationSelection,chooseCombinationMaterial,previewCombination,type CombinationSelection} from '../core/graphics/OriginalCombinationUi.js';
import {pdaBagCountGlyphs,originalRecoveryPanel,type PdaPagePlan,type PdaView} from '../core/graphics/OriginalPdaUi.js';
import {readOriginalEquipmentUiTables,projectEquipmentItemName,type EquipmentSelection,type EquipmentRect} from '../core/graphics/OriginalEquipmentUi.js';
import {projectEquipmentExchange} from '../core/item/EquipmentExchange.js';
import type {StatTriplet} from '../core/item/ItemCatalog.js';
import type {FieldDepthMode} from '../core/scene/OriginalFieldDepth.js';
import {NativeGameUi} from './NativeGameUi.js';
import {decodeOriginalMenuSprites} from '../core/graphics/OriginalMenuSprites.js';
import {readOriginalFieldUiTables} from '../core/graphics/OriginalFieldUi.js';
import {projectMoviePortrait} from '../core/graphics/ScreenText.js';
import {OriginalGameResources,type OriginalGameSession} from '../core/scene/OriginalGame.js';
import {renderOriginalGameFrame,renderOriginalBattleFrame} from '../core/scene/OriginalGameFrame.js';
import {readInstallZip} from '../core/resource/InstallZip.js';
import {selectOriginalInstall} from '../core/resource/OriginalInstall.js';
import type {NativeBattleIntent} from '../core/scene/ChnaBattleSession.js';
import {alive,type RuntimeActor} from '../core/battle/BattleRuntime.js';
import type {PathDirection} from '../core/scene/CinematicPath.js';

import {OriginalAudioPlayer,defaultAudioMix} from './OriginalAudioPlayer.js';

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
const ui=new NativeGameUi(get<HTMLCanvasElement>('native-ui'),get<HTMLCanvasElement>('native-cursor'),canvas);
let equipmentSelection:EquipmentSelection={slot:4,equipmentSlot:0,page:0};
let nativeEquipmentPlan:ReturnType<NativeGameUi['equipmentPlan']>;
let nativePdaPlan:PdaPagePlan|undefined;
let bagView=false,bagPage=0,bagSelected:number|undefined;
let researchPage=0,productPage=0,productSelected:number|undefined;
let combinationPage=0,combinationSelection:CombinationSelection={};
let partyView:'status'|'skills'|undefined,partySlot=4,skillPage=0,skillIndex=0;
let systemSettings=false;
let journalView:'records'|'map'|'system'|undefined,recordOffset=0,mapOffset={x:0,y:0},mapRegion:number|undefined,mapHoverRegion:number|undefined;
function journalReady(view:'records'|'map'|'system'){if(!resources||!ui.equipmentReady)return false;try{if(view==='records'){const c=resources.recordCatalog;if(!session?.displayScript.recordIds.every(id=>id>=0&&id<c.count))return false;}else if(view==='map')void resources.pdaMap;return true;}catch{return false;}}
function showJournal(view:'records'|'map'|'system'){if(!journalReady(view))return;bagView=false;partyView=undefined;journalView=view;systemSettings=false;recordOffset=0;mapOffset={x:0,y:0};mapRegion=mapHoverRegion=undefined;if(preferences.pdaIntroductions)session!.openFieldPageHelp(view);}
function showParty(){journalView=undefined;bagView=false;partyView='status';partySlot=4;skillPage=skillIndex=0;if(preferences.pdaIntroductions)session!.openFieldPageHelp('status');}
function showBag(){journalView=undefined;partyView=undefined;bagView=true;bagPage=0;bagSelected=undefined;if(preferences.pdaIntroductions)session!.openFieldPageHelp('bag');}
function locateBagItem(id:number|undefined){
 const bag=session!.fieldItemMenu?.inventory??[],index=bag.findIndex(x=>x.id===id);
 bagSelected=index>=0?id:undefined;bagPage=index>=0?Math.floor(index/14):0;
}
function sortBag(){const selected=bagSelected;session!.organizeFieldInventory();locateBagItem(selected);}
function discardBag(id:number){
 const q=session!.fieldDiscardOffer(id);
 if(!q)return;
 if(!window.confirm('丢弃 1 件「'+q.name+'」？\\n当前 '+q.count+' 件，确认后 '+(q.count-1)+' 件。'))return;
 session!.discardFieldItem(id);locateBagItem(id);
}
function clearPdaSelection(){systemSettings=false;journalView=undefined;recordOffset=0;mapOffset={x:0,y:0};mapRegion=mapHoverRegion=undefined;bagView=false;bagPage=researchPage=productPage=0;bagSelected=productSelected=undefined;combinationPage=0;combinationSelection={};partyView=undefined;partySlot=4;skillPage=skillIndex=0;}
function changePdaMode(mode:'equipment'|'development'|'manufacture'|'combination'){
 journalView=undefined;bagView=false;partyView=undefined;combinationSelection={};combinationPage=0;session!.selectFieldItemMode(mode);
}

const fieldHudButton=get<HTMLButtonElement>('native-pda');
const inGamePanel=get('in-game-panel'),inGameText=get('in-game-text'),inGameActions=get('in-game-actions');
const legacyPanel=get('play-controls');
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
let fast=false;
type DisplayFilter='pixel'|'scale2x'|'smooth'|'crt';
type MarkerStyle='subtle'|'native';
const preferenceKey='OpenTunTown.player.preferences.v1';
const defaults=()=>({filter:'pixel' as DisplayFilter,markers:'subtle' as MarkerStyle,nativeUi:true,fieldDepth:'enhanced' as FieldDepthMode,avoidResidents:false,clockHud:'follow' as 'follow'|'show'|'hide',accelerateSamples:true,pdaIntroductions:true,audioMix:defaultAudioMix(),rewards:{experience:1,money:1,creative:1} as BattleRewardOptions});
let preferences=defaults();
try{
 const p=JSON.parse(localStorage.getItem(preferenceKey)??'null');
 if(p){
   if(['pixel','scale2x','smooth','crt'].includes(p.filter))preferences.filter=p.filter;
   if(['subtle','native'].includes(p.markers))preferences.markers=p.markers;
   if(typeof p.nativeUi==='boolean')preferences.nativeUi=p.nativeUi;
   if(['legacy','native','enhanced'].includes(p.fieldDepth))preferences.fieldDepth=p.fieldDepth;
   if(typeof p.avoidResidents==='boolean')preferences.avoidResidents=p.avoidResidents;
   if(['follow','show','hide'].includes(p.clockHud))preferences.clockHud=p.clockHud;
   if(typeof p.accelerateSamples==='boolean')preferences.accelerateSamples=p.accelerateSamples;
   if(typeof p.pdaIntroductions==='boolean')preferences.pdaIntroductions=p.pdaIntroductions;
   for(const k of ['musicEnabled','effectsEnabled'] as const)if(typeof p.audioMix?.[k]==='boolean')preferences.audioMix[k]=p.audioMix[k];
   for(const k of ['musicVolume','effectsVolume'] as const)if(Number.isInteger(p.audioMix?.[k])&&p.audioMix[k]>=0&&p.audioMix[k]<=100)preferences.audioMix[k]=p.audioMix[k];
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
 get<HTMLSelectElement>('field-depth').value=preferences.fieldDepth;
 get<HTMLSelectElement>('resident-collision').value=preferences.avoidResidents?'avoid':'native';
 get<HTMLSelectElement>('game-ui').value=preferences.nativeUi?'game':'legacy';
 get<HTMLSelectElement>('clock-hud').value=preferences.clockHud;
 get<HTMLSelectElement>('sample-speed').value=preferences.accelerateSamples?'follow':'native';
 get<HTMLSelectElement>('pda-introductions').value=preferences.pdaIntroductions?'show':'skip';
 audio.setSampleAcceleration(fast&&preferences.accelerateSamples);audio.setMix(preferences.audioMix);
 applyRewardPreferences();paintFilter();
}
get<HTMLSelectElement>('display-filter').onchange=e=>{
 preferences.filter=(e.target as HTMLSelectElement).value as DisplayFilter;persistPreferences();paintFilter();
};
get<HTMLSelectElement>('field-depth').onchange=e=>{
 preferences.fieldDepth=(e.target as HTMLSelectElement).value as FieldDepthMode;persistPreferences();
 if(session&&resources&&!busy)try{render();}catch(err){showError(err);}
};
get<HTMLSelectElement>('resident-collision').onchange=e=>{
 preferences.avoidResidents=(e.target as HTMLSelectElement).value==='avoid';persistPreferences();
};
get<HTMLSelectElement>('material-markers').onchange=e=>{
 preferences.markers=(e.target as HTMLSelectElement).value as MarkerStyle;persistPreferences();
 if(session&&resources&&!busy)try{render();}catch(err){showError(err);}
};
for(const key of ['experience','money','creative'] as const)get<HTMLSelectElement>('reward-'+key).onchange=e=>{
 preferences.rewards[key]=Number((e.target as HTMLSelectElement).value) as RewardMultiplier;
 persistPreferences();applyRewardPreferences();record('下一场胜利收益设置 '+JSON.stringify(preferences.rewards));
};
get<HTMLSelectElement>('sample-speed').onchange=e=>{
 preferences.accelerateSamples=(e.target as HTMLSelectElement).value==='follow';
 persistPreferences();audio.setSampleAcceleration(fast&&preferences.accelerateSamples);
 record('加速音效：'+(preferences.accelerateSamples?'跟随':'原速'));
};
get<HTMLSelectElement>('pda-introductions').onchange=e=>{
 preferences.pdaIntroductions=(e.target as HTMLSelectElement).value==='show';persistPreferences();
 if(session&&resources&&!busy)try{render();}catch(err){showError(err);}
};
get<HTMLSelectElement>('clock-hud').onchange=e=>{
 preferences.clockHud=(e.target as HTMLSelectElement).value as typeof preferences.clockHud;persistPreferences();
 if(session&&resources&&!busy)try{render();}catch(err){showError(err);}
};
get<HTMLSelectElement>('game-ui').onchange=e=>{
 preferences.nativeUi=(e.target as HTMLSelectElement).value==='game';persistPreferences();
 if(session&&resources&&!busy)try{render();}catch(err){showError(err);}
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
let busy=false,manual=false,paused=false,failed:string|undefined,previewAuto=false;
let activeSelection=false;
get('battle-clock').onclick=()=>{
 activeSelection=!activeSelection;
 get('battle-clock').textContent=activeSelection?'战斗：持续':'战斗：等待';
 record('战斗选择时钟：'+(activeSelection?'持续':'等待'));
};
let actionKey='',titleKey='',recentAction='';
let returnPlayback:({owner:OriginalGameSession;event:object;index:number}&
 ({kind:'return';frames:OriginalBattleVisualFrame[]}|{kind:'restore';frames:Uint8ClampedArray[]}|{kind:'sequence';frames:VictorySequenceFrame[]}|{kind:'committed';frames:PostRestorePlaybackFrame[];delivered:number}))|undefined;
let returnPlaybackReason:string|undefined;
function clearVictoryReturnPlayback(){returnPlayback=undefined;delete get('player').dataset.returnFrame;delete get('player').dataset.returnPhase;delete get('player').dataset.restorePlayback;}
function startVictoryReturnPlayback(){
 const e=session?.event,q=session?.victoryReturnPreview?.preview;
 if(!session||e?.kind!=='wait'||!e.resultMapRestored||!q?.frames.length)return;
 returnPlaybackReason=undefined;returnPlayback={kind:'return',owner:session,event:e,frames:q.frames,index:0};
 clearHeld();
}
function startPostRestorePlayback(){
 const e=session?.event;
 if(!session||!resources||e?.kind!=='wait'||!e.resultMapRestored||!session.postRestoreUpdatesAvailable)return;
 try{
   const frames=session.projectPostRestoreUpdates().map(({state})=>{
     const f=renderOriginalGameFrame(resources!,state,undefined,[],true,undefined,undefined,preferences.markers,preferences.fieldDepth);
     if(f.mode!=='map'||f.fieldRasterPartial?.length||f.rejectedFrames?.length)throw Error('Post-restore map preview has unsupported raster');
     return f.rgba;
   });
   returnPlaybackReason=undefined;returnPlayback={kind:'restore',owner:session,event:e,frames,index:0};clearHeld();
 }catch(error){returnPlaybackReason=String(error);clearVictoryReturnPlayback();}
 render();
}
function startVictorySequencePlayback(){
 const e=session?.event,q=session?.victoryReturnPreview?.preview;
 if(!session||!resources||e?.kind!=='wait'||!e.resultMapRestored||!q?.frames.length||!session.postRestoreUpdatesAvailable)return;
 try{
   const frames=renderOriginalVictorySequence(resources,session.displayWorld,q.frames,session.projectPostRestoreUpdates(),preferences.markers,preferences.fieldDepth);
   returnPlaybackReason=undefined;returnPlayback={kind:'sequence',owner:session,event:e,frames,index:0};clearHeld();
 }catch(error){returnPlaybackReason=String(error);clearVictoryReturnPlayback();}
 render();
}
function startCommittedRestorePlayback(includeReturn=false){
 const e=session?.event;if(!session||e?.kind!=='wait'||!e.resultMapRestored)return;
 const result=session.beginPostRestorePlayback(preferences.markers,preferences.fieldDepth,includeReturn,instantSpeech());
 if(result.kind==='continued'){
   if(result.reason){notice.textContent='战后更新已提交，但无法播放逐帧演出：'+result.reason;notice.hidden=false;}
   return;
 }
 returnPlaybackReason=result.returnReason;returnPlayback={kind:'committed',owner:session,event:e,frames:result.frames,index:0,delivered:-1};clearHeld();
}
function finishCommittedRestorePlayback(skip:boolean,paint=true){
 const p=returnPlayback;if(p?.kind!=='committed')return;
 clearVictoryReturnPlayback();
 if(!session||p.owner!==session||p.event!==session.event)return;
 if(skip)audio.dispatch(skippedPostRestoreReleases(p.frames,p.delivered));
 session.advance();audio.dispatch(session.drainAudio());
 if(session.phase==='stopped')showError(session.reason??'原引擎停止');
 if(paint)render();
}
function drawVictoryReturnPlayback(){
 const p=returnPlayback;
 if(!p||!session||!resources||p.owner!==session||p.event!==session.event){clearVictoryReturnPlayback();return false;}
 try{
   const rgba=new Uint8ClampedArray(p.kind==='sequence'||p.kind==='committed'?p.frames[p.index].rgba:p.kind==='restore'?p.frames[p.index]:(()=>{
     const f=renderOriginalBattleFrame(resources,session!.displayWorld,p.frames[p.index],[]);
     if(f.partial.length)throw Error(f.partial.join('; '));return f.rgba;
   })());
   ctx.putImageData(new ImageData(rgba,320,200),0,0);paintFilter(rgba);
 }catch(error){returnPlaybackReason=String(error);if(p.kind==='committed')finishCommittedRestorePlayback(true,false);else clearVictoryReturnPlayback();return false;}
 ui.clear();fieldHudButton.hidden=true;inGamePanel.hidden=true;overlay.hidden=true;board.hidden=true;battleStatusStrip.hidden=true;
 get('field-controls').hidden=true;saveProgress.disabled=true;loadProgress.disabled=true;
 if(dialogue.parentElement!==legacyPanel)legacyPanel.insertBefore(dialogue,get('field-controls'));
 if(actions.parentElement!==legacyPanel)legacyPanel.insertBefore(actions,get('field-controls'));
 const stage=p.kind==='sequence'||p.kind==='committed'?p.frames[p.index]:undefined,phase=stage?.phase??(p.kind==='restore'||p.kind==='committed'?'restore':'return');
 const label=p.kind==='committed'?(phase==='return'?'角色返位（已确认，逐帧演出）':'战后20次地图更新（已确认，逐帧演出）'):phase==='restore'?'战后20次地图更新预览（不写入存档）':'角色返位预览（跟随镜头）';
 setDialogue((stage?.phase?(p.kind==='committed'?'连续战后演出 · ':'连续战后预览 · ')+(phase==='return'?'1 / 2':'2 / 2')+' · ':'')+label+' · '+((stage?.index??p.index)+1)+' / '+(stage?.count??p.frames.length)+(p.kind==='committed'&&returnPlaybackReason?'\n返位完整演出不可用，已使用兼容更新演出：'+returnPlaybackReason:''));
 updateActions('victory-return-playback:'+p.kind,()=>{
   const skip=document.createElement('button');skip.textContent=p.kind==='committed'?(p.frames[0].phase==='return'?'跳过完整战后演出':'跳过战后更新演出'):p.kind==='sequence'?'结束连续战后预览':p.kind==='restore'?'结束地图更新预览':'结束返位预览';
   skip.onclick=()=>{if(p.kind==='committed')finishCommittedRestorePlayback(true);else{clearVictoryReturnPlayback();render();}};actions.append(skip);
 });
 get('player').dataset.renderMode=phase==='restore'?'map':'battle';get('player').dataset.returnFrame=String(p.index);get('player').dataset.returnPhase=phase;
 // Dispatch only after this raster is painted, never on repeated renders.
 if(p.kind==='committed'){get('player').dataset.restorePlayback='committed';if(p.delivered<p.index&&!paused&&!document.hidden&&!instantSpeech()){p.delivered=p.index;audio.dispatch(p.frames[p.index].cues);}}
 get('pause').textContent=paused?'继续游戏':'暂停';get('quick-pause').textContent=paused?'▶':'Ⅱ';
 return true;
}
function stepVictoryReturnPlayback(){
 const p=returnPlayback;if(!p)return;
 if(p.kind==='committed'){
   if(instantSpeech()){finishCommittedRestorePlayback(true);return;}
   if(p.delivered<p.index){render();return;}
   if(p.index+1>=p.frames.length){finishCommittedRestorePlayback(false);return;}
 }
 p.index+=instantSpeech()?p.frames.length:1;
 if(p.index>=p.frames.length)clearVictoryReturnPlayback();
 render();
}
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
const options={allMovies:true,excludeSaves:true,includeMenu2:true} as const;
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
 clearMapTravel();resetDefeatPlayback();clearVictoryReturnPlayback();stopResultPlayback();failed=String(error);paused=true;audio.setPaused(true);previewAuto=false;clearHeld();
 notice.textContent='游戏已暂停\n'+failed+'\n可以导出问题报告，或返回标题。不会自动跳过未实现的逻辑。';
 notice.hidden=false;
}
function perform(intent:string,fn:()=>void,log=true){
 if(busy||pendingMapTravel||pendingDefeat||returnPlayback||!session||battlePlayback.length||session.battle?.actionRunning||paused&&!manual)return;
 const before=log?position():undefined,priorRestore=session.postRestoreUpdateResult;
 try{
   fn();
   audio.dispatch(session.drainAudio());
   if(battlePlayback.length&&playbackIndex===0)advanceBattlePlayback();
   if(session.phase==='stopped')showError(session.reason??'原引擎停止');
   const restored=session.postRestoreUpdateResult;
   if(!failed&&restored?.kind==='fallback'&&priorRestore?.kind!=='fallback'){
     notice.textContent='战后20次更新未提交，已沿用兼容地图恢复。\n'+restored.reason;
     notice.hidden=false;
   }
   if(log)record(intent,before,failed);
   render();
 }catch(e){showError(e);record(intent,before,String(e));renderFailure();}
}
function renderFailure(){
 resetResultPlayback();battleStatusStrip.hidden=true;battleStatusRows=[];battleStatusKey='';resultPreview=undefined;
 dialogue.classList.remove('bitmap-speech');ui.clear();fieldHudButton.hidden=true;inGamePanel.hidden=true;legacyPanel.insertBefore(dialogue,actions.parentElement===legacyPanel?actions:get('field-controls'));legacyPanel.insertBefore(actions,get('field-controls'));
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
 clearMapTravel();resetDefeatPlayback();clearVictoryReturnPlayback();returnPlaybackReason=undefined;resetResultPlayback();ui.clear();equipmentSelection={slot:4,equipmentSlot:0,page:0};nativeEquipmentPlan=undefined;nativePdaPlan=undefined;clearPdaSelection();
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
function renderNativeEquipment(menu:NonNullable<OriginalGameSession['fieldItemMenu']>,build:boolean){
 const selected=menu.party.find(a=>a.slot===equipmentSelection.slot)??menu.party.find(a=>a.slot===4)??menu.party[0];
 const candidates=selected.candidates[equipmentSelection.equipmentSlot]??selected.candidates[0];
 const plan=ui.equipmentPlan(menu.party,{...equipmentSelection,slot:selected.slot},candidates.length,menu.money);
 if(!plan)return false;
 equipmentSelection={slot:plan.slot,equipmentSlot:plan.equipmentSlot,page:plan.page};
 nativeEquipmentPlan=plan;
 const bitmap=new Set<string>(),font=resources!.chainFont;
 if(font){
  const paintName=(key:string,id:number,r:EquipmentRect)=>{
   const name=resources!.battleResources.items.definition(id).rawName;
   const layer=projectEquipmentItemName(name,r,font,resources!.initialScreenTextStyle);
   if(layer){plan.textLayers.push(layer);bitmap.add(key);}
  };
  for(const q of plan.equipment)paintName('equip:'+q.index,selected.equipment[q.index].id,q.rect);
  for(const q of plan.candidates){
   const c=candidates[q.index];
   paintName('candidate:'+q.index,c.id,{...q.rect,x:q.rect.x+3,width:84});
   if(c.id!==6&&bitmap.has('candidate:'+q.index)){
    const count=String(menu.inventory.find(x=>x.id===c.id)?.count??0);
    for(let j=0;j<count.length;j++)plan.glyphs.push({bank:'menu',frame:52+Number(count[j]),x:252-(count.length-1-j)*8,y:q.rect.y+2});
   }
  }
 }
 if(!build)return true;
 const position=(node:HTMLElement,r:EquipmentRect)=>{
   node.style.left=r.x/320*100+'%';node.style.top=r.y/200*100+'%';
   node.style.width=r.width/320*100+'%';node.style.height=r.height/200*100+'%';
   actions.append(node);
 };
 const button=(label:string,visible:string,r:EquipmentRect,fn:()=>void,disabled=false,kind='')=>{
   const b=actionButton(label,fn,false,disabled);b.textContent=visible;b.setAttribute('aria-label',label);b.title=label;
   b.className='equipment-hit '+kind;position(b,r);return b;
 };
 const line=(text:string,r:EquipmentRect,kind='')=>{
   const q=document.createElement('div');q.className='equipment-line '+kind;q.textContent=text;position(q,r);return q;
 };
 const tools:Record<number,{label:string;mode?:'equipment'|'development'|'combination'}>={
   0:{label:'背包'},1:{label:'角色状态与技能'},
   2:{label:'装备',mode:'equipment'},3:{label:'开发',mode:'development'},4:{label:'组合',mode:'combination'},
   5:{label:'任务记录'},6:{label:'地图'},7:{label:'系统'}};
 for(const q of plan.toolbar){
   const item=tools[q.index],mode=item.mode;
   const b=button(item.label,item.label,q.rect,()=>{if(q.index===0)showBag();else if(q.index===1)showParty();else if(q.index===5)showJournal('records');else if(q.index===6)showJournal('map');else if(q.index===7)showJournal('system');else if(mode)changePdaMode(mode);},q.index===0?!ui.pdaReady:q.index===1?!ui.equipmentReady:q.index===5?!journalReady('records'):q.index===6?!journalReady('map'):q.index===7?!journalReady('system'):!mode||mode==='equipment'||!menu.modes.includes(mode),'equipment-icon');
   if(mode==='equipment')b.setAttribute('aria-pressed','true');
 }
 button('返回地图','返回',{x:267,y:184,width:36,height:13},()=>session!.closeFieldItems(),false,'equipment-tab');
 button('制造','制造',{x:17,y:184,width:38,height:13},()=>changePdaMode('manufacture'),!menu.modes.includes('manufacture'),'equipment-tab');
 const actorLabel=(a:{slot:number;id:number})=>a.slot===4?'乐乐':'队员 '+(a.slot+1)+' / ID '+a.id;
 for(const q of plan.party){
   const a=menu.party.find(a=>a.slot===q.slot)!;
   const b=button('选择 '+actorLabel(a),actorLabel(a),q.rect,()=>{
     equipmentSelection={slot:a.slot,equipmentSlot:0,page:0};
   },false,'equipment-portrait');
   b.setAttribute('aria-pressed',String(q.selected));
 }
 line(actorLabel(selected)+' · Lv '+selected.level,{x:177,y:31,width:118,height:11},'equipment-owner');
 line('HP '+selected.hp+'/'+selected.maxHp+'　MP '+selected.mp+'/'+selected.maxMp,{x:177,y:43,width:118,height:11},'equipment-owner');
 const slots=['武器','衣服','配件1','配件2'];
 for(const q of plan.equipment){
   const current=selected.equipment[q.index];
   const b=button('选择'+slots[q.index]+'：'+current.name,current.id===6?'—':current.name,q.rect,()=>{
     equipmentSelection={slot:selected.slot,equipmentSlot:q.index,page:0};
   },false,'equipment-row'+(q.selected?' selected':'')+(bitmap.has('equip:'+q.index)?' bitmap-item':''));
   b.setAttribute('aria-pressed',String(q.selected));b.dataset.equipmentRow=String(q.index);
 }
 const foot=line('选择装备 · '+slots[plan.equipmentSlot]+'　'+(plan.page+1)+'/'+plan.pages,{x:46,y:169,width:228,height:14},'equipment-preview');
 foot.setAttribute('aria-live','polite');
 const preview=(id:number)=>{
   try{
     const a=session!.committedWorld.chnaParty!.slots[selected.slot];
     const change=projectEquipmentExchange(resources!.battleResources.items,session!.displayScript.inventory,
       a.base as StatTriplet,a.equipment.slice(0,4),a.field6D8AD,plan.equipmentSlot,id);
     const diff=change.after.stats.map((n,i)=>n-change.before.stats[i]);
     foot.textContent='攻 '+(diff[0]>=0?'+':'')+diff[0]+'　防 '+(diff[1]>=0?'+':'')+diff[1]+'　速 '+(diff[2]>=0?'+':'')+diff[2]+'　'+(plan.page+1)+'/'+plan.pages;
   }catch{foot.textContent='选择装备 · '+slots[plan.equipmentSlot]+'　'+(plan.page+1)+'/'+plan.pages;}
 };
 for(const q of plan.candidates){
   const c=candidates[q.index],name=c.id===6?'卸下':c.name,count=menu.inventory.find(x=>x.id===c.id)?.count??0;
   const b=button(actorLabel(selected)+' · '+slots[plan.equipmentSlot]+' · '+name,
     name+(c.id===6?'':' ×'+count),q.rect,()=>session!.equipFieldItem(selected.slot,plan.equipmentSlot,c.id),
     selected.equipment[plan.equipmentSlot].id===c.id,'equipment-row'+(bitmap.has('candidate:'+q.index)?' bitmap-item':''));
   b.dataset.candidateRow=String(q.index);
   b.addEventListener('pointerenter',()=>preview(c.id));b.addEventListener('focus',()=>preview(c.id));
 }
 button('上一页装备','◀',{x:18,y:169,width:24,height:14},()=>{equipmentSelection.page=plan.page-1;},plan.page===0,'equipment-tab');
 button('下一页装备','▶',{x:278,y:169,width:24,height:14},()=>{equipmentSelection.page=plan.page+1;},plan.page+1>=plan.pages,'equipment-tab');
 return true;
}
/** Native resource presentation only. All bag browsing and page selections
 * are host-local. Research and manufacturing reuse the original session owner. */
function renderNativePda(menu:NonNullable<OriginalGameSession['fieldItemMenu']>,view:PdaView,build:boolean){
 const count=view==='bag'||view==='combination'?menu.inventory.length:view==='development'?menu.state.groups.length:menu.products.length;
 const page=view==='combination'?combinationPage:view==='bag'?bagPage:view==='development'?researchPage:productPage;
 const plan=ui.pdaPlan(view,count,page,menu.money,menu.creativePoints);
 if(!plan)return false;
 nativePdaPlan=plan;
 if(view==='combination')combinationPage=plan.page;else if(view==='bag')bagPage=plan.page;else if(view==='development')researchPage=plan.page;else productPage=plan.page;
 const font=resources!.chainFont,bitmap=new Set<string>();
 const style=resources!.initialScreenTextStyle,items=resources!.battleResources.items;
 const paint=(key:string,raw:readonly number[],rect:EquipmentRect)=>{
   if(!font)return;
   const layer=projectEquipmentItemName(raw,rect,font,style);
   if(layer){plan.textLayers.push(layer);bitmap.add(key);}
 };
 const number=(value:number,x:number,y:number,base=52,step=8,max=4)=>{
   const str=String(value);if(/^\d+$/.test(str)&&str.length<=max)
     for(let i=0;i<str.length;i++)plan.glyphs.push({bank:'menu',frame:base+Number(str[i]),x:x+i*step,y});
 };
 const names=ui.groupLabels;
 const addResearch=(row:{index:number;rect:EquipmentRect})=>{
   const i=row.index,g=menu.state.groups[i],y=row.rect.y;
   paint('group:'+i,names[i].raw,{x:44,y,width:35,height:16});
   plan.glyphs.push({bank:'menu2',frame:8,x:82,y});
   if(g.stage===6)plan.glyphs.push({bank:'menu2',frame:14,x:92,y:y+2});
   else {
     const cost=menu.thresholds[i][g.stage],width=Math.floor(40*g.progress/cost);
     if(width>0)plan.glyphs.push({bank:'menu2',frame:9+g.stage,x:92,y:y+2,clipWidth:width});
   }
   number(g.stage,84,y+5,306,4,1);
 };
 const paintProduct=(row:{index:number;rect:EquipmentRect})=>{
   const q=menu.products[row.index],r=row.rect;
   paint('product:'+row.index,items.definition(q.product.id).rawName,{...r,width:80});
   // Price is kept in the selected recipe detail, avoiding an overrun
   // into the native scrollbar when a product name has five glyphs.
 };
 const catalog=resources!.combinationCatalog,isMaterial=(id:number)=>catalog.isMaterial(id);
 if(view==='combination')combinationSelection=normalizeCombinationSelection(menu.inventory,combinationSelection,isMaterial);
 const combo=previewCombination(combinationSelection,menu.leadLevel,(a,b)=>catalog.match(a,b));
 const recovery=view==='bag'?menu.recovery:undefined;
 const selectedBagRow=plan.rows.find(r=>menu.inventory[r.index]?.id===(recovery?.id??bagSelected));
 const recoveryPanel=recovery?originalRecoveryPanel(selectedBagRow&&selectedBagRow.rect.x>=150?1:0,recovery.targets.map(t=>t.slot)):undefined;
 let rightRows:typeof plan.rows=[];
 if(view==='bag'){
   const visible=plan.rows.map(r=>menu.inventory[r.index]);
   if(recovery)bagSelected=recovery.id;
   else if(!visible.some(x=>x.id===bagSelected))bagSelected=visible[0]?.id;
   for(const row of plan.rows){
     const q=menu.inventory[row.index],r=row.rect;
     // Bitmap names are painted after sprite glyphs, so never
     // let a covered bag column overwrite the original target panel.
     if(recoveryPanel&&(r.x>=150?1:0)===recoveryPanel.coveredColumn)continue;
     paint('bag:'+row.index,items.definition(q.id).rawName,{...r,width:80});
     if(bitmap.has('bag:'+row.index))plan.glyphs.push(...pdaBagCountGlyphs(q.count,r));
   }
   const sel=plan.rows.find(r=>menu.inventory[r.index].id===bagSelected);
   if(sel)plan.glyphs.push({bank:'menu',frame:47,x:sel.rect.x-4,y:sel.rect.y-5});
   if(recovery&&recoveryPanel){
    plan.recovery=recovery;
    plan.glyphs.push({bank:'menu2',frame:3,x:recoveryPanel.rect.x,y:recoveryPanel.rect.y});
    for(const row of recoveryPanel.rows){
     const a=menu.party.find(a=>a.slot===row.slot)!;
     plan.glyphs.push({bank:'menu2',frame:4,x:row.rect.x,y:row.rect.y});
     plan.glyphs.push({bank:'menu',frame:a.portrait,x:row.rect.x+1,y:row.rect.y-2});
    }
   }
 }else if(view==='combination'){
   for(const row of plan.rows){
     const q=menu.inventory[row.index],r=row.rect;
     paint('material:'+row.index,items.definition(q.id).rawName,{x:r.x+14,y:r.y,width:80,height:16});
     if(bitmap.has('material:'+row.index)){
       const str=String(q.count);
       for(let j=0;j<str.length;j++)plan.glyphs.push({bank:'menu',frame:112+Number(str[j]),x:r.x-8+j*8,y:r.y+2});
     }
   }
   if(combinationSelection.first!==undefined&&combinationSelection.second!==undefined)
     plan.glyphs.push({bank:'menu2',frame:5,x:218,y:65});
 }else if(view==='development'){
   for(const row of plan.rows)addResearch(row);
   const right=ui.pdaPlan('manufacture',menu.products.length,productPage,menu.money,menu.creativePoints)!;
   productPage=right.page;rightRows=right.rows;
   for(const row of rightRows)paintProduct(row);
 }else{
   const selected=plan.rows.find(r=>menu.products[r.index].product.row===productSelected)??plan.rows[0];
   productSelected=selected===undefined?undefined:menu.products[selected.index].product.row;
   if(selected)plan.glyphs.push({bank:'menu',frame:47,x:170,y:selected.rect.y-5});
   for(const row of plan.rows)paintProduct(row);
 }
 if(!build)return true;
 const place=(node:HTMLElement,r:EquipmentRect)=>{
   Object.assign(node.style,{left:r.x/320*100+'%',top:r.y/200*100+'%',width:r.width/320*100+'%',height:r.height/200*100+'%'});
   actions.append(node);
 };
 const button=(label:string,visible:string,r:EquipmentRect,fn:()=>void,disabled=false,kind='equipment-row')=>{
   const b=actionButton(label,fn,false,disabled);b.textContent=visible;b.setAttribute('aria-label',label);b.title=label;b.className='equipment-hit '+kind;place(b,r);return b;
 };
 const line=(text:string,r:EquipmentRect,kind='pda-detail')=>{
   const d=document.createElement('div');d.className='equipment-line '+kind;d.textContent=text;place(d,r);return d;
 };
 if(recovery&&recoveryPanel){
  for(const row of plan.rows){
   if((row.rect.x>=150?1:0)===recoveryPanel.coveredColumn)continue;
   const q=menu.inventory[row.index];
   if(!bitmap.has('bag:'+row.index))
     line(q.name+' ×'+q.count,row.rect,'pda-detail');
  }
  const name=(id:number)=>ui.names.find(n=>n.id===id)?.name??'角色 '+id;
  const resource=recovery.resource.toUpperCase();
  for(const row of recoveryPanel.rows){
   const q=recovery.targets.find(t=>t.slot===row.slot)!;
   const label=(recovery.area?'全队恢复 · 参照 ':'')+name(q.actorId)+' · '+resource+' '+q.before+'/'+q.max+
    (q.kind==='ready'?' → '+q.after:q.kind==='full'?' · 已满':' · 无法恢复');
   const b=button('使用 '+recovery.name+' → '+label,'',row.rect,()=>session!.useFieldRecovery(row.slot),q.kind!=='ready','recovery-target');
   b.dataset.recoverySlot=String(row.slot);
   const title=document.createElement('span');title.className='recovery-name';title.textContent=name(q.actorId);
   const value=document.createElement('span');value.className='recovery-value';
   value.textContent=q.area?'全队 +'+q.area.activeChanged+'人 · '+q.area.stockConsumed+'件':q.before+'/'+q.max+(q.kind==='ready'?' → '+q.after:q.kind==='full'?' 满':' 无效');
   b.dataset.vitalsMode=session!.fieldSystemSettings.vitalNumbers?'numbers':'bars';
   if(!recovery.area&&!session!.fieldSystemSettings.vitalNumbers){
     value.textContent=q.kind==='ready'?'可恢复':q.kind==='full'?'已满':'无效';
     const track=document.createElement('span');track.className='recovery-vital-track '+(recovery.resource==='mp'?'mp':'hp');
     const fill=document.createElement('i');fill.style.width=(vitalBarPixels(q.before,q.max)*100/30)+'%';track.append(fill);
     b.append(title,track,value);
   }else b.append(title,value);
  }
  line(recovery.area?recovery.name+' · 全队HP恢复 · 选择参照队员确认；按原规则扣除':recovery.name+' · '+resource+'恢复 · 选择队员即确认消耗1件',{x:40,y:157,width:240,height:26},'pda-description');
  button('取消使用道具','取消',{x:17,y:184,width:58,height:13},()=>session!.cancelFieldRecovery(),false,'equipment-tab');
  return true;
 }
 const tabs:Record<number,{label:string;mode?:'equipment'|'development'|'combination'}>={
  0:{label:'背包'},1:{label:'角色状态与技能'},2:{label:'装备',mode:'equipment'},3:{label:'开发',mode:'development'},
  4:{label:'组合',mode:'combination'},5:{label:'任务记录'},6:{label:'地图'},7:{label:'系统'}};
 for(const q of plan.toolbar){
   const a=tabs[q.index],mode=a.mode,active=q.index===0?view==='bag':mode==='development'&&view==='development'||mode==='combination'&&view==='combination';
   const b=button(a.label,a.label,q.rect,()=>{
     if(q.index===0)showBag();else if(q.index===1)showParty();
     else if(q.index===5)showJournal('records');else if(q.index===6)showJournal('map');else if(q.index===7)showJournal('system');
     else if(mode)changePdaMode(mode);
   },active||(q.index===1?!ui.equipmentReady:q.index===5?!journalReady('records'):q.index===6?!journalReady('map'):q.index===7?!journalReady('system'):q.index!==0&&(!mode||!menu.modes.includes(mode))),'equipment-icon');
   b.setAttribute('aria-pressed',String(active));
 }
 button('返回地图','返回',{x:267,y:184,width:36,height:13},()=>{clearPdaSelection();session!.closeFieldItems();},false,'equipment-tab');
 const nav=(prefix:string,left:number,right:number,y:number,current:number,pages:number,select:(n:number)=>void)=>{
   button(prefix+'上一页','◀',{x:left,y,width:20,height:13},()=>select(current-1),current===0,'equipment-tab');
   line((current+1)+'/'+pages,{x:left+20,y,width:right-left-20,height:13},'pda-page-number');
   button(prefix+'下一页','▶',{x:right,y,width:20,height:13},()=>select(current+1),current+1>=pages,'equipment-tab');
 };
 const stock=(id:number)=>menu.inventory.find(x=>x.id===id)?.count??0;
 const manufactureReady=(q:typeof menu.products[number],quantity:number)=>{
   // Pure preflight through exactly the same validated exchange logic.
   try{resources!.developmentCatalog.manufacture(menu.state,menu.inventory,menu.money,q.product.row,quantity);return true;}
   catch{return false;}
 };
 const description=(id:number)=>items.definition(id).description||'没有物品说明';
 if(view==='bag'){
   for(const row of plan.rows){
     const q=menu.inventory[row.index],selected=q.id===bagSelected;
     const b=button(q.name+' ×'+q.count,q.name+' ×'+q.count,row.rect,()=>{bagSelected=q.id;},false,
       'equipment-row'+(bitmap.has('bag:'+row.index)?' bitmap-item':''));
     b.setAttribute('aria-pressed',String(selected));b.dataset.bagRow=String(row.index);
     b.dataset.bagId=String(q.id);
     b.oncontextmenu=e=>{e.preventDefault();perform('丢弃道具 '+q.id,()=>discardBag(q.id));};
   }
   const q=menu.inventory.find(x=>x.id===bagSelected);
   line(q?q.name+' ×'+q.count+'：'+description(q.id):'背包为空',{x:40,y:157,width:240,height:26},'pda-description');
   const offer=q?session!.fieldRecoveryOffer(q.id):undefined;
   button('整理背包','整理',{x:104,y:184,width:37,height:13},sortBag,!menu.inventory.length,'equipment-tab');
   const discard=q?session!.fieldDiscardOffer(q.id):undefined;
   button(discard?'丢弃 '+discard.name:'不可丢弃','丢弃',{x:143,y:184,width:37,height:13},()=>discardBag(q!.id),!discard,'equipment-tab');
   button(offer?'使用 '+offer.name:'不可在地图使用','使用',{x:182,y:184,width:78,height:13},()=>session!.beginFieldRecovery(q!.id),!offer,'equipment-tab');
   nav('背包',17,77,184,plan.page,plan.pages,n=>{bagPage=n;bagSelected=undefined;});
 }else if(view==='combination'){
   const selected=combinationSelection;
   for(const row of plan.rows){
     const q=menu.inventory[row.index],eligible=isMaterial(q.id),
       canChoose=eligible&&!(selected.first===q.id&&selected.second===undefined&&q.count<2);
     const label='选择材料 '+q.name+' ×'+q.count;
     const b=button(label,q.name+' ×'+q.count,row.rect,()=>{
       combinationSelection=chooseCombinationMaterial(menu.inventory,combinationSelection,q.id,isMaterial);
     },!canChoose,'equipment-row'+(bitmap.has('material:'+row.index)?' bitmap-item':'')+(eligible?'':' non-material'));
     b.dataset.materialId=String(q.id);
     b.setAttribute('aria-pressed',String(selected.first===q.id||selected.second===q.id));
   }
   const itemName=(id:number|undefined)=>id===undefined?'未选择':items.definition(id).name;
   line(itemName(selected.first),{x:172,y:42,width:44,height:31},'combo-input');
   line(itemName(selected.second),{x:235,y:42,width:43,height:31},'combo-input');
   let message='选择两份材料查看组合结果。',confirmLabel='确认组合',ready=false;
   if(combo.kind==='unmatched')message='没有匹配的原版组合。';
   else if(combo.kind==='level'||combo.kind==='ready'){
     const recipe=combo.recipe;
     line(recipe.resultName,{x:174,y:80,width:103,height:17},'pda-detail-title');
     line('需要等级 '+recipe.requiredLevel+' / 当前 '+menu.leadLevel,{x:174,y:100,width:103,height:26},'pda-detail');
     confirmLabel=recipe.firstName+' + '+recipe.secondName+' → '+recipe.resultName;
     if(combo.kind==='level')confirmLabel+=' · 需要等级 '+recipe.requiredLevel;
     message=combo.kind==='level'?'等级不足：需要 '+recipe.requiredLevel+' 级。':description(recipe.result);
     if(combo.kind==='ready'){
       // Use the same pure native transaction preflight as the existing
       // owner. Preserve native full-stack semantics; warn before commit.
       try{
         const result=catalog.combine(menu.inventory,selected.first!,selected.second!,menu.leadLevel);
         ready=true;
         if(result.atCap)message='成品已满99件：原版仍会消耗材料，不增加成品。';
       }catch{message='当前材料无法完成组合。';}
     }
   }
   line(message,{x:40,y:157,width:240,height:26},'pda-description');
   button(confirmLabel,'确认组合',{x:174,y:137,width:64,height:17},()=>{
     session!.combineFieldItems(selected.first!,selected.second!);combinationSelection={};
   },!ready,'equipment-tab');
   button('清除材料选择','清除',{x:242,y:137,width:35,height:17},()=>{combinationSelection={};},selected.first===undefined,'equipment-tab');
   nav('组合材料',17,122,184,plan.page,plan.pages,n=>{combinationPage=n;});
 }else if(view==='development'){
   for(const row of plan.rows){
     const i=row.index,g=menu.state.groups[i],cost=g.stage<6?menu.thresholds[i][g.stage]-g.progress:0;
     const label='研究 '+(i+1)+' · 阶段 '+g.stage+(cost?' · 尚需 '+cost:' · 完成');
     const b=button(label,names[i].name,row.rect,()=>session!.allocateDevelopment(i,1),!cost||menu.creativePoints<1,
       'equipment-row'+(bitmap.has('group:'+i)?' bitmap-item':''));
     b.title=names[i].name+' · '+label;b.dataset.researchGroup=String(i);
   }
   const detail=line('点击研究项目投入1点创意点。',{x:40,y:158,width:240,height:25},'pda-description');
   for(const b of actions.querySelectorAll<HTMLButtonElement>('[data-research-group]')){
     const i=Number(b.dataset.researchGroup),g=menu.state.groups[i];
     const show=()=>{detail.textContent=names[i].name+' · 阶段 '+g.stage+(g.stage<6?' · 进度 '+g.progress+'/'+menu.thresholds[i][g.stage]:' · 完成');};
     b.addEventListener('pointerenter',show);b.addEventListener('focus',show);
   }
   for(const row of rightRows){
     const q=menu.products[row.index];
     button('查看制造 '+q.product.name,q.product.name,row.rect,()=>{productSelected=q.product.row;changePdaMode('manufacture');},!menu.modes.includes('manufacture'),
       'equipment-row'+(bitmap.has('product:'+row.index)?' bitmap-item':''));
   }
   if(!rightRows.length)line('尚无可制造物品',{x:174,y:60,width:100,height:16},'pda-detail');
   nav('研究分类',16,122,184,plan.page,plan.pages,n=>{researchPage=n;});
   const right=ui.pdaPlan('manufacture',menu.products.length,productPage,menu.money,menu.creativePoints)!;
   nav('产品',150,218,184,right.page,right.pages,n=>{productPage=n;});
   button('制造','制造',{x:239,y:184,width:26,height:13},()=>changePdaMode('manufacture'),!menu.modes.includes('manufacture'),'equipment-tab');
 }else{
   for(const row of plan.rows){
     const q=menu.products[row.index];
     const b=button('选择制造 '+q.product.name,q.product.name,row.rect,()=>{productSelected=q.product.row;},false,
       'equipment-row'+(bitmap.has('product:'+row.index)?' bitmap-item':''));
     b.setAttribute('aria-pressed',String(q.product.row===productSelected));b.dataset.productRow=String(q.product.row);
   }
   const q=menu.products.find(x=>x.product.row===productSelected);
   if(q){
     const ready=manufactureReady(q,1),r=items.definition(q.product.id),mats=q.materials.map(m=>items.definition(m.id).name+' ×'+m.count);
     line(q.product.name,{x:43,y:61,width:104,height:16},'pda-detail-title');
     line('费用 '+q.price+' 元 · 持有 '+stock(q.product.id),{x:43,y:79,width:106,height:15});
     line(q.materials.length?q.materials.map(m=>items.definition(m.id).name+' '+stock(m.id)+'/'+m.count).join('　'):'无需材料',{x:43,y:96,width:106,height:40},'pda-materials');
     const label=q.product.name+' · '+q.price+' 元'+(mats.length?' · '+mats.join('、'):'');
     button(label,'制造 ×1',{x:43,y:138,width:49,height:17},()=>session!.manufactureDevelopment(q.product.row),!ready,'equipment-tab');
     if(q.repeated&&q.price===0)button(q.product.name+' ×5 · 免费补充','×5 免费',{x:96,y:138,width:52,height:17},()=>session!.manufactureDevelopment(q.product.row,5),!manufactureReady(q,5),'equipment-tab');
     line(r.description||q.product.name,{x:40,y:157,width:240,height:26},'pda-description');
   }else line('尚无可制造物品',{x:43,y:65,width:105,height:22},'pda-detail');
   button('返回开发','开发',{x:16,y:184,width:44,height:13},()=>changePdaMode('development'),!menu.modes.includes('development'),'equipment-tab');
   nav('制造',150,218,184,plan.page,plan.pages,n=>{productPage=n;productSelected=undefined;});
 }
 return true;
}
let pendingMapTravel:{owner:OriginalGameSession;region:number;destination:number;sourceScene:number;name:string;
 timing:OriginalTravelTiming;state:OriginalTravelPlayback;source:Uint8ClampedArray}|undefined;
function drawTravelPlayback(){
 const p=pendingMapTravel;if(!p)return;
 const pixels=fadeTravelRgba(p.source,p.state.subtracted);
 ctx.putImageData(new ImageData(pixels,320,200),0,0);paintFilter(pixels);
 ui.clear();fieldHudButton.hidden=true;inGamePanel.hidden=true;overlay.hidden=true;board.hidden=true;
 battleStatusStrip.hidden=true;get('field-controls').hidden=true;
 saveProgress.disabled=true;loadProgress.disabled=true;
 if(dialogue.parentElement!==legacyPanel)legacyPanel.insertBefore(dialogue,get('field-controls'));
 if(actions.parentElement!==legacyPanel)legacyPanel.insertBefore(actions,get('field-controls'));
 setDialogue('正在前往 '+p.name+'…');
 updateActions('map-travel',()=>{});
 const player=get('player');
 player.dataset.mapTravel=p.state.phase;player.dataset.travelAmount=String(p.state.subtracted);
 player.dataset.travelRemaining=String(p.state.remaining);player.dataset.travelFrames=String(p.state.frames);
 get('game-context').textContent='地图旅行 · '+p.name;
 get('pause').textContent=paused?'继续游戏':'暂停';get('quick-pause').textContent=paused?'▶':'Ⅱ';
}
function finishMapTravelFrame(){
 const p=pendingMapTravel;if(!p)return;
 if(session!==p.owner){pendingMapTravel=undefined;return;}
 p.state=advanceTravelPlayback(p.state,p.timing,fast);
 if(p.state.phase!=='done'){drawTravelPlayback();return;}
 // The original sample has already been requested at the start
 // of this presentation. Commit the same atomic region transaction
 // without issuing that request a second time.
 const before=position();
 p.owner.travelFieldMap(p.region,false);
 pendingMapTravel=undefined;clearPdaSelection();clearHeld();
 audio.dispatch(session.drainAudio());record('原地图旅行提交',before);
 render();
}
function clearMapTravel(){
 pendingMapTravel=undefined;
 for(const k of ['mapTravel','travelAmount','travelRemaining','travelFrames'])delete get('player').dataset[k];
}
function travelMap(region:number|undefined){
 if(region===undefined)return;
 const offer=session!.fieldMapTravelOffer(region);
 if(!offer)return;
 if(!window.confirm('前往「'+offer.name+'」？\\n目的地：'+offer.sceneName))return;
 const timing=resources!.mapTravelTiming,cue=resources!.mapTravelCue;
 // Snapshot the actually displayed original-art PDA and field.
 // HTML hit controls and cursor are not baked into the fade.
 const c=document.createElement('canvas');c.width=320;c.height=200;
 const painter=c.getContext('2d')!;painter.drawImage(canvas,0,0);
 painter.drawImage(get<HTMLCanvasElement>('native-ui'),0,0);
 const source=painter.getImageData(0,0,320,200).data;
 clearHeld();
 pendingMapTravel={owner:session!,region,destination:offer.entryId,sourceScene:session!.committedWorld.entryId,name:offer.name,
   timing,state:createTravelPlayback(),source};
 audio.unlock();audio.dispatch([cue]);
}
function renderNativeJournal(menu:NonNullable<OriginalGameSession['fieldItemMenu']>,view:'records'|'map',build:boolean){
 if(!journalReady(view))return false;
 const ids=session!.displayScript.recordIds,plan=ui.journalPlan(view,menu.money,ids,recordOffset,mapOffset.x,mapOffset.y);
 if(!plan)return false;
 nativePdaPlan=plan;
 const r=resources!,font=r.chainFont,style=r.initialScreenTextStyle,bitmap=new Set<number>();
 if(plan.records){
  recordOffset=plan.records.offset;
  for(const row of plan.rows){
   const entry=r.recordCatalog.record(ids[row.index]);
   if(font){const layer=projectEquipmentItemName(entry.raw,row.rect,font,style);if(layer){plan.textLayers.push(layer);bitmap.add(row.index);}}
  }
 }
 if(plan.map){
  mapOffset={x:plan.map.x,y:plan.map.y};
  const w=session!.displayWorld;plan.map.marker=originalPdaMapMarker(r.pdaMap.anchors,w.world.entry(w.entryId).parameter,plan.map.x,plan.map.y);
  const region=r.pdaMap.regions.find(q=>q.index===mapRegion);
  if(region){plan.map.region=region.index;plan.map.name=r.battleResources.items.definition(region.itemId).description;}
 }
 if(!build)return true;
 const place=(node:HTMLElement,q:EquipmentRect)=>{
  Object.assign(node.style,{left:q.x/320*100+'%',top:q.y/200*100+'%',width:q.width/320*100+'%',height:q.height/200*100+'%'});
  actions.append(node);
 };
 const button=(label:string,visible:string,q:EquipmentRect,fn:()=>void,disabled=false,kind='equipment-tab')=>{
  const b=actionButton(label,fn,false,disabled);b.textContent=visible;b.setAttribute('aria-label',label);b.title=label;b.className='equipment-hit '+kind;place(b,q);return b;
 };
 const line=(value:string,q:EquipmentRect,kind='pda-detail')=>{
  const d=document.createElement('div');d.className='equipment-line '+kind;d.textContent=value;place(d,q);return d;
 };
 const labels=['背包','角色状态与技能','装备','开发','组合','任务记录','地图','系统'];
 for(const q of plan.toolbar){
  const mode=q.index===2?'equipment':q.index===3?'development':q.index===4?'combination':undefined;
  const active=q.index===(view==='records'?5:6);
  const b=button(labels[q.index],labels[q.index],q.rect,()=>{
   if(q.index===0)showBag();else if(q.index===1)showParty();
   else if(q.index===5)showJournal('records');else if(q.index===6)showJournal('map');else if(q.index===7)showJournal('system');
   else if(mode)changePdaMode(mode);
  },active||q.index===7&&!journalReady('system')||q.index===0&&!ui.pdaReady||q.index===5&&!journalReady('records')||q.index===6&&!journalReady('map')||!!mode&&!menu.modes.includes(mode),'equipment-icon');
  b.setAttribute('aria-pressed',String(active));
 }
 button('返回地图','返回',{x:267,y:184,width:36,height:13},()=>{clearPdaSelection();session!.closeFieldItems();});
 if(plan.records){
  const q=plan.records;
  for(const row of plan.rows){
   const entry=r.recordCatalog.record(ids[row.index]);
   const d=line(entry.text,row.rect,bitmap.has(row.index)?'record-art-text':'record-fallback');
   d.dataset.recordId=String(entry.id);d.dataset.recordIndex=String(row.index);
   d.setAttribute('aria-label',entry.text);
  }
  if(!q.count)line('当前没有任务记录',{x:51,y:42,width:208,height:16});
  button('记录向上','▲',{x:261,y:42,width:16,height:17},()=>{recordOffset--;},q.offset===0);
  button('记录向下','▼',{x:261,y:143,width:16,height:17},()=>{recordOffset++;},q.offset===q.last);
  button('记录上一页','◀',{x:45,y:168,width:23,height:13},()=>{recordOffset-=7;},q.offset===0);
  line(q.count?(q.offset+1)+'–'+Math.min(q.count,q.offset+7)+' / '+q.count:'0 / 0',{x:72,y:168,width:174,height:13},'pda-page-number');
  button('记录下一页','▶',{x:246,y:168,width:23,height:13},()=>{recordOffset+=7;},q.offset===q.last);
 }else if(plan.map){
  const q=plan.map;
  const name=line(q.name??'查看原版地图 · 选择地点',{x:34,y:160,width:248,height:18},'map-location-label');
  name.setAttribute('aria-live','polite');
  const pan=(dx:number,dy:number)=>{mapOffset=originalPdaMapOffset(mapOffset.x+dx,mapOffset.y+dy);mapRegion=mapHoverRegion=undefined;};
  const surface=button('浏览原版地图','',{x:34,y:36,width:249,height:123},()=>{},false,'map-surface');surface.onclick=null;
  const point=(e:PointerEvent)=>{const box=canvas.getBoundingClientRect();return {x:Math.floor((e.clientX-box.left)*320/box.width),y:Math.floor((e.clientY-box.top)*200/box.height)};};
  let start:{x:number;y:number}|undefined;
  surface.onpointerdown=e=>{e.preventDefault();start=point(e);surface.setPointerCapture(e.pointerId);};
  surface.onpointerup=e=>{
   if(!start)return;const a=start,b=point(e);start=undefined;mapHoverRegion=undefined;const dx=a.x-b.x,dy=a.y-b.y;
   perform('浏览原版地图',()=>{
     if(Math.abs(dx)+Math.abs(dy)>4)pan(dx,dy);
     else mapRegion=b.x>=34&&b.x<=282&&b.y>=36&&b.y<=158?originalPdaMapHit(r.pdaMap.regions,q.x+b.x,q.y+b.y)?.index:undefined;
   });
   canvas.focus({preventScroll:true});
  };
  surface.onpointercancel=()=>{start=undefined;mapHoverRegion=undefined;};
  surface.onpointermove=e=>{if(start||e.pointerType==='touch')return;const p=point(e),hit=originalPdaMapHit(r.pdaMap.regions,q.x+p.x,q.y+p.y);
    mapHoverRegion=hit?.index;
    name.textContent=hit?r.battleResources.items.definition(hit.itemId).description:(q.name??'查看原版地图 · 选择地点');};
  surface.onpointerleave=()=>{mapHoverRegion=undefined;if(!start)name.textContent=q.name??'查看原版地图 · 选择地点';};
  button('地图向左','←',{x:6,y:82,width:24,height:24},()=>pan(-64,0),q.x===0);
  button('地图向右','→',{x:290,y:82,width:24,height:24},()=>pan(64,0),q.x===384);
  button('地图向上','↑',{x:148,y:36,width:24,height:16},()=>pan(0,-48),q.y===0);
  button('地图向下','↓',{x:148,y:143,width:24,height:16},()=>pan(0,48),q.y===272);
  button('当前位置','定位',{x:35,y:184,width:54,height:13},()=>{if(q.marker){mapOffset=originalPdaMapCenter(q.marker.anchor);mapRegion=mapHoverRegion=undefined;}},!q.marker);
  const unlocked=session!.fieldMapTravelUnlocked,offer=mapRegion===undefined?undefined:session!.fieldMapTravelOffer(mapRegion);
  if(unlocked){
    line('J键传送',{x:94,y:184,width:76,height:13},'pda-page-number');
    const go=button(offer?'前往 '+offer.name:'前往所选地点','前往',{x:177,y:184,width:81,height:13},()=>travelMap(mapRegion),!offer);
    if(offer)go.dataset.travelRegion=String(offer.region);
  }else line('旅行未解锁 · 仅浏览',{x:94,y:184,width:165,height:13},'pda-page-number');
 }
 return true;
}
function renderNativeSystem(menu:NonNullable<OriginalGameSession['fieldItemMenu']>,build:boolean){
 const mix=preferences.audioMix,plan=ui.systemPlan(menu.money,{effectsEnabled:mix.effectsEnabled,musicEnabled:mix.musicEnabled,settings:systemSettings});
 if(!plan)return false;
 nativePdaPlan=plan;
 if(!build)return true;
 const place=(node:HTMLElement,q:EquipmentRect)=>{
  Object.assign(node.style,{left:q.x/320*100+'%',top:q.y/200*100+'%',width:q.width/320*100+'%',height:q.height/200*100+'%'});actions.append(node);
 };
 const button=(label:string,visible:string,q:EquipmentRect,fn:()=>void,disabled=false,kind='equipment-tab')=>{
  const b=actionButton(label,fn,false,disabled);b.textContent=visible;b.setAttribute('aria-label',label);b.title=label;b.className='equipment-hit '+kind;place(b,q);return b;
 };
 const line=(value:string,q:EquipmentRect,kind='system-line')=>{const d=document.createElement('div');d.className='equipment-line '+kind;d.textContent=value;place(d,q);return d;};
 const labels=['背包','角色状态与技能','装备','开发','组合','任务记录','地图','系统'];
 for(const q of plan.toolbar){
  const mode=q.index===2?'equipment':q.index===3?'development':q.index===4?'combination':undefined;
  const b=button(labels[q.index],labels[q.index],q.rect,()=>{
   if(q.index===0)showBag();else if(q.index===1)showParty();else if(q.index===5)showJournal('records');else if(q.index===6)showJournal('map');else if(mode)changePdaMode(mode);
  },q.index===7||q.index===0&&!ui.pdaReady||q.index===5&&!journalReady('records')||q.index===6&&!journalReady('map')||!!mode&&!menu.modes.includes(mode),'equipment-icon');
  b.setAttribute('aria-pressed',String(q.index===7));
 }
 button('返回地图','返回',{x:267,y:184,width:36,height:13},()=>{clearPdaSelection();session!.closeFieldItems();});
 const changeMix=()=>{persistPreferences();audio.setMix(preferences.audioMix);audio.unlock();};
 if(!systemSettings){
  for(const q of plan.system!.controls){
   const command=q.command,label=command==='load'?'读取进度':command==='effects'?'音效：'+(mix.effectsEnabled?'开':'关'):command==='music'?'音乐：'+(mix.musicEnabled?'开':'关'):command==='save'?'保存进度':command==='settings'?'系统设置':'返回标题';
   const b=button(label,label,q.rect,()=>{
    if(command==='load')chooseCheckpoint();
    else if(command==='effects'){mix.effectsEnabled=!mix.effectsEnabled;changeMix();}
    else if(command==='music'){mix.musicEnabled=!mix.musicEnabled;changeMix();}
    else if(command==='settings')systemSettings=true;
    else if(command==='save'){
     const mode=menu.mode;session!.closeFieldItems();
     try{exportProgress();}finally{if(session!.fieldItemsAvailable)session!.openFieldItems(mode);}
    }
   },false,'system-icon');
   b.dataset.systemCommand=command;
   if(command==='effects'||command==='music')b.setAttribute('aria-pressed',String(command==='effects'?mix.effectsEnabled:mix.musicEnabled));
   if(command==='exit')b.onclick=()=>{void returnTitle();};
  }
  line('本地进度 · 独立音频开关',{x:36,y:164,width:248,height:15},'system-note');
 }else{
  const q=resources!.battleResources.registers;
  // The original settings page has eight rows. Do not implement
  // unverified native simulation toggles as presentation-only fakes.
  const rows=['首次说明','天色变化','我方生命值','受击显示','主角跑步','小时钟','音乐音量','音效音量'];
  const settings=session!.fieldSystemSettings;
  rows.forEach((label,i)=>{
   const y=39+i*17;line(label,{x:47,y,width:107,height:16});
   if(i===0)button('切换栏目首次说明',preferences.pdaIntroductions?'显示':'跳过',{x:160,y,width:108,height:16},()=>{preferences.pdaIntroductions=!preferences.pdaIntroductions;persistPreferences();syncPreferences();});
   else if(i===1)button('切换昼夜变化',session!.fieldDaylight.enabled?'开启':'关闭',{x:160,y,width:108,height:16},()=>session!.setFieldDaylight(!session!.fieldDaylight.enabled));
   else if(i===2)button('切换生命值显示',settings.vitalNumbers?'数字':'血条',{x:160,y,width:108,height:16},()=>session!.setFieldSystemSetting('vitalNumbers',!settings.vitalNumbers));
   else if(i===4)button('切换主角跑步',settings.running?'跑步':'步行',{x:160,y,width:108,height:16},()=>session!.setFieldSystemSetting('running',!settings.running));
   else if(i===3)button('切换受击显示',q.hitDisplayMode==='bars'?'血条':'数字',{x:160,y,width:108,height:16},()=>{q.hitDisplayMode=q.hitDisplayMode==='bars'?'numbers':'bars';});
   else if(i===5)button('切换小时钟',preferences.clockHud==='follow'?'跟随原版':preferences.clockHud==='show'?'显示':'隐藏',{x:160,y,width:108,height:16},()=>{
    preferences.clockHud=preferences.clockHud==='follow'?'show':preferences.clockHud==='show'?'hide':'follow';persistPreferences();syncPreferences();
   });
   else if(i>=6){
    const key=i===6?'musicVolume':'effectsVolume';
    button(label+'减小','−',{x:160,y,width:28,height:16},()=>{mix[key]=Math.max(0,mix[key]-10);changeMix();},mix[key]===0);
    line(String(mix[key])+'%',{x:191,y,width:46,height:16},'system-number');
    button(label+'增大','+',{x:240,y,width:28,height:16},()=>{mix[key]=Math.min(100,mix[key]+10);changeMix();},mix[key]===100);
   }
  });
  button('返回系统','系统',{x:35,y:184,width:54,height:13},()=>{systemSettings=false;});
  button('更多玩家设置','更多设置',{x:100,y:184,width:92,height:13},()=>{const e=get<HTMLDetailsElement>('player-settings');e.open=true;e.scrollIntoView({block:'nearest'});});
 }
 return true;
}
function renderNativeParty(menu:NonNullable<OriginalGameSession['fieldItemMenu']>,view:'status'|'skills',build:boolean){
 const party=session!.committedWorld.chnaParty!;
 const plan=ui.partyPlan(party,partySlot,view,skillPage,menu.money,
   (id,level)=>resources!.battleResources.catalog.growth().rows(id)?.[level]?.experience);
 if(!plan)return false;
 nativePdaPlan=plan;partySlot=plan.party!.slot;skillPage=plan.page;
 const a=plan.actor,items=resources!.battleResources.items,names=ui.names;
 const name=(id:number)=>names.find(n=>n.id===id)?.name??'角色 '+id;
 const font=resources!.chainFont,bitmap=new Set<string>();
 const paint=(key:string,raw:readonly number[],rect:EquipmentRect)=>{
  if(!font)return;
  const layer=projectEquipmentItemName(raw,rect,font,resources!.initialScreenTextStyle);
  if(layer){plan.textLayers.push(layer);bitmap.add(key);}
 };
 if(view==='status'){
  const originalName=names.find(n=>n.id===a.id);
  if(originalName)paint('name',originalName.raw,{x:56,y:61,width:103,height:16});
  a.equipment.slice(0,4).forEach((id,i)=>paint('equipment:'+i,items.definition(id).rawName,{x:173,y:64+i*16,width:96,height:16}));
 }else{
  if(!plan.rows.some(r=>r.index===skillIndex))skillIndex=plan.rows[0]?.index??0;
  for(const row of plan.rows)paint('skill:'+row.index,items.definition(plan.party!.skillIds[row.index]).rawName,row.rect);
  const selected=plan.rows.find(r=>r.index===skillIndex);
  if(selected)plan.glyphs.push({bank:'menu',frame:47,x:126,y:selected.rect.y-5});
 }
 if(!build)return true;
 const place=(node:HTMLElement,r:EquipmentRect)=>{
  Object.assign(node.style,{left:r.x/320*100+'%',top:r.y/200*100+'%',width:r.width/320*100+'%',height:r.height/200*100+'%'});
  actions.append(node);
 };
 const button=(label:string,visible:string,r:EquipmentRect,fn:()=>void,disabled=false,kind='equipment-row')=>{
  const b=actionButton(label,fn,false,disabled);b.textContent=visible;b.setAttribute('aria-label',label);b.title=label;b.className='equipment-hit '+kind;place(b,r);return b;
 };
 const line=(text:string,r:EquipmentRect,kind='pda-detail')=>{
  const d=document.createElement('div');d.className='equipment-line '+kind;d.textContent=text;place(d,r);return d;
 };
 const tabs:Record<number,{label:string;mode?:'equipment'|'development'|'combination'}>={
  0:{label:'背包'},1:{label:'角色状态与技能'},2:{label:'装备',mode:'equipment'},3:{label:'开发',mode:'development'},4:{label:'组合',mode:'combination'},
  5:{label:'任务记录'},6:{label:'地图'},7:{label:'系统'}};
 for(const q of plan.toolbar){
  const t=tabs[q.index],mode=t.mode;
  const b=button(t.label,t.label,q.rect,()=>{if(q.index===0)showBag();else if(q.index===5)showJournal('records');else if(q.index===6)showJournal('map');else if(q.index===7)showJournal('system');else if(mode)changePdaMode(mode);},
    q.index===1||q.index===0&&!ui.pdaReady||(q.index===5?!journalReady('records'):q.index===6?!journalReady('map'):q.index===7?!journalReady('system'):q.index>1&&(!mode||!menu.modes.includes(mode))),'equipment-icon');
  b.setAttribute('aria-pressed',String(q.index===1));
 }
 button('返回地图','返回',{x:267,y:184,width:36,height:13},()=>{clearPdaSelection();session!.closeFieldItems();},false,'equipment-tab');
 if(view==='status'){
  for(const q of plan.portraits){
   const label='查看 '+name(party.slots[q.slot].id);
   const b=button(label,label,q.rect,()=>{partySlot=q.slot;skillPage=skillIndex=0;},false,'equipment-portrait');
   b.dataset.statusSlot=String(q.slot);b.setAttribute('aria-pressed',String(q.slot===partySlot));
  }
  if(!bitmap.has('name'))line(name(a.id),{x:56,y:61,width:103,height:16},'pda-detail-title');
  a.equipment.slice(0,4).forEach((id,i)=>{
   if(!bitmap.has('equipment:'+i))line(items.definition(id).name,{x:173,y:64+i*16,width:96,height:16},'pda-detail');
  });
  // Native numbers retain their original compact positions. A complete
  // readable status line is also provided for unusual large values.
  line(name(a.id)+' · Lv '+a.level+' · HP '+a.hp+'/'+a.maxHp+' · MP '+a.mp+'/'+a.maxMp,{x:38,y:157,width:244,height:13},'party-summary');
  line('攻 '+a.calculated[0]+'　防 '+a.calculated[1]+'　速 '+a.calculated[2]+'　经验 '+a.experience+
    (plan.party!.remainingExperience===undefined?'':' · 距升级 '+plan.party!.remainingExperience),{x:38,y:170,width:244,height:13},'party-summary');
  button('查看已学技能','技能 '+plan.party!.skillIds.length,{x:16,y:184,width:65,height:13},()=>{partyView='skills';skillPage=skillIndex=0;},false,'equipment-tab');
 }else{
  line(name(a.id),{x:55,y:62,width:62,height:18},'party-compact-name');
  line(a.hp+'/'+a.maxHp,{x:71,y:88,width:47,height:13},'party-compact');
  line(a.mp+'/'+a.maxMp,{x:71,y:104,width:47,height:13},'party-compact');
  line(String(a.level),{x:71,y:121,width:47,height:13},'party-compact');
  line(name(a.id)+' · 已学技能 '+plan.party!.skillIds.length,{x:40,y:157,width:240,height:12},'party-summary');
  for(const row of plan.rows){
   const d=items.definition(plan.party!.skillIds[row.index]);
   const b=button('查看技能 '+d.name,d.name,row.rect,()=>{skillIndex=row.index;},false,
     'equipment-row'+(bitmap.has('skill:'+row.index)?' bitmap-item':''));
   b.dataset.skillIndex=String(row.index);b.setAttribute('aria-pressed',String(row.index===skillIndex));
  }
  const id=plan.party!.skillIds[skillIndex];
  line(id===undefined?'尚未学会技能':items.definition(id).description||items.definition(id).name,{x:40,y:169,width:240,height:14},'pda-description');
  button('返回角色状态','状态',{x:16,y:184,width:43,height:13},()=>{partyView='status';},false,'equipment-tab');
  button('技能上一页','◀',{x:92,y:184,width:22,height:13},()=>{skillPage--;},plan.page===0,'equipment-tab');
  line((plan.page+1)+'/'+plan.pages,{x:115,y:184,width:39,height:13},'pda-page-number');
  button('技能下一页','▶',{x:155,y:184,width:22,height:13},()=>{skillPage++;},plan.page+1>=plan.pages,'equipment-tab');
  line('仅查看',{x:184,y:184,width:64,height:13},'pda-page-number');
 }
 return true;
}
// Compact optional presentation; current numeric owner remains the
// sole source of HP/MP/turn information. Hide while an action, result
// script, command ring or target chooser owns the framebuffer.
const battleStatusStrip=get('battle-status-strip');
let battleStatusKey='',battleStatusRows:ReturnType<typeof battlePartyStatus>=[],
 resultPreview:ReturnType<typeof battleResultSummary>|undefined;
let resultArtOwner:OriginalGameSession['battle'],resultArtPages:OriginalResultPage[]=[],resultArtIndex=0,resultArtReport:unknown;
let resultPlaybackOwner:OriginalGameSession['battle'],resultPlayback:ResultPlaybackState|undefined,
 resultSampleId:number|undefined,resultPlaybackSound:{id:number;loops:number}|undefined,
 resultCreativePosition:{x:number;y:number}|undefined;
let resultGrowthMusic:number[]|undefined,resultPreviousMusic:number[]|undefined,resultGrowthMusicPages:number[]=[];
function restoreResultMusic(){
 if(!resultPreviousMusic)return;
 const words=resultPreviousMusic;resultPreviousMusic=undefined;
 audio.dispatch([{kind:'configure',words}]);
}
function startGrowthMusic(page:number){
 if(!resultGrowthMusic)return;
 if(!resultPreviousMusic)resultPreviousMusic=audio.musicConfiguration;
 resultGrowthMusicPages.push(page);
 audio.dispatch([{kind:'configure',words:resultGrowthMusic}]);
}

function resultPlaying(){return !!resultPlayback&&resultPlayback.phase!=='done';}
function releaseResultSample(){
 if(resultSampleId!==undefined){audio.dispatch([{kind:'sample-release',id:resultSampleId}]);resultSampleId=undefined;}
}
function resultPlaybackEvents(events:readonly ResultPlaybackEvent[]){
 for(const event of events){
   if(event==='creative-stop')releaseResultSample();
   else if(resultPlaybackSound){
     audio.dispatch([{kind:'sample-play',...resultPlaybackSound}]);resultSampleId=resultPlaybackSound.id;
   }
 }
}
function stopResultPlayback(){
 if(resultPlayback&&resultPlaying()){
   const q=skipResultPlayback(resultPlayback);
   if(session?.preparedVictory?.opcode===0x48&&session.preparedVictory.battle===resultPlaybackOwner){
     session.advanceVictoryCreative(true);session.finishVictoryGrowth();
   }
   resultPlayback=q.state;resultArtIndex=q.state.page;
   resultPlaybackEvents(q.events);
 }
 releaseResultSample();restoreResultMusic();
}
function resetResultPlayback(){
 stopResultPlayback();resultPlayback=undefined;resultPlaybackOwner=undefined;
 resultPlaybackSound=undefined;resultCreativePosition=undefined;resultGrowthMusic=undefined;resultGrowthMusicPages=[];
}
function startResultPlayback(){
 if(!session?.battle||session.battle.snapshot.outcome!==2)return;
 clearHeld();audio.unlock();session.resumeBattle(false,false,true,true);
}
function startPreparedResultPlayback(b:NonNullable<OriginalGameSession['battle']>){
 const r=resultPreview?.reward;
 if(!session?.resultPresentationPending||!r||!resultArtPages.length||resultPlaybackOwner===b||!resources)return;
 const base=session!.preparedVictory?.progress?.base??session!.displayWorld.chnaParty!.creativePoints;
 const q=createResultPlayback(base,r.creativePoints,resultArtPages.length);
 resultPlaybackSound=undefined;resultCreativePosition=undefined;
 try{
   if(r.creativePoints){
     const cue=resources.creativeRewardCue(r.creativePoints);
     if(resources.waves?.automaticRequestInfo(cue.id).kind==='pcm')resultPlaybackSound={id:cue.id,loops:cue.loops};
     const pos=resources.creativeRewardPosition;
     // Validate actual HUD geometry before scheduling. The same
     // original resources are used by the field UI.
     creativeResultGlyphs({...q,counted:1},pos);
     resultCreativePosition=pos;
   }
 }catch{/* missing optional sound/geometry cannot block settlement */}
 resultGrowthMusic=undefined;resultGrowthMusicPages=[];
 if(resultArtPages.length>1)try{
   const cue=resources.growthMusicCue;
   if(resources.music){resources.music.sequence(cue.words[0]);resultGrowthMusic=cue.words;}
 }catch{/* unsupported optional music leaves the old soundtrack */}
 resultPlaybackOwner=b;resultPlayback=q;resultArtIndex=0;audio.unlock();
}
function advanceResultPreview(){
 if(!resultPlayback||!resultPlaying())return false;
 const before=resultPlayback;
 const q=advanceResultPlayback(before,fast&&before.phase!=='creative-count'?Math.min(8,before.remaining):1);
 if(q.state.counted!==before.counted&&session?.preparedVictory?.opcode===0x48){
   if(q.state.counted!==before.counted+1||session.advanceVictoryCreative()!==q.state.counted)
     throw Error('Original 48 creative count presentation mismatch');
 }
 resultPlayback=q.state;resultArtIndex=q.state.page;resultPlaybackEvents(q.events);
 if(enteredGrowthPage(before,q.state)){
   if(session?.preparedVictory?.opcode===0x48){
     const page=resultArtPages[q.state.page];
     if(!page||page.kind!=='growth'||page.slot===undefined||page.id===undefined||page.from===undefined||page.to===undefined)
       throw Error('Original 341D4 presentation page missing');
     session.enterVictoryGrowthPage(page.slot,page.id,page.from,page.to);
   }
   startGrowthMusic(q.state.page);
 }
 if(q.state.phase==='done'){
   if(session?.preparedVictory?.opcode===0x48)session.finishVictoryGrowth();
   restoreResultMusic();
 }
 return true;
}
type DefeatPreview=ReturnType<NonNullable<OriginalGameSession['battle']>['defeatRetreatPreview']>;
let pendingDefeat:{session:OriginalGameSession;owner:NonNullable<OriginalGameSession['battle']>;
 preview?:DefeatPreview;reason?:string;index:number;amount:number;timing:OriginalTravelTiming;
 fadeSource?:Uint8ClampedArray;phase:'retreat'|'fade'}|undefined;
let defeatBridge:{session:OriginalGameSession;owner:NonNullable<OriginalGameSession['battle']>;
 preview?:DefeatPreview;reason?:string;fadeSource?:Uint8ClampedArray;skip:boolean}|undefined;
function resetDefeatPlayback(){clearDefeatPlayback();defeatBridge=undefined;}
function clearDefeatPlayback(){
 pendingDefeat=undefined;
 const player=get('player');for(const k of ['defeatPhase','defeatIndex','defeatAmount','defeatOpcode'])delete player.dataset[k];
}
function drawDefeatPlayback(){
 const p=pendingDefeat;if(!p||!session||!resources)return;
 let rgba:Uint8ClampedArray;
 if(p.phase==='retreat'&&p.preview){
   const view=p.preview.frames[p.index],frame=renderOriginalBattleFrame(resources,session.displayWorld,view,[]);
   if(frame.partial.length)throw Error('Original defeat projection raster: '+frame.partial.join('; '));
   rgba=new Uint8ClampedArray(frame.rgba);
 }else{
   if(!p.fadeSource)throw Error('Original defeat fade source missing');
   rgba=fadeTravelRgba(p.fadeSource,p.amount);
 }
 ctx.putImageData(new ImageData(rgba,320,200),0,0);paintFilter(rgba);
 ui.clear();fieldHudButton.hidden=true;inGamePanel.hidden=true;overlay.hidden=true;board.hidden=true;battleStatusStrip.hidden=true;
 get('field-controls').hidden=true;saveProgress.disabled=true;loadProgress.disabled=true;
 if(dialogue.parentElement!==legacyPanel)legacyPanel.insertBefore(dialogue,get('field-controls'));
 if(actions.parentElement!==legacyPanel)legacyPanel.insertBefore(actions,get('field-controls'));
 setDialogue(p.phase==='retreat'?'败北撤退 · '+(p.index+1)+' / '+p.preview!.frames.length:'败北 · 返回地图');
 updateActions('defeat-playback',()=>{
   const button=document.createElement('button');button.textContent='跳过败北演出';
   button.onclick=()=>{if(!pendingDefeat||busy||paused)return;try{finishDefeatPlayback(true);}catch(e){showError(e);renderFailure();}};
   actions.append(button);
 });
 const player=get('player');player.dataset.defeatPhase=p.phase;player.dataset.defeatIndex=String(p.index);player.dataset.defeatAmount=String(p.amount);
 player.dataset.defeatOpcode=String(p.phase==='retreat'?0x47:0x25);
 get('pause').textContent=paused?'继续游戏':'暂停';get('quick-pause').textContent=paused?'▶':'Ⅱ';
}
function advanceDefeatBoundary(owner:NonNullable<OriginalGameSession['battle']>,opcode:0x47|0x25){
 const prepared=session?.preparedDefeat;
 if(!session||!prepared||prepared.battle!==owner||prepared.opcode!==opcode)
   throw Error('Original defeat presentation owner changed');
 const before=position();
 session.advance();audio.dispatch(session.drainAudio());
 record(opcode===0x47?'原47撤退演出完成':'原25地图恢复提交',before);
 if(session.phase==='stopped')showError(session.reason??'原败北恢复停止');
}
function finishDefeatPlayback(skip=false){
 const p=pendingDefeat;if(!p)return;
 const opcode=p.phase==='retreat'?0x47:0x25;
 clearDefeatPlayback();
 if(session!==p.session||session.preparedDefeat?.battle!==p.owner||session.preparedDefeat.opcode!==opcode){defeatBridge=undefined;return;}
 if(opcode===0x47){
   defeatBridge={session:p.session,owner:p.owner,preview:p.preview,reason:p.reason,skip,
     ...(skip?{}:{fadeSource:ctx.getImageData(0,0,320,200).data})};
 }else defeatBridge=undefined;
 advanceDefeatBoundary(p.owner,opcode);
 render();
}
function stepDefeatPlayback(){
 const p=pendingDefeat;if(!p)return;
 if(session!==p.session||session.preparedDefeat?.battle!==p.owner||
    session.preparedDefeat.opcode!==(p.phase==='retreat'?0x47:0x25)){
   resetDefeatPlayback();return;
 }
 if(p.phase==='retreat'){
   if(p.preview&&p.index+1<p.preview.frames.length){p.index++;drawDefeatPlayback();return;}
   finishDefeatPlayback();return;
 }
 if(p.amount===63){finishDefeatPlayback();return;}
 p.amount=advanceDefeatFade(p.amount,p.timing);drawDefeatPlayback();
}
/** Enter only from the actual prepared 47 or unexecuted 25 wait.
 * The copied GF projection must match the retained numeric plan. */
function enterDefeatBoundary(){
 const prepared=session?.preparedDefeat;
 if(!session||!resources||!prepared)return false;
 const {battle:owner,plan,opcode}=prepared,world=session.displayWorld;
 if(defeatBridge&&(defeatBridge.session!==session||defeatBridge.owner!==owner))defeatBridge=undefined;
 if(opcode===0x25&&defeatBridge?.skip){
   defeatBridge=undefined;advanceDefeatBoundary(owner,opcode);render();return true;
 }
 let timing:OriginalTravelTiming;
 try{timing=resources.mapTravelTiming;}
 catch(error){defeatBridge=undefined;advanceDefeatBoundary(owner,opcode);render();return true;}
 clearHeld();
 if(opcode===0x47){
   let preview:DefeatPreview|undefined,reason:string|undefined;
   try{
     preview=owner.defeatRetreatPreview(resources.loadMap(world.world.entry(world.entryId)).grid);
     if(JSON.stringify(preview.plan)!==JSON.stringify(plan.retreat))
       throw Error('Original 47 numeric retreat projection mismatch');
     for(const view of preview.frames){const frame=renderOriginalBattleFrame(resources,world,view,[]);if(frame.partial.length)throw Error(frame.partial.join('; '));}
   }catch(error){preview=undefined;reason=String(error);}
   if(!preview){
     // Unsupported GF effects do not replace or skip the real 47.
     // Retain the reason; the actual 25 can still own its fade.
     defeatBridge={session,owner,reason,skip:false};
     advanceDefeatBoundary(owner,opcode);render();return true;
   }
   pendingDefeat={session,owner,preview,index:0,amount:0,timing,phase:'retreat'};
 }else{
   const source=defeatBridge?.fadeSource??ctx.getImageData(0,0,320,200).data;
   pendingDefeat={session,owner,preview:defeatBridge?.preview,reason:defeatBridge?.reason,index:0,
     amount:advanceDefeatFade(0,timing),timing,phase:'fade',fadeSource:source};
   defeatBridge=undefined;
 }
 drawDefeatPlayback();return true;
}
function resumeResultBattle(owner:NonNullable<OriginalGameSession['battle']>){
 if(session?.preparedVictory?.battle===owner){
   stopResultPlayback();session.advance();return;
 }
 if(session?.battle!==owner)return;
 stopResultPlayback();
 const presentDefeat=owner.snapshot.outcome===1&&preferences.nativeUi&&!manual&&owner.nativeFramesEnabled&&!!resources;
 if(presentDefeat)clearHeld();
 // Skipping reward art still owns the original restored-map confirmation.
 session.resumeBattle(false,presentDefeat,false,owner.snapshot.outcome===2);
}

function syncBattleStatus(enabled:boolean,frameMode:string){
 const b=session?.battle;
 const snap=b?.snapshot;
 if(!enabled||frameMode!=='battle'||!b||!snap||session!.event?.kind!=='battle'||b.actionRunning||battlePlayback.length||
    snap.pending||snap.outcome||snap.blocked||!snap.ready.party||
    b.commandMenuSnapshot||b.selectedCommand){
  battleStatusStrip.hidden=true;battleStatusRows=[];battleStatusKey='';return;
 }
 const party=session!.displayWorld.chnaParty;
 if(!party){battleStatusStrip.hidden=true;battleStatusRows=[];battleStatusKey='';return;}
 const rows=battlePartyStatus(snap.party,party,snap.ready.party),numbers=session!.fieldSystemSettings.vitalNumbers,key=JSON.stringify([rows,numbers]);
 battleStatusStrip.dataset.vitalsMode=numbers?'numbers':'bars';
 battleStatusRows=rows;battleStatusStrip.hidden=!rows.length;
 if(key===battleStatusKey)return;
 battleStatusKey=key;battleStatusStrip.replaceChildren();
 const meter=(value:number,max:number,cl:string)=>{
  const track=document.createElement('span');track.className='battle-status-meter '+cl;
  const fill=document.createElement('i');fill.style.width=(numbers?Math.max(0,Math.min(1,max?value/max:0))*100:vitalBarPixels(value,max)*100/30)+'%';track.append(fill);return track;
 };
 for(const row of rows){
  const a=document.createElement('div');a.className='battle-status-member';a.dataset.battleStatusKey=row.key;
  a.dataset.ready=String(row.ready);a.dataset.defeated=String(row.defeated);
  const portrait=document.createElement('canvas');portrait.width=24;portrait.height=24;portrait.setAttribute('aria-hidden','true');
  try{if(ui.paintBattlePortrait(portrait,row.portrait))a.append(portrait);}catch{/* name remains readable */}
  const info=document.createElement('div');info.className='battle-status-values';
  const name=ui.names.find(n=>n.id===row.id)?.name??'角色 '+row.id;
  const title=document.createElement('b');title.textContent=name+(row.defeated?' · 倒下':row.retreating?' · 退场':row.delayed?' · 迟滞':row.ready?' · 行动':'');
  const hp=document.createElement('span');hp.textContent='HP '+row.hp+'/'+row.maxHp;
  const mp=document.createElement('span');mp.textContent='MP '+(row.mp??0)+'/'+(row.maxMp??0);
  info.append(title);
  if(numbers)info.append(hp,meter(row.hp,row.maxHp,'hp'),mp,meter(row.mp??0,row.maxMp??0,'mp'));
  else{const h=document.createElement('span'),m=document.createElement('span');h.textContent='HP';m.textContent='MP';info.append(h,meter(row.hp,row.maxHp,'hp'),m,meter(row.mp??0,row.maxMp??0,'mp'));}
  a.append(info);a.setAttribute('aria-label',title.textContent+'，'+hp.textContent+'，'+mp.textContent);battleStatusStrip.append(a);
 }
}
/** Diagnostic-only points obtained from actual GF bounds and the
 * native qualified target evaluator. Never substitute these samples
 * for the real canvas pointer or bypass its click handler. */
function battlePointerPoints(){
 const b=session?.battle;
 if(!b||!resources||failed||!b.targetPreviewAvailable||b.actionRunning)return [];
 try{
 const view=b.battleVisualFrame;if(!view)return [];
 const points:{target:string;x:number;y:number}[]=[];
 for(const a of view.actors){
  if(a.type===3||!a.frame.spriteId)continue;
  const f=resources.frame(a.frame.spriteId,a.frame.frameIndex),
   q=originalTargetBoxOrigin({key:'',slot:a.slot,screenX:a.screenX,screenY:a.screenY,offsetX:a.frame.offsetX,offsetY:a.frame.offsetY,
    frameWord:a.frame.frameWord,width:f.width,height:f.height});
  const left=Math.max(0,q.x),right=Math.min(319,q.x+f.width),top=Math.max(0,q.y),bottom=Math.min(173,q.y+f.height);
  if(left>right||top>bottom)continue;
  for(const fx of [.5,.25,.75])for(const fy of [.5,.25,.75]){
   const x=Math.floor(left+(right-left)*fx),y=Math.floor(top+(bottom-top)*fy),
    target=b.selectedCommand==='attack'?b.attackTargetAt(x,y):b.stockTargetAt(x,y)?.target;
   if(target&&!points.some(p=>p.target===target))points.push({target,x,y});
  }
 }
 return points;
 }catch{return [];/* optional diagnostic, never prevent report export */}
}
function prepareResultPreview(){
 resultPreview=undefined;resultArtReport=undefined;
 const prepared=session?.preparedVictory,b=session?.battle??prepared?.battle;
 if(resultPlaybackOwner&&resultPlaybackOwner!==b)resetResultPlayback();
 if(!b||!session||(!prepared&&session.event?.kind!=='battle')||!preferences.nativeUi||manual||failed||
    b.actionRunning||battlePlayback.length||!b.snapshot.outcome||b.snapshot.blocked||b.battleCallbackPending||b.battlePresentationEvent){
   stopResultPlayback();resultArtOwner=undefined;resultArtIndex=0;resultArtPages=[];return;
 }
 if(resultArtOwner!==b){resultArtOwner=b;resultArtIndex=0;}
 resultArtPages=[];
 try{
   const settlement=prepared?.plan.settlement??b.result();
   resultPreview=battleResultSummary(settlement,b.snapshot.party);
   if(settlement.outcome===2){
     let planned:ReturnType<typeof b.victoryPlan>['party']|undefined;
     try{const plan=prepared?.plan??b.victoryPlan();planned=plan.party;resultPreview=battleResultSummary(plan.settlement,b.snapshot.party,planned);}
     catch{/* optional growth details; original continuation remains available */}
     if(b.nativeFramesEnabled&&resources?.chainFont&&resources.menuSprites&&session.screenText.length===0){
       try{
         resultArtPages=originalResultPages(resources.originalResultTexts,settlement,resources.battleResources.catalog.growth(),resources.battleResources.items,planned)
           .filter(p=>p.textLayers.every(l=>l.glyphs.every(g=>!!resources!.chainFont!.glyph(g.code,false)))&&p.sprites.every(g=>g.frameIndex<resources!.menuSprites!.count));
       }catch{/* keep readable summary if original art unsupported */}
     }
   }
 }catch{/* keep existing continuation for unsupported owners */}
 if(!resultArtPages.length)stopResultPlayback();
 resultArtIndex=Math.min(resultArtIndex,Math.max(0,resultArtPages.length-1));
 if(prepared&&resultArtPages.length&&resultPlaybackOwner!==b){
   const total=resultPreview?.reward?.creativePoints??0,base=session.displayWorld.chnaParty!.creativePoints;
   if(total<=9999&&base+total<=9999999)startPreparedResultPlayback(b);
 }
}
function renderBattleResult(b:NonNullable<OriginalGameSession['battle']>,outcome:number){
 const q=resultPreview;
 updateActions('result:'+outcome+':'+manual+':'+JSON.stringify(q)+':'+resultArtIndex+':'+resultArtPages.length+':'+(resultPlayback?.phase??''),()=>{
  const name=(id:number)=>ui.names.find(n=>n.id===id)?.name??'角色 '+id;
  if(q?.reward){
   const r=q.reward,summary=document.createElement('div');summary.className='battle-reward-preview';
   summary.setAttribute('aria-label','待结算战斗奖励');
   for(const [label,value] of [['金钱',r.money],['经验／存活队员',r.experiencePerSurvivor],['创意点',r.creativePoints]] as const){
    const cell=document.createElement('div'),n=document.createElement('b'),v=document.createElement('span');
    n.textContent=label;v.textContent=String(value);cell.append(n,v);summary.append(cell);
   }
   actions.append(summary);
   const detail=document.createElement('small');detail.className='battle-reward-note';
   detail.textContent='待原剧情结算 · '+r.survivors+'名存活队员';
   actions.append(detail);
   if(q.growth.length){
    const list=document.createElement('div');list.className='battle-growth-list';
    list.setAttribute('aria-label','待结算升级');
    for(const row of q.growth){
     const card=document.createElement('div');card.className='battle-growth-row';card.dataset.growthSlot=String(row.slot);
     const title=document.createElement('b');title.textContent=name(row.id)+'　Lv '+row.from+' → '+row.to;card.append(title);
     const d=q.growthDetails.find(x=>x.slot===row.slot&&x.id===row.id);
     if(d){
      const stats=document.createElement('span');stats.textContent='HP '+d.hpAfter+'/'+d.maxHpAfter+'　MP '+d.mpAfter+'/'+d.maxMpAfter;card.append(stats);
      const gain=document.createElement('small');gain.textContent='基础属性　攻 +'+d.attackIncrease+'　防 +'+d.defenseIncrease+'　速 +'+d.rateIncrease;card.append(gain);
      if(d.learned.length){
       const skill=document.createElement('small');skill.textContent='学会：'+d.learned.map(id=>resources!.battleResources.items.definition(id).name).join('、');card.append(skill);
      }
     }
     list.append(card);
    }
    actions.append(list);
   }
  }else if(q?.outcome===1){
   const panel=document.createElement('div');panel.className='battle-defeat-preview';panel.setAttribute('aria-label','败北结算');
   const title=document.createElement('b');title.textContent='本场没有胜利奖励';panel.append(title);
   const text=document.createElement('small');text.textContent='按原版剧情继续，不会自动重开或返回标题。';panel.append(text);
   const rows=document.createElement('div');rows.className='battle-defeat-roster';
   for(const row of q.participants){
    const actor=document.createElement('span');actor.dataset.defeatSlot=String(row.slot);
    actor.textContent=name(row.id)+'　HP '+row.hp+'/'+row.maxHp;rows.append(actor);
   }
   panel.append(rows);actions.append(panel);
  }
  if(resultArtPages.length){
   if(resultPlaying()){
    const label=document.createElement('small');label.id='result-playback-progress';label.className='battle-reward-note';actions.append(label);
    actionButton('跳过战果演出',()=>stopResultPlayback());
   }else if(resultPlaybackOwner!==b&&!session!.resultPresentationPending){
    const total=q?.reward?.creativePoints??0,base=session!.displayWorld.chnaParty!.creativePoints;
    if(total<=9999&&base+total<=9999999)actionButton('播放原版战果演出',()=>startResultPlayback());
   }else{
    const label=document.createElement('small');label.className='battle-reward-note';label.textContent='战果演出已结束 · 奖励尚未提交';actions.append(label);
   }
  }
  if(resultArtPages.length>1&&!resultPlaying()){
   const note=document.createElement('small');note.className='battle-reward-note';
   note.textContent='原画战果预览 '+(resultArtIndex+1)+' / '+resultArtPages.length;actions.append(note);
   actionButton('战果上一页',()=>{if(resultArtIndex>0)resultArtIndex--;}).disabled=resultArtIndex===0;
   actionButton('战果下一页',()=>{if(resultArtIndex+1<resultArtPages.length)resultArtIndex++;}).disabled=resultArtIndex+1>=resultArtPages.length;
  }
  actionButton(manual?'执行原战果续演':'继续冒险',()=>resumeResultBattle(b),true);
 });
 const progress=document.getElementById('result-playback-progress');
 if(progress&&resultPlayback){
  const p=resultPlayback,phase=(p.phase==='creative-count'||p.phase==='reward-rest'&&p.award>0)?'创意点 '+(p.base+p.counted)+' / '+(p.base+p.award):p.phase==='growth-hold'?'升级演出':'战果等待';
  progress.textContent=phase+' · '+(p.page+1)+' / '+p.pages;
 }

}
let nativeBattleControls=false;
function renderNativeBattleControls(b:NonNullable<OriginalGameSession['battle']>,source:RuntimeActor,roster:RuntimeActor[]){
 const menu=b.commandMenuSnapshot,stock=b.stockMenuSnapshot,command=b.selectedCommand;
 const actorName=(a:RuntimeActor)=>ui.names.find(n=>n.id===a.entityId)?.name??a.name??('角色 '+a.entityId);
 // Exclude animation frame/highlight from the DOM key except for the
 // original opening gate. This preserves focus during native repaint.
 const key=JSON.stringify([source.key,menu&&[menu.x,menu.y,menu.frame>5],stock,command,b.canCyclePartySelection,
  b.stockTargetChoices,roster.filter(alive).map(a=>[a.key,a.name,a.hp,a.mp])]);
 updateActions('native-battle:'+key,()=>{
  const place=(node:HTMLElement,r:BattleControlRect)=>{
    Object.assign(node.style,{left:r.x/320*100+'%',top:r.y/200*100+'%',width:r.width/320*100+'%',height:r.height/200*100+'%'});
    actions.append(node);
  };
  const hit=(label:string,r:BattleControlRect,fn:()=>void,disabled=false,visible?:string)=>{
    const a=actionButton(label,fn,false,disabled);a.setAttribute('aria-label',label);a.title=label;
    a.textContent=visible??label;a.className=visible===undefined?'battle-art-hit':'battle-aux';place(a,r);return a;
  };
  const text=(value:string,r:BattleControlRect)=>{
    const n=document.createElement('div');n.className='battle-instruction';n.textContent=value;place(n,r);return n;
  };
  const cancel=()=>b.closeCommandMenu();
  // Compact host controls are deliberately outside the original
  // 96,44..224,172 stock raster. They are not claimed as DOS art.
  if(menu){
    const names={attack:'攻击',skill:'技能',item:'道具',stance:'防御／休息'};
    for(const q of battleRingControls(menu)){
      const a=hit(names[q.command],q.rect,()=>b.selectCommandMenu(q.x,q.y),!q.enabled);
      a.dataset.battleCommand=q.command;
    }
    const y=battleRingFooterY(menu);
    hit('返回行动选择',{x:8,y,width:62,height:17},cancel,false,'返回');
    text(actorName(source)+' · 选择行动',{x:75,y,width:165,height:17});
  }else if(stock&&stock.chosenId===undefined){
    const q=battleStockControls(stock);
    const names=['分类一（十字）','分类二（闪电）','分类三（星形）'];
    for(const tab of q.tabs){
      const a=hit(names[tab.tab],tab.rect,()=>b.moveStockMenu({kind:'tab',tab:tab.tab}));
      a.dataset.battleTab=String(tab.tab);a.setAttribute('aria-pressed',String(tab.tab===stock.tab));
    }
    for(const row of q.rows){
      const e=row.entry,label=e?e.name+(stock.skill?' · MP '+e.mpCost:' ×'+(e.count??0)):'空条目';
      const a=hit(label,row.rect,()=>b.stockMenuClick(row.rect.x+1,row.rect.y+1),!e);
      a.dataset.battleStockRow=String(row.row);a.setAttribute('aria-pressed',String(row.selected));
    }
    hit('列表向上',{x:210,y:60,width:10,height:8},()=>b.moveStockMenu({kind:'up'}),!stock.canUp);
    hit('列表向下',{x:210,y:153,width:10,height:11},()=>b.moveStockMenu({kind:'down'}),!stock.canDown);
    hit('返回行动选择',{x:8,y:178,width:58,height:17},cancel,false,'返回');
    const row=stock.rows[stock.cursor.row];
    const reason=row?.reason==='mp-insufficient'?'MP不足':row?.reason==='battle-disabled'?'战斗不可用':row?.reason?'未支持或无有效目标':'';
    text(row?row.name+(reason?' · '+reason:' · '+row.description):'选择条目',{x:70,y:174,width:181,height:23});
    hit('确认条目',{x:255,y:178,width:57,height:17},()=>b.confirmStockMenu(),!q.confirm,'确认');
  }else if(command==='attack'||stock?.chosenId!==undefined){
    const stockTarget=stock?.chosenId!==undefined;
    hit(stockTarget?'返回列表':'返回行动选择',{x:8,y:178,width:58,height:17},
      stockTarget?()=>b.cancelStockTarget():cancel,false,'返回');
    const select=document.createElement('select');select.className='battle-aux';select.setAttribute('aria-label','选择有效战斗目标');
    const empty=document.createElement('option');empty.value='';empty.textContent='点击角色或选择目标';select.append(empty);
    const targets=stockTarget?b.stockTargetChoices.map(q=>q.target):roster.filter(a=>a.side==='enemy'&&alive(a)).map(a=>a.key);
    for(const key of targets){
      const o=document.createElement('option');o.value=key;o.textContent=key==='ABCD'?'全体我方':key==='FALL'?'全体敌方':(roster.find(a=>a.key===key)?actorName(roster.find(a=>a.key===key)!):key);select.append(o);
    }
    place(select,{x:70,y:178,width:180,height:17});
    const confirm=hit('确认战斗目标',{x:255,y:178,width:57,height:17},()=>{
      if(!select.value)return;
      if(stockTarget){const intent=b.stockIntent(select.value);if(intent)beginAction(intent);}
      else if(b.selectedCommand==='attack'&&b.snapshot.enemies.some(a=>a.key===select.value&&alive(a)))beginAction({kind:'attack',target:select.value});
    },true,'确认');
    select.onchange=()=>{confirm.disabled=!select.value;};
  }else if(command==='stance'){
    hit('返回行动选择',{x:8,y:178,width:58,height:17},cancel,false,'返回');
    hit('防御',{x:104,y:78,width:54,height:25},()=>{describeAction(b.chooseStance('defend'),true);b.complete();},false,'防御');
    hit('休息',{x:162,y:78,width:54,height:25},()=>{describeAction(b.chooseStance('rest'),true);b.complete();},false,'休息');
  }else{
    hit('原版战斗菜单',{x:8,y:178,width:76,height:17},()=>b.openCommandMenu(148,88),false,'行动菜单');
    text(actorName(source)+' · 等待指令',{x:90,y:178,width:140,height:17});
    if(b.canCyclePartySelection)hit('下一位队员',{x:234,y:178,width:78,height:17},()=>b.cyclePartySelection(),false,'下一位');
  }
 });
}
function instantSpeech(){return fast||window.matchMedia('(prefers-reduced-motion: reduce)').matches;}
function syncGameUi(frameMode:string){
 if(!session||!resources)return;
 let enabled=preferences.nativeUi&&!manual&&!failed&&!!resources.menuSprites;
 const field=session.phase==='field',item=!!session.fieldItemMenu,
   nativeMenu=!!session.battle?.commandMenuSnapshot||!!session.battle?.stockMenuSnapshot||session.battle?.selectedCommand==='attack',
   e=session.event,showPda=enabled&&field&&item;
 // Dialogue/choice/action controls are still host accessibility
 // controls. Only their placement and original resource skin change.
 const inside=enabled&&!session.fieldItemTutorialActive&&!resultArtReport&&(nativeBattleControls||item||e?.kind==='choice'||e?.kind==='dialogue'||
   e?.kind==='wait'&&!!e.inputInterruptible||!!session.battle?.snapshot.outcome||
   !!session.battle?.snapshot.ready.party&&!nativeMenu);
 const panel=inside&&(actions.childElementCount>0||!dialogue.hidden);
 inGamePanel.hidden=!panel;
 inGamePanel.dataset.kind=nativeBattleControls?'battle-native':showPda?(nativeEquipmentPlan?'equipment-native':nativePdaPlan?'pda-native':'pda'):e?.kind==='choice'?'choice':e?.kind==='dialogue'?'dialogue':session.battle?'battle':'confirm';
 if(inside){
   if(dialogue.parentElement!==inGameText)inGameText.append(dialogue);
   if(actions.parentElement!==inGameActions)inGameActions.append(actions);
 }else{
   if(dialogue.parentElement!==legacyPanel)legacyPanel.insertBefore(dialogue,get('field-controls'));
   if(actions.parentElement!==legacyPanel)legacyPanel.insertBefore(actions,get('field-controls'));
 }
 // Existing core command ring and stock list remain in the original
 // framebuffer. External controls stay accessible for incomplete native
 // branches (stance/target/scroll) instead of blocking a legal action.
 try{ui.render(resources,session,enabled,field&&!item&&frameMode==='map',showPda,enabled&&frameMode==='map'&&e?.kind==='dialogue'&&!session.battle,preferences.clockHud,nativeEquipmentPlan,nativePdaPlan,instantSpeech());}
 catch(error){ui.clear();enabled=false;console.warn('Optional original UI presentation',String(error));}
 inGamePanel.classList.toggle('native-art-unavailable',!!(nativeEquipmentPlan||nativePdaPlan)&&!(ui.snapshot().equipment||ui.snapshot().pdaPage));
 syncBattleStatus(enabled,frameMode);
 const snap=ui.snapshot(),p=snap.pda;
 dialogue.classList.toggle('bitmap-speech',!!snap.speech&&inside);
 if(snap.speech&&inside)inGamePanel.dataset.kind='bitmap-dialogue';
 // A visible host-only progress hint; button/keyboard semantics stay the same.
 if(snap.speech?.stages&&inside)inGamePanel.dataset.speechStage=`${snap.speech.stage}/${snap.speech.stages}`;
 else delete inGamePanel.dataset.speechStage;
 if(snap.speech?.typing&&inside)inGamePanel.dataset.speechTyping=snap.speech.timed?'定时显示 · 请稍候':snap.speech.stages?'逐字滚动 · 确认显示当前段':'逐字显示 · 确认显示全文';
 else delete inGamePanel.dataset.speechTyping;
 fieldHudButton.hidden=!enabled||!p;
 if(p){
   fieldHudButton.style.left=p.x/320*100+'%';fieldHudButton.style.top=p.y/200*100+'%';
   fieldHudButton.style.width=p.width/320*100+'%';fieldHudButton.style.height=p.height/200*100+'%';
 }
 get('player').dataset.gameUi=enabled?'game':'legacy';
 get('player').dataset.pdaSkin=ui.snapshot().skin?'original':'fallback';
 for(const b of actions.querySelectorAll<HTMLButtonElement>('button'))if(b.textContent==='装备 / PDA')b.hidden=!!(enabled&&field&&!item&&p);
 // Retain a compact battle summary outside only when a native menu
 // is incomplete or the player requests legacy controls.
}
fieldHudButton.addEventListener('pointermove',e=>{
 if(resources&&session&&e.pointerType!=='touch'){
   const q=nativePointer(e);ui.move(resources,session,q.x,q.y);fieldHudButton.style.cursor=ui.snapshot().cursorFrame===undefined?'':'none';
 }
});
fieldHudButton.addEventListener('pointerleave',()=>{ui.leave();fieldHudButton.style.cursor='';});
fieldHudButton.onclick=()=>perform('装备 / PDA',()=>{clearHeld();session!.openFieldItems();});
inGamePanel.addEventListener('pointermove',e=>{
 if(!session||!resources||!preferences.nativeUi||e.pointerType==='touch'||!['equipment-native','pda-native','battle-native'].includes(inGamePanel.dataset.kind??''))return;
 const q=nativePointer(e);ui.move(resources,session,q.x,q.y);
 if(inGamePanel.dataset.kind==='battle-native'&&canInput()&&session.battle){
   const b=session.battle;
   if(b.commandMenuSnapshot?b.pointCommandMenu(q.x,q.y):b.pointTargetPreview(-1,-1)){
     try{render();}catch(error){showError(error);renderFailure();}
   }
 }
 inGamePanel.classList.toggle('native-pointer',ui.snapshot().cursorFrame!==undefined);
});
inGamePanel.addEventListener('pointerleave',()=>{inGamePanel.classList.remove('native-pointer');ui.leave();});
inGamePanel.addEventListener('keydown',e=>{
 if(inGamePanel.dataset.kind==='battle-native'&&canInput()&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
   const b=session?.battle,stock=b?.stockMenuSnapshot;
   if(b&&stock&&stock.chosenId===undefined){
     e.preventDefault();e.stopPropagation();
     perform('原列表方向',()=>b.moveStockMenu(e.key==='ArrowUp'||e.key==='ArrowDown'?
       {kind:e.key==='ArrowUp'?'up':'down'}:{kind:'tab',tab:Math.max(0,Math.min(2,stock.tab+(e.key==='ArrowLeft'?-1:1))) as 0|1|2}));
     const row=b.stockMenuSnapshot?.cursor.row;
     actions.querySelector<HTMLButtonElement>('[data-battle-stock-row="'+row+'"]:not(:disabled)')?.focus({preventScroll:true});
     return;
   }
 }

 if(inGamePanel.dataset.kind!=='equipment-native'||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
 const b=e.target instanceof HTMLButtonElement?e.target:undefined;
 if(!b)return;
 const group=b.dataset.equipmentRow!==undefined?'equipment-row':b.dataset.candidateRow!==undefined?'candidate-row':undefined;
 if(!group)return;
 e.preventDefault();e.stopPropagation();
 const attr=group==='equipment-row'?'data-equipment-row':'data-candidate-row',
  nodes=[...actions.querySelectorAll<HTMLButtonElement>('['+attr+']:not(:disabled)')];
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   const other=e.key==='ArrowLeft'?'data-equipment-row':'data-candidate-row';
   actions.querySelector<HTMLButtonElement>('['+other+']:not(:disabled)')?.focus();return;
 }
 const i=nodes.indexOf(b),next=Math.max(0,Math.min(nodes.length-1,i+(e.key==='ArrowDown'?1:-1)));
 nodes[next]?.focus();
});


function render(){
 if(!session||!resources)return;
 if(returnPlayback&&drawVictoryReturnPlayback())return;
 if(pendingMapTravel){drawTravelPlayback();return;}
 if(pendingDefeat){drawDefeatPlayback();return;}
 if(enterDefeatBoundary())return;
 // If the script has intermediate real waits, fade from the most
 // recently drawn original frame rather than a stale retreat raster.
 if(defeatBridge)defeatBridge.fadeSource=undefined;
 clearMapTravel();clearDefeatPlayback();
 nativeEquipmentPlan=undefined;nativePdaPlan=undefined;nativeBattleControls=false;prepareResultPreview();
 if(!session.fieldItemMenuOpen)clearPdaSelection();
 syncHitDisplay();
 saveProgress.disabled=!session.checkpointAvailable||!!failed||!!battlePlayback.length;
 loadProgress.disabled=!resources||session.resultPresentationPending;
 const s=session.displayWorld,e=session.event;
 if(e?.kind!=='wait'||!e.resultMapRestored)returnPlaybackReason=undefined;
 const layers=session.screenText,view=shownBattleFrame??session.battle?.battleVisualFrame??session.preparedVictory?.battle.battleVisualFrame??session.resultBattleFrame;
 let resultPage=resultArtPages[resultArtIndex];
 if(resultPage?.kind==='reward'&&resultPlayback&&resultCreativePosition){
   const hud=creativeResultGlyphs(resultPlayback,resultCreativePosition);
   if(hud.length)resultPage={...resultPage,sprites:[...resultPage.sprites,...hud]};
 }
 const frame=view?renderOriginalBattleFrame(resources,s,view,layers,resultPage):renderOriginalGameFrame(resources,s,session.movieFrame,layers,true,session.scrollFrame,e?.kind==='dialogue'?e.instruction:undefined,preferences.markers,preferences.fieldDepth);
 if(frame.mode==='battle'&&frame.resultPanel){
  const p=resultArtPages[resultArtIndex];
  resultArtReport={page:resultArtIndex+1,pages:resultArtPages.length,slot:p.slot,id:p.id,from:p.from,to:p.to,
    stats:p.stats,learned:p.learned,panel:p.panel,...frame.resultPanel};
 }
 get('player').dataset.renderMode=frame.mode;
 get('player').dataset.battleRasterPartial=frame.mode==='battle'?JSON.stringify(frame.partial):'[]';
 get('player').dataset.fieldDepth='fieldDepth' in frame?String(frame.fieldDepth):'';
 get('player').dataset.railRestored='railRestored' in frame?String(frame.railRestored):'0';
 get('player').dataset.fieldRasterPartial='fieldRasterPartial' in frame?JSON.stringify(frame.fieldRasterPartial):'[]';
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
   const view:PdaView|undefined=menu.recovery?'bag':journalView??partyView??(bagView?'bag':menu.mode==='development'||menu.mode==='manufacture'||menu.mode==='combination'?menu.mode:undefined);
   const nativePda=!!(view&&preferences.nativeUi&&!manual&&(view==='system'?renderNativeSystem(menu,false):(view==='records'||view==='map')?renderNativeJournal(menu,view,false):(view==='status'||view==='skills')?renderNativeParty(menu,view,false):ui.pdaReady&&renderNativePda(menu,view,false)));
   const nativeEquipment=!nativePda&&menu.mode==='equipment'&&preferences.nativeUi&&!manual&&ui.equipmentReady&&renderNativeEquipment(menu,false);
   const fieldKey='field-items:'+JSON.stringify(menu)+(nativePda?':pda:'+JSON.stringify([view,bagPage,bagSelected,researchPage,productPage,productSelected,combinationPage,combinationSelection,partySlot,skillPage,skillIndex,recordOffset,mapOffset,mapRegion,systemSettings,view==='system'?[preferences.audioMix,preferences.clockHud,preferences.pdaIntroductions,resources.battleResources.registers.hitDisplayMode,session.fieldSystemSettings,session.fieldDaylight.enabled]:null]):nativeEquipment?':native:'+JSON.stringify(equipmentSelection):':legacy:'+bagView);
   updateActions(fieldKey,()=>{
     if(nativePda&&view){if(view==='system')renderNativeSystem(menu,true);else if(view==='records'||view==='map')renderNativeJournal(menu,view,true);else if(view==='status'||view==='skills')renderNativeParty(menu,view,true);else renderNativePda(menu,view,true);return;}
     if(nativeEquipment){renderNativeEquipment(menu,true);return;}

     const button=(label:string,fn:()=>void,disabled=false)=>actionButton(label,fn,false,disabled);
     if(menu.recovery){
       const recovery=menu.recovery;
       for(const q of recovery.targets){
        const name=ui.names.find(n=>n.id===q.actorId)?.name??'角色 '+q.actorId;
        button('使用 '+recovery.name+' → '+(recovery.area?'全队恢复，参照 ':'')+name+' · '+recovery.resource.toUpperCase()+' '+q.before+'/'+q.max+
          (q.area?' · 恢复'+q.area.activeChanged+'人，消耗'+q.area.stockConsumed+'件':q.kind==='ready'?' → '+q.after:q.kind==='full'?' · 已满':' · 无法恢复'),
          ()=>session!.useFieldRecovery(q.slot),q.kind!=='ready');
       }
       button('取消使用道具',()=>session!.cancelFieldRecovery());return;
     }
     button('返回地图',()=>session!.closeFieldItems());
     button('背包',showBag,bagView);
     if(preferences.nativeUi&&!manual&&ui.equipmentReady)button('角色状态与技能',showParty);
     button('装备',()=>changePdaMode('equipment'),!bagView&&menu.mode==='equipment'||!menu.modes.includes('equipment'));
     button('开发',()=>changePdaMode('development'),!bagView&&menu.mode==='development'||!menu.modes.includes('development'));
     button('制造',()=>changePdaMode('manufacture'),!bagView&&menu.mode==='manufacture'||!menu.modes.includes('manufacture'));
     button('组合',()=>changePdaMode('combination'),!bagView&&menu.mode==='combination'||!menu.modes.includes('combination'));
     if(bagView){
       button('整理背包',sortBag,!menu.inventory.length);
       for(const item of menu.inventory){
        const offer=session!.fieldRecoveryOffer(item.id),discard=session!.fieldDiscardOffer(item.id);
        const line=document.createElement('small');line.textContent=item.name+' ×'+item.count;actions.append(line);
        if(offer)button('使用 '+offer.name,()=>session!.beginFieldRecovery(item.id));
        button('丢弃 '+item.name,()=>discardBag(item.id),!discard);
       }
     }else if(menu.mode==='development'){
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
       for(const [label,dir] of [['↑',0],['←',4],['↓',2],['→',6]] as const)actionButton(label,()=>session!.tick(dir,preferences.avoidResidents));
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
   updateActions('dialogue:'+manual,()=>actionButton('继续',acknowledgeDialogue,true));
 }else if(e?.kind==='wait'&&e.resultMapRestored){
   if(!session.restoredVictory||frame.mode!=='map')throw Error('Original 48 restored map presentation owner missing');
   message.push('原48地图已恢复 · 确认后尝试提交20次地图更新，再继续原剧情');
   setDialogue('地图已恢复');board.hidden=true;
   const q=session.victoryReturnPreview;
   if(returnPlaybackReason||q?.reason)message.push('战后预览未播放：'+(returnPlaybackReason??q?.reason));
   if(q?.preview?.compound){
     const c=q.preview.compound,t=c.timing;
     message.push('返位复合更新预览 · '+c.sweeps+'轮（含共享路径延长'+c.extraSweeps+'轮）');
     if(c.restoration)message.push('返位恢复诊断 · '+c.restoration.preservedSlots.length+'个保留演员 · 清理'+c.restoration.clearedPaths.length+'个战斗路径描述符（未正式提交）');
     else if(c.restorationReason)message.push('返位恢复诊断未通过：'+c.restorationReason);
     if(c.effects.audioRequests.length)message.push('已记录 '+c.effects.audioRequests.length+' 条返位音频请求（只读预览不播放）');
     if(t.exitReason==='timer')message.push('名义原版计时退出 · '+t.elapsedTicks+' > '+t.timeoutTicks+' · 未释放路径'+t.busyAtExit.length+'个，返位坐标直接恢复（只读投影）');
   }
   if(q?.preview?.compoundReason)message.push('返位复合更新未支持，保留独立GF预览：'+q.preview.compoundReason);
   updateActions('victory-map-restored:'+!!q?.preview?.frames.length+':'+session!.postRestoreUpdatesAvailable,()=>{
     actionButton('继续',()=>session!.advance(),true);
     actionButton('确认并播放战后更新',()=>startCommittedRestorePlayback());
     if(q?.preview?.compound?.restoration&&q.preview.frames.length===q.preview.compound.sweeps+2)actionButton('确认并播放完整战后演出',()=>startCommittedRestorePlayback(true));
     if(q?.preview?.frames.length)actionButton('播放返位预览',startVictoryReturnPlayback);
     if(session!.postRestoreUpdatesAvailable)actionButton('播放战后地图更新预览',startPostRestorePlayback);
     if(q?.preview?.frames.length&&session!.postRestoreUpdatesAvailable)actionButton('播放连续战后预览',startVictorySequencePlayback);
   });
 }else if(e?.kind==='wait'&&(e.resultPresentation===0x46||e.resultPresentation===0x48)){
   const prepared=session.preparedVictory;
   if(!prepared)throw Error('Original 46 presentation owner missing');
   message.push(e.resultPresentation===0x48?'原48奖励已进入草稿 · 等待地图恢复及正式提交':'原46奖励准备已完成 · 等待48后续结算');
   setDialogue('战斗胜利！');board.hidden=true;
   renderBattleResult(prepared.battle,2);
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
       renderBattleResult(b,v.outcome);
     }else if(v.ready.party){
       const menu=b.commandMenuSnapshot,command=b.selectedCommand,stock=b.stockMenuSnapshot;
       const enemies=v.enemies.filter(alive),source=v.party.find(a=>a.key===v.ready.party)!;
       const prompt=stock?(stock.chosenId!==undefined?'选择有效目标':'原版六行列表 · 选择条目后确认'):menu?'选择原版战斗图标（上攻击、左技能、右道具、下防御/休息）':
         command==='attack'?'点击画面中的敌人，或使用下方攻击按钮':
         command==='skill'?'选择技能':command==='item'?'选择道具':command==='stance'?'选择防御或休息':'';
       setDialogue((source.name||'我方角色')+' 的回合'+(prompt?' · '+prompt:''));
       if(preferences.nativeUi&&!manual&&b.commandMenuAvailable&&frame.mode==='battle'&&frame.partial.length===0&&
          (menu||stock||command==='attack'||command==='stance'||!command)){
         nativeBattleControls=true;
         renderNativeBattleControls(b,source,roster);
       }else if(stock){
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
 const postRestore=session.postRestoreUpdateResult;
 if(postRestore?.kind==='fallback')message.push('战后20次更新未提交，沿用兼容恢复：'+postRestore.reason);
 else if(postRestore?.kind==='applied')message.push('战后20次地图更新已提交');
 if(postRestore?.returnCandidate==='applied')message.push('返位候选状态已继承');
 if(postRestore?.returnCandidate==='fallback')message.push('返位候选未提交，沿用兼容恢复：'+postRestore.returnCandidateReason);
 if(paused&&!failed&&session.phase!=='menu')message.push('玩家时钟已暂停');
 if(failed)message.push('安全停止：'+failed);
 status.textContent=message.join('\n');
 syncGameUi(frame.mode);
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
   const menu2Bytes=data.get('MENU2.WSK');data.delete('MENU2.WSK');
   const loaded=new OriginalGameResources(data);
   let menu2;try{if(menu2Bytes)menu2=decodeOriginalMenuSprites(menu2Bytes);}catch{/* optional presentation bank; fallback to readable controls */}
   let equipmentTables;try{equipmentTables=readOriginalEquipmentUiTables(data.get('TUNTOWN.EXE')!);}catch{/* keep the existing compatible PDA controls */}
   ui.install(loaded.menuSprites,menu2,readOriginalFieldUiTables(data.get('TUNTOWN.EXE')!),equipmentTables,data.get('TUNTOWN.EXE'));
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
 if(busy||pendingMapTravel||pendingDefeat||(session?.resultPresentationPending||session?.preparedDefeat)||!resources)return;
 clearHeld();checkpointInput.value='';checkpointInput.click();
}
loadProgress.onclick=chooseCheckpoint;
function exportProgress(){
 if(busy||pendingMapTravel||pendingDefeat||!session?.checkpointAvailable||failed||battlePlayback.length)return;
 try{
   const text=session.exportCheckpoint(),blob=new Blob([text+'\n'],{type:'application/json'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download='OpenTunTown-progress-'+session.committedWorld.entryId+'-'+session.frameCount+'.json';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   checkpointStatus('已导出地图进度。请保留 JSON 文件和相同的原版游戏资源。');
   record('导出游戏进度');
 }catch(e){checkpointStatus('保存失败，当前游戏未改变：'+String(e));}
}
saveProgress.onclick=exportProgress;
checkpointInput.onchange=()=>{
 const file=checkpointInput.files?.[0];
 if(!file||busy||pendingMapTravel||pendingDefeat||(session?.resultPresentationPending||session?.preparedDefeat)||!resources)return;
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
 if(pendingMapTravel||pendingDefeat||session.resultPresentationPending||session.preparedDefeat){manualInput.checked=manual;return;}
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
get('speed').onclick=()=>{fast=!fast;audio.setSampleAcceleration(fast&&preferences.accelerateSamples);get('speed').textContent='加速演出：'+(fast?'开':'关');record('加速演出：'+(fast?'开':'关'));if(fast&&session&&!busy&&!failed&&ui.tickSpeech(session.event,true))syncGameUi('map');};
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
   browser:navigator.userAgent,mode:s?.mode,manual,paused,fast,position:position(),failure:failed??s?.reason,audio:audio.snapshot(),preferences:structuredClone(preferences),fieldSystemSettings:session?.fieldSystemSettings,fieldDaylight:session?.fieldDaylight,fieldMapTravelUnlocked:session?.fieldMapTravelUnlocked,mapTravelPlayback:pendingMapTravel?{sourceScene:pendingMapTravel.sourceScene,destination:pendingMapTravel.destination,region:pendingMapTravel.region,timing:pendingMapTravel.timing,...pendingMapTravel.state}:undefined,defeatPlayback:pendingDefeat?{phase:pendingDefeat.phase,index:pendingDefeat.index,amount:pendingDefeat.amount,reason:pendingDefeat.reason,plan:pendingDefeat.preview?.plan,samples:pendingDefeat.preview?.samples,poses:pendingDefeat.preview?.poses}:undefined,nativeUi:ui.snapshot(),battleStatus:battleStatusRows,battleTargetPoints:battlePointerPoints(),battleResultPreview:resultPreview,battleResultArt:resultArtReport,
   defeatBoundary:s?.preparedDefeat?{opcode:s.preparedDefeat.opcode,plan:s.preparedDefeat.plan.retreat,
     committedMoney:s.committedScript.money,committedCreative:s.committedWorld.chnaParty?.creativePoints,
     draftMoney:s.displayScript.money,draftCreative:s.displayWorld.chnaParty?.creativePoints}:undefined,
   restoredVictory:s?.restoredVictory,postRestoreUpdateResult:s?.postRestoreUpdateResult,
   resultBoundary:s?.preparedVictory?{opcode:s.preparedVictory?.opcode,progress:s.preparedVictory?.progress,growth:s.preparedVictory?.growth,committedMoney:s.committedScript.money,committedCreative:s.committedWorld.chnaParty?.creativePoints,draftMoney:s.displayScript.money,draftCreative:s.displayWorld.chnaParty?.creativePoints,reward:s.preparedVictory?.plan.settlement.reward}:undefined,resultPlayback:resultPlayback?{...resultPlayback,sound:resultPlaybackSound,growthMusic:resultGrowthMusic,growthMusicPages:resultGrowthMusicPages.slice()}:undefined,battlePresentation:{controls:inGamePanel.dataset.kind==='battle-native'?'native':'compatible',partial:JSON.parse(get('player').dataset.battleRasterPartial??'[]')},fieldPresentation:{depth:get('player').dataset.fieldDepth,railRestored:Number(get('player').dataset.railRestored??0),partial:JSON.parse(get('player').dataset.fieldRasterPartial??'[]')},displayCache:resources?.displayCacheStats(),visualPlayback:{index:playbackIndex,length:battlePlayback.length,continuation:!!s?.battle?.actionRunning,mode:get('player').dataset.renderMode},
   event:s?.event,trace:s?.trace.slice(-120),recentWorldEvents:s?.events.slice(-80),
   committedScripts:s?.completedScripts.slice(-100),inputJournal:journal.slice(),
   world:w?{scene:w.entryId,leader:w.leader,leadAnimation:w.chnaLead?.animation,leadDirection:w.chnaLead?.direction,leadCursor:w.chnaLead?.cursor,leadHidden:w.chnaLeadHidden,temporaryLead:!!w.chnaTemporaryLead,fieldRegion:w.fieldRegion,interactionFacing:w.interactionFacing,camera:w.chnaCamera,randomCursor:w.randomCursor,globals:w.globals,
     pendingScript:w.pendingScript,party:w.chnaParty}:undefined,
   script:s?.displayScript,battle:b?{encounter:b.encounterId,ticks:b.ticks,actions:b.actions,outcome:b.outcome,
     ready:b.ready,selection:b.selection,activeSelection,commandMenu:s?.battle?.commandMenuSnapshot,selectedCommand:s?.battle?.selectedCommand,stockMenu:s?.battle?.stockMenuSnapshot,targetPreview:s?.battle?.targetPreviewSnapshot,blocked:b.blocked,party:b.party,enemies:b.enemies,inventory:b.inventory,statusEffects:b.statusEffects,rngCursor:b.rngCursor}:undefined,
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
 if(!session||returnPlayback||session.phase==='stopped'||busy||paused||failed||session.fieldItemMenuOpen&&session.phase==='field')return;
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
function acknowledgeDialogue(){
 // UI reveal/scroll confirmations must not acknowledge the script until
 // the final complete window. Legacy/manual/fallback keeps one click.
 if(preferences.nativeUi&&!manual&&ui.advanceSpeech(session!.event))return;
 session!.advance();
}
function advanceInput(){
 const prepared=session?.preparedVictory;
 if(prepared){perform('确认原战果',()=>resumeResultBattle(prepared.battle));return true;}
 const e=session?.event;
 if(e?.kind==='dialogue'||e?.kind==='wait'&&e.inputInterruptible){
   perform('确认/继续',e.kind==='dialogue'?acknowledgeDialogue:()=>session!.advance());return true;
 }
 return false;
}
function canInput(){return !!session&&!session.resultPresentationPending&&!session.preparedDefeat&&!pendingMapTravel&&!pendingDefeat&&!busy&&!failed&&!battlePlayback.length&&!session.battle?.actionRunning&&
  !(session.fieldItemMenuOpen&&session.phase==='field')&&(!paused||manual);}
canvas.addEventListener('click',e=>{
 if(!canInput())return;
 const {x,y}=nativePointer(e);
 if(session!.phase==='menu'){
   if(x>=99&&x<=212&&y>=77&&y<97){audio.unlock();perform('开始游戏',()=>session!.selectTitle(0));}
   else if(x>=99&&x<=212&&y>=97&&y<117)chooseCheckpoint();
 }else if(session!.phase==='field'){
   if(ui.hitPda(x,y)){perform('装备 / PDA',()=>{clearHeld();session!.openFieldItems();});return;}
   if(!session!.fieldInputReady)perform('续接地图帧',()=>session!.tick(),false);
   if(session!.fieldInputReady){if(touchMoveMode)perform('点击移动 '+x+','+y,()=>session!.mouseMove(x,y,preferences.avoidResidents));else perform('左键 '+x+','+y,()=>session!.interact(x,y));}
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
 }else if(preferences.nativeUi&&!manual&&session!.battle?.commandMenuAvailable&&session!.battle.snapshot.ready.party&&!session!.battle.selectedCommand){
   perform('原版战斗菜单',()=>session!.battle!.openCommandMenu(x,y));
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
 }else if(session!.fieldInputReady)perform('右键 '+x+','+y,()=>session!.mouseMove(x,y,preferences.avoidResidents));
});
canvas.addEventListener('pointermove',e=>{
 if(session&&resources&&!returnPlayback&&!pendingMapTravel&&!pendingDefeat&&e.pointerType!=='touch'&&preferences.nativeUi&&!manual&&!failed){const q=nativePointer(e);ui.move(resources,session,q.x,q.y);}
 const b=session?.battle;
 if(!canInput()||!b)return;
 const {x,y}=nativePointer(e);
 if(b.commandMenuSnapshot?b.pointCommandMenu(x,y):b.pointTargetPreview(x,y))try{render();}catch(error){showError(error);renderFailure();}
});
canvas.addEventListener('pointerleave',()=>{
 ui.leave();
 const b=session?.battle;
 if(canInput()&&b&&(b.commandMenuSnapshot?b.pointCommandMenu(-1,-1):b.pointTargetPreview(-1,-1)))
   try{render();}catch(error){showError(error);renderFailure();}
});
function move(dir:PathDirection){
 if(canInput()&&session!.phase==='field'){
   perform('移动 '+dir,()=>session!.tick(dir,preferences.avoidResidents));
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
let bagCtrlArmed=false;
window.addEventListener('blur',()=>{bagCtrlArmed=false;});
window.addEventListener('keydown',e=>{
 if(e.key!=='Control')bagCtrlArmed=false;
 if(!session||busy||e.metaKey||e.altKey)return;
 if(pendingMapTravel||pendingDefeat){if(['j','J','Enter',' ','Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();return;}
 const target=e.target instanceof HTMLElement?e.target:undefined,menu=session.fieldItemMenu;
 const gameFocus=target===canvas||!!target&&actions.contains(target);
 if(menu&&gameFocus&&!failed&&(!paused||manual)){
   const key=e.key.toLowerCase(),recovery=menu.recovery;
   if(!recovery&&journalView==='map'&&preferences.nativeUi&&!manual&&!e.ctrlKey&&!e.repeat&&key==='j'&&(target===canvas||target?.classList.contains('map-surface'))){
     e.preventDefault();perform('原地图旅行',()=>travelMap(mapHoverRegion??mapRegion));return;
   }
   if(recovery&&e.key==='Escape'){e.preventDefault();perform('取消使用道具',()=>session!.cancelFieldRecovery());return;}
   if(!recovery&&bagView&&preferences.nativeUi&&!manual){
     const selected=menu.inventory.findIndex(x=>x.id===bagSelected);
     if(!e.repeat&&key==='i'&&!e.ctrlKey){e.preventDefault();perform('整理背包',sortBag);return;}
     if(!e.repeat&&e.key==='Control'){bagCtrlArmed=true;return;}
     if(!e.ctrlKey&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
       e.preventDefault();const step=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:e.key==='ArrowUp'?-2:2;
       perform('背包方向',()=>{const next=menu.inventory[Math.max(0,Math.min(menu.inventory.length-1,Math.max(0,selected)+step))];if(next)locateBagItem(next.id);});
       canvas.focus({preventScroll:true});return;
     }
     if(!e.ctrlKey&&!e.repeat&&e.key===' '&&target===canvas){
       e.preventDefault();if(bagSelected!==undefined&&session.fieldRecoveryOffer(bagSelected))perform('使用选中道具',()=>session!.beginFieldRecovery(bagSelected!));return;
     }
   }
   if(!recovery&&!e.ctrlKey&&!e.repeat&&e.key==='Tab'&&target===canvas&&preferences.nativeUi&&!manual){
     const current=bagView?0:partyView?1:journalView==='records'?5:journalView==='map'?6:journalView==='system'?7:menu.mode==='equipment'?2:menu.mode==='combination'?4:3;
     const toolbar=[...actions.querySelectorAll<HTMLButtonElement>('.equipment-icon')];
     const labels=['背包','角色状态与技能','装备','开发','组合','任务记录','地图','系统'];
     for(let n=1;n<8;n++){const index=(current+(e.shiftKey?-n:n)+8)%8,b=toolbar.find(x=>x.getAttribute('aria-label')===labels[index]);
       if(b&&!b.disabled){e.preventDefault();b.click();canvas.focus({preventScroll:true});return;}}
   }
 }
 if(e.ctrlKey)return;
 if(e.key==='Escape'){
   if(get('player').classList.contains('immersive')){e.preventDefault();setImmersive(false);return;}
   if(session.fieldItemMenu&&session.phase==='field'){e.preventDefault();perform('关闭PDA',()=>{clearPdaSelection();session!.closeFieldItems();});return;}
   if(canInput()&&(session.battle?.commandMenuSnapshot||session.battle?.selectedCommand)){
     e.preventDefault();perform('取消原菜单',()=>{
       const b=session!.battle!;
       if(b.stockMenuSnapshot?.chosenId!==undefined)b.cancelStockTarget();else b.closeCommandMenu();
     });return;
   }
   if(document.fullscreenElement)return;e.preventDefault();get('pause').click();return;
 }
 if(e.target instanceof HTMLButtonElement&&actions.contains(e.target)&&session.event?.kind==='dialogue'&&e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();return;}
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
window.addEventListener('keyup',e=>{
 heldKeys.delete(e.key.length===1?e.key.toLowerCase():e.key);
 if(e.key==='Control'){
   const armed=bagCtrlArmed;bagCtrlArmed=false;
   const target=e.target instanceof HTMLElement?e.target:undefined;
   if(armed&&session?.fieldItemMenu&&!session.fieldItemMenu.recovery&&bagView&&bagSelected!==undefined&&
      (target===canvas||!!target&&actions.contains(target)))
     perform('丢弃选中道具',()=>discardBag(bagSelected!));
 }
});
function atPhase(...phases:OriginalGameSession['phase'][]){return !!session&&phases.includes(session.phase);}
let demoWaitEvent:object|undefined,demoWaitSteps=0;
function autoStep(){
 if(!session||busy||paused||failed||document.hidden||session.phase==='menu'||session.phase==='stopped')return;
 if(returnPlayback){stepVictoryReturnPlayback();return;}
 if(pendingMapTravel){finishMapTravelFrame();return;}
 if(pendingDefeat){stepDefeatPlayback();return;}
 if(advanceResultPreview()){render();return;}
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
 // Host-only 60ms presentation clock: never advance MAPW, RNG or CHNA.
 if(!manual&&e?.kind==='dialogue'){
   if(ui.tickSpeech(e,instantSpeech())){syncGameUi('map');return;}
   // Original 3C bypasses the final pause (@2E748), not drawing.
   // Only consume the same verified page after its final visible group.
   // Preserve fast/legacy/manual paths and intermediate scroll gates.
   if(!instantSpeech()&&ui.canAutoAdvanceSpeech(e)){
     session.advance();audio.dispatch(session.drainAudio());
     if(atPhase('stopped'))showError(session.reason??'原引擎停止');
     render();return;
   }
 }
 if(session.phase==='field'){
   previewAuto=false;if(manual||session.fieldItemMenuOpen)return;
   const held=Array.from(heldKeys.values()).at(-1),w=held===undefined?undefined:session.displayWorld;
   const dir=held!==undefined&&heldFieldMovement(w?.chnaControls?.control??0,w?.chnaLead?.animation??23,session.frameCount)?held:undefined;
   const before=dir===undefined?undefined:position();
   session.tick(dir,preferences.avoidResidents);audio.dispatch(session.drainAudio());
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

// Hidden tabs suspend ordinary updates. End only the optional result
// preview so a zero-loop CP sound cannot remain playing indefinitely.
document.addEventListener('visibilitychange',()=>{if(document.hidden&&returnPlayback?.kind==='committed'&&!paused){paused=true;audio.setPaused(true);clearHeld();if(session&&resources&&!busy&&!failed)render();}if(document.hidden&&resultPlaying()){stopResultPlayback();if(session&&resources&&!busy&&!failed)render();}});
