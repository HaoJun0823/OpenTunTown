import type {CampaignResources} from './ContinuousCampaign.js';
import {beginBaiMeiDuel,createDuelPreview,type BaiMeiDuel} from './BaiMeiDuel.js';
import {replayBaiMeiActions} from './BaiMeiDefeat.js';
import {alive,type BattleRuntime,type BattleAction} from '../../../core/battle/BattleRuntime.js';
import type {BattleReplayCommand} from '../../../core/battle/BattleSettlement.js';
import {projectGrowth} from '../../../core/battle/GrowthCatalog.js';
import {insertSkillSlot} from '../../../core/battle/SkillSlots.js';
import {calculateEquipment} from '../../../core/item/ItemCatalog.js';
import {exchangeInventory} from '../../../core/item/InventoryExchange.js';
import {cloneScriptState,ScriptVM} from '../../../core/script/ScriptVM.js';
import {cloneBattleProgress,type ProgressSlot} from '../../../core/battle/WebBattleProgress.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

/** Deterministic Web tactics, using the actual carried bag and learned
 * skill slots. No outcome or damage is assigned by the tactics. */
export function guideBaiMeiVictory(rt:BattleRuntime,res:CampaignResources){
 const actions:BattleAction[]=[];
 for(let i=0;i<128&&!rt.snapshot.outcome;i++){
   rt.advance(10000);const s=rt.snapshot;let a:BattleAction;
   if(s.ready.party){
     const actor=s.party.find(a=>a.key===s.ready.party)!;
     const target=s.enemies.find(alive);
     const low=s.party.filter(alive).sort((a,b)=>a.hp-b.hp).find(p=>p.hp<=15&&p.maxHp-p.hp>=6);
     if(!target)throw new Error('No living original enemy');
     if(low&&s.inventory?.some(i=>i.id===331&&i.count>0))a=rt.usePartyItem(res.items,331,low.key);
     else if((actor.mp??0)>=5)a=rt.useDuelSkill(res.items,actor.entityId===435?11:9,target.key);
     else a=rt.attackParty(target.key);
   }else if(s.ready.enemy){
     const turn=rt.actEnemy(res.items);if(turn.kind!=='action')throw new Error(turn.blocked.reason);a=turn.action;
   }else throw new Error('No original ready actor');
   actions.push(a);rt.complete();
 }
 const report=rt.settlement();
 if(report.outcome!==2||!report.replayCommands||report.reward?.survivors!==2)
   throw new Error('Actual dual-survivor victory not reached; no campaign state committed');
 return {commands:report.replayCommands,actions};
}
/** Verify actual numeric victory, run the pre-reward original script,
 * stage original growth and stable battle restoration, run actual
 * 772C..7884. All state is isolated until the final @@. */
