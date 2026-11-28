import {mountDuelPreview} from './DuelPreview.js';
import type {PostBattleTwoCheckpoint} from '../compat/campaign/save/PostBattleTwoCampaign.js';
import type {MovieLab} from './MovieLab.js';
import type {ContinuousCampaign,CampaignCheckpoint} from '../compat/campaign/save/ContinuousCampaign.js';
import type {RiceBattleJourney} from '../compat/campaign/scene/RiceBattleJourney.js';
import type {BattlePartyInput} from '../core/battle/BattleRuntime.js';
import type {RiceReturnJourney} from '../compat/campaign/scene/RiceReturnJourney.js';
import type {HouseExitJourney} from '../compat/campaign/scene/HouseExitJourney.js';
import {RiceLabJourney} from '../compat/campaign/scene/RiceLabJourney.js';
import type {RicePreludeJourney} from '../compat/campaign/scene/RicePreludeJourney.js';
import type {RiceBehaviorRehearsal} from '../compat/campaign/scene/RiceBehaviorRehearsal.js';
import type {WebBattleProgress} from '../core/battle/WebBattleProgress.js';
import type {BattleSettlement} from '../core/battle/BattleSettlement.js';
import {ChapterScripts,chapterFilename,resolveScriptId} from '../core/script/ChapterScripts.js';
import {ScriptVM,createScriptState,cloneScriptState,type ScriptState,type VMEvent} from '../core/script/ScriptVM.js';
import type {SceneScriptContext,SceneScriptSnapshot} from '../core/scene/SceneWorld.js';
import type {ItemCatalog} from '../core/item/ItemCatalog.js';
import type {JournalCatalog} from '../core/script/JournalCatalog.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;

