import {replayOrdinaryPrefix} from '../../../core/battle/OrdinaryBattleJournal.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import {beginBaiMeiDuel,createDuelPreview,type BaiMeiDuel} from './BaiMeiDuel.js';
import type {BattleReplayCommand} from '../../../core/battle/BattleSettlement.js';
import {alive,type BattleRuntime,type BattleAction} from '../../../core/battle/BattleRuntime.js';
import {planOrdinaryDefeat} from './DefeatRestorePlan.js';
import {inspectScript} from '../../../core/script/ChapterScripts.js';
import {cloneScriptState,ScriptVM} from '../../../core/script/ScriptVM.js';
import {exchangeInventory,validateInventory} from '../../../core/item/InventoryExchange.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {advanceToRecoveryPulse,type WorldRecoveryClock} from '../../../core/time/WorldRecoveryClock.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import type {SceneScriptSnapshot} from '../../../core/scene/SceneWorld.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** An original numeric action journal. This cannot be produced from the
 * isolated Lv5 practice roster; every action is replayed from actual V4. */
export function replayBaiMeiActions(rt:BattleRuntime,commands:readonly BattleReplayCommand[],res:CampaignResources){
 if(!Array.isArray(commands)||commands.length<1)throw new Error('Invalid duel action journal');
 const {actions}=replayOrdinaryPrefix(rt,commands,res.items,true);
 if(!rt.snapshot.outcome)throw new Error('Incomplete original duel journal');
 return {settlement:rt.settlement(),status:rt.snapshot,actions};
}
/** Reproducible tactic from original level3 party. Intentionally does
 * not force a loss: attack the two weaker enemies first, heal <=10HP.
 * The real result decides which branch is available. */
export function guideBaiMeiDefeat(rt:BattleRuntime,res:CampaignResources){
 const actions:BattleAction[]=[];
 for(let i=0;i<128&&!rt.snapshot.outcome;i++){
   rt.advance(10000);const s=rt.snapshot;let a;
   if(s.ready.party){
     const low=s.party.filter(alive).sort((a,b)=>a.hp-b.hp).find(p=>p.hp<=10&&p.maxHp-p.hp>=7);
     const target=[2,0,1].map(i=>s.enemies[i]).find(alive);
     if(!target)throw new Error('No living original enemy');
     a=low&&s.inventory?.some(i=>i.id===331&&i.count>0)?rt.usePartyItem(res.items,331,low.key):rt.attackParty(target.key);
   }else if(s.ready.enemy){
     const turn=rt.actEnemy(res.items);if(turn.kind!=='action')throw new Error(turn.blocked.reason);a=turn.action;
   }else throw new Error('No original ready actor');
   actions.push(a);rt.complete();
 }
 const report=rt.settlement();
 if(report.outcome!==1||!report.replayCommands)throw new Error('Guide did not reach a replayable actual defeat; no state changed');
 return {commands:report.replayCommands,actions};
}
/** Source-derived 47/25 recovery draft. The V4 committed state stays
 * suspended until a separate, positive-HP, scoped restore is validated.
 * This is a Web reconstruction, not an original DOS memory image. */
