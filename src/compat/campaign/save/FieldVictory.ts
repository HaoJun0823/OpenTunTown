import {fieldScope} from '../../../core/battle/FieldEncounterScope.js';
import type {CampaignResources} from './ContinuousCampaign.js';
import {beginFieldEncounter,createFieldBattle,contactBindings,fieldContactResources,type FieldEncounter} from './FieldEncounter.js';
import {replayOrdinaryPrefix} from '../../../core/battle/OrdinaryBattleJournal.js';
import {alive,type BattleRuntime} from '../../../core/battle/BattleRuntime.js';
import type {BattleReplayCommand} from '../../../core/battle/BattleSettlement.js';
import {projectGrowth} from '../../../core/battle/GrowthCatalog.js';
import {insertSkillSlot} from '../../../core/battle/SkillSlots.js';
import {calculateEquipment} from '../../../core/item/ItemCatalog.js';
import {exchangeInventory} from '../../../core/item/InventoryExchange.js';
import {cloneScriptState,ScriptVM} from '../../../core/script/ScriptVM.js';
import {cloneBattleProgress,type ProgressSlot} from '../../../core/battle/WebBattleProgress.js';
import {offsetToTile} from '../../../core/scene/SceneCatalog.js';
import {markInitialOccupancy,probeFootprint} from '../../../core/scene/SceneGraphics.js';
import {restoreContactActors,type ContactRun} from '../scene/ContactActorRuntime.js';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

/** A suggested tactic, not a scripted outcome. All decisions go
 * through the same runtime used by manual player inputs. */
export function guideFieldVictory(rt:BattleRuntime,res:CampaignResources){
 const commands:BattleReplayCommand[]=[];
 for(let i=0;i<128&&!rt.snapshot.outcome;i++){
   rt.advance(10000);const s=rt.snapshot;
   if(s.ready.party){
     const target=s.enemies.find(alive);if(!target)throw new Error('No living original field enemy');
     const a=rt.attackParty(target.key);rt.complete();commands.push({kind:'party',source:a.source,target:a.target});
   }else if(s.ready.enemy){
     const q=rt.actEnemy(res.items);if(q.kind!=='action')throw new Error(q.blocked.reason);
     rt.complete();commands.push({kind:'enemy',source:q.action.source,target:q.action.target});
   }else throw new Error('No original ready field actor');
 }
 if(rt.snapshot.outcome!==2||!commands.length)throw new Error('Guided ordinary field tactic did not win');
 return commands;
}
export function guideEastVictory(rt:BattleRuntime,res:CampaignResources){
 const commands:BattleReplayCommand[]=[];
 for(let i=0;i<128&&!rt.snapshot.outcome;i++){
   rt.advance(10000);const s=rt.snapshot;
   if(s.ready.party){
     const source=s.party.find(p=>p.key===s.ready.party)!,target=s.enemies.find(alive);
     if(!target)throw new Error('No living original east enemy');
     const ally=s.party.filter(alive).sort((a,b)=>a.hp-b.hp)[0];
     if(ally.hp<=15&&ally.maxHp-ally.hp>=6&&s.inventory?.some(x=>x.id===331&&x.count>0)){
       const a=rt.usePartyItem(res.items,331,ally.key);rt.complete();commands.push({kind:'bandage',source:a.source,target:a.target});
     }else if(source.entityId===435&&(source.mp??0)>=10&&source.skills?.includes(8)){
       const a=rt.useRiceRoll(res.items,target.key);rt.complete();commands.push({kind:'skill',source:a.source,target:a.target,skillId:8});
     }else if(source.entityId===1&&(source.mp??0)>=5&&source.skills?.includes(9)){
       const a=rt.useDuelSkill(res.items,9,target.key);rt.complete();commands.push({kind:'skill',source:a.source,target:a.target,skillId:9});
     }else{
       const a=rt.attackParty(target.key);rt.complete();commands.push({kind:'party',source:a.source,target:a.target});
     }
   }else if(s.ready.enemy){
     const a=rt.actEnemy(res.items);if(a.kind!=='action')throw new Error(a.blocked.reason);
     rt.complete();commands.push({kind:'enemy',source:a.action.source,target:a.action.target});
   }else throw new Error('No original ready actor');
 }
 if(rt.snapshot.outcome!==2||!commands.length)throw new Error('East-road tactic did not win within action budget');
 return commands;
}
/** Commit only a fresh replayed ORC15 all-survivor victory. Actual
 * 46/48 prefix and original @@ are checked; the host reconstructs
 * the reviewed stable Web map/party subset at the reload boundary. */
