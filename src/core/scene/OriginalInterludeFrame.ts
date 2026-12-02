import {OriginalBattleActionRuntime,type BattleActionState} from '../battle/OriginalBattleAction.js';
import {OriginalRandom} from '../battle/OriginalRandom.js';
import {cloneScriptState,type ScriptState} from '../script/ScriptVM.js';
import {battleMapLiveType,type BattleMapDraft,type MapwWorldRuntime} from './MapwWorldRuntime.js';
import {captureOriginalBattleView,type OriginalBattleVisualFrame} from '../battle/OriginalBattleView.js';

/** @34998 -> 2FC56 -> 2FBC1, bounded to the idle/frozen
 * combat GF bank and the existing isolated 2FBCC map owner.
 * The caller must seed the actual inherited 8B2A dispatch slot
 * and enumerate every active combat/effect row. This is not a
 * main scan (31C75), gauge tick, or outer countdown update.
 *
 * Both drafts are returned together. A failed GF, map callback,
 * script register validation or missing slot leaves inputs intact.
 * Only unlocked phase5 effect GF carriers are admitted. Their timer
 * and numeric owner are suspended; impacts/locked phases stay blocked.
 */
export function stageOriginalInterludeFrame(runtime:OriginalBattleActionRuntime,map:MapwWorldRuntime,
 source:BattleActionState,draft:BattleMapDraft,script:ScriptState,random:{stream:Uint8Array;cursor:number}){
 const s=cloneScriptState(script);
 if(!source.screenOrigin||draft.state.viewportX!==source.screenOrigin.x*8||
    draft.state.chnaCamera?.x!==source.screenOrigin.x||draft.state.chnaCamera?.y!==source.screenOrigin.y)
   throw new Error('Original interlude map/combat camera owner mismatch');
 new OriginalRandom(random.stream,random.cursor);
 const bank=source.liveSlots,records=draft.state.world.entry(draft.state.entryId).entities.records;
 const effects=source.interludeEffects??[];
 if(new Set(effects.map(e=>e.poolSlot)).size!==effects.length||
    effects.some(e=>!Number.isInteger(e.poolSlot)||e.poolSlot<0||e.poolSlot>=20||
      !e.native||e.native.phaseWord>>>16!==5||e.native.locked||
      !(e.native.flags&0x80000000)||e.native.flags&0x10200000||
      bank?.[records.length+e.poolSlot]?.type!==7||
      bank[records.length+e.poolSlot].entryFlags!==e.native.flags))
   throw new Error('Original interlude requires passive phase5 effect bank');
 if(!bank||bank.length!==records.length+20||bank.length>200||
    bank.some((r,i)=>r.slot!==i||
      (i>=records.length)!==(r.owner==='effect')||
      r.owner==='map'&&(r.id!==records[i].field00||r.type!==battleMapLiveType(draft,i)||
        !Number.isInteger(r.entryFlags)||r.entryFlags!<0||r.entryFlags!>0xffffffff))||
    new Set(source.actors.map(a=>a.slot)).size!==source.actors.length||
    !Number.isInteger(source.dispatchSlot)||source.dispatchSlot!<0||source.dispatchSlot!>=bank.length||
    // Inherited 8B2A may point to a released physical effect row.
    // sweepOtherActors validates the actual exclusion and ownership.
    source.nativeEffectClock||source.numeric||source.transientEffect||source.impacts?.length||
    bank.some(r=>r.owner==='effect'&&r.type!==3&&
      !(r.type===7&&effects.some(e=>e.poolSlot===r.effectPoolSlot))||
      r.owner==='map'&&!!(r.entryFlags!&0x80000000))||
    source.actors.some(a=>a.phaseWord>>>16||!bank.some(r=>r.slot===a.slot&&r.id===a.id&&r.type===a.type&&
      (r.owner==='party'||r.owner==='enemy')))||
    bank.some(r=>(r.owner==='party'||r.owner==='enemy')&&r.type!==3&&!source.actors.some(a=>a.slot===r.slot)))
   throw new Error('Original interlude 5C requires complete idle combat bank, dispatch and owned passive effects');
 if(JSON.stringify(source.pathPool??{})!==JSON.stringify(draft.state.pathPool??{}))
   throw new Error('Original interlude path pool owner mismatch');
 const q=runtime.sweepOtherActors(source);
 if(q.kind!=='advanced')throw new Error(q.kind==='blocked'?q.reason:'Original interlude GF sweep not completed');
 // @2FC7E excludes the last main dispatch, including an effect
 // slot. Other phase5 rows execute only 31E71 GF; never advance
 // elapsed/repeats/scans or run the periodic-hit callback here.
 for(const e of (q.state.interludeEffects??[]).sort((a,b)=>a.poolSlot-b.poolSlot)){
   const slot=records.length+e.poolSlot;
   if(slot===source.dispatchSlot)continue;
   const g=runtime.advanceEffectGF(e.native!);
   if(g.registers.phaseWord>>>16!==5||g.registers.locked)
     throw new Error('Original interlude GF changed passive effect phase');
   e.native=g.registers;q.state.liveSlots![slot].entryFlags=g.registers.flags;
   q.frames.push(...g.frames);q.sounds.push(...g.sounds);
 }
 const count=source.frameUpdates??0;
 if(!Number.isSafeInteger(count)||count<0||count>=10000)
   throw new Error('Original interlude frame budget exceeded');
 q.state.frameUpdates=count+1;
 // CHNA can change flags/variables before 5C. Start MAPW from
 // those live values, rather than from the entry snapshot.
 const next=map.withBattlePathPool({...draft,state:{...draft.state,
   globals:{...draft.state.globals,flags:s.flags.slice(),variables:s.variables.slice()},
   randomCursor:random.cursor}},q.state.pathPool??{});
 const m=map.battleMapSweep(next,random.cursor);
 const globals=m.draft.state.globals,cursor=m.draft.state.randomCursor!;
 const checked=cloneScriptState({...s,flags:globals.flags,variables:globals.variables});
 new OriginalRandom(random.stream,cursor);
 q.state.pathPool=structuredClone(m.draft.state.pathPool??{});
 // Retain the transient CEF9 map values in the common identity bank.
 for(const r of q.state.liveSlots!)if(r.owner==='map')r.type=battleMapLiveType(m.draft,r.slot);
 const frames=[...q.frames,...m.summary.events.flatMap(e=>e.kind==='frame'?[e.frame]:[])];
 const sounds=[...q.sounds,...m.summary.events.flatMap(e=>e.kind==='sound'?[e.sound]:[])];
 const view=interludeBattleView(runtime,q.state,m.draft,sounds);
 return {combat:q.state,draft:m.draft,frames,sounds,summary:m.summary,view,
   resume:{kind:'advanced' as const,flags:checked.flags,variables:checked.variables,randomCursor:cursor}};
}