export function prepareBaiMeiDefeat(r:BaiMeiDuel,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],
 commands:readonly BattleReplayCommand[],res:CampaignResources){
 const actual=replayBaiMeiActions(createDuelPreview(r,equipment,skills,res),commands,res),result=actual.settlement;
 if(result.outcome!==1||result.reward||result.party.some(q=>q.eligible)||result.party[0].hp!==0||result.party[4].hp!==0||
    !result.defeatGeometry||result.enemyReset.some((e,i)=>e.sceneEntityIndex!==[34,35,36][i]||e.type3OnVictory))
   throw new Error('Actual duel defeat required');
 const entry=r.snapshot.world.entry(222),g=res.loadGrid!(entry),enc=res.battleCatalog!.encounter(4);
 const plan=planOrdinaryDefeat(result,enc,g);
 if(!plan.retreatReplay||!plan.geometry)throw new Error('Original duel retreat geometry missing');
 const bag=result.inventoryAfter!;validateInventory(bag);
 const used=(r.state.inventory.find(i=>i.id===331)?.count??0)-(bag.find(i=>i.id===331)?.count??0);
 if(!Number.isSafeInteger(used)||used<0||used>result.actions)throw new Error('Invalid duel bandage delta');
 let inventory=r.state.inventory.map(x=>({...x}));
 for(let i=0;i<used;i++){const next=exchangeInventory(inventory,331,0);if(!next)throw new Error('Missing bandage');inventory=next;}
 if(!same(inventory,bag))throw new Error('Unexpected duel defeat inventory');
 const fresh=beginBaiMeiDuel(r.origin,r.originState,res),vm=fresh.vm;
 let ev=vm.resumeBattlePreview(fresh.request,result),events=0;const dialogues:string[]=[];
 for(;events<512&&(ev.kind==='dialogue'||ev.kind==='wait');events++){
   if(ev.kind==='dialogue')dialogues.push(ev.text);ev=vm.advance();
 }
 if(ev.kind!=='stopped'||vm.trace.at(-1)?.offset!==0x7914||!ev.reason.includes('0x25')||
   !vm.trace.some(t=>t.offset===0x7886&&t.opcode===0x47)||vm.snapshot.flags.includes(522)!==r.state.flags.includes(522))
   throw new Error('Original defeat 47/25 boundary failed: '+JSON.stringify(ev)+' '+JSON.stringify(vm.trace.slice(-6)));
 const c=res.chapters.get(2)!,rows=inspectScript(c,0x7916,3);
 if(rows.length!==3||rows[0].kind!=='command'||rows[0].opcode!==0x2a||rows[0].operands.join(',')!=='4,0,0,0,0,4095,0,0,0,0'||
    rows[1].kind!=='command'||rows[1].offset!==0x792c||rows[1].opcode!==0x0b||rows[1].operands.join(',')!=='522,1'||
    rows[2].kind!=='end'||rows[2].offset!==0x7932)throw new Error('Original duel defeat suffix signature mismatch');
 // Execute suffix from actual entry state with real consumable delta;
 // 25 is still a reconstruction boundary, not claimed DOS emulation.
 const suffix=new ScriptVM(res.chapters,{chapter:2,kind:'offset',value:0x7916},{...cloneScriptState(r.state),inventory},
   {sceneChapter:2,previewOnly:true,instructionLimit:3});
 const end=suffix.run();
 if(end.kind!=='end'||!end.state.flags.includes(522)||end.state.flags.includes(521))throw new Error('Original defeat suffix did not finish');
 const slots=r.state.battle!.slots.map((s,i)=>{
   const q=result.party[i],a=actual.status.party.find(a=>a.sourceSlot===i);
   if(!a||q.entityId!==s.entityId||q.maxHp!==s.maxHp||q.hp!==(s.active?0:s.hp)||a.mp===undefined||a.mp<0||a.mp>s.mp)throw new Error('Unexpected retained party state');
   return {...s,hp:q.hp,mp:a.mp,base:[...s.base] as [number,number,number]};
 });
 const f=r.snapshot.recruitedFollower!,follower=plan.retreatTile,lead=plan.geometry.leadCandidate.lead;
 const world=r.snapshot.world.fork(),edit=world.editHeader(67828);
 const direction=enc.partyDirection,rf=res.animations.begin(242,direction,r.snapshot.explicitFrames!.find(c=>c.target===0)!.cursor.frame).cursor;
 const hero=res.animations.begin(23,direction,r.snapshot.explicitFrames!.find(c=>c.target==='player')!.cursor.frame,true).cursor;
 res.validateFrame(rf.frame);res.validateFrame(hero.frame);
 if(rf.frame.tileOffsetX||rf.frame.tileOffsetY||hero.frame.tileOffsetX||hero.frame.tileOffsetY)throw new Error('Unsupported recovery idle frame');
 const followerOffset=plan.retreatOffset;
 Object.assign(edit.records[0],{field08:17,field10:direction,field11:3,field16:242,field12:381,
   field02:rf.frame.frameWord,signed04:rf.frame.offsetY,signed05:rf.frame.offsetX,field06:rf.frame.footprintWidth*256+rf.frame.footprintHeight});
 for(const lane of [0,1,2,3])edit.prefixValues[lane]=followerOffset;
 const occ=markInitialOccupancy(g,world.entry(222));
 if(!probeFootprint(occ,lead.x,lead.y,hero.frame.footprintWidth,hero.frame.footprintHeight).allowed||
    !probeFootprint(occ,follower.x,follower.y,rf.frame.footprintWidth,rf.frame.footprintHeight).allowed)
   throw new Error('Original projected retreat occupancy blocked');
 const camera=plan.geometry.leadCandidate.camera;
 const snapshot:SceneScriptSnapshot={...r.snapshot,world,previewPlayerTile:{...lead},playerAnimation:23,playerDirection:direction,
   recruitedFollower:{...structuredClone(f),positionOffset:followerOffset,animation:242,delayWord:3,profile:{...f.profile,hp:0,mp:slots[0].mp}},
   explicitFrames:[{target:0,cursor:rf},{target:'player',cursor:hero}],
   cinematicCamera:{...camera,targetX:camera.x,targetY:camera.y,frame:r.snapshot.cinematicCamera!.frame},
   animationDelays:[{target:0,word:3}],preludePhase:'campaign',cinematicPaths:[],captions:[],sounds:[],audioCues:[]};
 return {actual,plan,slots,inventory,state:end.state,snapshot,dialogues,events,trace:[...vm.trace,...suffix.trace],
   consumedBandages:used,clock:{hour:8,minute:0,subtick:0,elapsedHours:0,elapsedMinutes:0,elapsedSubtick:0,control:4} satisfies WorldRecoveryClock,
   clockCalls:0,pulses:[] as {hour:number;minute:number;amount:number}[]};
}
export type BaiMeiDefeat=ReturnType<typeof prepareBaiMeiDefeat>;
/** Explicit 08:00 numeric scenario; no real-time or DOS clock assumed.
 * The draft retains zero HP until the original recovery pulse. */
export function recoverBaiMeiPulse(d:BaiMeiDefeat){
 const r=advanceToRecoveryPulse(d.clock,d.slots,d.slots[4].level);
 const slots=d.slots.map((s,i)=>({...s,hp:r.party[i].hp,mp:r.party[i].mp}));
 const snapshot={...d.snapshot,recruitedFollower:{...d.snapshot.recruitedFollower!,profile:{...d.snapshot.recruitedFollower!.profile,hp:slots[0].hp,mp:slots[0].mp}}};
 return {...d,snapshot,slots,clock:r.clock,clockCalls:d.clockCalls+r.calls,pulses:[...d.pulses,{hour:r.pulse.hour,minute:r.pulse.minute,amount:r.pulse.amount}]};
}