export function finishFieldVictory(r:FieldEncounter,actors:ContactRun,equipment:readonly (readonly number[])[],skills:readonly (readonly number[])[],
 commands:readonly BattleReplayCommand[],res:CampaignResources){
 const rt=createFieldBattle(r,equipment,skills,res,true),replay=replayOrdinaryPrefix(rt,commands,res.items);
 const result=rt.settlement(),reward=result.reward,old=r.state.battle!,enc=res.battleCatalog!.encounter(r.request.encounterId),status=rt.snapshot,scope=fieldScope(enc.id)!;
 if(result.outcome!==2||!reward||reward.survivors!==2||result.initialCursor!==old.rngCursor||
   result.replayCommands===undefined||!same(result.replayCommands,commands)||
   old.completed.join(',')!==scope.prior||!same(actors.contact,r.contact))
   throw new Error('Actual completed original ORC15 victory required');
 const expected=enc.bindings.map((b,i)=>{
   const a=status.enemies[i],withdrawn=replay.actions.find(q=>q.source===a.key&&q.withdrawal?.kind==='retreat')?.withdrawal;
   if(a.entityId!==b.entityId||a.sceneEntityIndex!==scope.slots[i]||a.withdrawn!==undefined&&a.withdrawn!==true||
      (a.withdrawn?withdrawn?.kind!=='retreat'||a.hp<1||a.entityType!==3:!!a.hp||!(a.flags&4))||
      !result.enemyReset[i].type3OnVictory)throw new Error('Original ORC15 result binding mismatch');
   return {money:withdrawn?.kind==='retreat'?withdrawn.moneyAfter:b.definition.field38&4095,
      experience:withdrawn?.kind==='retreat'?withdrawn.experienceAfter:b.definition.field36};
 });
 if(reward.totalExperience!==expected.reduce((n,e)=>n+e.experience,0)||reward.money!==expected.reduce((n,e)=>n+e.money,0)||
    reward.experiencePerSurvivor!==Math.floor(reward.totalExperience/2)||reward.creativePoints!==enc.rawHeader[6])
   throw new Error('Original withdrawal-adjusted reward mismatch');
 let bag=r.state.inventory.map(i=>({...i}));
 const consumed=replay.actions.filter(a=>a.partyItemUse?.itemId===331).length;
 for(let i=0;i<consumed;i++){const n=exchangeInventory(bag,331,0);if(!n)throw new Error('Missing original bandage');bag=n;}
 if(!same(bag,result.inventoryAfter))throw new Error('Unexpected field battle bag mutation');
 const nextSkills=skills.map(s=>[...s]);
 const slots:ProgressSlot[]=old.slots.map((s,i)=>{
   const q=result.party[i],a=status.party.find(a=>a.sourceSlot===i)!;
   if(q.sourceSlot!==i||q.entityId!==s.entityId||q.maxHp!==s.maxHp||q.eligible!==s.active||a.mp===undefined||a.mp>s.mp||
     (s.active?q.hp<1:q.hp!==s.hp))throw new Error('Original field result roster mismatch');
   const n={...s,hp:q.hp,mp:a.mp,base:[...s.base] as [number,number,number]};
   if(s.active){
     const g=projectGrowth(res.growth.rows(s.entityId),s.level,s.experience,reward.experiencePerSurvivor);
     if(!g.complete||!same(q.growth,g))throw new Error('Original field growth mismatch');
     n.experience=g.experienceAfter&65535;n.level=g.levelAfter;n.maxHp+=g.hpIncrease;n.maxMp+=g.mpIncrease;
     n.base=[s.base[0]+g.attackIncrease,s.base[1]+g.defenseIncrease,s.base[2]+g.rateIncrease];
     for(const learn of g.learning)nextSkills[i]=insertSkillSlot(nextSkills[i],learn.itemId);
     if(n.level>s.level){n.hp=n.maxHp;n.mp=n.maxMp;}
   }
   return n;
 });
 const fresh=beginFieldEncounter(r.snapshot,r.originState,actors,res),vm=fresh.vm;
 const ev=vm.resumeBattlePreview(fresh.request,result);
 const expectedState=cloneScriptState(r.state);expectedState.money+=reward.money;
 if(ev.kind!=='stopped'||vm.trace.at(-1)?.offset!==scope.restore||!ev.reason.includes('0x48')||
    !same(vm.snapshot,expectedState)||!vm.trace.some(t=>t.offset===scope.reward&&t.opcode===0x46)||
    !same(vm.sceneSnapshot!.world.exportEdits(),r.snapshot.world.exportEdits()))
   throw new Error('Actual CHNA9/905 victory prefix failed: '+JSON.stringify(ev));
 // @34587 reloads SM0/MA0; @347C7..347EF writes original party
 // anchors and removes encounter enemies. Use source-verified Web
 // stable poses; not a complete 66-array DOS restore.
 const g=res.loadGrid!(r.snapshot.world.entry(scope.scene)),world=r.snapshot.world.fork(),edit=world.editHeader(scope.header);
 for(const e of result.enemyReset)Object.assign(edit.records[e.sceneEntityIndex!],{field08:3,field20:0});
 for(const e of edit.records)if([323,324,333,334,313,314,315,316].includes(e.field00))e.field08=3; // @2F2C0 before backup
 const player=offsetToTile(g,enc.partyPositions[2]),rice=offsetToTile(g,enc.partyPositions[0]),direction=enc.partyDirection;
 const f=structuredClone(r.snapshot.recruitedFollower!),q=slots[0],calc=calculateEquipment(res.items,q.base,equipment[0]);
 const follower=res.animations.begin(242,direction,r.snapshot.explicitFrames!.find(x=>x.target===0)!.cursor.frame).cursor,rf=follower.frame;
 const lead=res.animations.begin(23,direction,r.snapshot.explicitFrames!.find(x=>x.target==='player')!.cursor.frame,true).cursor;
 res.validateFrame(rf);res.validateFrame(lead.frame);
 if(rf.spriteId!==435||rf.tileOffsetX||rf.tileOffsetY||lead.frame.tileOffsetX||lead.frame.tileOffsetY)throw new Error('Unverified ordinary restore idle pose');
 Object.assign(f,{positionOffset:enc.partyPositions[0],animation:242,delayWord:3,skillSlots:nextSkills[0]});
 Object.assign(f.profile,{hp:q.hp,maxHp:q.maxHp,mp:q.mp,maxMp:q.maxMp,level:q.level,experience:q.experience,base:q.base,
   equipment:[...equipment[0]],calculated:calc.stats,actionId:calc.actionId,effectMask:calc.effectMask});
 edit.prefixValues[0]=f.positionOffset;
 Object.assign(edit.records[0],{field08:17,field10:direction,field11:3,field16:242,field12:381,field20:0,
   field02:rf.frameWord,signed04:rf.offsetY,signed05:rf.offsetX,field06:rf.footprintWidth*256+rf.footprintHeight});
 const restored=restoreContactActors({...r.snapshot,world,previewPlayerTile:player,playerDirection:direction,playerAnimation:23,recruitedFollower:f,
   explicitFrames:[...r.snapshot.explicitFrames!.filter(x=>x.target!==0&&x.target!=='player'&&(typeof x.target!=='number'||!scope.slots.includes(x.target))),
     {target:'player',cursor:lead},{target:0,cursor:follower}],preludePhase:'campaign',captions:[],sounds:[],audioCues:[],cinematicPaths:[],
   cinematicCamera:{x:enc.rawHeader[9],y:enc.rawHeader[10],targetX:enc.rawHeader[9],targetY:enc.rawHeader[10],frame:0}},g,actors,contactBindings(scope.scene),fieldContactResources(res));
 const occ=markInitialOccupancy(g,restored.snapshot.world.entry(scope.scene));
 if(!probeFootprint(occ,player.x,player.y,3,1).allowed||!probeFootprint(occ,rice.x,rice.y,rf.footprintWidth,rf.footprintHeight).allowed)
   throw new Error('Original field restored footprint blocked');
 const state=cloneScriptState({...vm.snapshot,inventory:bag,battle:cloneBattleProgress({...old,
   completed:[...old.completed,`${scope.scene}/${scope.id}`],rngCursor:result.rngCursor,creativePoints:old.creativePoints+reward.creativePoints,slots})});
 const end=new ScriptVM(res.chapters,{chapter:9,kind:'offset',value:scope.end},state,{sceneChapter:2,previewOnly:true});
 const done=end.run();if(done.kind!=='end'||end.trace.at(-1)?.offset!==scope.end||!same(done.state,state))throw new Error('Original field victory terminator not reached');
 return {state:done.state,snapshot:restored.snapshot,actors:restored.run,skills:nextSkills,settlement:result,actions:replay.actions,
   trace:[...vm.trace,...end.trace],consumedBandages:consumed};
}
