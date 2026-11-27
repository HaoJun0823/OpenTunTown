import type {BattleCatalog,EncounterDefinition} from '../core/battle/BattleCatalog.js';
import {OriginalRandom} from '../core/battle/OriginalRandom.js';
import {newHitActor,resolvePhysicalHit,settleHit,type HitActor,type HitCounters,type HitResult} from '../core/battle/PhysicalHit.js';
import type {DosSave} from '../core/save/DosSave.js';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const hex=(n:number)=>'0x'+n.toString(16);
/** Isolated original-data hit test. No access to committed world or VM. */
export class HitLab{
  private catalog?:BattleCatalog;
  private encounter?:EncounterDefinition;
  private save?:DosSave;
  private stream?:Uint8Array;
  private rng?:OriginalRandom;
  private party?:HitActor;
  private enemy?:HitActor;
  private counters:HitCounters={evadeCounter:0,criticalCounter:0,suppressRandom:false};
  private result?:HitResult;
  constructor(){
    el('hit-reset').addEventListener('click',()=>this.reset());
    el('hit-party-attack').addEventListener('click',()=>this.hit(true));
    el('hit-enemy-attack').addEventListener('click',()=>this.hit(false));
    el('hit-settle').addEventListener('click',()=>{
      if(this.party&&this.enemy){this.party=settleHit(this.party);this.enemy=settleHit(this.enemy);this.render('已执行 @32239：待提交生命值写回。');}
    });
    for(const id of ['hit-party-slot','hit-enemy-slot'])el(id).addEventListener('change',()=>this.reset());
    this.render();
  }
  setRandom(stream?:Uint8Array,error?:string){
    this.stream=stream;
    el('rng-info').textContent=stream?'已从原版 TunTown.EXE 重建 8192 字节 LE 重定位随机流（声明地址布局）。':error??'尚未读取 TunTown.EXE；需要原版程序数据。';
    this.reset();
  }
  setSave(save?:DosSave){
    this.save=save;
    const menu=el<HTMLSelectElement>('hit-party-slot');menu.replaceChildren();
    for(const p of save?.combatProfiles??[]){
      const o=document.createElement('option');o.value=String(p.slot);
      o.textContent=`存档属性槽 ${p.slot} · HP ${p.hp}/${p.maxHp}`;menu.append(o);
    }
    el<HTMLInputElement>('hit-cursor').value=String(save?.rngCursor??0);
    this.reset();
  }
  setEncounter(catalog?:BattleCatalog,encounter?:EncounterDefinition){
    this.catalog=catalog;this.encounter=encounter;
    const menu=el<HTMLSelectElement>('hit-enemy-slot');menu.replaceChildren();
    for(const [i,b] of (encounter?.bindings??[]).entries()){
      const o=document.createElement('option');o.value=String(i);o.textContent=`${b.entityId} · ${b.definition.name}`;menu.append(o);
    }
    this.reset();
  }
  private reset(){
    this.party=undefined;this.enemy=undefined;this.rng=undefined;this.result=undefined;
    try{
      if(!this.stream||!this.save||!this.encounter||!this.catalog){this.render('需要原版程序、SM/MA 配对存档及可解析的 ORC 战斗定义。');return;}
      const slot=Number(el<HTMLSelectElement>('hit-party-slot').value),p=this.save.combatProfiles[slot],eq=this.save.equipmentSlots[slot];
      const binding=this.encounter.bindings[Number(el<HTMLSelectElement>('hit-enemy-slot').value)];
      if(!p||!eq||!binding)throw new Error('请选择实验双方');
      const d=binding.definition;
      this.rng=new OriginalRandom(this.stream,Number(el<HTMLInputElement>('hit-cursor').value));
      this.counters={evadeCounter:0,criticalCounter:0,suppressRandom:false};
      this.party=newHitActor({name:`存档属性槽 ${slot}`,hp:p.hp,maxHp:p.maxHp,attack:eq.calculated[0],defense:eq.calculated[1],
        actionId:eq.actionId,actionParameter:p.actionParameter,effectMask:eq.effectMask,evadeWord:p.evadeWord,gauge:p.gauge});
      this.enemy=newHitActor({name:d.name,hp:d.hp,maxHp:d.maxHp,attack:d.attack,defense:d.defense,actionId:d.normalAction,
        actionParameter:d.actionParameter,effectMask:d.effectMask,evadeWord:d.rawDwords[0],gauge:0});
      this.render('已初始化独立实验状态。原始存档槽不等于当前实际参战队员。');
    }catch(e){this.party=undefined;this.enemy=undefined;this.rng=undefined;this.render(String(e));}
  }
  private hit(partyAttacks:boolean){
    if(!this.party||!this.enemy||!this.rng||!this.catalog||!this.stream||!this.save)return;
    try{
      const source=partyAttacks?this.party:this.enemy,target=partyAttacks?this.enemy:this.party;
      const result=resolvePhysicalHit(source,target,this.catalog.action(source.actionId),this.rng,this.counters,partyAttacks?'party':'direct',this.save.followers.length);
      if(partyAttacks){this.party=result.source;this.enemy=result.target;}else{this.enemy=result.source;this.party=result.target;}
      this.rng=new OriginalRandom(this.stream,result.nextCursor);this.counters=result.counters;this.result=result;
      this.render(`计算完成：${source.name} → ${target.name}，${({damage:'伤害',heal:'恢复',miss:'闪避',noop:'无效果'} as const)[result.kind]} ${result.amount}。${result.lethal?'已设置实验击倒位。':''}`);
    }catch(e){this.render(String(e));}
  }
  private render(message=''){
    const ready=!!(this.party&&this.enemy&&this.rng);
    const eligible=ready&&!!this.party?.hp&&!!this.enemy?.hp&&!((this.party!.flags|this.enemy!.flags)&4);
    el<HTMLButtonElement>('hit-reset').disabled=!(this.stream&&this.save&&this.encounter);
    el<HTMLButtonElement>('hit-party-attack').disabled=!eligible;
    el<HTMLButtonElement>('hit-enemy-attack').disabled=!eligible;
    el<HTMLButtonElement>('hit-settle').disabled=!ready||!((this.party!.flags|this.enemy!.flags)&8);
    el('hit-status').textContent=message||'等待原版资源。';
    el('hit-rng').textContent=this.rng?`随机游标 ${hex(this.rng.cursor)} · 闪避计数 ${this.counters.evadeCounter} · 翻倍计数 ${this.counters.criticalCounter}`:'随机流尚未初始化';
    const host=el('hit-actors');host.replaceChildren();
    for(const a of [this.party,this.enemy]){
      if(!a)continue;
      const row=document.createElement('div');row.className='battle-row';
      const head=document.createElement('strong');head.textContent=a.name;
      const desc=document.createElement('p');desc.textContent=`HP ${a.hp}/${a.maxHp} · 待显示/提交 ${a.shownHp}/${a.maxHp} · 攻击 ${a.attack} · 防御 ${a.defense} · flags ${hex(a.flags)}`;
      const gauge=document.createElement('progress');gauge.max=a.maxHp;gauge.value=a.shownHp;gauge.setAttribute('aria-label',a.name+' HP');
      row.append(head,desc,gauge);host.append(row);
    }
    const result=this.result;
    el('hit-trace').textContent=result?[
      ...result.trace,
      ...result.random.map(d=>`21867 cursor ${hex(d.cursor)} · ${hex(d.word)} % ${d.divisor} = ${d.remainder} → ${hex(d.nextCursor)}`),
      `结果 ${result.kind} ${result.amount} · HP字段 ${result.target.hp} · 显示字段 ${result.target.shownHp}`,
    ].join('\n'):'尚未执行攻击。';
  }
}
