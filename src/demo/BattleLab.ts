import type {BattlePartyInput} from '../core/battle/BattleRuntime.js';
import type {WebBattleProgress} from '../core/battle/WebBattleProgress.js';
import type {BattleSettlement} from '../core/battle/BattleSettlement.js';
import type {ItemCatalog} from '../core/item/ItemCatalog.js';
import {BattleRuntimeLab} from './BattleRuntimeLab.js';
import {HitLab} from './HitLab.js';
import type {DosSave} from '../core/save/DosSave.js';
import {BattleCatalog,matchEncounter,type EncounterDefinition} from '../core/battle/BattleCatalog.js';
import {normalAttackPower,physicalDefenseStage,resistanceStage,initialGauge,advanceGauge} from '../core/battle/BattleMath.js';
import type {SceneEntry} from '../core/scene/SceneCatalog.js';
import type {VMEvent} from '../core/script/ScriptVM.js';

type Request=Extract<VMEvent,{kind:'battle'}>;
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;

/** An original-data initialization and arithmetic laboratory, not a battle
 * outcome simulator. It never writes to the scene or ScriptVM. */
export class BattleLab{
  private catalog?:BattleCatalog;
  private readonly hitLab=new HitLab();
  private readonly runtimeLab:BattleRuntimeLab;
  private scene?:SceneEntry;
  private encounter?:EncounterDefinition;
  private request?:Request;
  private gauges:number[]=[];
  private cap=999;
  private ticks=0;
  constructor(onPreview?:(request:Request,result:BattleSettlement)=>void,getProgress?:()=>WebBattleProgress|undefined){
    this.runtimeLab=new BattleRuntimeLab(onPreview,getProgress);
    el('battle-read').addEventListener('click',()=>this.select());
    el('battle-id').addEventListener('change',()=>this.select());
    el('battle-reset').addEventListener('click',()=>this.reset());
    el('battle-tick').addEventListener('click',()=>this.step(1));
    el('battle-tick60').addEventListener('click',()=>this.step(60));
    for(const id of ['battle-attacker','battle-defense','battle-mask','battle-double'])
      el(id).addEventListener('change',()=>this.math());
    this.render();
  }
  setItems(items?:ItemCatalog){this.runtimeLab.setItems(items);}
  setRandom(stream?:Uint8Array,error?:string){this.hitLab.setRandom(stream,error);this.runtimeLab.setRandom(stream);}
  setSave(save?:DosSave,source=''){this.hitLab.setSave(save);this.runtimeLab.setSave(save,source);}
  refreshProgress(){this.runtimeLab.refreshProgress();}
  setCatalog(catalog?:BattleCatalog,error?:string){
    this.catalog=catalog;this.request=undefined;
    el('battle-info').textContent=catalog?`${catalog.encounterCount} 个目录项 · ${catalog.encounterCount-1} 个常规战斗 · ${catalog.actionCount} 个行动定义`:error??'选择原版 ORC.EXE 后可检查战斗定义。';
    if(catalog)el<HTMLInputElement>('battle-id').max=String(catalog.encounterCount-1);
    this.select();
  }
  setScene(scene?:SceneEntry){
    this.scene=scene;this.runtimeLab.setScene(scene);this.render();
  }
  showRequest(request?:Request,scene?:SceneEntry,party?:BattlePartyInput){
    this.request=request;this.runtimeLab.setRequest(request,party);
    if(scene){this.scene=scene;this.runtimeLab.setScene(scene);}
    if(request){
      el<HTMLInputElement>('battle-id').value=String(request.encounterId);
      this.select();
    }else{this.hitLab.setEncounter(this.catalog,this.encounter);this.render();}
  }
  private select(){
    this.encounter=undefined;this.gauges=[];this.ticks=0;this.hitLab.setEncounter(this.catalog);this.runtimeLab.setEncounter(this.catalog);
    try{
      if(!this.catalog){this.render();return;}
      const id=Number(el<HTMLInputElement>('battle-id').value);
      this.encounter=this.catalog.encounter(id);this.hitLab.setEncounter(this.catalog,this.encounter);this.runtimeLab.setEncounter(this.catalog,this.encounter);
      const select=el<HTMLSelectElement>('battle-attacker');select.replaceChildren();
      this.encounter.bindings.forEach((b,i)=>{
        const o=document.createElement('option');o.value=String(i);
        o.textContent=`${b.entityId} · ${b.definition.name||'未命名'}`;select.append(o);
      });
      this.reset();
    }catch(e){this.render();el('battle-message').textContent=String(e);}
  }
  private reset(){
    if(!this.encounter)return;
    try{
      const cap=Number(el<HTMLInputElement>('battle-cap').value),r=Number(el<HTMLInputElement>('battle-remainder').value);
      if(!Number.isSafeInteger(cap)||cap<2||cap>65535)throw new Error('实验行动槽上限须为 2–65535');
      this.gauges=this.encounter.bindings.map(b=>initialGauge(cap,r,b.entityId));
      this.cap=cap;this.ticks=0;this.render();
    }catch(e){el('battle-message').textContent=String(e);}
  }
  private step(n:number){
    if(!this.encounter||this.gauges.length!==this.encounter.bindings.length)return;
    for(let i=0;i<n;i++)this.gauges=this.gauges.map((value,j)=>advanceGauge(value,this.cap,this.encounter!.bindings[j].definition.gaugeRate));
    this.ticks+=n;this.render();
  }
  private math(){
    const host=el('battle-math');
    try{
      if(!this.encounter||!this.catalog){host.textContent='尚未读取行动。';return;}
      const e=this.encounter.bindings[Number(el<HTMLSelectElement>('battle-attacker').value)]?.definition;
      if(!e)throw new Error('未选择攻击者');
      const action=this.catalog.action(e.normalAction);
      const defense=Number(el<HTMLInputElement>('battle-defense').value),mask=Number(el<HTMLInputElement>('battle-mask').value);
      const power=normalAttackPower(action,e.attack,el<HTMLInputElement>('battle-double').checked);
      const lines=[`原版行动 #${action.id} · animation ${action.animation} · flags 0x${action.flags.toString(16).padStart(8,'0')}`,
        `普通攻击数值：${action.basePower} + ${e.attack}${el<HTMLInputElement>('battle-double').checked?' × 2':''} = ${power}`];
      if(action.flags&0x04000000){
        const reduced=physicalDefenseStage(power,defense);
        const result=resistanceStage(reduced,mask,0x80000000);
        lines.push(`物理防御扣减：${power} − ${defense} → ${reduced}`,
          `效果位组：0x${mask.toString(16).padStart(8,'0')} → ${result.amount}${result.heal?' · 辅助函数设置恢复位':''}${result.suppressRandom?' · 禁止随机附加值':''}`);
      }else lines.push('该行动不含 04000000 位；不套用物理防御分支。');
      lines.push('以上是原版局部算法输出，不是最终命中、伤害或实际 HP 变化。');
      host.textContent=lines.join('\n');
    }catch(e){host.textContent=String(e);}
  }
  private render(){
    const request=this.request,e=this.encounter;
    el('battle-request').textContent=request?`剧情已暂停于 0x1F · 战斗 ${request.encounterId} · 结果脚本 0x${request.returnScript.toString(16)}${request.special?' · TS':''}${request.sceneId===undefined?' · 无场景上下文':' · 场景 '+request.sceneId}。未执行战斗结算。`:'手动检查模式；不会改变已提交的剧情、HP 或存档。';
    const list=el('battle-roster');list.replaceChildren();
    el<HTMLInputElement>('battle-id').disabled=!!request;
    el<HTMLButtonElement>('battle-read').disabled=!!request||!this.catalog;
    el<HTMLButtonElement>('battle-reset').disabled=!e;
    for(const id of ['battle-tick','battle-tick60'])el<HTMLButtonElement>(id).disabled=!e||this.gauges.length!==e.bindings.length;
    if(!e){el('battle-message').textContent='尚未选定可解析战斗。';this.math();return;}
    const matches=this.scene?matchEncounter(e,this.scene):undefined;
    const matched=matches?.filter(m=>m.index>=0).length;
    el('battle-message').textContent=`战斗 ${e.id} · ${e.bindings.length} 条敌方绑定${matches?` · 当前场景 ${this.scene!.id} 匹配 ${matched}/${matches.length}`:''} · 实验 tick ${this.ticks}`;
    for(const [i,b] of e.bindings.entries()){
      const row=document.createElement('div');row.className='battle-row';
      const d=b.definition,head=document.createElement('strong');
      head.textContent=`${d.name||'未命名'} · Entity ${b.entityId}`;
      const desc=document.createElement('p');
      desc.textContent=`${matches?(matches[i].index>=0?'场景实体槽 '+matches[i].index:'当前场景无匹配；未创建实体'):'未绑定场景'} · HP ${d.hp}/${d.maxHp} · 攻击 ${d.attack} · 防御 ${d.defense} · 行动属性 ${d.gaugeRate} · 行动 #${d.normalAction}`;
      const gauge=document.createElement('progress');gauge.max=this.cap;gauge.value=this.gauges[i]??0;
      gauge.setAttribute('aria-label',`${d.name} 实验行动槽`);
      const value=document.createElement('span');value.className='gauge-value';value.textContent=` ${this.gauges[i]??0} / ${this.cap}`;
      const details=document.createElement('p');details.textContent=`目标 offset ${b.targetOffset}${b.initialOffset===undefined?'':' · 初始 offset '+b.initialOffset} · flags 0x${b.flags.toString(16)} · definition +0x${d.offset.toString(16)}`;
      row.append(head,desc,gauge,value,details);list.append(row);
    }
    this.math();
  }
}