/** Read-only visual projection over exactly the same live type
 * column. No field script or numeric combat tick on paint. */
export function interludeBattleView(runtime:OriginalBattleActionRuntime,combat:BattleActionState,draft:BattleMapDraft,
 sounds:Parameters<typeof captureOriginalBattleView>[2]=[]):OriginalBattleVisualFrame{
 const view=captureOriginalBattleView(combat,0,sounds);
 const records=draft.state.world.entry(draft.state.entryId).entities;
 const excluded=new Set(combat.liveSlots?.filter(r=>r.owner!=='map').map(r=>r.slot)??combat.actors.map(a=>a.slot));
 for(const [slot,r] of records.records.entries()){
   if(slot<5||excluded.has(slot)||!r.field00)continue;
   const type=battleMapLiveType(draft,slot);
   if([3,7,8,9,13].includes(type))continue;
   const frame=draft.state.actors[slot]?.pose;if(!frame)continue;
   const position=records.prefixValues[slot],screen=runtime.screenBase(position,view.camera);
   view.actors.push({slot,type,position,screenX:screen.x,screenY:screen.y,frame:{...frame},renderFlags:0});
 }
 view.palette??=structuredClone(draft.state.chnaPalette);
 return view;
}


/** Route a first-match CHNA selector through the same physical ID
 * registry. No duplicate shadow of a combat actor in the map draft.
 * All-match edits and unknown appended IDs stay fail-closed.
 */
