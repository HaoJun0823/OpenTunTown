import type {BattleReplayCommand} from '../core/battle/BattleSettlement.js';
import type {BattleRuntime} from '../core/battle/BattleRuntime.js';
import {alive} from '../core/battle/BattleRuntime.js';
import type {ItemCatalog} from '../core/item/ItemCatalog.js';

/** Independent numeric rehearsal, not a committed campaign battle.
 * Host timing collapses each eligible hit and its settlement. */
export function mountDuelPreview(parent:HTMLElement,create:(practice:boolean)=>BattleRuntime,items:ItemCatalog,commitDefeat?:(commands:BattleReplayCommand[])=>void,commitVictory?:(commands:BattleReplayCommand[])=>void){
 const shell=document.createElement('div');shell.id='post56-preview';shell.className='equipment-card';parent.append(shell);
 let rt:BattleRuntime|undefined,practice=false,last='';
 const render=()=>{
   shell.replaceChildren();
   const title=document.createElement('h4');title.textContent='原数值战斗 · 独立演练（不写入存档）';shell.append(title);
   const button=(id:string,label:string,fn:()=>void,disabled=false)=>{
     const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;b.disabled=disabled;
     b.addEventListener('click',()=>{try{fn();}catch(e){last=String(e);}render();});shell.append(b);
   };
   button('post56-battle-start','使用当前实际队伍演练',()=>{rt=create(false);practice=false;last='实际V4队伍，未改变存档。';});
   button('post56-roll-practice','独立 Lv.5 原成长数值招式试验',()=>{rt=create(true);practice=true;last='仅此演练的大米使用原Lv5成长行；不改变真实等级或MP。';});
   if(!rt)return;
   const s=rt.snapshot;
   const summary=document.createElement('p');summary.id='post56-battle-status';summary.textContent=
     (practice?'独立Lv5数值种子':'真实V4队伍')+' · 第'+s.actions+'次行动 · '+(s.outcome===2?'数值胜利，未提交剧情':s.outcome===1?'数值败战，未提交剧情':s.blocked?'原敌方未迁移行动：'+s.blocked.reason:
       '就绪：'+(s.ready.party??s.ready.enemy??'无'));
   shell.append(summary);
   const roster=document.createElement('pre');roster.id='post56-battle-roster';roster.textContent=[...s.party,...s.enemies].filter(a=>a.active).map(a=>
     `${a.key} ${a.entityId===435?'大米':a.entityId===1?'樂樂':a.name} HP ${a.hp}/${a.maxHp}${a.mp!==undefined?' MP '+a.mp+'/'+a.maxMp:''} 行动 ${a.gauge}/999`).join('\n');shell.append(roster);
   const rice=s.party.find(a=>a.entityId===435)!;
   const skill=document.createElement('p');skill.id='post56-skill-status';skill.textContent=`大米滾蛋（8/ORC5） · MP ${rice.mp}/${rice.maxMp} · 需要10 MP · ${(rice.mp??0)<10?'MP不足':'可施放（大米就绪时）'}`;shell.append(skill);
   if(!s.outcome&&!s.blocked){
     button('post56-advance','推进原行动槽至就绪',()=>{rt!.advance(10000);last='已按原行动槽公式推进。';},!!s.ready.party||!!s.ready.enemy);
     if(s.ready.party){
       for(const e of s.enemies.filter(alive)){
         button('post56-attack-'+e.key,'普通攻击 '+e.name,()=>{const a=rt!.attackParty(e.key);rt!.complete();last=`${a.source} → ${e.name} · ${a.result.kind} ${a.result.amount}`;});
         button('post56-roll-'+e.key,'大米滾蛋 → '+e.name,()=>{
           const a=rt!.useRiceRoll(items,e.key);rt!.complete();
           last=`原ORC5 · MP ${a.partySkillUse!.mpBefore} → ${a.partySkillUse!.mpAfter} · 基础威力 ${a.result.power} · ${a.result.kind} ${a.result.amount}`;
         },s.ready.party!==rice.key||(rice.mp??0)<10);
         const actor=s.party.find(a=>a.key===s.ready.party)!;
         const id=actor.entityId===435?11:9,name=id===11?'大米罵人':'呼叫灰灰';
         button('post58-skill-'+e.key,name+' → '+e.name,()=>{
           const a=rt!.useDuelSkill(items,id,e.key);rt!.complete();
           last=`${name} · MP ${a.partySkillUse!.mpBefore} → ${a.partySkillUse!.mpAfter} · ${a.result.kind} ${a.result.amount}`;
         },!actor.skills?.includes(id)||(actor.mp??0)<5);
       }
       for(const ally of s.party.filter(alive))button('post56-bandage-'+ally.key,'繃帶 → '+(ally.entityId===435?'大米':'樂樂'),()=>{
         const a=rt!.usePartyItem(items,331,ally.key);rt!.complete();last=`繃帶 · HP恢复 ${a.result.amount}`;
       },!(s.inventory?.find(i=>i.id===331)?.count??0));
     }else if(s.ready.enemy)button('post56-enemy','执行原敌方AI行动',()=>{
       const a=rt!.actEnemy(items);if(a.kind==='action'){rt!.complete();last=a.action.areaHits?`${a.action.source} · 流星雨 · ${a.action.areaHits.map(h=>h.target+': '+h.result.amount).join(' / ')}`:`${a.action.source} → ${a.action.target} · ${a.action.result.kind} ${a.action.result.amount}`;}
       else last=a.blocked.reason;
     });
   }
   if(!practice&&(s.outcome===1&&commitDefeat||s.outcome===2&&commitVictory)){
     const commands=rt.settlement().replayCommands;
     if(commands){
       const b=document.createElement('button');b.id=s.outcome===1?'post57-use-loss':'post58-use-win';b.textContent=s.outcome===1?'验证本次真实数值败战及恢复草稿':'验证本次真实胜利及原521剧情';
       b.onclick=()=>{try{(s.outcome===1?commitDefeat:commitVictory)!(commands);}catch(e){last=String(e);render();}};shell.append(b);
     }
   }
   const result=document.createElement('p');result.id='post56-action-result';result.textContent=last;shell.append(result);
   const note=document.createElement('p');note.className='small';note.textContent='数值试验仅支持已验证的单次命中回调及原AI子集。完整战斗动画尚未迁移；真实队伍可重放的败战、限定522重试胜利可提交验证。独立练习不写入存档。';shell.append(note);
 };
 render();
}
