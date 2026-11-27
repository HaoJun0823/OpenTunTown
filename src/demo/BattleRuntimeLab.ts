import {stepBattleTwoTactics} from '../compat/campaign/battle/BattleTwoTactics.js';
import {projectProgressSave,type WebBattleProgress} from '../core/battle/WebBattleProgress.js';
import type {BattleSettlement} from '../core/battle/BattleSettlement.js';
import type {ItemCatalog} from '../core/item/ItemCatalog.js';
import {BattleRuntime,alive,outcomeRoute,READY_GAUGE,type BattlePartyInput} from '../core/battle/BattleRuntime.js';
import type {BattleCatalog,EncounterDefinition} from '../core/battle/BattleCatalog.js';
import type {DosSave} from '../core/save/DosSave.js';
import type {SceneEntry} from '../core/scene/SceneCatalog.js';
import type {VMEvent} from '../core/script/ScriptVM.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const hex=(n:number)=>'0x'+n.toString(16);
type Request=Extract<VMEvent,{kind:'battle'}>;

export class BattleRuntimeLab{
  private catalog?:BattleCatalog;
  private items?:ItemCatalog;
  private originalAI=true;
  private encounter?:EncounterDefinition;
  private save?:DosSave;
  private progressSource='';
  private stream?:Uint8Array;
  private scene?:SceneEntry;
  private request?:Request;
  private requestParty?:BattlePartyInput;
  private runtime?:BattleRuntime;
  private lines:string[]=[];
  constructor(private readonly onPreview?:(request:Request,result:BattleSettlement)=>void,private readonly getProgress?:()=>WebBattleProgress|undefined){
    el('rt-start').addEventListener('click',()=>this.start());
    el('rt-tick').addEventListener('click',()=>this.perform(r=>`推进 ${r.advance(1)} tick`));
    el('rt-next').addEventListener('click',()=>this.perform(r=>`推进 ${r.advance(10000)} ticks，停在下一次就绪`));
    el('rt-party').addEventListener('click',()=>this.perform(r=>{
      const a=r.attackParty(el<HTMLSelectElement>('rt-target').value);return this.describe(a);
    }));
    el('rt-bandage').addEventListener('click',()=>this.perform(r=>this.describe(r.usePartyItem(this.items!,331,el<HTMLSelectElement>('rt-ally').value))));
    el('rt-enemy').addEventListener('click',()=>this.perform(r=>{
      if(!this.originalAI)return this.describe(r.attackEnemy());
      const turn=r.actEnemy(this.items!);
      if(turn.kind==='action')return this.describe(turn.action);
      this.lines.push(...turn.blocked.decision.trace,...turn.blocked.decision.draws.map(d=>`AI RNG ${hex(d.cursor)} mod ${d.divisor} = ${d.remainder}`));
      return '安全停止：'+turn.blocked.reason+'。该次选择未提交随机游标或库存。';
    }));
    el('rt-tactics-48').addEventListener('click',()=>this.perform(r=>{
      let n=0;
      while(n<10&&!r.snapshot.outcome&&!r.snapshot.blocked){
        const a=stepBattleTwoTactics(r,this.items!);this.describe(a);n++;
      }
      return `辅助战术执行 ${n} 次实际行动；优先治疗HP≤12的伤员，否则依次攻击敌人。未修改角色属性或随机游标。`;
    }));
    el('rt-complete').addEventListener('click',()=>this.perform(r=>`完成本次行动，提交生命值；状态码 ${r.complete()}`));
    el('rt-story-preview').addEventListener('click',()=>{
      try{
        if(!this.runtime||!this.request||!this.originalAI||!this.onPreview)throw new Error('需要当前剧情战斗的原版AI实验结果');
        const result=this.runtime.settlement();
        if(result.sceneId!==this.request.sceneId||result.encounterId!==this.request.encounterId||this.request.special)
          throw new Error('战斗结果不匹配或 TS 特殊分支未迁移');
        this.onPreview(this.request,result);
      }catch(e){this.render(String(e));}
    });
    this.render();
  }
  setItems(items?:ItemCatalog){this.items=items;this.clear();}
  setRandom(stream?:Uint8Array){this.stream=stream;this.clear();}
  setSave(save?:DosSave,source=''){this.save=save;this.progressSource=source;this.resetCursor();this.clear();}
  private resetCursor(){el<HTMLInputElement>('rt-cursor').value=String(this.requestParty?.rngCursor??this.getProgress?.()?.rngCursor??this.save?.rngCursor??0);}
  refreshProgress(){this.resetCursor();this.clear();}
  setEncounter(catalog?:BattleCatalog,encounter?:EncounterDefinition){this.catalog=catalog;this.encounter=encounter;this.clear();}
  setScene(scene?:SceneEntry){
    if(this.scene!==scene){this.scene=scene;this.clear();}
  }
  setRequest(request?:Request,party?:BattlePartyInput){
    if(party&&(!request||request.sceneId!==202||![1,2].includes(request.encounterId)||request.special))
      throw new Error('Continuous party seed requires original scene202 battle1 or battle2 request');
    this.request=request;this.requestParty=party?structuredClone(party):undefined;
    if(party)el<HTMLInputElement>('rt-ai').checked=true;
    if(request)this.resetCursor();this.clear();
  }
  private clear(){this.runtime=undefined;this.lines=[];this.render();}
  private start(){
    try{
      if(!this.catalog||!this.encounter||!this.scene||(!this.save&&!this.requestParty)||!this.stream)
        throw new Error('需要原版程序、配对存档、当前场景与战斗定义');
      this.originalAI=!!this.requestParty||el<HTMLInputElement>('rt-ai').checked;
      if(this.originalAI&&!this.items)throw new Error('原版AI需要 MAPZ 道具定义');
      const progress=this.getProgress?.();
      if(['continuous-recruitment-v29','continuous-campaign-v30','continuous-campaign-v49'].includes(progress?.source??'')&&!this.requestParty)throw new Error('Missing current continuous party seed; no saved roster fallback');
      const seed=this.requestParty??(progress?projectProgressSave(this.save!,this.progressSource,progress,this.items!):this.save!);
      if(this.requestParty&&(this.scene.id!==this.request?.sceneId||this.encounter.id!==this.request.encounterId))
        throw new Error('Continuous party seed does not match current battle');
      const runtime=new BattleRuntime(this.catalog,this.encounter,this.scene,seed,this.stream,this.requestParty?.rngCursor??Number(el<HTMLInputElement>('rt-cursor').value));
      this.runtime=runtime;
      this.lines=runtime.initialization.map(i=>`${i.key} (初始化前槽序) ID ${i.entityId}: ${i.gauge}${i.draw?` · ${hex(i.draw.cursor)} % ${i.draw.divisor} = ${i.draw.remainder}`:' · 不消耗随机数'}`);
      this.render((this.requestParty?(this.request?.encounterId===2?'继承 V3 首战后队伍、装备、HP/MP/EXP 与随机游标：':'使用本轮实际招募队伍 + ORC 主角初始数值（RNG0）：'):progress?'使用 Web 队伍状态初始化：':'使用原版 SM 队伍初始化：')+(this.originalAI?'原版敌方行动选择子集':'强制普通攻击对照')+'。');
    }catch(e){this.runtime=undefined;this.lines=[];this.render(String(e));}
  }
  private describe(action:ReturnType<BattleRuntime['attackParty']>){
    const r=action.result;
    if(action.decision)this.lines.push(...action.decision.trace,...action.decision.draws.map(d=>`AI RNG ${hex(d.cursor)} mod ${d.divisor} = ${d.remainder}`));
    if(action.partyItemUse)this.lines.push(`队伍道具 ${action.partyItemUse.name}: ${action.partyItemUse.before} -> ${action.partyItemUse.after}`);
    if(action.stockUse)this.lines.push(`库存 #${action.stockUse.itemId} ${action.stockUse.name}: ${action.stockUse.before} -> ${action.stockUse.after} · ORC #${action.stockUse.actionId}`);
    this.lines.push(`行动 ${action.source} → ${action.target}: ${r.kind} ${r.amount}`);
    if(action.targetDraw)this.lines.push(`356DA 敌方目标抽取 ${action.targetDraw.remainder}/5 @${hex(action.targetDraw.cursor)}`);
    this.lines.push(...r.trace,...r.random.map(d=>`21867 ${hex(d.cursor)}: ${d.remainder} (mod ${d.divisor})`));
    return `${action.source} → ${action.target} · ${(action.partyItemUse??action.stockUse)?`${(action.partyItemUse??action.stockUse)!.name} (${(action.partyItemUse??action.stockUse)!.before}→${(action.partyItemUse??action.stockUse)!.after}) · `:'普通攻击 · '}${r.kind} ${r.amount}；待完成行动`;
  }
  private perform(fn:(r:BattleRuntime)=>string){
    if(!this.runtime)return;
    try{
      const message=fn(this.runtime);this.lines.push(message);this.lines=this.lines.slice(-180);this.render(message);
    }catch(e){this.render(String(e));}
  }
  private render(message=''){
    const snap=this.runtime?.snapshot;
    const canStart=!!(this.stream&&(this.save||this.requestParty)&&this.catalog&&this.encounter&&this.scene);
    el<HTMLButtonElement>('rt-start').disabled=!canStart;
    el<HTMLInputElement>('rt-ai').disabled=!!this.requestParty;
    el<HTMLInputElement>('rt-cursor').disabled=!!this.requestParty;
    el('rt-enemy').textContent=this.originalAI?'执行敌方 AI 行动':'敌方普通攻击（对照）';
    const canTick=!!snap&&!snap.pending&&!snap.outcome&&!snap.blocked&&!snap.ready.party&&!snap.ready.enemy;
    for(const id of ['rt-tick','rt-next'])el<HTMLButtonElement>(id).disabled=!canTick;
    el<HTMLButtonElement>('rt-party').disabled=!snap?.ready.party;
    el<HTMLButtonElement>('rt-enemy').disabled=!snap?.ready.enemy||!!snap?.ready.party;
    el<HTMLButtonElement>('rt-complete').disabled=!snap?.pending;
    el<HTMLButtonElement>('rt-tactics-48').disabled=!this.requestParty||this.request?.sceneId!==202||this.request?.encounterId!==2||
      !this.originalAI||!snap||!!snap.pending||!!snap.outcome||!!snap.blocked;

    el('rt-status').textContent=message||(canStart?'可以初始化当前选定战斗。含特殊状态位的战斗会拒绝进入本实验。':'等待原版资源与配对存档。');
    el('rt-summary').textContent=snap?`场景 ${snap.sceneId} · 战斗 ${snap.encounterId} · tick ${snap.ticks} · 行动 ${snap.actions} · RNG ${hex(snap.rngCursor)} · 连击计数 ${snap.counters.criticalCounter}`:'尚未初始化';
    const ally=el<HTMLSelectElement>('rt-ally'),prevAlly=ally.value;ally.replaceChildren();
    for(const a of snap?.party.filter(alive)??[]){const o=document.createElement('option');o.value=a.key;o.textContent=`${a.key} · ID ${a.entityId} · HP ${a.hp}/${a.maxHp}`;ally.append(o);}
    if([...ally.options].some(o=>o.value===prevAlly))ally.value=prevAlly;
    const bandages=snap?.inventory?.find(x=>x.id===331)?.count??0;
    el<HTMLButtonElement>('rt-bandage').disabled=!snap?.ready.party||!bandages||!ally.options.length;
    el('rt-bandage').textContent=`使用繃帶 ×${bandages}（预览）`;
    const host=el('rt-roster');host.replaceChildren();
    const target=el<HTMLSelectElement>('rt-target'),previous=target.value;target.replaceChildren();
    if(snap){
      for(const [name,actors] of [[this.requestParty?'实际连续队伍（Web 数值投影）':'队伍槽（SM / Web 投影）',snap.party],['敌方（当前场景）',snap.enemies]] as const){
        const col=document.createElement('section'),h=document.createElement('h3');h.textContent=name;col.append(h);
        for(const a of actors){
          const row=document.createElement('div');row.className='rt-actor';
          const title=document.createElement('strong');
          title.textContent=`${a.key} · ${a.name}${a.active?'':'（未参战）'}`;
          const detail=document.createElement('p');
          detail.textContent=`ID ${a.entityId}${a.sourceSlot===undefined?' · scene slot '+a.sceneEntityIndex:(this.requestParty?' · party slot ':' · SM slot ')+a.sourceSlot} · type ${a.entityType}`;
          const hp=document.createElement('p');hp.textContent=`HP ${a.hp}/${a.maxHp}${a.hp!==a.shownHp?' → '+a.shownHp:''}`;
          const hpBar=document.createElement('progress');hpBar.max=a.maxHp;hpBar.value=a.shownHp;hpBar.setAttribute('aria-label',a.key+' HP');hpBar.className='rt-hp';
          const gauge=document.createElement('p');gauge.textContent=`行动槽 ${a.gauge}/${a.gaugeCap}${!a.active?' · 不增长':a.flags&4?' · 击倒':a.gauge>=READY_GAUGE?' · 就绪':''}`;
          const bar=document.createElement('progress');bar.max=a.gaugeCap;bar.value=a.gauge;bar.setAttribute('aria-label',a.key+' gauge');
          if(!a.active||a.flags&4)row.classList.add('rt-inactive');
          row.append(title,detail,hp,hpBar,gauge,bar);
        if(a.stocks){
          const stock=document.createElement('p');
          stock.textContent='行动库存：'+(a.stocks.filter(s=>s.itemId||s.count).map(s=>{let name='';try{name=this.items?.definition(s.itemId).name??'';}catch{}return `#${s.itemId} ${name} × ${s.count}`;}).join(' / ')||'无');
          row.append(stock);
        }
        col.append(row);
          if(a.side==='enemy'&&alive(a)){const o=document.createElement('option');o.value=a.key;o.textContent=`${a.key} · ${a.name}`;target.append(o);}
        }
        host.append(col);
      }
      if([...target.options].some(o=>o.value===previous))target.value=previous;
      let outcome=snap.blocked?'安全停止：'+snap.blocked.reason:snap.outcome===1?'队伍全部退出/击倒 · 原版状态码 1':snap.outcome===2?'敌方全部退出/击倒 · 原版状态码 2':'战斗进行中';
      if(snap.outcome&&this.request){
        const route=outcomeRoute(snap.outcome,this.request.returnScript);
        outcome+=route.kind==='continue'?'；1F 原版分支将继续下一指令':'；1F 原版分支调用脚本 '+hex(route.scriptId);
      }
      el('rt-outcome').textContent=outcome+(snap.outcome?'。可接续当前脚本；是否提交取决于已启用的事务范围。':'。');
      el('rt-ready').textContent=snap.blocked?'AI 已选择未迁移分支；请取消或重置实验':snap.pending?`等待完成 ${snap.pending.source} → ${snap.pending.target}`:`队伍就绪 ${snap.ready.party??'—'} · 敌方就绪 ${snap.ready.enemy??'—'}`;
    }else{el('rt-outcome').textContent='—';el('rt-ready').textContent='—';}
    const receipt=el('rt-settlement');
    let result:BattleSettlement|undefined;
    if(snap?.outcome){
      try{result=this.runtime!.settlement();}
      catch(e){receipt.textContent=String(e);}
      if(result){
        const r=result.reward;
        receipt.textContent=[
          `结果 ${result.outcome} · 原版反向槽位交换 (3,4),(2,4)`,
          ...(r?[`赏金 +${r.money} · 总经验 ${r.totalExperience} · 存活 ${r.survivors} · 每人经验 ${r.experiencePerSurvivor} · 创意点 +${r.creativePoints}`]:['战败：不分配胜利奖励']),
          ...result.party.filter(p=>p.entityId).map(p=>`原槽 ${p.sourceSlot} · ID ${p.entityId} · HP ${p.hp}/${p.maxHp}${p.growth?` · EXP ${p.growth.experienceBefore}→${p.growth.experienceAfter} · Lv ${p.growth.levelBefore}→${p.growth.levelAfter}${p.growth.complete?'':' (成长表未完全匹配)'}${p.growth.learning.length?' · 学习候选 '+p.growth.learning.map(l=>'#'+l.itemId).join('/') :''}`:''}`),
          ...result.enemyReset.map(e=>`敌方 ID ${e.entityId}: HP ${e.hpBefore}→${e.hpAfter}${e.type3OnVictory?' · 胜利后类型3候选':''}`),
          '结算在原脚本 @@ 前均为暂存；未启用提交的预览不保存。',
        ].join('\n');
      }
    }else receipt.textContent='战斗完整结束后显示结算投影。';
    el<HTMLButtonElement>('rt-story-preview').disabled=!(result&&this.request&&!this.request.special&&this.originalAI&&this.onPreview&&
      result.sceneId===this.request.sceneId&&result.encounterId===this.request.encounterId);
    el('rt-log').textContent=this.lines.join('\n')||'尚无运行记录。';
  }
}