export function stageOriginalInterludeCommand(runtime:OriginalBattleActionRuntime,map:MapwWorldRuntime,
 source:BattleActionState,draft:BattleMapDraft,opcode:number,args:number[]){
 const bank=source.liveSlots;
 if(!bank||bank.some((r,i)=>r.slot!==i)||args.some(n=>!Number.isInteger(n)||n<0||n>65535))
   throw new Error('Original interlude command requires physical ID bank and words');
 const [a,b,id]=args;
 if(opcode===0x15){
   if(a!==0x8000||id&0x8000||!(b===0x8008&&args.length===4||b===65535&&args.length===5))
     throw new Error('Original interlude mixed/all record edit not migrated');
 }else if(![0x1c,0x56,0x52,0x53].includes(opcode)||
   args.length!==(opcode===0x1c?2:opcode===0x52?3:1)||a===65535)
   throw new Error('Original interlude command operands not migrated');
 const selector=opcode===0x15?id:a;
 const row=bank.find(r=>r.id===selector);
 if(!row||row.owner==='effect'||row.slot<5)
   throw new Error('Original interlude command requires bound map/enemy ID');
 if(JSON.stringify(source.pathPool??{})!==JSON.stringify(draft.state.pathPool??{}))
   throw new Error('Original interlude path pool owner mismatch');
 if(row.owner==='map'){
   if(!source.screenOrigin||draft.state.viewportX!==source.screenOrigin.x*8||
      draft.state.chnaCamera?.x!==source.screenOrigin.x||draft.state.chnaCamera?.y!==source.screenOrigin.y)
     throw new Error('Original interlude map/combat camera owner mismatch');
   const q=map.battleInterludeMapCommand(draft,bank.filter(r=>r.owner!=='map').map(r=>r.slot),opcode,args);
   if(q.slots.length!==1||q.slots[0]!==row.slot)throw new Error('Original interlude physical ID mismatch');
   const combat=structuredClone(source);
   combat.liveSlots![row.slot].type=battleMapLiveType(q.draft,row.slot);
   combat.pathPool=structuredClone(q.draft.state.pathPool??{});
   return {combat,draft:q.draft,slots:q.slots,events:q.events,
     frames:q.events.flatMap(e=>e.kind==='frame'?[e.frame]:[]),
     sounds:q.events.flatMap(e=>e.kind==='sound'?[e.sound]:[])};
 }
 const actor=source.actors.find(a=>a.slot===row.slot);
 if(!actor||actor.id!==row.id||actor.type!==row.type||actor.phaseWord>>>16||
    !(actor.flags&0x04000000)||actor.flags&0x10200000)
   throw new Error('Original interlude requires frozen combat row');
 const q=opcode===0x1c||opcode===0x56?runtime.animation(source,selector,opcode===0x1c?b:undefined):
   opcode===0x15&&b===0x8008?runtime.typeEdit(source,selector,args[3]):
   opcode===0x52&&b!==65535?runtime.interludePath(source,row.slot,'search',(b+65536*id)>>>0):
   opcode===0x53?runtime.interludePath(source,row.slot,'step'):undefined;
 if(!q||q.kind!=='advanced')throw new Error(q?.kind==='blocked'?q.reason:'Original interlude combat command not migrated');
 if(q.state.actors.some(a=>a.phaseWord>>>16))
   throw new Error('Original interlude combat command changed unowned phase');
 const next=map.withBattlePathPool(draft,q.state.pathPool??{});
 return {combat:q.state,draft:next,slots:[row.slot],events:[],frames:q.frames,sounds:q.sounds};
}
export function originalInterludePathReached(map:MapwWorldRuntime,source:BattleActionState,draft:BattleMapDraft,id:number){
 const bank=source.liveSlots,row=bank?.find(r=>r.id===id);
 if(!row||row.slot<5||row.owner==='effect')throw new Error('Original interlude path ID not bound');
 if(row.owner==='map')return map.battleInterludeMapPathReached(draft,bank!.filter(r=>r.owner!=='map').map(r=>r.slot),id);
 const a=source.actors.find(a=>a.slot===row.slot);
 if(!a||a.id!==id)throw new Error('Original interlude combat path ID mismatch');
 return a.position===a.target;
}