/** Experimental execution host; never edits loaded resource bytes or DOS saves. */
export class ScriptLab {
  private state:ScriptState=createScriptState(1000);
  private vm?:ScriptVM;
  private follower?:RiceBehaviorRehearsal;
  private journey?:RicePreludeJourney;
  private labJourney?:RiceLabJourney;
  private houseJourney?:HouseExitJourney;
  private returnJourney?:RiceReturnJourney;
  private battleJourney?:RiceBattleJourney;
  private battleJourneyFactory?:(run:RiceBehaviorRehearsal,chapters:ReadonlyMap<number,ChapterScripts>)=>RiceBattleJourney;
  private battleContextFactory?:(run:RiceBattleJourney)=>{context:SceneScriptContext;state:ScriptState;input:BattlePartyInput};
  private continuousParty?:BattlePartyInput;
  private continuousEnd?:{snapshot:SceneScriptSnapshot;state:ScriptState};
  private campaign?:ContinuousCampaign;
  private returnFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState,chapters:ReadonlyMap<number,ChapterScripts>)=>RiceReturnJourney;
  private returnFollowerFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RiceBehaviorRehearsal;
  private houseFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState,chapters:ReadonlyMap<number,ChapterScripts>)=>HouseExitJourney;
  private labFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RiceLabJourney;
  private journeyFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RicePreludeJourney;
  private followerFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RiceBehaviorRehearsal;
  private journal?:JournalCatalog;
  private items?:ItemCatalog;
  constructor(private readonly chapters:ReadonlyMap<number,ChapterScripts>,
    private readonly onWorld?:(snapshot:SceneScriptSnapshot|undefined,commit:boolean)=>void,
    private readonly onReset?:()=>void,
    private readonly onBattle?:(request:Extract<VMEvent,{kind:'battle'}>|undefined,snapshot?:SceneScriptSnapshot,party?:BattlePartyInput)=>void,
    private readonly onCommitted?:(state:ScriptState)=>void,
    private readonly createCampaign?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>ContinuousCampaign,
    private readonly movieLab?:MovieLab){
    el('vm-run').addEventListener('click',()=>{
      const chapter=Number(el<HTMLSelectElement>('chapter').value);
      const value=Number(el<HTMLInputElement>('script-id').value);
      this.start(chapter,value);
    });
    el('vm-example').addEventListener('click',()=>{
      el<HTMLSelectElement>('chapter').value='1';
      el<HTMLInputElement>('script-id').value='71';
      this.start(1,71);
    });
    el('vm-reset').addEventListener('click',()=>{
      if(this.busy)return;
      try{
        this.state=createScriptState(Number(el<HTMLInputElement>('vm-seed').value));
        this.onReset?.();this.onCommitted?.(this.committedState);
        el('vm-trace').textContent='';
        el('vm-event').textContent='实验状态已重置。';
      }catch(e){el('vm-event').textContent=String(e);}
      this.refresh();
    });
    el('vm-cancel').addEventListener('click',()=>this.cancel('已取消，暂存状态未提交。'));
    el('campaign-next').addEventListener('click',()=>this.talkCampaign());
    el('campaign-cancel-talk').addEventListener('click',()=>this.cancelCampaignTalk());
    el('stage-search').addEventListener('click',()=>this.searchCampaign());
    this.refresh();
  }
  get busy():boolean{return !!this.vm||!!this.follower||!!this.journey||!!this.labJourney||!!this.houseJourney||!!this.returnJourney||!!this.battleJourney||!!this.continuousEnd||!!this.campaign;}
  get committedState():ScriptState{return this.campaign?.state??cloneScriptState(this.state);}
  get campaignActive(){return !!this.campaign;}
  get campaignInDialogue(){return !!this.campaign?.conversationActive||!!this.movieLab?.active;}
  previewBaseMovie(){
    const run=this.campaign;
    if(!run||this.campaignInDialogue||!this.movieLab?.available)return;
    try{
      const result=run.prepareBaseMovie();
      this.movieLab.open(result.plan,()=>{
        if(this.campaign===run){this.presentCampaign();el('campaign-note').textContent='已退出原197过场；未提交旗标或换图。';}
      },movie=>{
        if(this.campaign!==run)return;
        try{run.beginBaseReturnPreview(movie);this.presentCampaignTalk();}
        catch(e){run.cancelConversation();this.presentCampaign();el('campaign-note').textContent=String(e)+'；未提交返基地剧情。';}
      });
      this.refresh();
    }catch(e){el('campaign-note').textContent=String(e)+'；未提交任何剧情。';}
  }
  openEquipmentTutorial(){
    const run=this.campaign;if(!run||this.campaignInDialogue)return;
    try{run.beginEquipmentTutorial();if(run.conversationActive)this.presentCampaignTalk();else this.presentCampaign();}
    catch(e){if(run.conversationActive)run.cancelConversation();this.presentCampaign();
      el('campaign-note').textContent=String(e)+'；未提交裝備教學。';}
  }
  changeEquipment(id:number){
    const run=this.campaign;if(!run||this.campaignInDialogue)return;
    try{run.setEquipment(0,id);this.presentCampaign();}
    catch(e){this.presentCampaign();el('campaign-note').textContent=String(e)+'；装备未改变。';}
  }
  searchCampaign(){
    const run=this.campaign;if(!run||this.campaignInDialogue)return;
    try{if(run.postBattleTwo){run.postBattleTwo.search();this.presentCampaign();return;}run.beginDiscovery();if(run.conversationActive)this.presentCampaignTalk();else this.presentCampaign();}
    catch(e){
      if(run.conversationActive)run.cancelConversation();
      this.presentCampaign();el('campaign-note').textContent=String(e)+'；未提交本次调查。';
    }
  }

  talkCampaign(slot?:number){
    const run=this.campaign;if(!run||this.movieLab?.active)return;
    try{
      if(run.conversationActive){
        if(['battle','stopped','end'].includes(run.conversationEvent?.kind??''))return;
        run.advanceConversation();
      }else run.beginConversation(slot);
      if(run.conversationActive)this.presentCampaignTalk();else this.presentCampaign();
    }catch(e){
      if(run.conversationActive)run.cancelConversation();
      this.presentCampaign();el('campaign-note').textContent=String(e)+'；未提交本次对白。';
    }
  }
  cancelCampaignTalk(){
    if(this.movieLab?.active){this.movieLab.close();return;}
    if(!this.campaign?.conversationActive)return;
    this.campaign.cancelConversation();this.onBattle?.(undefined);this.presentCampaign();
  }
  private presentCampaignTalk(){
    const run=this.campaign;if(!run?.conversationActive)return;
    this.onWorld?.(run.conversationSnapshot,false);
    const event=run.conversationEvent,target=run.conversationTarget!;
    if(event?.kind==='battle')this.onBattle?.(event,run.conversationSnapshot,run.plot247BattleParty);
    let text=event?.kind==='dialogue'?event.text+('kind' in target&&target.kind==='equipment'?'\n\n【Web】原版操作说明保留；本版通过面板按钮选择并确认装备。':''):event?.kind==='wait'?event.frame?'原版角色／镜头更新，继续下一帧。':`原版等待 ${event.ticks} tick，手动继续。`:event?.kind==='battle'?'已抵达原版第二战。请在战斗面板初始化并选择行动；本轮战斗结算为隔离实验。':event?.kind==='stopped'?event.reason+'。正式存档保持不变；取消返回触发线。':'';
    const victory=run.battleTwoVictoryReport;
    if(run.battleTwoVictoryActive&&event?.kind==='end')text='原胜利后半段已到达 @@ (4F8F)；草稿506=1、507=0，正式V3保持不变。';
    const recovery=run.recoveryRetryActive||victory?undefined:run.plot247DefeatReport;
    if(event?.kind==='stopped'&&recovery){
      text+=`\n\n【42 · 原战败恢复字段审计】\nORC 撤退锚点：(${recovery.retreatTile.x}, ${recovery.retreatTile.y}) / ${recovery.retreatOffset}。原47准备五锚点，25写回四个随行实体位置；主角位置仍待验证。\n`+
        recovery.retainedParty.filter(p=>p.entityId).map(p=>`原槽${p.sourceSlot} · ID ${p.entityId} · HP ${p.hp}/${p.maxHp}`).join('；')+
        `\nRNG ${recovery.rngCursor}；敌人HP恢复到 ${recovery.enemyReset.map(e=>e.hpAfter).join('/')}，战败不执行胜利隐藏分支。无自动回血、无507提交。`;
    }
    if(event?.kind==='stopped'&&recovery?.geometry){
      const g=recovery.geometry.leadCandidate;
      text+=`\n【43 · 47/25 坐标推导】原25读取逆槽序主角槽4。按当前数值战斗站位，撤退候选 (${g.lead.x}, ${g.lead.y})，镜头 (${g.camera.x}, ${g.camera.y})，屏幕 (${g.screen.x}, ${g.screen.y})。`+
        '这不是DOS战后实测位置；移动动画、旧位移及地图重载仍需核验。';
    }
    if(run.recoveryRetryActive)text+='\n【46 · 507 原重试分支】独立恢复分支；本次战斗结束仍停在原恢复边界，不提交正式V3。';
    const speaker='kind' in target&&['base-return','plot-247'].includes(target.kind??'')&&event?.kind==='dialogue'&&event.instruction.speaker==='selected-entity'?
      ({1:'樂樂',435:'大米',10:'阿吉',26:'ID 26',395:'ID 395',562:'土頭',545:'漢堡走路'} as Record<number,string>)[event.instruction.entitySelector??0]??target.name:
      'kind' in target&&target.kind==='discovery'?'调查发现':event?.kind==='dialogue'&&event.instruction.speaker==='player'?'樂樂':target.name;
    el('campaign-talk-strip').hidden=false;el('campaign-speaker').textContent=speaker+' · 原脚本 '+target.reference;
    el('campaign-line').textContent=text;
    el<HTMLButtonElement>('campaign-next').disabled=event?.kind==='battle'||event?.kind==='stopped'||event?.kind==='end';
    el('vm-trace').textContent=run.conversationTrace.map(t=>`${chapterFilename(t.chapter)} +0x${t.offset.toString(16)}  [${t.opcode.toString(16)}]  ${t.detail}`).join('\n');
    const host=el('vm-event');host.replaceChildren();
    const label=document.createElement('p');label.className='small';label.textContent='原事件执行中 · 原脚本暂存，正常@@才提交；移动及存档暂停。';
    const line=document.createElement('p');line.className='dialogue';line.textContent=text;
    const actions=document.createElement('div');actions.className='branch-actions';
    for(const [name,fn] of [['继续对白 →',()=>this.talkCampaign()],['取消对白',()=>this.cancelCampaignTalk()]] as const){
      const b=document.createElement('button');b.type='button';b.textContent=name;
      b.disabled=name==='继续对白 →'&&(event?.kind==='battle'||event?.kind==='stopped'||event?.kind==='end');
      b.addEventListener('click',()=>{if(this.campaign===run&&run.conversationActive)fn();});actions.append(b);
    }
    host.append(label,line,actions);
    const forecast=run.battleTwoVictoryForecast;
    if(forecast&&!victory){
      const details=document.createElement('details');details.id='battle2-victory-forecast-47';
      const title=document.createElement('summary');title.textContent='47 · 原版胜利奖励预估（尚未胜利）';details.append(title);
      const p=document.createElement('pre');p.className='small';p.textContent=[
        `ORC: 金钱 +${forecast.money} / 总经验 ${forecast.totalExperience} / 创意点 +${forecast.creativePoints}`,
        ...forecast.scenarios.flatMap(s=>[`${s.survivors} 名幸存者 · 每名 EXP +${s.experiencePerSurvivor}`,
          ...s.possibleSurvivors.map(q=>`${q.entityId===1?'樂樂':'大米'}（若幸存）→ Lv${q.levelAfter} · EXP ${q.experienceAfter} · 最大HP/MP ${q.maxHpAfter}/${q.maxMpAfter} · ${q.learning.map(l=>l.name).join('、')||'无新技能'}`)]),
        '只有真实普通战斗胜利并通过原随机流命令重放，才开放胜利后半段。'
      ].join('\n');details.append(p);host.append(details);
    }
    if(victory){
      const p=document.createElement('pre');p.id='battle2-victory-report-47';p.className='small';
      p.textContent=[`实际胜利结算（隔离草稿） 金钱 ${victory.money} · 创意 ${victory.creativePoints} · RNG ${victory.rngCursor}`,
        ...victory.slots.filter(s=>s.active).map(s=>`${s.entityId===1?'樂樂':'大米'} · ${s.eligible?'幸存':'倒下'} · Lv${s.level} EXP ${s.experience} · HP ${s.hp}/${s.maxHp} MP ${s.mp}/${s.maxMp} · ${s.learning.map(l=>l.name).join('、')||'无新技能'}`),
        '原始46/48与后半段状态分离，正式 V3 尚未提交。'].join('\n');
      host.append(p);
      if(run.battleTwoVictoryCheckpoint&&victory.slots.filter(s=>s.active).every(s=>s.hp>0)){
        const b=document.createElement('button');b.type='button';b.id='battle2-victory-commit-49';b.textContent='正式提交第二战胜利并继续游戏（V4）';
        b.addEventListener('click',()=>{if(this.campaign!==run)return;try{run.commitBattleTwoVictory();this.presentCampaign();}catch(e){p.textContent+='\n'+String(e);}});
        host.append(b);
      }
      if(run.battleTwoVictoryCheckpoint){
        const b=document.createElement('button');b.type='button';b.id='battle2-victory-export-48';b.textContent='导出独立第二战胜利记录';
        b.addEventListener('click',()=>{
          const cp=run.battleTwoVictoryCheckpoint;if(this.campaign!==run||!cp)return;
          const url=URL.createObjectURL(new Blob([JSON.stringify(cp,null,2)],{type:'application/json'}));
          const a=document.createElement('a');a.href=url;a.download='OpenTunTown-battle2-victory-v1.json';a.click();
          setTimeout(()=>URL.revokeObjectURL(url),1000);
        });host.append(b);
      }
      if(run.battleTwoVictoryReady){
        const b=document.createElement('button');b.type='button';b.id='battle2-victory-aftermath-47';b.textContent='演出原胜利后半段（不提交）';
        b.addEventListener('click',()=>{if(this.campaign!==run)return;try{run.beginBattleTwoVictoryAftermath();this.presentCampaignTalk();}catch(e){p.textContent+='\n'+String(e);}});
        host.append(b);
      }
    }
    if(event?.kind==='stopped'&&recovery?.retreatReplay){
      const replay=recovery.retreatReplay,details=document.createElement('details');details.id='defeat-replay-44';
      const summary=document.createElement('summary');summary.textContent='44 · 撤退路径逐步演练（非 DOS 实测）';details.append(summary);
      const hint=document.createElement('p');hint.className='small';hint.textContent='按原路径字节和槽序逐轮推进。步数不是游戏时间；未模拟原战斗动画、帧回调和超时。';details.append(hint);
      const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max=String(replay.sweeps);slider.value='0';slider.id='defeat-replay-step';
      slider.setAttribute('aria-label','撤退路径演练轮次');
      const pose=document.createElement('p');pose.id='defeat-replay-pose';
      const update=()=>{const i=Number(slider.value);pose.textContent=`轮次 ${i}/${replay.sweeps} · `+replay.frames[i].map(a=>`${a.entityId===1?'樂樂':a.entityId===435?'大米':a.entityId} (${a.x},${a.y}) ${a.pathActive?'路径活动':'路径释放'}`).join('；');};
      slider.addEventListener('input',update);update();details.append(slider,pose);
      const button=document.createElement('button');button.type='button';button.id='defeat-suffix-44';button.textContent='独立演练 25 之后的原脚本余段（不提交）';
      const result=document.createElement('pre');result.id='defeat-suffix-result';result.className='small';
      button.addEventListener('click',()=>{if(this.campaign!==run||!run.conversationActive)return;
        try{const r=run.rehearsePlot247DefeatSuffix();result.textContent=r.trace.map(t=>`CHNA2 +0x${t.offset.toString(16)} [${t.opcode.toString(16)}] ${t.detail}`).join('\n')+
          '\n独立草稿 flag507=1；正式状态仍未恢复、未提交，原25边界保持。';}
        catch(e){result.textContent=String(e);}
      });details.append(button,result);host.append(details);
      this.presentDefeatRecovery(run,host);
    }
    this.refresh();
  }
  private presentDefeatRecovery(run:ContinuousCampaign,host:HTMLElement){
    const panel=document.createElement('details');panel.id='defeat-recovery-45';panel.open=true;
    const title=document.createElement('summary');title.textContent='46 · 战败恢复／原版重试分支（独立草稿）';panel.append(title);
    const help=document.createElement('p');help.className='small';help.textContent='使用本次实际战斗的HP、道具与RNG。候选地图沿用战斗入口NPC状态、已验证的随行静止姿态；不声称是DOS恢复结果。旧V3不含世界时钟，请明确选择独立测试初值。';panel.append(help);
    const status=document.createElement('pre');status.id='defeat-recovery-status';status.className='small';panel.append(status);
    const actions=document.createElement('div');actions.className='branch-actions';panel.append(actions);
    const add=(id:string,text:string,fn:()=>void)=>{
      const b=document.createElement('button');b.type='button';b.id=id;b.textContent=text;actions.append(b);
      b.addEventListener('click',()=>{if(this.campaign!==run||!run.conversationActive)return;
        try{fn();if(run.recoveryRetryActive){this.presentCampaignTalk();return;}error.textContent='';update();}catch(e){error.textContent=String(e);}
      });return b;
    };
    let candidate=!!run.defeatRecoveryDraft,forcedHours:number[]|undefined;
    const start=add('defeat-recovery-start','建立恢复草稿',()=>{run.beginDefeatRecovery();candidate=true;});
    const map=add('defeat-recovery-map','切换候选地图',()=>{candidate=!candidate;});
    const suffix=add('defeat-recovery-suffix','执行草稿 2A / 507 / @@',()=>{run.finishDefeatRecoverySuffix();});
    const select=document.createElement('select');select.id='defeat-clock-scenario';select.setAttribute('aria-label','明确选择世界时钟实验初值');
    for(const [value,label] of [['day','06:09 · 白天恢复'],['evening','20:29 · 傍晚扣减'],['night','22:08 · 夜间不恢复']]){
      const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);
    }
    actions.append(select);
    const clock=add('defeat-clock-start','采用实验初值',()=>{
      const scenario=select.value==='day'?[6,9,17,4]:select.value==='evening'?[20,29,16,0]:[22,8,12,0];
      const [hour,minute,subtick,captured]=scenario;
      run.startDefeatClock({hour,minute,subtick,control:captured|0x14,elapsedHours:0,elapsedMinutes:0,elapsedSubtick:0},
        select.selectedOptions[0].textContent!,captured);forcedHours=undefined;
    });
    const tick=add('defeat-clock-pulse','推进至下一原恢复节点',()=>{run.stepDefeatClock();forcedHours=undefined;});
    const hour=add('defeat-clock-hour','原小时推进循环（数值）',()=>{forcedHours=run.forceDefeatHourLoop().hours;});
    const reset=add('defeat-clock-reset','重置时间／HP实验',()=>{run.resetDefeatClock();forcedHours=undefined;});
    const walkButtons=([0,2,4,6] as const).map((d,i)=>add('defeat-walk-'+d,['↑ 上','↓ 下','← 左','→ 右'][i],()=>{run.moveDefeatRecovery(d);candidate=true;}));
    const guide=add('defeat-walk-route','沿实际路线逐格走到原247重试线',()=>{
      for(const d of run.defeatRetryRoute){const r=run.moveDefeatRecovery(d);if(r.trigger)break;}
      candidate=true;
    });
    const exportBranch=add('defeat-branch-export','导出独立恢复分支',()=>{
      const cp=run.recoveryBranchCheckpoint;if(!cp)throw new Error('尚未达到独立分支存档边界');
      const url=URL.createObjectURL(new Blob([JSON.stringify(cp,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='OpenTunTown-recovery-branch-v1.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    const error=document.createElement('p');error.className='small';error.id='defeat-recovery-error';panel.append(error);
    const update=()=>{
      const d=run.defeatRecoveryDraft;
      start.disabled=!!d;map.disabled=!d;suffix.disabled=!d||d.phase!=='restored-numeric-draft';
      select.disabled=!d||d.phase!=='suffix-completed';clock.disabled=select.disabled;
      tick.disabled=!d?.clock;hour.disabled=!d?.clock;reset.disabled=!d?.clock||run.recoveryWalkCount>0;
      for(const b of walkButtons)b.disabled=!run.recoveryCanWalk;guide.disabled=!run.recoveryCanWalk;exportBranch.disabled=!run.recoveryBranchCheckpoint;
      map.textContent=candidate?'返回原25停止画面':'查看候选恢复地图';
      if(!d){status.textContent='尚未创建；正式存档保持原状。';return;}
      const recoveryScene=run.defeatRecoveryScene.snapshot,p=recoveryScene.previewPlayerTile!,cam=recoveryScene.cinematicCamera!;
      this.onWorld?.(candidate?recoveryScene:run.conversationSnapshot,false);
      const bag=d.inventory.length?d.inventory.map(x=>`ID ${x.id} ×${x.count}`).join('，'):'空';
      status.textContent=[
        '隔离草稿 · '+(candidate?'候选恢复地图':'原25停止画面')+' · 禁止保存',
        '乐乐 ('+p.x+','+p.y+')；大米偏移 '+recoveryScene.recruitedFollower!.positionOffset+'；镜头 ('+cam.x+','+cam.y+') · 已走 '+run.recoveryWalkCount+' 格',
        '恢复步行区域 x57–85 / y24–28；两名活动角色 HP>0 才开放，时间按独立数值节点推进。',
        ...d.slots.filter(s=>s.active).map(s=>`${s.entityId===1?'樂樂':'大米'} · HP ${s.hp}/${s.maxHp} · MP ${s.mp}/${s.maxMp} · ATK/DEF/SPD ${s.calculated.join('/')} · Lv${s.level}`),
        '金钱 '+d.money+' · 创意点 '+d.creativePoints+' · RNG '+d.rngCursor+' · 背包 '+bag+' · 绷带消耗 '+d.consumedBandages,
        '敌方 HP 重置 '+d.enemyReset.map(e=>e.hpAfter).join('/')+'；不隐藏敌人',
        '草稿 flag507='+(d.flags.includes(507)?1:0)+'；正式 flag507=0',
        d.clock?`实验世界时间 ${String(d.clock.hour).padStart(2,'0')}:${String(d.clock.minute).padStart(2,'0')} · 数值调用 ${d.clockCalls} · ${d.clockLabel}`:'世界时间：未知（V3 无此字段）',
        d.lastPulse?`原恢复节点 ${d.lastPulse.kind} · ${d.lastPulse.amount}`:'',
        forcedHours?'原小时推进：'+forcedHours.join(' → ')+'（无HP恢复脉冲）':''
      ].filter(Boolean).join('\n');
    };
    update();host.append(panel);
  }
  get campaignCheckpoint():CampaignCheckpoint|PostBattleTwoCheckpoint|undefined{return this.campaign?.exportCheckpoint;}
  loadCampaign(run:ContinuousCampaign){
    if(this.campaignInDialogue||this.busy&&!this.campaign)throw new Error('Cannot replace an active script with a campaign');
    const before=this.campaign;
    this.campaign=run;
    try{if(run.conversationActive)this.presentCampaignTalk();else this.presentCampaign();}
    catch(e){this.campaign=before;if(before)this.presentCampaign();else this.onWorld?.(undefined,false);throw e;}
  }
  crossCampaignBoundary(east:boolean){
    const run=this.campaign;if(!run||this.campaignInDialogue)return;
    try{if(east)run.crossEastBoundary();else run.crossWestBoundary();this.presentCampaign();}
    catch(e){el('campaign-note').textContent=String(e)+'；保留过渡前状态。';}
  }
  previewPlot247(){
    const run=this.campaign;
    if(!run||this.campaignInDialogue||!run.canPreviewPlot247)return;
    try{run.beginPlot247();this.presentCampaignTalk();}
    catch(e){run.cancelConversation();this.onBattle?.(undefined);this.presentCampaign();el('campaign-note').textContent=String(e)+'；未提交247。';}
  }
  clickCampaign70(x:number,y:number){
    const run=this.campaign,post=run?.postBattleTwo;
    if(!post||this.campaignInDialogue||!post.shedPointer70&&!post.museumPointer71&&!post.chickPointer72&&!post.ilonaPointer73)return false;
    try{
      if(post.ilonaPointer73){
        const journalLength=post.saved.operations.length;
        const show=(choices:number[])=>{
          const q=post.playIlona73(x,y,choices);this.presentCampaign();
          if(q.kind!=='choice')return;
          const menu=el('post73-menu');menu.replaceChildren();
          const text=document.createElement('pre');text.textContent=q.lines.join('\\n\\n');menu.append(text);
          q.options.forEach((option,index)=>{
            const b=document.createElement('button');b.type='button';b.id='post73-choice-'+index;b.textContent=option.label;
            menu.append(b);b.addEventListener('click',()=>{
              if(this.campaign!==run||!post.ilonaPointer73||post.saved.operations.length!==journalLength||!b.isConnected)return;
              try{show([...choices,index]);}catch(e){el('campaign-note').textContent=String(e)+'；保留上一个已完成状态。';}
            });
          });
          const close=document.createElement('button');close.type='button';close.id='post73-cancel';close.textContent='取消（不提交）';close.addEventListener('click',()=>menu.replaceChildren());menu.append(close);
        };
        show([]);
      }
      else if(post.chickPointer72){post.clickChick72(x,y);this.presentCampaign();}
      else if(post.deliveryPointer72){post.deliverChick72(x,y);this.presentCampaign();}
      else if(post.museumPointer71){
        const q=post.clickMuseum71(x,y);
        this.presentCampaign();
        if(q.kind==='choice'){
          const menu=el('post71-menu');menu.replaceChildren();
          const text=document.createElement('pre');text.textContent=q.lines.join('\\n\\n');menu.append(text);
          const journalLength=post.saved.operations.length;
          q.options.forEach((option,index)=>{
            const b=document.createElement('button');b.type='button';b.id='post71-choice-'+index;b.textContent=option.label;
            // Shop purchase price semantics are not reviewed. Do not execute
            // the branch until the original economy is understood.
            b.disabled=q.slot===7&&index===0;menu.append(b);
            b.addEventListener('click',()=>{
              if(this.campaign!==run||!post.museumPointer71||post.saved.operations.length!==journalLength||!b.isConnected)return;
              try{post.clickMuseum71(x,y,index);this.presentCampaign();}
              catch(e){el('campaign-note').textContent=String(e)+'；保留上一个已完成状态。';}
            });
          });
          if(q.slot===7){const note=document.createElement('p');note.textContent='购买分支的原价格结算待核验；本阶段可选择不要。';menu.append(note);}
          const close=document.createElement('button');close.type='button';close.textContent='取消（不提交）';close.addEventListener('click',()=>menu.replaceChildren());menu.append(close);
        }
      }else{post.clickShed70(x,y);this.presentCampaign();}
    }
    catch(e){el('campaign-note').textContent=String(e)+'；保留上一个已完成状态。';}
    return true;
  }
  moveCampaign(direction:0|2|4|6){
    if(this.campaign?.recoveryCanWalk){
      const button=document.getElementById('defeat-walk-'+direction) as HTMLButtonElement|null;
      if(button&&!button.disabled)button.click();return;
    }
    if(!this.campaign||this.campaignInDialogue)return;
    try{
      if(this.campaign.postBattleTwo){this.campaign.moveDirection(direction);this.presentCampaign();return;}
      if(direction===4&&this.campaign.canPreviewPlot247){this.previewPlot247();return;}
      if(direction===6&&this.campaign.canPreviewBaseMovie){this.previewBaseMovie();return;}
      if(direction===6&&this.campaign.canCrossEast){this.crossCampaignBoundary(true);return;}
      if(direction===4&&this.campaign.canCrossWest){this.crossCampaignBoundary(false);return;}
      this.campaign.moveDirection(direction);this.presentCampaign();
    }
    catch(e){el('campaign-note').textContent=String(e)+'；保留上一个已完成状态。';}
  }
  get battleProgress(){return this.campaign?.state.battle??this.vm?.snapshot.battle??this.state.battle;}
  restoreState(state:ScriptState){
    if(this.busy)throw new Error('Cannot restore while a script is active');
    this.state=cloneScriptState(state);this.onCommitted?.(this.committedState);
    el('vm-trace').textContent='';
    el('vm-event').textContent='已载入状态快照。';
    this.refresh();
  }
  setItems(items:ItemCatalog|undefined){this.items=items;this.refresh();}
  runSelectedInScene(chapter:number,index:number,context:SceneScriptContext){
    this.start(chapter,index,'index',context,context.world.entry(context.entryId).headerByte14);
  }
  setJournal(journal:JournalCatalog|undefined){
    this.journal=journal;this.refresh();
  }
  cancel(message:string){
    if(!this.busy)return;
    if(this.movieLab?.active)this.movieLab.close();
    el('campaign-talk-strip').hidden=true;this.campaign=undefined;this.vm=undefined;this.follower=undefined;this.followerFactory=undefined;this.journey=undefined;this.journeyFactory=undefined;this.labJourney=undefined;this.labFactory=undefined;this.houseJourney=undefined;this.houseFactory=undefined;this.returnJourney=undefined;this.returnFactory=undefined;this.returnFollowerFactory=undefined;this.battleJourney=undefined;this.battleJourneyFactory=undefined;this.battleContextFactory=undefined;this.continuousParty=undefined;this.continuousEnd=undefined;
    this.onBattle?.(undefined);
    this.onWorld?.(undefined,false);
    el('vm-event').textContent=message;
    this.refresh();
  }
  private refresh(){
    const draft=this.vm?.snapshot??this.follower?.state??this.journey?.state??this.labJourney?.state??this.houseJourney?.state??this.returnJourney?.state??this.battleJourney?.state??this.continuousEnd?.state;
    const committed=this.committedState;
    const searchButton=el<HTMLButtonElement>('stage-search');
    searchButton.hidden=!this.campaignActive;
    searchButton.disabled=!(this.campaign?.postBattleTwo?.currentDiscovery??this.campaign?.currentDiscovery)||this.campaignInDialogue;
    el('vm-money').textContent=String(committed.money);
    el('vm-records').textContent=committed.recordIds.map(id=>{
      let label='';try{label=this.journal?.text(id)??'';}catch{}
      return `${id}${label?' · '+label:''}`;
    }).join(' / ')||'—';
    el('vm-inventory').textContent=committed.inventory.map(x=>{
      let label='';try{label=this.items?.definition(x.id).name??'';}catch{}
      return `#${x.id} × ${x.count}${label?' · '+label:''}`;
    }).join(' / ')||'—';
    el('vm-flags').textContent=`${committed.flags.length} · ${committed.variables.map((v,i)=>v?String.fromCharCode(65+i)+'='+v:'').filter(Boolean).join(' ')||'—'}`;
    el('vm-draft').textContent=this.campaignInDialogue?'原事件或过场预览进行中；结束后方可保存。':this.campaign?.postBattleTwo?'V4 第二战胜利已提交 · 可保存及继续探索。':this.campaign?'V3 连续游戏已提交 · 可导出独立存档；当前不是隔离剧情草稿。':draft?`执行中暂存：余额 ${draft.money}，独立记录 ${draft.recordIds.join(', ')||'—'}。${(this.vm?.previewOnly||this.follower||this.journey||this.labJourney||this.houseJourney||this.returnJourney||this.battleJourney||this.continuousEnd)?'隔离预览不可提交。':'仅在 @@ 正常结束时提交。'}`:'已提交的实验状态；与原版 DOS 存档相互独立。';
    const progress=committed.battle;
    const draftProgress=draft?.battle?.source==='continuous-recruitment-v29'?draft.battle:undefined;
    el('web-party-state').textContent=draftProgress?[
      `连续战斗草稿 · 创意点 ${draftProgress.creativePoints} · RNG ${draftProgress.rngCursor} · 胜利 ${draftProgress.completed.length}（不可提交）`,
      ...draftProgress.slots.filter(s=>s.active).map(s=>`槽 ${s.slot} · ID ${s.entityId} · Lv.${s.level} · EXP ${s.experience} · HP ${s.hp}/${s.maxHp} · MP ${s.mp}/${s.maxMp}`),
    ].join('\n'):progress?[
      `创意点 ${progress.creativePoints} · RNG ${progress.rngCursor} · 已提交胜利 ${progress.completed.length}`,
      ...progress.slots.filter(s=>s.active).map(s=>`槽 ${s.slot} · ID ${s.entityId} · Lv.${s.level} · EXP ${s.experience} · HP ${s.hp}/${s.maxHp} · MP ${s.mp}/${s.maxMp}`),
    ].join('\n'):'尚无已提交战斗状态；原存档队伍仍为实验基线。';
    const ready=this.chapters.size>0;
    el<HTMLButtonElement>('vm-introduction').disabled=this.busy||!this.chapters.has(1)||!this.chapters.has(2)||!this.chapters.has(5)||!this.chapters.has(7);
    el<HTMLButtonElement>('vm-recruitment').disabled=this.busy||!this.chapters.has(2)||!this.chapters.has(5);
    el<HTMLButtonElement>('vm-cinematic').disabled=this.busy||!this.chapters.has(2);
    el<HTMLButtonElement>('vm-battle1-commit').disabled=this.busy||!this.chapters.has(2)||!!progress?.completed.length;
    el('vm-audio').textContent=(draft??committed).audio?.current.map((word,i)=>i<5?'0x'+word.toString(16).padStart(4,'0'):String(word)).join(' / ')||'—';
    el<HTMLButtonElement>('vm-run').disabled=this.busy||!ready;
    el<HTMLButtonElement>('vm-battle1-replay').disabled=this.busy||!this.chapters.has(2);
    el<HTMLButtonElement>('vm-run-scene').disabled=this.busy||!ready;
    el<HTMLButtonElement>('vm-example').disabled=this.busy||!this.chapters.has(1);
    el<HTMLButtonElement>('vm-reset').disabled=this.busy;
    el<HTMLButtonElement>('vm-cancel').disabled=!this.busy||!!this.campaign;
    el<HTMLInputElement>('vm-seed').disabled=this.busy;
  }
  refreshResources(){this.refresh();}
  /** Explicit original bytecode reproduction; never commits even if no battle. */
  runIntroductionPreview(context:SceneScriptContext,factory:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RicePreludeJourney,
    houseFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState,chapters:ReadonlyMap<number,ChapterScripts>)=>HouseExitJourney,
    returnFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState,chapters:ReadonlyMap<number,ChapterScripts>)=>RiceReturnJourney,
    returnFollowerFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RiceBehaviorRehearsal,
    battleJourneyFactory?:(run:RiceBehaviorRehearsal,chapters:ReadonlyMap<number,ChapterScripts>)=>RiceBattleJourney,
    battleContextFactory?:(run:RiceBattleJourney)=>{context:SceneScriptContext;state:ScriptState;input:BattlePartyInput}){
    if(this.busy)return;
    this.houseFactory=houseFactory;this.returnFactory=returnFactory;this.returnFollowerFactory=returnFollowerFactory;
    this.battleJourneyFactory=battleJourneyFactory;this.battleContextFactory=battleContextFactory;
    const seed={...createScriptState(500),recordIds:[61]};
    this.start(2,238,'index',context,2,true,undefined,seed,false,undefined,factory);
  }
  runRecruitmentPreview(context:SceneScriptContext,factory?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RiceBehaviorRehearsal){
    // Deliberate isolated reconstruction, not reversal of the provided
    // already-recruited SM save. No flags or journal entries escape it.
    const seed={...createScriptState(500),flags:[309,310],recordIds:[71]};
    this.start(2,238,'index',context,2,true,undefined,seed,false,factory);
  }
  runCinematicPreview(context:SceneScriptContext,progress:WebBattleProgress){
    const seed=cloneScriptState({...this.state,battle:progress});
    seed.flags=[...new Set([...seed.flags,315])].sort((a,b)=>a-b);
    this.start(2,242,'index',context,2,true,undefined,seed,true);
  }
  runOffsetPreview(chapter:number,offset:number,context:SceneScriptContext){
    this.start(chapter,offset,'offset',context,context.world.entry(context.entryId).headerByte14,true);
  }
  runOffsetCommit(context:SceneScriptContext,progress:WebBattleProgress){
    this.start(2,0x384a,'offset',context,context.world.entry(context.entryId).headerByte14,false,progress);
  }
  previewBattleResult(request:Extract<VMEvent,{kind:'battle'}>,result:BattleSettlement){
    if(this.campaign?.plot247BattleParty){
      this.campaign.resumePlot247Battle(request,result);this.onBattle?.(undefined);this.presentCampaignTalk();return;
    }
    if(!this.vm)throw new Error('No active script');
    const event=this.vm.verifiedVictoryCommit&&result.outcome===2?
      this.vm.resumeVerifiedVictory(request,result):this.vm.resumeBattlePreview(request,result);
    this.onBattle?.(undefined);
    this.present(event);
    el('vm-panel').scrollIntoView({block:'start'});
  }
  runReference(id:number,sceneChapter:number,context:SceneScriptContext){
    if(this.busy)return;
    try{
      if(id>=0x898)throw new Error('直接地址需要原版活动章节；当前场景宿主尚未跟踪该状态。请用只读检查器指定章节。');
      const address=resolveScriptId(id,sceneChapter);
      this.start(address.chapter,address.value,address.kind,context,sceneChapter);
    }catch(e){el('vm-event').textContent=String(e);}
  }
  private start(chapter:number,value:number,kind:'index'|'offset'='index',context?:SceneScriptContext,sceneChapter=chapter,previewOnly=false,progress?:WebBattleProgress,seedOverride?:ScriptState,rehearsal=false,factory?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RiceBehaviorRehearsal,
    journeyFactory?:(snapshot:SceneScriptSnapshot,state:ScriptState)=>RicePreludeJourney){
    if(this.busy)return;
    if(!context?.riceIntroduction&&!context?.riceErrand&&!context?.riceCorridor&&!context?.riceReturnRecruitment&&!context?.continuousBattle){
      this.battleJourneyFactory=undefined;this.battleContextFactory=undefined;this.continuousParty=undefined;
      this.houseFactory=undefined;this.returnFactory=undefined;this.returnFollowerFactory=undefined;
    }
    this.followerFactory=factory;this.journeyFactory=journeyFactory;
    const map=context?.errandMap,anim=context?.animations,validate=context?.validateFrame;
    this.labFactory=context?.riceErrand&&map&&anim&&validate?(snapshot,state)=>new RiceLabJourney(snapshot,state,map,anim,validate):undefined;
    this.onBattle?.(undefined);
    try{
      const initial=seedOverride??(progress?{...this.state,battle:progress}:this.state);
      const seed=context&&!initial.audio?{...initial,audio:{current:[...context.world.entry(context.entryId).musicIds,...context.world.entry(context.entryId).musicParameters]}}:initial;
      this.vm=new ScriptVM(this.chapters,{chapter,kind,value},seed,{sceneChapter,scene:context,previewOnly,verifiedVictoryCommit:!!progress,verifiedVictoryRehearsal:rehearsal});
      el('vm-source').textContent=`${chapterFilename(chapter)} · ${kind} ${value}${context?' · scene '+context.entryId+' / entity '+(context.currentEntity??'region'):''}`;
      this.present(this.vm.run());
      el('vm-panel').scrollIntoView({block:'nearest'});
    }catch(e){this.vm=undefined;this.journeyFactory=undefined;this.followerFactory=undefined;this.houseFactory=undefined;this.returnJourney=undefined;this.returnFactory=undefined;this.returnFollowerFactory=undefined;this.battleJourney=undefined;this.battleJourneyFactory=undefined;this.battleContextFactory=undefined;this.continuousParty=undefined;this.continuousEnd=undefined;this.onWorld?.(undefined,false);el('vm-event').textContent=String(e);this.refresh();}
  }
  private presentJourney(){
    const run=this.journey;if(!run)return;
    this.onWorld?.(run.sceneSnapshot,false);
    const status=run.status,host=el('vm-event');
    host.replaceChildren();
    const label=document.createElement('p');label.className='small';
    label.textContent='初识剧情已到原 @@。本轮继承实际旗标309、记录71、演员位置和MAPW438游标；重建起点，受限逐格行走，正式状态不改变。';
    const p=document.createElement('p');p.id='prelude-status';p.className='dialogue';
    p.textContent=`@@ · 初识完成 · 旗标309=true · 记录71 · 主角 (${status.lead.x},${status.lead.y}) · 已走 ${status.steps}/16 格`;
    const actions=document.createElement('div');actions.className='branch-actions';
    const button=(text:string,fn:()=>void)=>{
      const b=document.createElement('button');b.type='button';b.textContent=text;
      b.addEventListener('click',()=>{if(this.journey!==run)return;try{fn();}catch(e){this.cancel('跨事件预览停止：'+String(e)+'。全部撤销。');}});actions.append(b);
    };
    const move=(n:number)=>{
      for(let i=0;i<n&&!run.status.event;i++)run.advance();
      if(run.status.event){
        const context=run.errandContext(),seed=run.state;
        this.journey=undefined;
        this.start(2,239,'index',context,2,true,undefined,seed);
      }else this.presentJourney();
    };
    button('向西走一格',()=>move(1));
    button('逐格前往区域16',()=>move(16));
    button('结束并撤销',()=>this.cancel('初识与跨区域预览结束，全部撤销。'));
    host.append(label,p,actions);this.refresh();
  }
  private presentLabJourney(){
    const run=this.labJourney;if(!run)return;
    this.onWorld?.(run.sceneSnapshot,false);
    const status=run.status,host=el('vm-event');host.replaceChildren();
    const label=document.createElement('p');label.className='small';
    label.textContent='真实实验室 @@ 后继续探索，继承原脚本产生的50/154/309/310及场景变更。仅验证相邻西行路线，不保存正式进度。';
    const p=document.createElement('p');p.id='lab-journey-status';p.className='dialogue';
    p.textContent=`@@ · 实验室剧情完成 · 场景 ${status.entryId} · 主角 (${status.lead.x},${status.lead.y}) · 已走 ${status.steps}/27 格`;
    const actions=document.createElement('div');actions.className='branch-actions';
    const button=(text:string,fn:()=>void)=>{
      const b=document.createElement('button');b.type='button';b.textContent=text;
      b.addEventListener('click',()=>{if(this.labJourney!==run)return;try{fn();}catch(e){this.cancel('实验室探索停止：'+String(e)+'。全部撤销。');}});actions.append(b);
    };
    const move=(n:number)=>{
      for(let i=0;i<n&&!run.status.event;i++)run.advance();
      if(run.status.event){
        const context=run.corridorContext(),seed=run.state;
        this.labJourney=undefined;this.start(1,107,'index',context,1,true,undefined,seed);
      }else this.presentLabJourney();
    };
    button('向西走一格',()=>move(1));
    button('逐格走出实验室',()=>move(status.entryId===506?21-status.steps:27-status.steps));
    button('结束并撤销',()=>this.cancel('实验室剧情及探索结束，全部撤销。'));
    host.append(label,p,actions);this.refresh();
  }
  private presentHouseJourney(){
    const run=this.houseJourney;if(!run)return;
    this.onWorld?.(run.sceneSnapshot,false);
    const status=run.status,host=el('vm-event');host.replaceChildren();
    const label=document.createElement('p');label.className='small';
    label.textContent='继承走廊107的真实结束状态，原MAPW445随行、相邻地图行走、原区域脚本与传送。未迁移全场景演员时钟，整轮仍为隔离草稿。';
    const p=document.createElement('p');p.id='house-journey-status';p.className='dialogue';
    p.textContent=status.reached?`已返回大米所在地图 · 场景 ${status.entryId} · 主角 (${status.lead.x},${status.lead.y}) · ${status.steps} 格 · 原任务旗标 ${run.state.flags.join(',')}`:
      `场景 ${status.entryId} · 主角 (${status.lead.x},${status.lead.y}) · 已走 ${status.steps} 格 · 本段剩余 ${status.remaining} 格 · MAPW445 tick ${status.ghost.tick} / cycles ${status.ghost.cycles}`;
    const actions=document.createElement('div');actions.className='branch-actions';
    const button=(text:string,fn:()=>void)=>{
      const b=document.createElement('button');b.type='button';b.textContent=text;
      b.addEventListener('click',()=>{if(this.houseJourney!==run)return;try{fn();this.presentHouseJourney();}catch(e){this.cancel('鬼屋探索停止：'+String(e)+'。全部撤销。');}});actions.append(b);
    };
    if(!status.ghostReady){
      button('推进原版445一更新',()=>run.advanceGhost());
      button('完成原版445循环',()=>{for(let i=0;i<400&&!run.status.ghostReady;i++)run.advanceGhost();if(!run.status.ghostReady)throw new Error('MAPW445 loop budget exceeded');});
    }else if(!status.reached){
      button('走下一格',()=>run.advance());
      button('逐格推进本段路线',()=>{const entry=status.entryId;for(let i=0;i<256&&!run.status.reached&&run.status.entryId===entry;i++)run.advance();});
    }
    if(status.reached&&this.returnFactory&&this.returnFollowerFactory){
      const b=document.createElement('button');b.type='button';b.textContent='继续前往大米（实际区域15）';
      b.addEventListener('click',()=>{
        if(this.houseJourney!==run||!this.returnFactory)return;
        try{
          const next=this.returnFactory(run.sceneSnapshot,run.state,this.chapters);
          this.returnFactory=undefined;this.houseJourney=undefined;this.returnJourney=next;
          this.presentReturnJourney();
        }catch(e){this.cancel('返回大米途中停止：'+String(e)+'。整轮撤销。');}
      });actions.append(b);
    }else if(status.reached){
      const hint=document.createElement('p');hint.className='small';hint.textContent='继续入队需要原 ORC/MAPZ、SM/MA 招募数值及 CHNAC/E 章节；本轮可结束探索并撤销。';host.append(hint);
    }
    const end=document.createElement('button');end.type='button';end.textContent='结束探索并撤销';
    end.addEventListener('click',()=>this.cancel(status.reached?'连续剧情与386格探索完成，已回到原街道地图202；整轮撤销。':'已取消鬼屋探索，整轮撤销。'));actions.append(end);
    const traces=[...status.passedScripts,...(status.courtyardTrace.length?[{id:110,trace:status.courtyardTrace}]:[]),...status.streetTrace];
    const detail=document.createElement('p');detail.className='small';detail.textContent='已执行区域脚本：'+(traces.map(t=>t.id).join(' / ')||'—');
    host.append(label,p,detail,actions);this.refresh();
  }
  private presentReturnJourney(){
    const run=this.returnJourney;if(!run)return;
    this.onWorld?.(run.sceneSnapshot,false);
    const status=run.status,host=el('vm-event');host.replaceChildren();
    const label=document.createElement('p');label.className='small';
    label.textContent='继承真实返回街道的场景202与旗标、原大米位置和动作229；逐格执行原区域脚本，选择同排进入区域15（不是重新构造入队起点）。';
    const p=document.createElement('p');p.id='return-journey-status';p.className='dialogue';
    p.textContent=`场景202 · 主角 (${status.lead.x},${status.lead.y}) · 已走 ${status.steps}/134 格 · 大米原位置 ${status.ricePosition} · 区域脚本 ${status.trace.map(t=>t.id).join('/')||'—'}`;
    const actions=document.createElement('div');actions.className='branch-actions';
    const add=(text:string,count:number)=>{
      const b=document.createElement('button');b.type='button';b.textContent=text;
      b.addEventListener('click',()=>{
        if(this.returnJourney!==run)return;
        try{
          for(let i=0;i<count&&!run.status.ready;i++)run.advance();
          if(run.status.ready){
            const context=run.recruitmentContext(),state=run.state,factory=this.returnFollowerFactory;
            if(!factory)throw new Error('Missing original follower continuation resources');
            this.returnJourney=undefined;this.returnFollowerFactory=undefined;
            this.start(2,238,'index',context,2,true,undefined,state,false,factory);
          }else this.presentReturnJourney();
        }catch(e){this.cancel('返回大米途中停止：'+String(e)+'。整轮撤销。');}
      });actions.append(b);
    };
    add('走下一格',1);add('逐格前往区域15',status.remaining);
    const end=document.createElement('button');end.type='button';end.textContent='结束探索并撤销';end.addEventListener('click',()=>this.cancel('取消返回及入队连续实验，全部撤销。'));actions.append(end);
    host.append(label,p,actions);this.refresh();
  }
  private presentBattleJourney(){
    const run=this.battleJourney;if(!run)return;
    this.onWorld?.(run.sceneSnapshot,false);
    const status=run.status,host=el('vm-event');host.replaceChildren();
    const label=document.createElement('p');label.className='small';
    label.textContent='实际队伍逐格探索至区域17。跟随原MAPW381，受控循环节奏、原清晰两轴路径子集；不借用原存档的队伍或进度。';
    const p=document.createElement('p');p.id='battle-journey-status';p.className='dialogue';
    p.textContent=`场景202 · 主角 (${status.follower.lead.x},${status.follower.lead.y}) · ${status.steps}/89 格 · 大米位置 ${status.follower.positionOffset} · MAPW381 tick ${status.follower.tick} / cycles ${status.follower.cycles} · 区域脚本 ${status.trace.map(t=>t.id).join('/')||'—'}`;
    const actions=document.createElement('div');actions.className='branch-actions';
    const add=(name:string,count:number)=>{
      const b=document.createElement('button');b.type='button';b.textContent=name;
      b.addEventListener('click',()=>{
        if(this.battleJourney!==run)return;
        try{
          for(let i=0;i<count&&!run.status.ready;i++)run.advance();
          if(run.status.ready){
            if(!this.battleContextFactory)throw new Error('Missing current party battle context');
            const {context,state,input}=this.battleContextFactory(run);
            this.battleJourney=undefined;this.battleContextFactory=undefined;this.continuousParty=input;
            this.start(2,242,'index',context,2,true,undefined,state,true);
          }else this.presentBattleJourney();
        }catch(e){if(this.busy)this.cancel('队伍探索停止：'+String(e)+'。整轮撤销。');else{this.continuousParty=undefined;this.onWorld?.(undefined,false);el('vm-event').textContent=String(e);this.refresh();}}
      });actions.append(b);
    };
    add('队伍走下一格',1);add('逐格前往首场战斗',status.remaining);
    const end=document.createElement('button');end.type='button';end.textContent='结束探索并撤销';end.addEventListener('click',()=>this.cancel('已取消首场战斗探索；整轮撤销。'));actions.append(end);
    host.append(label,p,actions);this.refresh();
  }
  private presentPostBattleTwo(run:ContinuousCampaign){
    const post=run.postBattleTwo!;el('campaign-talk-strip').hidden=true;this.onWorld?.(post.duelRecoveryScene??run.sceneSnapshot,false);
    this.onBattle?.(undefined);
    const host=el('vm-event');host.replaceChildren();
    const state=post.state,q=post.status;
    const label=document.createElement('p');label.className='small';label.textContent='V4 · 田野路三场原野貓战斗与東部公路门户。';
    const p=document.createElement('p');p.id='campaign-status';p.className='dialogue';
    p.textContent=`场景${q.sceneId} · 樂樂 (${q.player.x},${q.player.y}) · 大米偏移 ${q.followerOffset} · 战后已走 ${q.walked} 格 · 金钱 ${state.money} · 创意点 ${state.battle!.creativePoints} · 506=1`;
    const note=document.createElement('p');note.id='campaign-note';note.className='small';note.textContent=q.note;
    const actions=document.createElement('div');actions.className='branch-actions';
    const add=(id:string,text:string,fn:()=>void,disabled=false,parent:HTMLElement=actions)=>{
      const b=document.createElement('button');b.type='button';b.id=id;b.textContent=text;b.disabled=disabled||!!(q.duelWon||q.duelReady||q.duelLoss?.recovered&&!q.duel58)&&id.startsWith('post49-')&&!(q.field59&&id.startsWith('post49-move-'));
      b.addEventListener('click',()=>{if(this.campaign!==run)return;try{fn();this.presentCampaign();}catch(e){this.presentCampaign();el('campaign-note').textContent=String(e)+'；保留最近已完成状态。';}});
      parent.append(b);
    };
    for(const [direction,text] of [[0,'↑ 上'],[2,'↓ 下'],[4,'← 左'],[6,'→ 右']] as const)add('post49-move-'+direction,text,()=>post.move(direction),!!q.rematchReady||!!q.duelReady||!!q.field60?.encounter||q.sceneId===306&&!q.east63||!!q.east64Won&&!q.east65||!!q.duelWon&&!q.field59||!!q.duelLoss?.recovered&&!q.duel58||!!q.trainingDone&&!q.duel56||!!q.rematchDone&&!q.training55);
    add('post49-apple-route','逐格走到原蘋果发现点',()=>{for(const d of post.routeToApple)post.move(d);},q.sceneId===222||!!q.lab53);
    if((!q.huntClock||q.huntRun)&&q.sceneId!==222&&!q.huntResult)add('post50-hunt-route','逐格走到小琴身边',()=>{for(const d of post.routeToHunt)post.move(d);});
    if(!q.lab53&&(q.huntClock||q.road52)&&q.sceneId!==222)add('post50-road-west','沿实际路线进入大兵路',()=>{for(const d of post.routeToRoad)post.move(d);post.crossRoad(false);});
    if(!q.lab53&&(q.huntClock||q.road52)&&q.sceneId===222)add('post50-road-east','经原东出口返回街道',()=>{for(const d of post.routeToRoadReturn)post.move(d);post.crossRoad(true);});
    if(post.canStartRoad52)add('post52-start','继续铁丝后的原版剧情',()=>post.startRoad52());
    if(q.road52&&q.sceneId===222&&!state.flags.includes(524))
      add('post52-plot-route',state.flags.includes(509)?'沿道路前往白眉处':'沿道路前往香蕉皮处',()=>{
        for(const d of post.routeToRoadPlot)post.move(d);
      });
    if(post.canStartReturn54)add('post54-start','装备强化傘后返回街道',()=>post.startReturn54());
    if(q.return54&&!q.rematchReady&&!q.rematchDone)add('post54-route','沿实际原地图路线继续返程',()=>{for(const d of post.routeToLab)post.move(d);});
    if(post.canStartLab53)add('post53-start','从街道返回鬼屋实验室',()=>post.startLab53());
    if(q.lab53&&!state.flags.includes(516)){
      if(post.canOpenLabDoor)add('post53-door','調查实验室门（原119）',()=>post.openLabDoor());
      else if(!post.canTalkLab)add('post53-route','沿真实路线前往下一入口或阿吉',()=>{for(const d of post.routeToLab)post.move(d);});
    }
    add('post49-search','調查当前位置',()=>post.search(),!post.currentDiscovery);
    const roster=document.createElement('pre');roster.id='post49-roster';roster.className='small';
    roster.textContent=state.battle!.slots.filter(s=>s.active).map(s=>`${s.entityId===1?'樂樂':'大米'} Lv${s.level} EXP${s.experience} HP ${s.hp}/${s.maxHp} MP ${s.mp}/${s.maxMp}`).join('\n');
    const skills=document.createElement('pre');skills.id='post49-skills';skills.className='small';
    skills.textContent=post.skillList.flatMap(s=>s.skills.map(k=>`${s.entityId===1?'樂樂':'大米'} · ${k.name} (ORC ${k.actionId}) · ${k.description}`)).join('\n')+'\n技能8数值施放、白眉流星雨全体伤害及败战恢复已迁移；完整动画、胜利结算待续。';
    host.append(label,p,note,actions,roster,skills);
    if(post.canStartHunt||q.huntClock||q.huntLines.length){
      const panel=document.createElement('section');panel.id='post50-hunt';panel.className='equipment-card';
      const title=document.createElement('h3');title.textContent=q.huntResult==='success'?'小琴委托 · 已取得鐵絲':q.huntResult==='expired'?'小琴委托 · 超时结束':q.huntClock?'小琴委托 · 原任务65':'小琴 · 原任务236';panel.append(title);
      const lines=document.createElement('pre');lines.className='small';
      lines.textContent=(post.canStartHunt?post.huntOffer:q.huntLines).join('\n\n');panel.append(lines);
      if(post.canStartHunt){
        add('post50-hunt-yes','願意',()=>post.startHunt(0),false,panel);
        add('post50-hunt-no','不願意',()=>post.startHunt(1),false,panel);
      }
      if(q.huntClock){
        const status=document.createElement('p');status.id='post50-hunt-progress';status.textContent=`已捕捉 ${state.variables[4]}/7 · 任务限时3小时 · 原计时器 ${q.huntClock.hours}:${String(q.huntClock.minutes).padStart(2,'0')}${q.huntRun?' · 已执行 '+q.huntRun.sweeps+' 次时钟更新':' · 旧存档计时未启动'}`;panel.append(status);
        if(post.canActivateHunt)add('post51-start','启动小猪原行为（08:00 Web场景）',()=>post.startHuntPatrol(),false,panel);
        if(q.huntRun){
          const expired=q.huntClock.hours>=3;
          if(q.sceneId===222&&!expired&&state.variables[4]<7){
            const pigs=document.createElement('pre');pigs.id='post51-pigs';pigs.className='small';
            pigs.textContent=post.huntPigs.map(p=>`小豬 #${p.slot} (${p.x},${p.y}) · MAPW PC ${p.pc}`).join('\n');
            panel.append(pigs);
            add('post51-guide','按当前足迹追赶（最多10步）',()=>{
              for(let n=0;n<10&&post.state.variables[4]<7;n++){
                const d=post.huntGuide();
                if(d)post.move(d.direction);else post.waitHunt(10);
                if((post.status.huntClock?.hours??0)>=3)break;
              }
            },false,panel);
          }
          if(!expired)add('post51-wait','等待10次原时钟更新',()=>post.waitHunt(10),false,panel);
          if(!expired)add('post51-wait180','等待180次原时钟更新',()=>post.waitHunt(180),false,panel);
          if(post.canReportHunt)add('post51-report','向小琴报告任务',()=>post.reportHunt(),false,panel);
        }
      }
      if(q.huntResult==='success'){
        const reward=document.createElement('p');reward.id='post51-wire';reward.textContent=`鐵絲 ×${state.inventory.find(x=>x.id===92)?.count??0} · 原旗标511=${state.flags.includes(511)?1:0} · 旗标516=${state.flags.includes(516)?1:0}`;panel.append(reward);
      }
      host.append(panel);
    }
    if(q.road52){
      const road=document.createElement('section');road.id='post52-story';road.className='equipment-card';
      const h=document.createElement('h3');h.textContent=state.flags.includes(524)?'白眉挑战 · 阿吉无线电委托':state.flags.includes(509)?'香蕉皮 · 原剧情248':'大兵路 · 后续原剧情';road.append(h);
      const status=document.createElement('p');status.id='post52-status';
      status.textContent=`509=${state.flags.includes(509)?1:0} · 510=${state.flags.includes(510)?1:0} · 524=${state.flags.includes(524)?1:0} · 任务记录 ${state.recordIds.join('、')}`;
      road.append(status);
      const lines=document.createElement('pre');lines.className='small';lines.textContent=(q.roadLines??[]).join('\n\n');road.append(lines);
      if(state.flags.includes(524)){
        const next=document.createElement('p');next.textContent=state.flags.includes(516)?'阿吉已完成強化傘。':state.flags.includes(514)?'铁丝和雨伞已交付，改装进行中。':'已完成原无线电联系。实验室阿吉的对话已切换至199，强化雨伞尚未制作。';road.append(next);
      }
      host.append(road);
    }
    if(q.lab53){
      const section=document.createElement('section');section.id='post53-lab';section.className='equipment-card';
      const title=document.createElement('h3');title.textContent=state.flags.includes(516)?'實驗室 · 強化傘已完成':state.flags.includes(514)?'阿吉 · 改装雨傘':'返回鬼屋實驗室';section.append(title);
      const status=document.createElement('p');status.id='post53-status';
      status.textContent=`514=${state.flags.includes(514)?1:0} · 516=${state.flags.includes(516)?1:0} · 任务 ${state.recordIds.join('、')} · 鐵絲×${state.inventory.find(i=>i.id===92)?.count??0} · 強化傘×${state.inventory.find(i=>i.id===155)?.count??0}`;
      section.append(status);
      if(q.umbrellaClock){
        const c=q.umbrellaClock,timer=document.createElement('p');timer.id='post53-clock';
        timer.textContent=`原任务时间 ${c.hours}:${String(c.minutes).padStart(2,'0')} · ${q.umbrellaCalls} 次计数更新 · ${q.umbrellaReady?'已到一小时':'改装中'}`;section.append(timer);
        if(!q.umbrellaReady){
          add('post53-wait180','等待180次原时钟更新',()=>post.waitUmbrella(180),false,section);
          add('post53-wait-hour','推进至原一小时阈值',()=>post.waitUmbrella(3600),false,section);
        }
      }
      if(post.canTalkLab)add('post53-talk',q.umbrellaReady?'向阿吉领取強化傘':q.umbrellaClock?'询问阿吉改装进度':'与阿吉交谈，交付鐵絲及雨傘',()=>post.talkLab(),false,section);
      if(state.flags.includes(516)&&state.inventory.some(i=>i.id===155&&i.count>0)&&post.equipmentOverview.find(a=>a.actor===4)?.candidates[0].some(c=>c.id===155))
        add('post53-equip','为樂樂装备強化傘',()=>post.equip(4,0,155),false,section);
      const lines=document.createElement('pre');lines.id='post53-lines';lines.className='small';lines.textContent=(q.labLines??[]).join('\n\n');section.append(lines);host.append(section);
    }
    if(q.return54){
      const section=document.createElement('section');section.id='post54-rematch';section.className='equipment-card';
      const title=document.createElement('h3');title.textContent=q.rematchDone?'原版再战胜利 · 517':q.rematchReady?'原版再战 · 247/516':'原版返回街道';section.append(title);
      const status=document.createElement('p');status.id='post54-status';status.textContent=`516=${state.flags.includes(516)?1:0} · 517=${state.flags.includes(517)?1:0} · ${q.rematchReady?'原战斗请求5225，等待实际战斗':q.rematchDone?'原战斗行动 '+q.rematchDone.actions+' 次，繃帶消耗 '+q.rematchDone.consumedBandages:'沿原门户返程'}`;section.append(status);
      if(post.canFightRematch54)add('post54-fight','按原战斗数值与敌方AI执行再战',()=>post.guideRematch54(),false,section);
      const lines=document.createElement('pre');lines.id='post54-lines';lines.className='small';lines.textContent=(q.rematchDone?.lines??q.rematchLines??[]).join('\n\n');section.append(lines);
      host.append(section);
    }
    if(post.canStartTraining55)add('post55-start','去鬼屋吊桥找阿吉',()=>post.startTraining55());
    if(q.training55){
      const section=document.createElement('section');section.id='post55-training';section.className='equipment-card';
      const h=document.createElement('h3');h.textContent=q.trainingDone?'大米 · 原版招式训练完成':'阿吉 · 大米的招式训练';section.append(h);
      const status=document.createElement('p');status.id='post55-status';status.textContent=q.trainingDone?`原动画 ${q.trainingDone.frames}/280 帧 · 大米滾蛋（8）已學會`:'前往原吊桥阿吉（196）';section.append(status);
      if(!q.trainingDone&&!post.canTalkTraining)add('post55-route','沿原地图继续前往阿吉',()=>{for(const d of post.routeToTraining)post.move(d);},false,section);
      if(post.canTalkTraining){
        const b=document.createElement('button');b.id='post55-movie';b.type='button';
        b.textContent=post.trainingMovieAvailable&&this.movieLab?.trainingAvailable?'与阿吉交谈并播放原训练动画':'需载入原版 MVE/V0004.LSK';
        b.disabled=!post.trainingMovieAvailable||!this.movieLab?.trainingAvailable;
        b.addEventListener('click',()=>{
          if(this.campaign!==run||this.movieLab?.active)return;
          try{
            const plan=post.prepareTraining55();
            this.movieLab!.open(plan,()=>{if(this.campaign===run)this.presentCampaign();},movie=>{
              if(this.campaign!==run)return;
              try{post.completeTraining55(movie);this.presentCampaign();}
              catch(e){this.presentCampaign();el('campaign-note').textContent=String(e)+'；训练未提交。';}
            });this.refresh();
          }catch(e){el('campaign-note').textContent=String(e)+'；训练未提交。';}
        });section.append(b);
      }
      if(q.trainingDone){const lines=document.createElement('pre');lines.id='post55-lines';lines.textContent=q.trainingDone.dialogues.join('\n\n');section.append(lines);}
      host.append(section);
    }
    if(post.canStartDuel56)add('post56-start','返回大兵路寻找白眉',()=>post.startDuel56());
    if(q.duel56){
      const section=document.createElement('section');section.id='post56-duel';section.className='equipment-card';
      const h=document.createElement('h3');h.textContent=q.duelWon?'白眉挑战 · 原剧情胜利完成':q.duelLoss?.recovered?'白眉挑战 · Web败战恢复完成':q.duelLoss?'白眉挑战 · 原败战恢复草稿':q.duelReady?'白眉挑战 · 原战斗4已触发':'沿原地图返回大兵路';section.append(h);
      const status=document.createElement('p');status.id='post56-status';status.textContent=q.duelWon?'原521=1 · 任务63 · 第四战胜利已提交':q.duelLoss?.recovered&&q.duel58?'原522重试探索已开启 · 可补充物资':q.duelLoss?.recovered?'原522=1，521=0 · 已提交Web恢复重建 · 胜利尚未迁移':q.duelLoss?'实际败战已重放 · 原47/25恢复边界 · 草稿522=1，正式状态未提交':q.duelReady?`原CHNA2/767A · ORC4 · 旗标521=0，522=${Number(state.flags.includes(522))}`:'沿实际地形与原门户前进';section.append(status);
      if(q.duelWon){
        const result=document.createElement('p');result.id='post58-win-status';result.textContent=`原第四战 ${q.duelWon.actions} 次行动 · 消耗繃帶 ${q.duelWon.consumedBandages} · 真实双存活胜利`;section.append(result);
        const lines=document.createElement('pre');lines.id='post58-win-lines';lines.textContent=q.duelWon.dialogues.join('\n\n');section.append(lines);
        if(post.canStartField59)add('post59-start','开启原田野路探索',()=>post.startField59(),false,section);
        if(q.field59&&!q.field60){
          const info=document.createElement('p');info.id='post59-status';
          const arrived=q.sceneId===300&&q.player.x===178&&q.player.y===20;
          info.textContent=arrived?'已抵达田野路新敌方活动边界（尚未触发战斗）':q.sceneId===222?'沿大兵路原西出口进入田野路':'沿原田野路前往首个新敌方实体附近';
          section.append(info);
          if(!arrived)add('post59-route',q.sceneId===222?'逐格前往田野路':'逐格探索至新敌方活动边界',()=>{for(const d of post.routeToField59)post.move(d);},false,section);
          if(post.canStartField60)add('post60-start','恢复原野貓动态实体并开启调度',()=>post.startField60(),false,section);
        }

        if(q.field60){
          const a=q.field60.actors,info=document.createElement('p');info.id='post60-status';
          info.textContent=q.field60.encounter?`原CHNA9/${q.field60.actors.contact!.reference} · ORC${q.field60.encounter.encounterId} · 实际接触触发（数值战斗草稿）`:`原野貓调度 ${a.sweeps} 次 · ${a.actors.length} 个活跃实体`;section.append(info);
          const actors=document.createElement('pre');actors.id='post60-actors';actors.textContent=a.actors.map(x=>
            `原槽 ${x.slot} · 移动 ${x.moves} · 更新 ${x.updates} · GF ${x.variant} · WSK ${x.cursor?.frame.spriteId}/${x.cursor?.frame.frameIndex}`).join('\n');section.append(actors);
          if(q.field61Won){
            const win=q.field61Won.settlement,summary=document.createElement('p');summary.id='post61-victory-status';
            summary.textContent=`原ORC15胜利已提交 · ${win.actions}次行动 · 金钱 +${win.reward!.money} · 总经验 +${win.reward!.totalExperience} · 创意点 +${win.reward!.creativePoints}`;section.append(summary);
            if(!q.field62&&!q.field60.encounter&&(q.player.x!==150||q.player.y!==20))add('post61-road','沿已核验田野路走至下一探索边界',()=>{for(const d of post.routeAfterField61)post.move(d);},false,section);
          }
          if(post.canStartField62)add('post62-start','开启原田野路西段与906战斗',()=>post.startField62(),false,section);
          if(q.field62){
            const wins=document.createElement('pre');wins.id='post62-victories';
            wins.textContent=q.field62Wins!.map(w=>`ORC${w.settlement.encounterId} · ${w.settlement.actions}行动 · 金钱+${w.settlement.reward!.money} · 经验+${w.settlement.reward!.totalExperience}`).join('\n');
            section.append(wins);
            if(post.canAdvanceField62West)add('post62-west','开启原322、908/909与907接触',()=>post.advanceField62West(),false,section);
            if(!q.field60.encounter&&q.sceneId===300&&q.field62Wins!.length<2&&!post.canAdvanceField62West)
              add('post62-route','沿真实地图继续西行（遇原接触即暂停）',()=>{for(const d of post.routeField62){if(post.status.field60?.encounter)break;post.move(d);}},false,section);
            if(q.sceneId===300&&q.field62Wins!.length===2)add('post62-exit','沿原地图门户前往東部公路306',()=>{for(const d of post.routeExitField62)post.move(d);},false,section);
            if(q.sceneId===306){const arrival=document.createElement('p');arrival.id='post62-arrival';arrival.textContent=q.east63?'東部公路306 · 已开放核验东段及Web数值时钟。':'已实际抵达東部公路306；下一场景探索尚未开放。';section.append(arrival);}
          }
          if(post.canStartEast63)add('post63-start','开启東部公路东段和原恢复时钟',()=>post.startEast63(),false,section);
          if(q.east63){
            const c=q.east63.clock,time=document.createElement('p');time.id='post63-clock';
            time.textContent=`Web世界时钟 ${c.hour}:${String(c.minute).padStart(2,'0')} · ${q.east63.calls}次原更新 · ${q.east63.pulses.length}次脉冲`;section.append(time);
            const stats=document.createElement('pre');stats.id='post63-roster';
            stats.textContent=state.battle!.slots.filter(s=>s.active).map(s=>`${s.entityId===435?'大米':'樂樂'} Lv${s.level} HP ${s.hp}/${s.maxHp} MP ${s.mp}/${s.maxMp}`).join('\n');section.append(stats);
            if(post.canRecoverEast63)add('post63-recover','按原日间恢复规则推进至队伍满HP/MP',()=>post.guideRecoverEast63(),false,section);
            if(!q.field60.encounter)add('post63-wait','推进180次原世界计数器',()=>post.waitEast63(180),false,section);
            if(post.canSupplyEast63)add('post63-supplies','原PDA重复制造繃帶 ×12（免费）',()=>post.supplyEast63(),false,section);
            if(!q.east64&&!q.field60.encounter&&(q.player.x!==128||q.player.y!==20))add('post63-route','逐格探索東部公路东段',()=>{for(const d of post.routeEast63)post.move(d);},false,section);
            const hint=document.createElement('p');hint.className='small';hint.textContent='恢复时钟沿用上次显式10:10 Web基线，旧旅程缺少原绝对时序；移动每格1次原计数更新，等待不模拟未迁移居民。';section.append(hint);
          }
          if(post.canStartEast64)add('post64-start','恢复原白眉远程激活的野貓与MAPW20巡逻',()=>post.startEast64(),false,section);
          if(q.east64&&!q.field60.encounter&&!q.east64Won)
            add('post64-route','逐格接近原野貓（遇实际接触暂停）',()=>{for(const d of post.routeEast64){if(post.status.field60?.encounter)break;post.move(d);}},false,section);
          if(q.east64Won){
            const win=q.east64Won.settlement,summary=document.createElement('p');summary.id='post64-victory';
            summary.textContent=`ORC18原胜利已提交 · ${win.actions}行动 · 金钱+${win.reward!.money} · 经验+${win.reward!.totalExperience} · 创意点+${win.reward!.creativePoints} · 繃帶消耗${q.east64Won.consumedBandages}`;
            section.append(summary);
            const learned=document.createElement('p');learned.id='post64-learned';
            learned.textContent=win.party.flatMap(a=>a.growth?.learning??[]).map(x=>`Lv${x.level} 新习得：${this.items?.definition(x.itemId).name??x.itemId}（已支持数值多目标，动画待迁移）`).join('；');section.append(learned);
          }
          if(post.canStartEast65)add('post65-start','开启原八只鸭子的MAPW3/7行为及西侧探索',()=>post.startEast65(),false,section);
          if(q.east65){
            const info=document.createElement('pre');info.id='post65-ducks';
            info.textContent=`原GF217鸭子 ${q.east65.actors.length}只 · ${q.east65.sweeps}次调度\\n`+
              q.east65.actors.map(a=>`槽${a.slot} · ${a.moves}步 · ${a.searches}次原路径搜索 · WSK ${a.cursor.frame.spriteId}/${a.cursor.frame.frameIndex}`).join('\\n');
            section.append(info);
            if(post.nearbyDucks65.length){
              for(const slot of post.nearbyDucks65)add('post65-talk-'+slot,`与相邻鸭子（原槽${slot}）对话`,()=>post.talkDuck65(slot),false,section);
            }
            if((q.east66?!state.flags.includes(805):!state.flags.includes(803))&&!post.residenceHidden66&&!post.nearbyDucks65.length)
              add('post65-wait','推进4次原鸭子调度',()=>post.waitEast63(4),false,section);
            const dialogue=document.createElement('pre');dialogue.id='post65-dialogue';
            dialogue.textContent=q.east65Lines!.join('\\n\\n');section.append(dialogue);
            if(!q.east66&&(q.player.x!==4||q.player.y!==21))add('post65-route','沿实际道路逐格西行至已核验位置',()=>{
              for(let i=0;i<150;i++){const route=post.routeEast65;if(!route.length)return;post.move(route[0]);}
            },false,section);
            const preview=document.createElement('button');preview.type='button';preview.id='post65-preview';
            preview.textContent='独立演练：使用真实Lv.6队伍验证炸氣球（不写入存档）';
            preview.disabled=q.sceneId!==306||(state.battle?.slots[4].mp??0)<12;section.append(preview);
            const result=document.createElement('pre');result.id='post65-balloon';section.append(result);
            preview.addEventListener('click',()=>{if(this.campaign!==run)return;
              try{
                const p=post.balloonPreview65!;
                result.textContent=`独立数值演练 · ${p.action.partySkillUse!.name} · MP ${p.action.partySkillUse!.mpBefore} → ${p.action.partySkillUse!.mpAfter}\\n`+
                  p.action.areaHits!.map(h=>`${h.target} · 伤害 ${h.result.amount} · 剩余HP ${p.after.enemies.find(e=>e.key===h.target)!.hp}`).join('\\n')+
                  `\\n正式游戏状态未修改；已完成ORC18未重新激活。`;
              }catch(e){result.textContent=String(e);}
            });
          }
          if(post.canStartEast66)add('post66-start','开放孤僻老人的家及原室内随行机制',()=>post.startEast66(),false,section);
          if(q.east66){
            const residence=document.createElement('p');residence.id='post66-residence';
            residence.textContent=`场景 ${q.sceneId} · ${post.residenceHidden66?'大米已隐藏（原type3，仍在队伍）':'大米正常随行（原type17）'}`;section.append(residence);
            if(!state.flags.includes(913)){
              if(post.canTalkHermit66)add('post66-talk','与原孤僻老人对话',()=>post.talkHermit66(),false,section);
              else add('post66-route','沿原地图门户及地形接近孤僻老人',()=>{
                for(let i=0;i<150&&!post.canTalkHermit66;i++){
                  if(post.nearbyDucks65.length)return;
                  const route=post.routeResidence66;if(!route.length)return;post.move(route[0]);
                }
              },false,section);
            }
            const hermit=document.createElement('pre');hermit.id='post66-dialogue';hermit.textContent=q.hermit66Lines!.join('\\n\\n');section.append(hermit);
            if(!q.east67&&post.residenceHidden66)add('post66-exit','沿原住宅出口返回東部公路',()=>{
              for(let i=0;i<150&&post.residenceHidden66;i++){const route=post.routeResidenceExit66;if(!route.length)return;post.move(route[0]);}
            },false,section);
          }
          if(post.canStartEast67)add('post67-start','开放住宅支路、老人后续与瑞得的家',()=>post.startEast67(),false,section);
          if(post.canStartEast68)add('post68-start','开放瑞得住宅支路及漢森的家',()=>post.startEast68(),false,section);
          if(post.canStartEast69)add('post69-start','开放原豬舍及漢森夫妇跨房间调度',()=>post.startEast69(),false,section);
          if(q.east67){
            const names:Record<number,string>={309:'瑞得的家',312:'孤僻老人的家',319:'老人住宅内室',320:'老人所在房间',321:'返回老人住宅走廊',322:'返回老人住宅走廊',317:'返回東部公路',318:'返回東部公路',359:'瑞得住宅内室',360:'返回瑞得住宅大厅',311:'漢森的家',314:'賽倫特所在房间',315:'返回漢森住宅大厅',361:'漢森夫妇所在房间',362:'返回漢森住宅大厅',313:'返回東部公路',310:'豬舍',316:'返回東部公路',308:'返回田野路',306:'東部公路',305:'南瓜博物館',329:'博物館展室（一）',330:'博物館展室（二）',331:'返回博物館大厅',332:'返回博物館大厅',263:'博物館后室',264:'返回博物館大厅',328:'返回田野路',307:'青草公路',333:'返回田野路',340:'山姆家',341:'返回青草公路',353:'伊羅娜所在房间',354:'返回山姆家大厅'};
            for(const dest of post.residencePortals67)
              add('post67-portal-'+dest,`${names[dest]??'原入口'} · ${dest}`,()=>post.guidePortal67(dest),false,section);
            const residents={hermit:'孤僻老人（后续）',farmer:'瑞得',wife:'瑞得太太',hansen:'漢森',linda:'琳達',silent:'賽倫特'} as const;
            for(const key of post.residentChoices67){
              if(post.canTalkResident67(key))add('post67-talk-'+key,`与${residents[key]}交谈`,()=>post.talkResident67(key),false,section);
              else add('post67-approach-'+key,`沿原地形接近${residents[key]}`,()=>post.guideResident67(key),false,section);
            }
            const text=document.createElement('pre');text.id='post67-dialogue';
            text.textContent=q.east67Talks!.map(r=>residents[r.key]+'\\n'+r.lines.join('\\n')).join('\\n\\n');section.append(text);
          }
          if(post.canStartEast70)add('post70-start','开启原豬舍鼠标选人及对话',()=>post.startEast70(),false,section);
          if(q.east69){
            const residents=document.createElement('pre');residents.id='post69-residents';
            residents.textContent=`原MAPW542/543 · ${q.east69.sweeps}次调度 · ${q.east69.transfers.length}次居民地图迁移\\n`+
              q.east69.actors.map(a=>{const e=post.snapshot.world.entry(a.scene);return `${a.id===1034?'漢森':'琳達'} · 场景${a.scene} 槽${a.slot} · PC ${a.pc} · ${a.moves}步 · ${a.blocked}次阻挡 · 原偏移${e.entities.prefixValues[a.slot]}`;}).join('\\n');
            section.append(residents);
            if(q.sceneId===361){
              add('post69-wait28','推进28次原居民调度',()=>post.waitEast63(28),false,section);
              if(q.player.x!==26||q.player.y!==20)
                add('post69-observe','沿原地形让开居民通道',()=>{for(const d of post.routeObservation69)post.move(d);},false,section);
              add('post69-wait60','推进60次原居民及世界计数器',()=>post.waitEast63(60),false,section);
            }
            if(q.sceneId===310){const notice=document.createElement('p');notice.id='post69-shed';notice.textContent=q.east70?(post.shedPointer70?'直接点击画面中任一原猪精灵；无需进入围栏。':'原458前两段对话已完成。'):'已进入原豬舍310；围栏内原458对话的鼠标选择规则尚未迁移。';section.append(notice);}
          }
          if(q.east70){
            const pig=document.createElement('pre');pig.id='post70-dialogue';
            pig.textContent=q.pig70Talks!.map(t=>t.lines.join('\\n')).join('\\n\\n');section.append(pig);
          }
          if(post.canStartEast71)add('post71-start','开放南瓜博物館各展室及原失鸡任务',()=>post.startEast71(),false,section);
          if(q.east71){
            if(post.museumPointer71){
              const info=document.createElement('p');info.id='post71-pointer';info.textContent='点击原画面中的南瓜會長、會長夫人或黛咪，按原选人矩形执行；菜单选择后才提交。';section.append(info);
              const menu=document.createElement('div');menu.id='post71-menu';section.append(menu);
            }
            const text=document.createElement('pre');text.id='post71-dialogue';
            text.textContent=q.museum71Talks!.map(t=>t.lines.join('\\n')).join('\\n\\n');section.append(text);
            const quest=document.createElement('p');quest.id='post71-quest';
            quest.textContent=q.east72Reward?'原失鸡任务已交付 · 阿摩尼亞（道具123）':
              state.flags.includes(703)?'多多已捕获 · 原旗标703 · 记录126 · 回博物館找黛咪':
              state.flags.includes(713)?'原旗标713 · 记录125 · 多多已在東部公路原槽15激活（尚未找回）':'原失鸡任务尚未接受';section.append(quest);
          }
          if(post.canStartEast72)add('post72-start','开始寻找多多：原东部公路返回与MAPW500',()=>post.startEast72(),false,section);
          if(q.east72){
            const info=document.createElement('p');info.id='post72-chick';
            const r=q.east72;
            info.textContent=`MAPW500 · ${r.sweeps}次调度 · ${r.moves}步 · ${r.searches}次原路径搜索 · ${r.branches}次旗标跳转 · ${r.delayEdits}次延迟编辑`;
            section.append(info);
            if(post.chickPointer72){
              const notice=document.createElement('p');notice.id='post72-pointer';notice.textContent='点击实际画面中移动的小鸡；原鼠标选择以当前视口和精灵帧矩形为准。';section.append(notice);
              add('post72-wait28','推进28次原小鸡与世界调度',()=>post.waitEast63(28),false,section);
            }
            if(post.deliveryPointer72){const notice=document.createElement('p');notice.id='post72-deliver';notice.textContent='点击画面中的黛咪，归还多多。';section.append(notice);}
            if(q.east72Reward){
              const lines=document.createElement('pre');lines.id='post72-reward';lines.textContent=q.east72Reward.lines.join('\\n\\n');section.append(lines);
            }
          }
          if(post.canStartEast73)add('post73-start','开放青草公路与伊羅娜猜数字任务',()=>post.startEast73(),false,section);
          if(q.east73){
            if(post.ilonaPointer73){
              const info=document.createElement('p');info.id='post73-pointer';info.textContent='点击画面中的伊羅娜，逐个选择原猜数字菜单。';section.append(info);
              const menu=document.createElement('div');menu.id='post73-menu';section.append(menu);
            }
            if(q.guess73){
              const lines=document.createElement('pre');lines.id='post73-guess';lines.textContent=q.guess73.lines.join('\\n\\n');section.append(lines);
            }
            if(post.canCombine73)add('post73-combine','PDA原配方：消毒水＋阿摩尼亞',()=>post.combine73(),false,section);
            if(q.combination73){
              const text=document.createElement('p');text.id='post73-combination';text.textContent=`PDA原配方完成：${q.combination73.recipe.resultName} ×1 · 等级要求${q.combination73.recipe.requiredLevel} · 创意点消耗${q.combination73.creativePointsSpent}`;section.append(text);
            }
          }
          if(!q.field60.encounter){
            if(a.actors.length&&q.sceneId===300)add('post60-wait','推进4次原野貓调度',()=>post.waitField60(4),false,section);
            if(a.sweeps===0&&q.player.x===178&&q.player.y===20)add('post60-approach','按已验证路线等待并实际接近野貓',()=>{
              post.waitField60(60);for(let n=0;n<10&&!post.status.field60?.encounter;n++)post.move(4);
            },false,section);
          }else{
            const battle=post.fieldBattle60!,r=battle.status,next=battle.next;
            const roster=document.createElement('pre');roster.id='post60-roster';roster.textContent=[...r.party,...r.enemies].filter(x=>x.active).map(x=>
              `${x.key} ${x.entityId===435?'大米':x.entityId===1?'樂樂':x.name} · HP ${x.hp}/${x.maxHp}${x.mp===undefined?'':' · MP '+x.mp+'/'+x.maxMp}${x.formationBack?' · 后排':''}${x.withdrawn?' · 已撤离':x.delayUpdates?' · 延时 '+x.delayUpdates:''}`).join('\n');section.append(roster);
            const phase=document.createElement('p');phase.id='post60-battle-status';phase.textContent=`已保存 ${r.actions} 个原数值行动 · ${r.outcome===2?'数值胜利，恢复未提交':r.outcome===1?'数值败战，恢复未提交':'下一就绪 '+(next.ready.party??next.ready.enemy??'无')}`;section.append(phase);
            const last=battle.actions.at(-1);
            if(last){
              const line=document.createElement('p');line.id='post60-last-action';line.textContent=last.withdrawal?`${last.source} · ${last.withdrawal.kind==='retreat'?'原退却离场':'原延时50更新'} · 无命中回调`:last.partySkillUse?
                `${last.partySkillUse.name} · MP ${last.partySkillUse.mpBefore} → ${last.partySkillUse.mpAfter} · 伤害 ${last.result.amount}`:
                `${last.source} → ${last.target} · ${last.result.kind} ${last.result.amount}`;section.append(line);
            }
            if(post.canStartField61)add('post61-start','启用原退却及延时状态处理',()=>post.startField61(),false,section);
            if(q.field61&&!r.outcome)add('post61-guide','按实际队伍与原AI继续普通战斗',()=>post.guideWinField61(),false,section);
            if(q.field61&&r.outcome===2)add('post61-commit','执行原46/48并验证胜利恢复',()=>q.east64?post.commitEast64():q.field62?post.commitField62():post.commitField61(),false,section);
            if(post.canRollField60&&!q.field62)add('post60-roll','使用实际Lv.5队伍执行大米滾蛋（保存数值日志）',()=>post.guideRollField60(),false,section);
            if(!r.outcome&&next.ready.party){
              const actor=next.party.find(x=>x.key===next.ready.party)!;
              for(const e of next.enemies.filter(x=>x.active&&x.entityType!==3&&x.hp>0&&!(x.flags&0x200004))){
                add('post60-attack-'+e.key,`普通攻击 ${e.key}`,()=>post.actField60('party',e.key),false,section);
                for(const id of (actor.entityId===435?[8,11]:[9]) as (8|9|11)[]){
                  const name=this.items?.definition(id).name??String(id);
                  add(`post60-skill-${id}-${e.key}`,`${name} → ${e.key}`,()=>post.actField60('skill',e.key,id),
                    !actor.skills?.includes(id)||(actor.mp??0)<(id===8?10:5),section);
                }
              }
              if(actor.entityId===1&&actor.skills?.includes(10))
                add('post65-skill-fall','炸氣球 → 全体有效敌方',()=>post.actField60('skill','FALL',10),(actor.mp??0)<12,section);
              if(r.inventory?.some(x=>x.id===331&&x.count>0))for(const ally of next.party.filter(x=>x.active&&x.hp>0))
                add('post60-bandage-'+ally.key,`繃帶 → ${ally.key}`,()=>post.actField60('bandage',ally.key),false,section);
            }else if(!r.outcome&&next.ready.enemy)add('post60-enemy','执行原敌方AI行动',()=>post.actField60('enemy'),false,section);
            const tip=document.createElement('p');tip.className='small';tip.textContent='每次行动重新验证完整战斗前缀；数值HP/MP和原RNG仅保存在可重放草稿。可提交核验过的ORC15/16/17/18双存活者胜利；败战及完整战斗动画尚未迁移。';section.append(tip);
          }
        }
      }else if(q.duelLoss?.recovered&&q.duel58){
        const q2=post.pda?.products.find(x=>x.product.row===2);
        if(q2)add('post58-supplies',`重复制造繃帶 ×24（原报价 ${q2.price} 元/个）`,()=>post.manufacture(2,24),!q2.repeated||q2.price!==0||(state.inventory.find(i=>i.id===331)?.count??0)>75,section);
        add('post58-route','沿真实地图走向原522重试触发线',()=>{for(const d of post.routeToDuel56)post.move(d);},false,section);
      }else if(q.duelLoss){
        const d=q.duelLoss,summary=document.createElement('p');summary.id='post57-loss-status';summary.textContent=
          `原败战 ${d.actions} 行动 · 繃帶消耗 ${d.consumedBandages} · 原退却锚点 (${d.retreatTile.x},${d.retreatTile.y}) · 路径 ${d.pathSweeps} 次扫描`;section.append(summary);
        const slots=document.createElement('pre');slots.id='post57-recovery-roster';slots.textContent=d.slots.filter(s=>s.active).map(s=>
          `${s.entityId===435?'大米':'樂樂'} Lv${s.level} HP ${s.hp}/${s.maxHp} MP ${s.mp}/${s.maxMp}`).join('\n');section.append(slots);
        const clock=document.createElement('p');clock.id='post57-clock';clock.textContent=`明确08:00 Web数值场景 → ${d.clock.hour}:${String(d.clock.minute).padStart(2,'0')} · ${d.clockCalls} 次原时钟更新 · ${d.pulses.length} 次恢复脉冲`;section.append(clock);
        const lines=document.createElement('pre');lines.id='post57-loss-lines';lines.textContent=d.dialogues.join('\n\n');section.append(lines);
        if(post.canPulseDuel57){
          add('post57-pulse','执行下一次原十分钟恢复脉冲',()=>post.pulseDuel57(),false,section);
          add('post57-heal','逐次推进原脉冲至HP/MP恢复',()=>{for(let n=0;n<120&&post.canPulseDuel57;n++)post.pulseDuel57();},false,section);
        }
        if(post.canStartRetry58)add('post58-start','开启原522再次挑战与物资补充',()=>post.startRetry58(),false,section);
        if(post.canRecoverDuel57)add('post57-recover','确认提交已验证的Web恢复重建',()=>post.recoverDuel57(),false,section);
        const hint=document.createElement('p');hint.className='small';hint.textContent='败战草稿保留实际0 HP；原47退却数值与25恢复边界按Web重建。明确时钟场景用于恢复，非原DOS时钟捕获。';section.append(hint);
      }else if(!q.duelReady){
        if(post.canCrossDuelRoad)add('post56-cross','经原西出口进入大兵路',()=>post.crossRoad(false),false,section);
        else add('post56-route','沿实际路线继续前进',()=>{for(const d of post.routeToDuel56)post.move(d);},false,section);
      }else{
        const lines=document.createElement('pre');lines.id='post56-lines';lines.textContent=(q.duelLines??[]).join('\n\n');section.append(lines);
        if(post.canWinRetry58)add('post58-guide','按已验证补给及技能策略实际挑战',()=>post.guideRetryVictory58(),false,section);
        if(post.canDefeatDuel57&&!q.duel58)add('post57-guide','按原AI及现有队伍实际挑战（败战可验证）',()=>post.guideDuel57(),false,section);
        if(this.items)mountDuelPreview(section,practice=>post.previewDuel56(practice),this.items,commands=>{
          post.finishDuelDefeat57(commands);this.presentCampaign();
        },post.canWinRetry58?commands=>{post.finishRetryVictory58(commands);this.presentCampaign();}:undefined);
      }
      host.append(section);
    }
    const dev=post.pda;
    if(dev){
      const section=document.createElement('details'),title=document.createElement('summary');title.textContent='PDA · 战后研发与制造';section.append(title);
      for(const [i,g] of dev.state.groups.entries()){
        const required=dev.thresholds[i][g.stage];
        add('post49-allocate-'+i,`项目 ${i+1} Lv${g.stage} (${g.progress}/${required??'MAX'}) +1`,()=>post.allocate(i,1),!dev.points||g.stage===6,section);
      }
      for(const q of dev.products){
        const enough=q.materials.every(m=>(state.inventory.find(x=>x.id===m.id)?.count??0)>=m.count);
        add('post49-product-'+q.product.row,`${q.product.name} · ${q.price} 元${q.materials.length?' · 原料 '+q.materials.map(m=>m.id+'×'+m.count).join(' / '):''}`,()=>post.manufacture(q.product.row,1),!enough||state.money<q.price||(state.inventory.find(x=>x.id===q.product.id)?.count??0)>=99,section);
      }
      host.append(section);
    }
    const equipment=document.createElement('details'),equipTitle=document.createElement('summary');equipTitle.textContent='装备 · 原版角色／类别兼容掩码';equipment.append(equipTitle);
    for(const a of post.equipmentOverview){
      const row=document.createElement('p');row.className='small';
      row.textContent=`${a.actor===4?'樂樂':'大米'} · ${a.ids.map(id=>id===6?'無':this.items?.definition(id).name??id).join(' / ')} · 攻/防/速 ${a.stats.join(' / ')}`;
      equipment.append(row);
      a.candidates.forEach((cs,slot)=>cs.forEach(c=>add(`post49-equip-${a.actor}-${slot}-${c.id}`,`${a.actor===4?'樂樂':'大米'} ${slot+1}：${c.name}`,()=>post.equip(a.actor,slot,c.id),false,equipment)));
    }
    host.append(equipment);
    el('vm-trace').textContent=q.trace.map(t=>`${chapterFilename(t.chapter)} +0x${t.offset.toString(16)} [${t.opcode.toString(16)}] ${t.detail}`).join('\n');this.refresh();
  }
  private presentCampaign(){
    const run=this.campaign;if(!run)return;
    if(run.postBattleTwo){this.presentPostBattleTwo(run);return;}
    el('campaign-talk-strip').hidden=true;
    this.onWorld?.(run.sceneSnapshot,false);
    el('vm-trace').textContent=run.conversationTrace.map(t=>`${chapterFilename(t.chapter)} +0x${t.offset.toString(16)}  [${t.opcode.toString(16)}]  ${t.detail}`).join('\n');
    const host=el('vm-event');host.replaceChildren();
    const status=run.status,state=run.state;
    const label=document.createElement('p');label.className='small';
    label.textContent='V3 连续游戏 · 原版四向探索、路径标记回溯及室内队伍隐藏。室外每步执行受控MAPW381；室内保留队伍但不绘制大米。';
    const p=document.createElement('p');p.id='campaign-status';p.className='dialogue';
    p.textContent=`场景${status.sceneId} · 主角 (${status.player.x},${status.player.y}) · 大米位置 ${status.followerOffset} · 战后已走 ${status.walked} 格 · 换图 ${status.transfers} 次 · ${status.hiddenFollower?'大米室内隐藏 · ':''}更新 ${status.updates} · 余额 ${state.money} · 旗标525=${state.flags.includes(525)} · 504=${state.flags.includes(504)}`;
    const note=document.createElement('p');note.id='campaign-note';note.className='small';
    const search=run.lastSearch;
    note.textContent=(run.conversationNote|| (status.baseReturned?(run.canExploreBase?(status.sceneId===202?'街道：原197已完成；向西走到247触发线前，可开始原第二战剧情（预览）。':'原197已完成；沿可通行区域步行至原版出口。'):'原197返基地任务已完成；基地自由探索待迁移。'):status.lastScripts.length?'本次原区域脚本：'+status.lastScripts.join(' / ')+' · 正常@@。':status.sceneId===205?
      '安婆婆的家：原地图旗标隐藏随行队员，队伍属性仍保存；向南走出原门口。':status.sceneId===262?
      '圓圈路西侧：围栏限制实际可走区域，西侧原出口返回街道。': status.sceneId===201?'約翰的路：可沿东侧道路走到原197剧情触发线前(60,26)，向西回街道。':status.baseApproach?
      '街道：可沿东侧到(218,26)，经原出口进入約翰的路。':'街道：可进入圓圈路或安婆婆的家；东侧通往約翰的路。'))
      +(search.markedSearches?` · 回溯搜索${search.markedSearches}次 / 回退${search.backtracks} / 缩短${search.shortcuts} / 无路径${search.failedPaths}`:'');
    const actions=document.createElement('div');actions.className='branch-actions';
    const add=(name:string,fn:()=>void,disabled=false)=>{
      const b=document.createElement('button');b.type='button';b.textContent=name;b.disabled=disabled;
      b.addEventListener('click',()=>{if(this.campaign===run)fn();});actions.append(b);
    };
    add('向上走一格',()=>this.moveCampaign(0),status.baseReturned&&!run.canExploreBase);
    add('向下走一格',()=>this.moveCampaign(2),status.baseReturned&&!run.canExploreBase);
    add(run.canCrossWest?'经原西出口返回街道（13格）':'向左走一格',()=>this.moveCampaign(4),status.baseReturned&&!run.canExploreBase);
    add(run.canCrossEast?'经原东出口进入約翰的路（15格）':'向右走一格',()=>this.moveCampaign(6),status.baseReturned&&!run.canExploreBase);
    if(run.canExploreBase){
      try{
        const route=run.baseExitRoute;
        if(route?.length){
          add('沿验证路线走一格',()=>this.moveCampaign(route[0].direction));
          add(status.sceneId===202?'逐格走到247前（'+route.length+'步）':'逐格走到下一出口（'+route.length+'步）',()=>{
            let steps=0;
            try{
              for(const n of route){
                if(run.status.sceneId!==status.sceneId)throw new Error('路线场景已改变');
                const p=run.status.player;
                if(Math.abs(p.x-n.x)+Math.abs(p.y-n.y)!==1)throw new Error('路线锚点已改变');
                if(n.direction===4&&run.canCrossWest)run.crossWestBoundary();else run.moveDirection(n.direction);
                steps++;
              }
              this.presentCampaign();
              el('campaign-note').textContent='已完成 '+steps+' 次逐格事务；实际区域事件及地图切换已验证。';
            }catch(e){this.presentCampaign();el('campaign-note').textContent=String(e)+'；已完成 '+steps+' 次逐格事务，保留最近安全状态。';}
          });
        }
      }catch{/* manual movement remains available; no unverified route suggested */}
    }
    if(run.canPreviewPlot247)add('开始原247剧情／第二战（预览）',()=>this.previewPlot247());
    if(run.canPreviewBaseMovie)add(this.movieLab?.available?'开始原197返基地剧情':'需要原版 MVE/V0003.LSK 才能开始197',()=>this.previewBaseMovie(),!this.movieLab?.available);
    if(run.currentDiscovery)add('调查脚下（F）',()=>this.searchCampaign());
    const near=run.nearbyNpcs;
    for(const n of near)add(`交谈：${n.name}（${n.reference}）`,()=>this.talkCampaign(n.slot),!n.supported);
    add('导出 V3 游戏存档',()=>el('export-checkpoint').click());
    add('载入 V3 游戏存档',()=>el<HTMLInputElement>('import-checkpoint').click());
    add('退出连续游戏（保留已导出的文件）',()=>this.cancel('已退出 V3 连续游戏；已导出的 JSON 存档仍可恢复。'));
    const nearby=document.createElement('p');nearby.className='small';nearby.id='campaign-nearby';
    nearby.textContent=(run.currentDiscovery?'此处可调查。 ':'')+(near.length?'附近NPC：'+near.map(n=>`${n.name} · ${n.distance}格 · ${n.supported?'可交谈':'未迁移'}`).join(' / '):'附近没有可交谈的NPC。');
    host.append(label,p,note,nearby,actions);
    if(run.equipmentAvailable){
      const panel=document.createElement('div');panel.id='campaign-equipment';panel.className='equipment-card';
      const title=document.createElement('h3');title.textContent='隊伍裝備 · 大米';panel.append(title);
      const profile=run.sceneSnapshot.recruitedFollower!.profile;
      const summary=document.createElement('p');summary.id='equipment-current';summary.className='small';
      const equipped=profile.equipment[0]===152;
      summary.textContent=`武器：${equipped?'鐵刷子':'無'} · 攻击/防御/速度 ${profile.calculated.join(' / ')} · 背包鐵刷子 ×${state.inventory.find(x=>x.id===152)?.count??0}`;
      panel.append(summary);
      const b=document.createElement('button');b.type='button';
      if(!run.equipmentTutorialDone){
        b.id='equipment-tutorial';b.textContent='查看原版装备教学';
        b.addEventListener('click',()=>{if(this.campaign===run)this.openEquipmentTutorial();});
      }else{
        const id=equipped?6:152,preview=run.previewEquipment(0,id);
        const delta=document.createElement('p');delta.id='equipment-preview';delta.className='small';
        delta.textContent=`预览 攻击/防御/速度：${preview.before.stats.join(' / ')} → ${preview.after.stats.join(' / ')}（尚未修改）`;
        panel.append(delta);
        b.id='equipment-confirm';b.textContent=equipped?'确认卸下鐵刷子':'确认装备鐵刷子';
        b.addEventListener('click',()=>{if(this.campaign===run)this.changeEquipment(id);});
      }
      panel.append(b);host.append(panel);
    }
    this.presentPda(run,host);
    this.refresh();
  }
  private presentPda(run:ContinuousCampaign,host:HTMLElement){
    const pda=run.pdaOverview;if(!pda)return;
    const panel=document.createElement('section');panel.id='campaign-pda';panel.className='equipment-card';
    const title=document.createElement('h3');title.textContent='PDA · 開發 / 組合';panel.append(title);
    const text=(t:string,id?:string)=>{const p=document.createElement('p');p.className='small';p.textContent=t;if(id)p.id=id;panel.append(p);};
    const button=(label:string,id:string,fn:()=>void,disabled=false)=>{
      const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;b.disabled=disabled;
      b.addEventListener('click',()=>{if(this.campaign!==run||this.campaignInDialogue)return;
        try{fn();if(run.conversationActive)this.presentCampaignTalk();else this.presentCampaign();}
        catch(e){this.presentCampaign();el('campaign-note').textContent=String(e)+'；PDA操作未提交。';}
      });panel.append(b);
    };
    text(`創意點 ${pda.creativePoints} · 余额 ${run.state.money} · 已完成开发阶段 ${pda.state.groups.reduce((n,g)=>n+g.stage,0)}`,'pda-balance');
    if(!pda.tutorial)button('阅读原版開發教學','pda-tutorial',()=>{run.beginPdaTutorial(53);});
    else{
      text('分配一点即确认。按原版门槛逐级研究；产品需另付原版费用。');
      const grid=document.createElement('div');grid.className='pda-groups';panel.append(grid);
      for(const [i,g] of pda.state.groups.entries()){
        const row=document.createElement('div'),name=pda.allProducts.find(r=>r.group===i)?.name??'—';
        const info=document.createElement('span');info.textContent=`項目 ${i+1} · ${name} · Lv${g.stage} · ${g.progress}/${pda.thresholds[i][g.stage]??'MAX'}`;
        const b=document.createElement('button');b.id='pda-allocate-'+i;b.type='button';b.textContent='+1';b.disabled=!pda.creativePoints||g.stage===6;
        b.addEventListener('click',()=>{if(this.campaign!==run||this.campaignInDialogue)return;try{run.allocatePda(i);this.presentCampaign();}catch(e){el('campaign-note').textContent=String(e);}});
        row.append(info,b);grid.append(row);
      }
      if(pda.products.length&&!pda.manufacturingTutorial)button('阅读原版製造教學','pda-manufacture-tutorial',()=>{run.beginPdaTutorial(54);});
      if(pda.manufacturingTutorial){
        for(const r of pda.products){
          const done=pda.state.produced.includes(r.row),supported=[0,1,2].includes(r.row),price=done&&(r.priceRaw&0x8000)?0:r.price;
          const count=run.state.inventory.find(x=>x.id===r.id)?.count??0;
          button(`${r.name} · ${price} 元${done?'（再次制造）':!supported?'（后续材料取得待迁移）':''}`,'pda-product-'+r.row,()=>run.manufacturePda(r.row),!supported||run.state.money<price||count>=99);
          if(r.row===2&&done){
            const quantity=Math.min(10,99-count);
            button(`免費補充繃帶 ×${quantity||0}`,'pda-bandage-batch',()=>run.manufacturePda(2,quantity),!quantity);
          }
        }
      }
      text(`樂樂装备 · ${pda.heroEquipment.map(id=>id===6?'無':this.items?.definition(id).name??id).join(' / ')} · 攻/防/速 ${pda.heroStats.stats.join(' / ')}`,'pda-hero-stats');
      for(const [slot,id] of [[0,151],[1,218]]){
        const equipped=pda.heroEquipment[slot]===id,name=this.items?.definition(id).name??String(id);
        button(equipped?'卸下'+name:'装备'+name,'pda-equip-'+slot,()=>run.equipHero(slot,equipped?6:id),!run.equipmentTutorialDone||(!equipped&&!run.state.inventory.some(x=>x.id===id&&x.count>0)));
      }
    }
    const recipes=document.createElement('details'),heading=document.createElement('summary');
    heading.textContent=`原版組合表 · ${pda.recipes.length}组（只读查询）`;recipes.append(heading);
    const select=document.createElement('select'),results=document.createElement('div');select.id='pda-material';
    const materials=new Map<number,string>();
    for(const r of pda.recipes){materials.set(r.first,r.firstName);materials.set(r.second,r.secondName);}
    for(const [id,name] of [...materials].sort((a,b)=>a[0]-b[0])){const o=document.createElement('option');o.value=String(id);o.textContent=name;select.append(o);}
    const render=()=>{results.replaceChildren();for(const r of pda.recipes.filter(r=>[r.first,r.second].includes(Number(select.value)))){
      const p=document.createElement('p');p.className='small';p.textContent=`${r.firstName} + ${r.secondName} → ${r.resultName} · 主角 Lv${r.requiredLevel}${r.selectable?'':' · 不可选择'}`;results.append(p);
    }};
    select.addEventListener('change',render);recipes.append(select,results);render();panel.append(recipes);
    text('当前三种首级产品支持原版重复制造：首次研发后不再消耗材料，绷带再次制造免费。其他材料取得与组合提交待迁移。');
    host.append(panel);
  }
  private presentContinuousEnd(){
    const run=this.continuousEnd;if(!run)return;
    this.onWorld?.(run.snapshot,false);
    const host=el('vm-event');host.replaceChildren();
    const label=document.createElement('p');label.className='small';
    label.textContent='@@ · 原版连续剧情 → 招募 → 战斗1胜利 → 战后恢复子集完成。可以提交为独立 V3 连续游戏，或撤销。';
    const p=document.createElement('p');p.id='continuous-victory-status';p.className='dialogue';
    p.textContent=`胜利！场景202 · 余额 ${run.state.money} · 创意点 ${run.state.battle?.creativePoints} · 原旗标525=${run.state.flags.includes(525)} · 记录 ${run.state.recordIds.join(',')} · 当前队伍保留`;
    const detail=document.createElement('p');detail.className='small';
    detail.textContent=run.state.battle!.slots.filter(s=>s.active).map(s=>`ID ${s.entityId}: Lv${s.level} EXP${s.experience} HP${s.hp}/${s.maxHp} MP${s.mp}/${s.maxMp}`).join(' / ');
    const end=document.createElement('button');end.type='button';end.textContent='结束完整任务实验并撤销';
    end.addEventListener('click',()=>this.cancel('完整任务链已验证至战斗1胜利，整轮撤销，正式状态未改变。'));
    const commit=document.createElement('button');commit.type='button';commit.textContent='提交胜利进度并继续游戏（V3）';
    commit.disabled=!this.createCampaign;
    commit.addEventListener('click',()=>{
      if(this.continuousEnd!==run||!this.createCampaign)return;
      try{
        const campaign=this.createCampaign(run.snapshot,run.state);
        this.continuousEnd=undefined;this.campaign=campaign;
        this.presentCampaign();
      }catch(e){
        this.campaign=undefined;this.continuousEnd=run;
        detail.textContent='V3 提交验证未通过：'+String(e)+'。仍保留原草稿。';
      }
    });
    host.append(label,p,detail,commit,end);this.refresh();
  }
  private presentFollower(){
    const run=this.follower;if(!run)return;
    this.onWorld?.(run.sceneSnapshot,false);
    const status=run.status,state=run.state,host=el('vm-event');
    host.replaceChildren();
    const label=document.createElement('p');label.className='small';
    label.textContent=run.sceneSnapshot.preludePhase==='return-recruitment'?'@@ · 连续原版大米入队正常结束！继承原初识、搬运、鬼屋及街道真实旗标，原43产生队伍槽；继续实际MAPW381。固定镜头、受限路径，整轮不写正式存档。':'入队结果续演 · 直接继承原脚本产生的旗标315及队伍槽。固定镜头、受限直线路径、手动更新；正式状态和存档不改变。';
    const p=document.createElement('p');p.className='dialogue';p.id='behavior-status';
    p.textContent=`MAPW 381 · tick ${status.tick} · PC 0x${status.pc.toString(16)} · delay ${status.delayWord} · action ${status.animation} · cycles ${status.cycles} · ${status.last} · 旗标315=${state.flags.includes(315)} · 记录 ${state.recordIds.join(',')}`;
    const actions=document.createElement('div');actions.className='branch-actions';
    const button=(text:string,fn:()=>void)=>{
      const b=document.createElement('button');b.type='button';b.textContent=text;
      b.addEventListener('click',()=>{
        if(this.follower!==run)return;
        try{fn();this.presentFollower();}
        catch(e){this.cancel('原版行为受限停止：'+String(e)+'。本轮全部撤销。');}
      });actions.append(b);
    };
    button('下一更新',()=>run.advance());
    button('推进20次',()=>{for(let i=0;i<20;i++)run.advance();});
    button('推进至本轮循环结束',()=>{const target=run.status.cycles+1;for(let i=0;i<1024&&run.status.cycles<target;i++)run.advance();if(run.status.cycles<target)throw new Error('Behavior loop budget exceeded');});
    if(run.sceneSnapshot.preludePhase==='return-recruitment'&&status.cycles===1&&status.pc===0&&
      status.lead.x===102&&status.lead.y===20&&this.battleJourneyFactory&&this.battleContextFactory){
      const b=document.createElement('button');b.type='button';b.textContent='携大米前往首场战斗（实际区域17）';
      b.addEventListener('click',()=>{
        if(this.follower!==run||!this.battleJourneyFactory)return;
        try{
          const journey=this.battleJourneyFactory(run,this.chapters);
          this.battleJourneyFactory=undefined;this.follower=undefined;this.battleJourney=journey;this.presentBattleJourney();
        }catch(e){this.cancel('队伍探索停止：'+String(e)+'。整轮撤销。');}
      });actions.append(b);
    }
    button('主角右移一格',()=>run.moveLead(1));
    button('主角左移一格',()=>run.moveLead(-1));
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='结束续演并撤销';cancel.addEventListener('click',()=>this.cancel('入队及原版随行行为续演结束，全部撤销。'));actions.append(cancel);
    host.append(label,p,actions);this.refresh();
  }
  private present(event:VMEvent){
    el('vm-trace').textContent=(this.vm?.trace??[]).map(t=>`${chapterFilename(t.chapter)} +0x${t.offset.toString(16)}  [${t.opcode.toString(16).padStart(2,'0')}]  ${t.detail}`).join('\n');
    const snapshot=this.vm?.sceneSnapshot;
    const preview=!!this.vm?.previewOnly,rehearsal=!!this.vm?.verifiedVictoryRehearsal;
    try{
      if(event.kind==='end'&&snapshot?.preludePhase==='introduction'&&this.journeyFactory){
        const factory=this.journeyFactory;this.journeyFactory=undefined;
        this.journey=factory(snapshot,event.state);this.vm=undefined;
        this.onBattle?.(undefined);this.presentJourney();return;
      }
      if(event.kind==='end'&&snapshot?.preludePhase==='errand'&&this.labFactory){
        const factory=this.labFactory;this.labFactory=undefined;
        this.labJourney=factory(snapshot,event.state);this.vm=undefined;
        this.onBattle?.(undefined);this.presentLabJourney();return;
      }
      if(event.kind==='end'&&snapshot?.preludePhase==='corridor'&&this.houseFactory){
        const factory=this.houseFactory;this.houseFactory=undefined;
        this.houseJourney=factory(snapshot,event.state,this.chapters);this.vm=undefined;
        this.onBattle?.(undefined);this.presentHouseJourney();return;
      }
      if(event.kind==='end'&&snapshot?.preludePhase==='return-recruitment'&&snapshot.recruitedFollower&&this.followerFactory){
        const factory=this.followerFactory;
        const run=factory(snapshot,event.state);
        this.followerFactory=undefined;this.returnFactory=undefined;this.returnFollowerFactory=undefined;
        this.vm=undefined;this.follower=run;this.onBattle?.(undefined);this.presentFollower();return;
      }
      if(event.kind==='end'&&snapshot?.preludePhase==='continuous-battle'&&preview&&event.state.battle?.completed.includes('202/1')){
        this.continuousEnd={snapshot,state:cloneScriptState(event.state)};this.vm=undefined;
        this.continuousParty=undefined;this.onBattle?.(undefined);this.presentContinuousEnd();return;
      }
      if(event.kind==='end')this.onWorld?.(preview?undefined:snapshot,!preview);
      else if(event.kind==='stopped')this.onWorld?.(undefined,false);
      else if(snapshot)this.onWorld?.(snapshot,false);
    }catch(e){
      this.onWorld?.(undefined,false);
      event={kind:'stopped',reason:String(e)};
    }
    const host=el('vm-event');host.replaceChildren();
    const actions=document.createElement('div');actions.className='branch-actions';
    const addButton=(text:string,callback:()=>void)=>{
      const button=document.createElement('button');button.type='button';button.textContent=text;button.addEventListener('click',callback);actions.append(button);
    };
    const paragraph=document.createElement('p');paragraph.className='dialogue';
    if(this.vm?.verifiedVictoryCommit){
      const label=document.createElement('p');label.className='small';label.textContent='Web 胜利提交实验 · 仅支持原存档入口498或旧入口78的战斗1恢复子集，完整 @@ 后提交。';host.append(label);
    }
    if(preview){
      const label=document.createElement('p');label.className='small';label.textContent=snapshot?.preludePhase==='introduction'?'初识大米 · 重建原图区域15位置与记录61，不预设309/310/311/315；本轮仅隔离预览。':snapshot?.preludePhase==='errand'?'区域16真实进入 · 继承初识结果；原版搬运、实验室交接、PDA剧情及跨地图接续。':snapshot?.preludePhase==='continuous-battle'?'实际入队后触发原区域17 · 本轮队伍/ORC主角数值，空装备、RNG0与受控时钟；全部隔离。':snapshot?.preludePhase==='return-recruitment'?'连续入队 · 已实际进入原区域15，继承真实309/310，等待原311/315及43。整轮仍隔离。':snapshot?.preludePhase==='corridor'?'原版走廊107 · 从实验室真实出口进入 · 隔离预览。':snapshot?.dialogueMode?'入队重演 · 原图区域15的重建前置条件（309/310，非实际早期存档）；315必须由原脚本设置，全部撤销。':snapshot?.cinematicCamera?'战前演出实验 · 旗标315仅在本轮临时设置，全部状态撤销。':'战后剧情预览 · 本轮所有状态将撤销，不写入正式剧情或存档。';host.append(label);
    }
    if(event.kind==='dialogue'){
      paragraph.textContent=event.text;
      addButton('继续对白 →',()=>{if(this.vm)this.present(this.vm.advance());});
    }else if(event.kind==='wait'){
      if(event.frame){
        paragraph.textContent=`原版剧情帧 ${snapshot?.presentationFrames??0} · ${event.frame==='update'?'已知角色与镜头更新':'仅刷新画面'}`;
        addButton('下一剧情帧 →',()=>{if(this.vm)this.present(this.vm.advance());});
        // Optional preview pacing, not the original DOS interrupt rate.
        if(el<HTMLInputElement>('cinematic-auto').checked){
          const vm=this.vm;
          window.setTimeout(()=>{if(vm&&this.vm===vm&&vm.event===event&&el<HTMLInputElement>('cinematic-auto').checked)this.present(vm.advance());},100);
        }
      }else{
      paragraph.textContent=`原版等待指令：${event.ticks} 个计时 tick。实验模式手动继续，不模拟原版中断及取消条件。`;
      addButton('继续等待 →',()=>{if(this.vm)this.present(this.vm.advance());});
      }
    }else if(event.kind==='battle'){
      paragraph.textContent=`原版战斗请求 #${event.encounterId}。部分战斗可运行；完成后可预览原版结果分支。当前脚本暂停，未提交暂存状态。`;
      this.onBattle?.(event,snapshot,this.continuousParty);
      addButton('查看原版战斗定义 →',()=>el('battle-panel').scrollIntoView({block:'start'}));
      addButton('取消本轮（不判定胜负）',()=>this.cancel('战斗请求已取消，暂存状态未提交。'));
    }else if(event.kind==='choice'){
      paragraph.textContent='请选择：';
      event.options.forEach((option,i)=>addButton(`${i+1}. ${option.label}`,()=>{if(this.vm)this.present(this.vm.choose(i));}));
    }else if(event.kind==='end'){
      const followFactory=this.followerFactory;this.followerFactory=undefined;
      if(snapshot?.recruitedFollower&&followFactory){
        addButton('继承入队结果 → 原版随行行为381',()=>{
          if(this.busy)return;
          try{this.follower=followFactory(snapshot,event.state);this.presentFollower();}
          catch(e){this.follower=undefined;this.onWorld?.(undefined,false);el('vm-event').textContent=String(e);this.refresh();}
        });
      }
      if(!preview)this.state=event.state;
      this.vm=undefined;this.onBattle?.(undefined);if(!preview)this.onCommitted?.(this.committedState);
      paragraph.textContent=preview?(snapshot?.preludePhase==='corridor'?'@@ · 走廊107正常结束，原脚本已设置141；初识、搬运、实验室与走廊连续预览完成，全部撤销，正式进度未改变。':snapshot?.preludePhase==='errand'?'@@ · 实验室剧情正常结束，原脚本设置50/154/309/310；全部撤销。':snapshot?.recruitedFollower?`@@ · 原版入队重演结束：大米 ID ${snapshot.recruitedFollower.entityId} → 随行槽 ${snapshot.recruitedFollower.slot}；Lv${snapshot.recruitedFollower.profile.level}，HP${snapshot.recruitedFollower.profile.hp}，MP${snapshot.recruitedFollower.profile.mp}，技能槽 ${snapshot.recruitedFollower.skillSlots.length}；原脚本设置315，记录71→62。全部撤销，正式进度未改变。`:rehearsal&&event.state.battle?.completed.length?`@@ · 完整胜利重演结束。草稿余额 ${event.state.money}，创意点 ${event.state.battle.creativePoints}，RNG ${event.state.battle.rngCursor}，旗标525已在草稿设置；全部撤销，正式状态未改变。`:'@@ · 战后剧情预览到达结束；本轮全部状态已撤销。'):event.state.battle?.completed.length?'@@ · Web 状态已提交（可导出存档）。':'@@ · 脚本正常结束，实验状态已提交。';
    }else{
      this.vm=undefined;this.followerFactory=undefined;this.journeyFactory=undefined;this.journey=undefined;this.labFactory=undefined;this.labJourney=undefined;this.houseFactory=undefined;this.houseJourney=undefined;this.returnJourney=undefined;this.returnFactory=undefined;this.returnFollowerFactory=undefined;this.battleJourney=undefined;this.battleJourneyFactory=undefined;this.battleContextFactory=undefined;this.continuousParty=undefined;this.continuousEnd=undefined;this.onBattle?.(undefined);paragraph.textContent=`安全停止 · ${event.kind==="stopped"?event.reason:"原影片需要通用引擎播放服务"}。本轮暂存变更未提交。`;
    }
    host.append(paragraph,actions);this.refresh();
  }
}