export function finishBaiMeiVictory(r:BaiMeiDuel,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],
 commands:readonly BattleReplayCommand[],res:CampaignResources){
 if(!r.state.flags.includes(522)||r.state.flags.includes(521))throw new Error('Only actual retry victory is supported');
 const actual=replayBaiMeiActions(createDuelPreview(r,equipment,skills,res),commands,res),
   result=actual.settlement,reward=result.reward,old=r.state.battle!,enc=res.battleCatalog!.encounter(4);
 if(result.outcome!==2||!reward||reward.survivors!==2||result.initialCursor!==old.rngCursor||
   reward.totalExperience!==enc.bindings.reduce((n,b)=>n+b.definition.field36,0)||
   reward.experiencePerSurvivor!==Math.floor(reward.totalExperience/2)||
   reward.money!==enc.bindings.reduce((n,b)=>n+(b.definition.field38&4095),0)||
   reward.creativePoints!==enc.rawHeader[6]||
   result.enemyReset.some((e,i)=>e.sceneEntityIndex!==34+i||e.entityId!==[562,558,545][i]||e.hpBefore!==0||!e.type3OnVictory))
   throw new Error('Actual original duel victory/reward mismatch');
 let inventory=r.state.inventory.map(i=>({...i}));
 const consumed=actual.actions.filter(a=>a.partyItemUse?.itemId===331).length;
 for(let i=0;i<consumed;i++){const n=exchangeInventory(inventory,331,0);if(!n)throw new Error('Missing real duel bandage');inventory=n;}
 if(!same(inventory,result.inventoryAfter))throw new Error('Unexpected original duel inventory delta');
 const nextSkills=skills.map(x=>[...x]);
 const slots:ProgressSlot[]=old.slots.map((s,i)=>{
   const q=result.party[i],a=actual.status.party.find(a=>a.sourceSlot===i)!;
   if(q.sourceSlot!==i||q.entityId!==s.entityId||q.maxHp!==s.maxHp||q.eligible!==s.active||a.mp===undefined||a.mp>s.mp||
      (s.active?q.hp<1:q.hp!==s.hp))throw new Error('Original duel party mismatch');
   const n={...s,hp:q.hp,mp:a.mp,base:[...s.base] as [number,number,number]};
   if(s.active){
     const growth=projectGrowth(res.growth.rows(s.entityId),s.level,s.experience,reward.experiencePerSurvivor);
     if(!growth.complete||!same(growth,q.growth))throw new Error('Original duel growth mismatch');
     n.level=growth.levelAfter;n.experience=growth.experienceAfter&65535;
     n.maxHp+=growth.hpIncrease;n.maxMp+=growth.mpIncrease;
     n.base=[s.base[0]+growth.attackIncrease,s.base[1]+growth.defenseIncrease,s.base[2]+growth.rateIncrease];
     for(const learn of growth.learning)nextSkills[i]=insertSkillSlot(nextSkills[i],learn.itemId);
     if(n.level>s.level){n.hp=n.maxHp;n.mp=n.maxMp;}
   }
   return n;
 });
 const fresh=beginBaiMeiDuel(r.origin,r.originState,res),preview=fresh.vm;
 let ev=preview.resumeBattlePreview(fresh.request,result),events=0;const dialogues:string[]=[];
 for(;events<2048&&(ev.kind==='dialogue'||ev.kind==='wait');events++){
   if(ev.kind==='dialogue')dialogues.push(ev.text);ev=preview.advance();
 }
 if(ev.kind!=='stopped'||preview.trace.at(-1)?.offset!==0x772a||!ev.reason.includes('0x48')||
   preview.snapshot.recordIds.join(',')!=='63'||preview.snapshot.money!==r.state.money+reward.money||
   preview.snapshot.flags.includes(521))throw new Error('Original victory prefix failed: '+JSON.stringify(ev)+' '+JSON.stringify(preview.trace.slice(-6)));
 // 48 reloads the entry image and applies selected runtime fields.
 // Use the existing Web restoration convention: actual numeric lead
 // formation, original follower restore anchors, type3 enemy writes.
 const g=res.loadGrid!(r.snapshot.world.entry(222)),world=r.snapshot.world.fork(),edit=world.editHeader(67828);
 for(const e of result.enemyReset)edit.records[e.sceneEntityIndex!].field08=3;
 const heroOffset=enc.partyPositions[2],riceOffset=enc.partyPositions[0],player=offsetToTile(g,heroOffset),rice=offsetToTile(g,riceOffset),direction=enc.partyDirection;
 const f=structuredClone(r.snapshot.recruitedFollower!),q=slots[0],
   cursor=res.animations.begin(242,direction,r.snapshot.explicitFrames!.find(f=>f.target===0)!.cursor.frame).cursor,rf=cursor.frame,
   calc=calculateEquipment(res.items,q.base,equipment[0]);
 res.validateFrame(rf);
 if(rf.spriteId!==435||rf.tileOffsetX||rf.tileOffsetY)throw new Error('Unsupported original duel follower pose');
 Object.assign(f,{positionOffset:riceOffset,animation:242,delayWord:3,skillSlots:nextSkills[0]});
 Object.assign(f.profile,{hp:q.hp,maxHp:q.maxHp,mp:q.mp,maxMp:q.maxMp,level:q.level,experience:q.experience,base:q.base,
   equipment:[...equipment[0]],calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
 Object.assign(edit.records[0],{field08:17,field10:direction,field11:3,field16:242,field12:381,
   field02:rf.frameWord,signed04:rf.offsetY,signed05:rf.offsetX,field06:rf.footprintWidth*256+rf.footprintHeight});
 edit.prefixValues[0]=riceOffset;
 const occ=markInitialOccupancy(g,world.entry(222));
 if(!probeFootprint(occ,player.x,player.y,3,1).allowed||!probeFootprint(occ,rice.x,rice.y,rf.footprintWidth,rf.footprintHeight).allowed)
   throw new Error('Original duel restore footprint blocked');
 const state=cloneScriptState({...preview.snapshot,inventory,battle:cloneBattleProgress({...old,
   completed:[...old.completed,'222/4'],rngCursor:result.rngCursor,creativePoints:old.creativePoints+reward.creativePoints,slots})});
 const vm=new ScriptVM(res.chapters,{chapter:2,kind:'offset',value:0x772c},state,{sceneChapter:2,previewOnly:true,instructionLimit:8192,
   scene:{world,entryId:222,previewPlayerId:1,previewPlayerTile:player,playerAnimation:23,playerDirection:direction,
   playerFrame:r.snapshot.explicitFrames!.find(f=>f.target==='player')!.cursor.frame,
   roadPlot:{reference:250,follower:f,duel:true,duelAfterVictory:true},animations:res.animations,validateFrame:res.validateFrame,
   cinematic:{camera:{x:enc.rawHeader[9],y:enc.rawHeader[10]},bounds:{x:g.width-40,y:g.height-25},
     initialCursors:[{target:0,cursor,delayWord:3}],movement:{grid:g,leadOffset:heroOffset}}}});
 ev=vm.run();let suffixEvents=0;
 for(;suffixEvents<4096&&(ev.kind==='dialogue'||ev.kind==='wait');suffixEvents++){
   if(ev.kind==='dialogue')dialogues.push(ev.text);ev=vm.advance();
 }
 if(ev.kind!=='end'||vm.trace.at(-1)?.offset!==0x7884)throw new Error('Original victory suffix failed: '+JSON.stringify(ev)+' '+JSON.stringify(vm.trace.slice(-6)));
 const out=vm.sceneSnapshot!,expected=cloneScriptState(state);
 expected.flags.push(521);expected.flags.sort((a,b)=>a-b);expected.audio={current:[4,0,0,0,0,4095,0,0,0,0],saved:state.audio!.current.slice()};
 const e=out.world.entry(222);
 if(!same(ev.state,expected)||out.transitionCount||out.temporaryLead||out.playerAnimation!==23||
   e.entities.prefixValues[0]!==30072||e.entities.records[0].field12!==381||e.entities.records.slice(34,37).some(x=>x.field08!==3))
   throw new Error('Original duel victory terminal mismatch');
 return {state:ev.state,snapshot:{...out,preludePhase:'campaign' as const,captions:[],sounds:[],audioCues:[],cinematicPaths:[]},
   skills:nextSkills,actual,trace:[...preview.trace,...vm.trace],dialogues,events:events+suffixEvents,consumedBandages:consumed};
}
