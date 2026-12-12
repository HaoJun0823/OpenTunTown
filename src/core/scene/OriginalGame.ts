import {readOriginalTravelTiming} from '../graphics/OriginalTravelPlayback.js';
import {readOriginalFieldUiTables} from '../graphics/OriginalFieldUi.js';
import {readOriginalResultTexts,type OriginalResultTexts} from '../graphics/OriginalResultUi.js';
import {createOriginalDaylight,displayFieldDaylight,fieldDaylightBlock} from './OriginalDaylight.js';
import {fieldSystemSettings,setFieldSystemControl,type FieldSystemSetting} from './FieldSystemSettings.js';
import {organizeFieldBag,fieldDiscardOffer,discardFieldBag} from '../item/FieldBag.js';
import {OriginalRecordCatalog,decodeOriginalPdaMap,originalPdaMapPath,readOriginalPdaMapRegions,readOriginalPdaMapAnchors,readOriginalPdaMapDestinations,originalMapTravelDestination,originalMapTravelUnlocked,type OriginalPdaMapImage,type OriginalMapRegion,type OriginalMapAnchor} from '../graphics/OriginalJournalUi.js';
import {fieldAreaRecoveryDefinition,fieldRecoveryDefinition,quoteFieldRecovery,projectFieldRecovery} from '../item/FieldRecovery.js';
import {PdaCombinationCatalog} from '../item/PdaCombination.js';
import {PdaDevelopmentCatalog,readInitialDevelopment,type DevelopmentState} from '../item/PdaDevelopment.js';
import {equipmentCandidates,projectEquipmentExchange} from '../item/EquipmentExchange.js';
import {OriginalBattlePresentation} from '../battle/OriginalBattlePresentation.js';
import type {StatTriplet} from '../item/ItemCatalog.js';
import {composeOriginalFieldFrame,renderOriginalGameFrame,renderOriginalBattleFrame} from './OriginalGameFrame.js';
import {assemblePostRestorePlayback,assembleCommittedVictoryPlayback,type PostRestorePlaybackFrame} from './OriginalVictorySequence.js';
import type {FieldDepthMode} from './OriginalFieldDepth.js';
import {SceneCatalog,offsetToTile} from './SceneCatalog.js';
import type {SceneEntry} from './SceneCatalog.js';
import {SceneWorld} from './SceneWorld.js';
import {AnimationCatalog,type BattleTintRegisters} from './Animation.js';
import {MapwArchive} from './MapwArchive.js';
import {MapwVM} from './MapwVM.js';
import {MapwWorldRuntime,type MapwWorldState,type MapwWorldEvent} from './MapwWorldRuntime.js';
import {ChnaWorldSession} from './ChnaWorldSession.js';
import {readOrdinaryBattleRegisters,type SharedBattleResources,type ChnaBattleSession,type NativeBattleIntent} from './ChnaBattleSession.js';
import {readPartyRegisters,RecruitmentCatalog} from './ChnaParty.js';
import {readEmptyHeroSkillSlots,readRecruitmentRows} from '../battle/RecruitmentSeed.js';
import {OriginalRandom,readRandomStream} from '../battle/OriginalRandom.js';
import {BattleCatalog} from '../battle/BattleCatalog.js';
import {GrowthCatalog} from '../battle/GrowthCatalog.js';
import {ItemCatalog} from '../item/ItemCatalog.js';
import {readOriginalLeData} from '../resource/OriginalLeData.js';
import {fingerprint} from '../save/WebCheckpoint.js';
import {readOriginalDiagnosticDigits,type OriginalDiagnosticDigits} from '../graphics/OriginalDiagnosticDigits.js';
import {readOriginalDrawDiagnostic,type OriginalDrawDiagnosticData} from '../graphics/OriginalDrawDiagnostic.js';
import {readOriginalLookupScratch} from './OriginalLookupScratch.js';
import {readPartyBattleAnimations} from '../battle/PartyBattleAnimations.js';
import {readOriginalInputRegisters,type OriginalInputRegisters} from './OriginalInputRegisters.js';
import type {OriginalLookupScratch} from './OriginalEntityLookup.js';
import {engineResourceIdentity,restoreEngineCheckpoint,saveEngineCheckpoint,type EngineCheckpointState} from '../save/EngineCheckpoint.js';
import {readOriginalScriptRegisters,SM_BASE,SM_LENGTH} from '../save/DosSave.js';
import {readWorldRecoveryClock} from '../time/WorldRecoveryClock.js';
import {ChainFont} from '../graphics/ChainFont.js';
import {originalScreenTextStyle,type ScreenTextStyle} from '../graphics/ScreenText.js';
import {originalPcxPath,readOriginalDemoImages,decodeOriginalPcx} from '../graphics/OriginalPcx.js';
import {MapImageArchive} from '../graphics/MapImageArchive.js';
import {LskArchive} from '../resource/LskArchive.js';
import {DisplayResourceCache} from '../resource/DisplayResourceCache.js';
import {WaveArchive} from '../resource/WaveArchive.js';
import {XmiArchive} from '../resource/XmiArchive.js';
import {animationAudioCue,originalAudioCue,originalFieldRecoveryCue,originalMapTravelCue,originalCreativeRewardCue,originalVictoryRewardCue,originalGrowthMusicCue,type OriginalAudioCue} from './OriginalAudio.js';
import {readOriginalStockMenuTables} from '../battle/OriginalStockMenu.js';
import {readOriginalCommandMenuTables} from '../battle/OriginalCommandMenu.js';
import {readOriginalRowDisplacement,type OriginalRowDisplacement} from '../graphics/OriginalRowDisplacement.js';
import {decodeOriginalMenuSprites} from '../graphics/OriginalMenuSprites.js';
import {SpriteArchive,type IndexedFrame,type NativeFieldDrawRejection} from '../graphics/SpriteArchive.js';
import {loadSceneMap,type SceneMap} from './SceneGraphics.js';
import {ChapterScripts,chapterFilename} from '../script/ChapterScripts.js';
import {cloneScriptState,type ScriptState,type VMEvent} from '../script/ScriptVM.js';
import type {PathDirection} from './CinematicPath.js';

/** Original 14571, 145DC, 145F5. This is the title/bootstrap
 * sequence, NOT a direct jump to a later saved story position. */
export const ORIGINAL_BOOT={entry:5,scripts:[4,2] as const,newGame:[1,500] as const};
export interface OriginalTitleMenu{labels:string[];position:{x:number;y:number};}

export class OriginalGameResources{
  readonly catalog:SceneCatalog;
  readonly animations:AnimationCatalog;
  readonly runtime:MapwWorldRuntime;
  readonly chapters=new Map<number,ChapterScripts>();
  readonly battleResources:SharedBattleResources;
  readonly chainFont?:ChainFont;
  readonly waves?:WaveArchive;
  get fieldRecoveryCue(){return originalFieldRecoveryCue(this.require('TUNTOWN.EXE'));}
  get mapTravelCue(){return originalMapTravelCue(this.require('TUNTOWN.EXE'));}
  get mapTravelTiming(){return readOriginalTravelTiming(this.require('TUNTOWN.EXE'));}
  creativeRewardCue(award:number){return originalCreativeRewardCue(this.require('TUNTOWN.EXE'),award);}
  get victoryRewardCue(){return originalVictoryRewardCue(this.require('TUNTOWN.EXE'));}
  get growthMusicCue(){return originalGrowthMusicCue(this.require('TUNTOWN.EXE'));}
  get creativeRewardPosition(){return readOriginalFieldUiTables(this.require('TUNTOWN.EXE')).creative;}
  readonly music?:XmiArchive;
  readonly initialScreenTextStyle:ScreenTextStyle;
  private resultTextsCache?:OriginalResultTexts;
  get originalResultTexts(){return this.resultTextsCache??=readOriginalResultTexts(this.require('TUNTOWN.EXE'));}
  readonly initialBattleTint:BattleTintRegisters;
  readonly hitNumberOffsets:number[];
  readonly diagnosticDigits:OriginalDiagnosticDigits;
  readonly drawDiagnostic:OriginalDrawDiagnosticData;
  readonly rowDisplacement:OriginalRowDisplacement;
  readonly menuSprites?:SpriteArchive;
  private readonly initial:Uint8Array;
  private readonly demoImages:ReturnType<typeof readOriginalDemoImages>;
  private readonly initialLookupScratch:OriginalLookupScratch;
  private readonly initialInput:OriginalInputRegisters;
  private readonly initialSavedDirection:number;
  private readonly media:{mode:number;currentCode:number;acceptedCode:number};
  private readonly mapArchive:LskArchive;
  private readonly wsk:LskArchive;
  private readonly imageCache=new DisplayResourceCache<number,MapImageArchive>(4,8*1024*1024);
  private readonly mapCache=new DisplayResourceCache<number,SceneMap>(32,16*1024*1024);
  private readonly spriteCache=new DisplayResourceCache<number,SpriteArchive>(128,8*1024*1024);
  private readonly frameCache=new DisplayResourceCache<string,IndexedFrame>(1024,8*1024*1024);
  private readonly files:ReadonlyMap<string,Uint8Array>;
  private checkpointIdentity?:string;
  private developmentCache?:PdaDevelopmentCatalog;
  private combinationCache?:PdaCombinationCatalog;
  private recordCache?:OriginalRecordCatalog;
  private pdaMapCache?:{image:OriginalPdaMapImage;regions:OriginalMapRegion[];anchors:OriginalMapAnchor[];destinations:readonly number[]};
  get recordCatalog(){return this.recordCache??=new OriginalRecordCatalog(this.require('MAPZ.EXE'));}
  get pdaMap(){
    if(!this.pdaMapCache){
      const exe=this.require('TUNTOWN.EXE'),image=decodeOriginalPdaMap(this.require(originalPdaMapPath(exe)));
      const regions=readOriginalPdaMapRegions(exe);
      for(const r of regions)this.battleResources.items.definition(r.itemId);
      const ids=new Set(this.catalog.ids),destinations=readOriginalPdaMapDestinations(exe,regions.length,id=>ids.has(id));
      this.pdaMapCache={image,regions,anchors:readOriginalPdaMapAnchors(exe),destinations};
    }
    return this.pdaMapCache;
  }

  get combinationCatalog(){return this.combinationCache??=new PdaCombinationCatalog(this.require('MAPZ.EXE'),this.battleResources.items);}
  get developmentCatalog(){return this.developmentCache??=new PdaDevelopmentCatalog(this.require('TUNTOWN.EXE'),this.battleResources.items);}
  initialDevelopment(){
    const state=readInitialDevelopment(this.require('TUNTOWN.EXE'));
    this.developmentCatalog.validate(state);return state;
  }
  constructor(files:ReadonlyMap<string,Uint8Array>){
    this.files=new Map(files);
    const exe=this.require('TUNTOWN.EXE'),mapz=this.require('MAPZ.EXE'),orc=this.require('ORC.EXE');
    this.initial=readOriginalLeData(exe,SM_BASE,SM_LENGTH);
    this.demoImages=readOriginalDemoImages(exe);
    this.initialLookupScratch=readOriginalLookupScratch(exe);
    this.diagnosticDigits=readOriginalDiagnosticDigits(exe);
    // The normal player has no mid-draw DOS debug continuation.
    // Keep startup data for the diagnostic description; an explicit
    // SETUP-enabled raster is tested through the separate service.
    this.drawDiagnostic=readOriginalDrawDiagnostic(exe);
    this.initialInput=readOriginalInputRegisters(exe);
    this.initialSavedDirection=new DataView(readOriginalLeData(exe,0x52303,4).buffer).getUint32(0,true);
    // Original 2C17F/F6: three byte maxima and three dword factors.
    const tint=readOriginalLeData(exe,0x55bb8,15),tv=new DataView(tint.buffer,tint.byteOffset,tint.byteLength);
    this.initialBattleTint=[tint[0],tint[1],tint[2],tv.getUint32(3,true),tv.getUint32(7,true),tv.getUint32(11,true)];
    if(this.initialBattleTint.some(n=>n>255))throw new Error('Unsupported initial original tint factors');
    this.rowDisplacement=readOriginalRowDisplacement(exe);
    const digitOffsets=readOriginalLeData(exe,0x5211f,30),dv=new DataView(digitOffsets.buffer,digitOffsets.byteOffset,digitOffsets.byteLength);
    this.hitNumberOffsets=Array.from({length:15},(_,i)=>dv.getInt16(2*i,true));
    if(files.has('MENU.WSK'))this.menuSprites=decodeOriginalMenuSprites(this.require('MENU.WSK'));
    const textStyle=readOriginalLeData(exe,0x58120,3);
    this.initialScreenTextStyle=originalScreenTextStyle(textStyle[0],textStyle[1],textStyle[2]);
    if(files.has('CHAIN.DSK'))this.chainFont=new ChainFont(this.require('CHAIN.DSK'));
    const word=(address:number)=>new DataView(readOriginalLeData(exe,address,4).buffer).getUint32(0,true);
    // Original initialized media registers. No fabricated CD probe.
    this.media={mode:readOriginalLeData(exe,0x56661,1)[0],currentCode:word(0x58268),acceptedCode:word(0x6df8d)};

    this.catalog=new SceneCatalog(this.require('MAPA.EXE'));
    this.animations=new AnimationCatalog(mapz);
    this.mapArchive=new LskArchive(this.require('SMMAP.LSK'));
    this.wsk=new LskArchive(this.require('WSK.LSK'));
    const items=new ItemCatalog(mapz);
    const recruitment=new RecruitmentCatalog(this.initial,new GrowthCatalog(orc),items);
    const waves=this.waves=files.has('WAV.LSK')?new WaveArchive(this.require('WAV.LSK')):undefined;
    this.music=files.has('XMI.LSK')?new XmiArchive(this.require('XMI.LSK')):undefined;
    const vm=new MapwVM(new MapwArchive(this.require('MAPW.EXE')),new MapwArchive(this.require('MAPWA.EXE'),'MAPWA'));
    this.runtime=new MapwWorldRuntime(vm,{loadGrid:e=>this.loadMap(e).grid,
      loadPalette:e=>Array.from(this.loadMap(e).tiles.palette6),animations:this.animations,
      mapTravelDestination:i=>originalMapTravelDestination(this.pdaMap.destinations,i),
      validateFrame:f=>this.frame(f.spriteId,f.frameIndex),
      validateFieldFrame:f=>this.fieldSprite(f.spriteId,f.frameIndex),
      // Compatibility identity of the audited EXE (not authentication).
      // Never assume this raw heap layout for a different build.
      projectProvenScratchFailure:fingerprint(exe)==='6c117-e429b23b',
      frameSize:f=>this.sprite(f.spriteId).nativePointerExtent(f.frameIndex),randomStream:readRandomStream(exe),
      sampleInfo:id=>{if(!waves)throw new Error('Original WAV.LSK required');return waves.sample(id).info;},
      automaticSampleRequestInfo:id=>{if(!waves)throw new Error('Original WAV.LSK required');return waves.automaticRequestInfo(id);},
      recruitment:(id,override)=>recruitment.profile(id,override)});
    this.battleResources={catalog:new BattleCatalog(orc),items,registers:readOrdinaryBattleRegisters(this.initial),partyBattleAnimations:readPartyBattleAnimations(exe),
      rowRaster:{wave:this.rowDisplacement,frameInfo:f=>this.frame(f.spriteId,f.frameIndex)},commandMenuTables:readOriginalCommandMenuTables(exe),stockMenuTables:readOriginalStockMenuTables(exe)};
    for(let i=0;i<=16;i++){const n=chapterFilename(i);if(files.has(n))this.chapters.set(i,new ChapterScripts(this.require(n)));}
    if(!this.chapters.has(1))throw new Error('Original CHNA1.EXE required');
  }
  private require(n:string){const b=this.files.get(n);if(!b)throw new Error('Missing original resource '+n);return b;}
  newGameMedia(){
    if(this.media.mode!==0)throw new Error('Original CD media mode requires an actual media service');
    // 14760 writes 37h before calling ref1 and ref500.
    return {...this.media,acceptedCode:0x37};
  }
  resetDisplayResources(){
    this.mapCache.clear();this.spriteCache.clear();this.frameCache.clear();this.imageCache.clear();
  }
  loadPcx(id:number){return decodeOriginalPcx(this.require(originalPcxPath(id)),id);}
  loadDemoImages(){
    return this.demoImages.map((e,i)=>({frame:decodeOriginalPcx(this.require(e.path),i),delayTicks:e.delayTicks}));
  }
  loadMovie(id:number){return this.require('V'+String(id).padStart(4,'0')+'.LSK');}
  /** Retained decoded-resource payload estimates for a player issue
   * report; no game-state, allocation identity or RNG dependency. */
  displayCacheStats(){
    return {images:this.imageCache.snapshot(),maps:this.mapCache.snapshot(),
      sprites:this.spriteCache.snapshot(),frames:this.frameCache.snapshot()};
  }
  loadMapImages(id:number){
    return this.imageCache.getOrCreate(id,()=>{
      const tiles=this.mapArchive.decode(id),grids=this.mapArchive.decode(id+1);
      return {value:new MapImageArchive(tiles,grids),bytes:tiles.byteLength+grids.byteLength};
    });
  }
  loadMap(e:SceneEntry){
    return this.mapCache.getOrCreate(e.headerOffset,()=>{
      const value=loadSceneMap(this.mapArchive,e),buffers=new Set<ArrayBufferLike>();
      for(const view of [value.tiles.pixels,value.tiles.palette6,value.tiles.metadata,value.grid.cells,
        value.background?.cells,value.foreground?.cells,value.lookup])if(view)buffers.add(view.buffer);
      const bytes=[...buffers].reduce((n,b)=>n+b.byteLength,0)+8*(value.overlays.length+(value.foregroundOverlays?.length??0));
      return {value,bytes};
    });
  }
  private sprite(id:number){
    return this.spriteCache.getOrCreate(id,()=>{
      const raw=this.wsk.decode(id);return {value:new SpriteArchive(raw,`WSK ${id}`),bytes:raw.byteLength};
    });
  }
  frame(id:number,index:number){
    return this.frameCache.getOrCreate(id+':'+index,()=>{
      const value=this.sprite(id).frame(index);
      return {value,bytes:value.indices.byteLength+value.kinds.byteLength};
    });
  }
  /** Distinct from strict frame/extent/battle APIs. The native field
   * draw may return via its diagnostic path without decoding a sprite. */
  fieldSprite(id:number,index:number):{kind:'frame';frame:IndexedFrame}|({kind:'rejected'}&NativeFieldDrawRejection){
    const q=this.sprite(id).nativeFieldDrawRejection(index);
    return q?{kind:'rejected',...q}:{kind:'frame',frame:this.frame(id,index)};
  }
  /** Initialized EXE numeric fields, not a modified SM0. Skill-list
   * offsets are checked against decoded recruitment row boundaries. */
  initialRegisters(){
    const v=new DataView(this.initial.buffer,this.initial.byteOffset,this.initial.byteLength),u=(a:number)=>v.getUint32(a-SM_BASE,true);
    const byOffset=new Map<number,number[]>();let at=0x6da55;
    for(const row of readRecruitmentRows(this.initial)){
      byOffset.set(at+20-0x6d9b1,row.skillSlots);
      at+=(6+row.skillSlots.length)*4;
    }
    const skills=Array.from({length:5},(_,i)=>{
      const p=u(0x6d9b1+4*i);
      if(p===0x28)return readEmptyHeroSkillSlots(this.initial);
      const s=byOffset.get(p);if(!s)throw new Error('Unknown initialized skill-list boundary '+p);return s.slice();
    });
    const party=readPartyRegisters(this.initial,skills),clock=readWorldRecoveryClock(this.initial);
    if(party.count!==0)throw new Error('Pristine executable must have empty follower roster');
    return {party,clock,script:readOriginalScriptRegisters(this.initial).state,randomCursor:u(0x6d7c9),
      delay:u(0x5a720),leadId:u(0x5a741),leadSprite:u(0x5a9c1)>>>16,leadFootprint:u(0x5ab01),
      // Native selectors return EBX=0x2F8 on miss. Read the
      // actual pristine scratch columns, never add a fake map record.
      lookupScratch:{...this.initialLookupScratch},
      chnaInput:{...this.initialInput},savedInteractionDirection:this.initialSavedDirection,
      tone:[0x6ca3f,0x6ca47,0x6ca4f].map(a=>v.getUint16(a-SM_BASE,true)) as [number,number,number]};
  }
  /** Bounded room-load projection. Diagnostic entries start with
   * the same pristine registers, not a fabricated campaign history. */
  seedRoom(entryId:number){
    const i=this.initialRegisters(),entry=this.catalog.entry(entryId),g=this.loadMap(entry).grid;
    const p=offsetToTile(g,entry.spawnOffset);
    if(![0,2,4,6].includes(entry.direction))throw new Error('Unsupported spawn direction');
    const initial={spriteId:i.leadSprite,frameWord:0,frameIndex:0,flipX:false,offsetX:0,offsetY:0,
      tileOffsetX:0,tileOffsetY:0,footprintWidth:i.leadFootprint>>>8,footprintHeight:i.leadFootprint&255};
    const step=this.animations.begin(23,entry.direction,initial,true),f=step.cursor.frame;
    this.frame(f.spriteId,f.frameIndex);
    const player={id:i.leadId,animation:23,direction:entry.direction,frame:f,cursor:step.cursor};
    const camera={x:Math.max(0,Math.min(g.width-40,p.x-18)),y:Math.max(0,Math.min(g.height-25,p.y-12))};
    const s=this.runtime.create(new SceneWorld(this.catalog),entry.id,{flags:i.script.flags,variables:i.script.variables,
      worldTime:{hour:i.clock.hour,minute:i.clock.minute},elapsedTime:{hours:i.clock.elapsedHours,minutes:i.clock.elapsedMinutes},
      mapFlags:entry.flags,palette:{base:i.tone,target:i.tone,transition:0}},
      {offset:entry.spawnOffset,width:f.footprintWidth,height:f.footprintHeight},
      {randomCursor:i.randomCursor,viewportX:camera.x*8,activeChapter:entry.headerByte14,lookupScratch:i.lookupScratch,
        chnaInput:i.chnaInput,savedInteractionDirection:i.savedInteractionDirection});
    const q=this.runtime.activateParty(s,i.party,player);if(q.kind==='blocked')throw new Error(q.reason);
    const world=this.runtime.seedChna(q.state,player,camera,0,{packedSweeps:true,paletteEffects:true,
      controls:{control:i.clock.control},elapsedSubtick:i.clock.elapsedSubtick,worldSubtick:i.clock.subtick,
      presentation:{defaultFrameDelay:i.delay,frameDelay:i.delay,fadeStep:4,cursorGuard:false,
        cursorEnabled:true,hudSuppressed:false,paletteCurrent:i.tone.slice()}});
    // Fresh map activation has the same @14FA4 restore bank as
    // a normal portal, before any CHNA 2A is executed.
    const current=[...entry.musicIds,...entry.musicParameters];
    const script={...i.script,audio:{current,saved:current.slice()}};
    return {world:{...world,chnaAudio:structuredClone(script.audio)},script};
  }
  get engineCheckpointIdentity(){return this.checkpointIdentity??=engineResourceIdentity(this.files);}
  restoreCheckpoint(text:string,captureAudio=false){
    const restored=restoreEngineCheckpoint(text,this.engineCheckpointIdentity,this);
    return new OriginalGameSession(this,restored.mode,restored.world.entryId,captureAudio,restored);
  }
  boot(captureAudio=false){return new OriginalGameSession(this,'boot',ORIGINAL_BOOT.entry,captureAudio);}
  diagnosticRoom(entryId:number,captureAudio=false){return new OriginalGameSession(this,'diagnostic',entryId,captureAudio);}
}
export type OriginalGamePhase='boot'|'menu'|'field'|'script'|'stopped';
export type OriginalFieldItemMode='equipment'|'development'|'manufacture'|'combination';
/** The host owns input, one suspended original transaction, and
 * its numeric battle. All commits are through the same shared VM. */
export class OriginalGameSession{
  private state:MapwWorldState;
  private script:ScriptState;
  private development?:DevelopmentState;
  private itemMode?:OriginalFieldItemMode;
  private recoveryItemId?:number;
  private itemTutorial?:{owner:OriginalBattlePresentation;reference:number;flag:number};
  private chna?:ChnaWorldSession;
  private combat?:ChnaBattleSession;
  private cursor?:{entry:number;next:number;beforeSweep?:true};
  private bootIndex=0;
  private title?:OriginalTitleMenu;
  private startingNewGame=false;
  private phaseValue:OriginalGamePhase;
  private failure?:string;
  private recent:MapwWorldEvent[]=[];
  private done:{scene:number;reference:number;cause:string}[]=[];
  private frames=0;
  private immediateDepth=0;
  private audioQueue:OriginalAudioCue[]=[];
  private chnaAudioCursor=0;
  private battleAudioCursor=0;
  private streamedBattleAudio:import('./Animation.js').AnimationSound[]=[];
  private postRestoreResult?:{kind:'applied'|'fallback';scene:number;encounter:number;reason?:string;returnCandidate?:'applied'|'fallback';returnCandidateReason?:string};
  constructor(readonly resources:OriginalGameResources,readonly mode:'boot'|'diagnostic',entryId:number,private readonly captureAudio=false,restored?:EngineCheckpointState){
    if(restored){
      this.state=restored.world;this.script=restored.script;this.done=restored.completed;this.frames=restored.frames;
      this.development=restored.development?structuredClone(restored.development):undefined;
      this.phaseValue='field';this.bootIndex=4;this.startingNewGame=mode==='boot';
      if(captureAudio&&this.script.audio)this.audioQueue.push({kind:'configure',words:this.script.audio.current.slice()});
      return;
    }
    if(mode==='boot'&&entryId!==ORIGINAL_BOOT.entry)throw new Error('Original board-init entry mismatch');
    const q=resources.seedRoom(entryId);this.state=q.world;this.script=q.script;
    this.phaseValue=mode==='boot'?'boot':'field';
    if(this.captureAudio&&this.script.audio)this.audioQueue.push({kind:'configure',words:this.script.audio.current.slice()});
    if(mode==='boot')this.startBoot();
  }
  private collectAudio(events:readonly MapwWorldEvent[],field=false){
    if(!this.captureAudio)return;
    for(const e of events){
      const cue=originalAudioCue(e);if(cue)this.audioQueue.push(cue);
      // The original 46 preparation publishes exactly one event.
      // Only capture the direct victory request here; optional
      // result-art playback never consumes this transaction.
      if(e.kind==='battle-result'&&e.phase==='prepared'&&e.outcome===2){
        try{const cue=this.resources.victoryRewardCue;
          if(this.resources.waves){this.resources.waves.sample(cue.id);this.audioQueue.push(cue);}
        }catch{/* missing optional audio does not block the original result */}
      }
      if(field&&e.kind==='scene-load'&&e.music==='replace'){
        if(!e.musicWords||e.musicWords.length!==10)throw Error('Missing committed scene-load music words');
        this.audioQueue.push({kind:'configure',words:e.musicWords.slice()});
      }
    }
  }
  private collectScriptAudio(){
    if(!this.captureAudio||!this.chna)return;
    const q=this.chna.presentationEventsSince(this.chnaAudioCursor);
    this.chnaAudioCursor=q.next;this.collectAudio(q.events);
  }
  private collectBattleAudio(){
    if(!this.captureAudio||!this.combat)return;
    const q=this.combat.nativeSoundsSince(this.battleAudioCursor);this.battleAudioCursor=q.next;
    this.audioQueue.push(...q.sounds.map(animationAudioCue));
  }
  /** A committed action can be replayed for display without
   * simulating its rules twice. Transfer exactly its suffix of
   * GF sounds to the visual clock; keep any earlier idle sounds
   * on the normal audio queue. If already consumed, do not replay. */
  drainBattleVisuals(){
    const b=this.combat;if(!b)return [];
    const views=b.drainBattleVisuals();if(!views.length)return views;
    const sounds=views.flatMap(v=>v.sounds);
    const pending=b.nativeSoundsSince(this.battleAudioCursor);
    const start=pending.sounds.length-sounds.length;
    if(this.captureAudio&&start>=0&&JSON.stringify(pending.sounds.slice(start))===JSON.stringify(sounds)){
      this.audioQueue.push(...pending.sounds.slice(0,start).map(animationAudioCue));
      this.battleAudioCursor=pending.next;
    }else for(const v of views)v.sounds=[];
    return views;
  }
  /** Live action presentation, rather than replaying precomputed
   * committed snapshots. Committed idle cues stay on their normal
   * journal. The exact streamed action suffix is acknowledged once
   * on terminal commit, preventing duplicate WAV playback. */
  beginNativeBattleAction(intent:NativeBattleIntent){
    const b=this.combat;if(!b)throw new Error('Original battle not started');
    this.collectBattleAudio();b.beginNativeAction(intent);this.streamedBattleAudio=[];
  }
  stepNativeBattleAction(){
    const b=this.combat;if(!b)throw new Error('Original battle not started');
    let progress:ReturnType<ChnaBattleSession['stepNativeAction']>;
    try{progress=b.stepNativeAction();}
    catch(error){this.streamedBattleAudio=[];throw error;}
    const sounds=progress.views.flatMap(v=>v.sounds);
    if(this.captureAudio){
      this.streamedBattleAudio.push(...sounds);
      this.audioQueue.push(...sounds.map(animationAudioCue));
    }
    if(progress.kind==='finished'){
      if(this.captureAudio&&progress.turn.kind==='action'&&progress.turn.action.phase15){
        const pending=b.nativeSoundsSince(this.battleAudioCursor);
        if(JSON.stringify(pending.sounds)!==JSON.stringify(this.streamedBattleAudio))
          throw new Error('Original streamed battle audio journal mismatch');
        this.battleAudioCursor=pending.next;
      }
      this.streamedBattleAudio=[];this.collectBattleAudio();
    }
    return progress;
  }
  /** Host-only presentation delivery, never a save or VM mutation. */
  drainAudio(){
    this.collectBattleAudio();
    const q=this.audioQueue;this.audioQueue=[];return q;
  }
  get phase(){return this.phaseValue;}
  /** The player may send an interaction only after the suspended
   * remainder of a field scan has been completed. */
  get fieldInputReady(){return this.phaseValue==='field'&&!this.cursor&&!this.itemMode;}
  /** Bounded modern field menu after the original flag50/52
   * unlock. The original menus have separate input/animation clocks.
   * This owner pauses all ordinary field input and commits only the
   * already migrated numeric operations. No fabricated DOS menu state. */
  private fieldItemUnlocked(mode:OriginalFieldItemMode){
    // 25131 tests flag50 before the original combination panel.
    // Keep the existing bounded equipment/development group at 52.
    if(mode==='combination')return this.script.flags.includes(50);
    if(!this.script.flags.includes(52))return false;
    if(mode==='manufacture')return this.script.flags.includes(53)&&
      this.resources.developmentCatalog.unlocked(this.development??this.resources.initialDevelopment()).length>0;
    return mode==='equipment'||mode==='development';
  }
  get fieldItemModes():OriginalFieldItemMode[]{
    return (['equipment','development','manufacture','combination'] as const).filter(m=>this.fieldItemUnlocked(m));
  }
  get fieldItemsAvailable(){return this.checkpointAvailable&&this.fieldItemModes.length>0;}
  get fieldItemMenuOpen(){return !!this.itemMode;}
  get fieldItemTutorialActive(){return !!this.itemTutorial;}
  get fieldItemMenu(){
    if(!this.itemMode||this.phaseValue!=='field')return undefined;
    const catalog=this.resources.developmentCatalog,items=this.resources.battleResources.items,
      state=structuredClone(this.development??this.resources.initialDevelopment()),party=this.state.chnaParty!;
    const counts=new Map(this.script.inventory.map(s=>[s.id,s.count]));
    // UI projection only: list matching pairs that can be selected
    // from the current bag. Match order and eligibility stay in the
    // native recipe catalog; no game-specific recipe whitelist.
    const combinations=this.itemMode==='combination'?this.resources.combinationCatalog.recipes().filter(r=>
      r.selectable&&(counts.get(r.first)??0)>=(r.first===r.second?2:1)&&(counts.get(r.second)??0)>=1):[];
    return {mode:this.itemMode,modes:this.fieldItemModes,recovery:this.recoveryItemId===undefined?undefined:this.fieldRecoveryOffer(this.recoveryItemId),combinations,leadLevel:party.slots[4].level,state,thresholds:catalog.thresholds(),
      products:catalog.unlocked(state).filter(p=>catalog.products().find(r=>r.id===p.id)?.row===p.row).map(p=>catalog.quote(state,p.row)),
      creativePoints:party.creativePoints,money:this.script.money,
      inventory:this.script.inventory.map(x=>({...x,name:items.definition(x.id).name})),
      party:[...Array.from({length:party.count},(_,i)=>i),4].map(slot=>{
        const a=party.slots[slot];return {slot,id:a.id,hp:a.hp,maxHp:a.maxHp,mp:a.mp,maxMp:a.maxMp,level:a.level,portrait:a.field6D871,base:a.base.slice(),calculated:a.calculated.slice(),
          equipment:a.equipment.slice(0,4).map(id=>({id,name:items.definition(id).name})),
          candidates:[0,1,2,3].map(i=>equipmentCandidates(items,this.script.inventory,a.field6D8AD,i).map(id=>({id,name:items.definition(id).name})))};
      })};
  }
  openFieldItems(mode:OriginalFieldItemMode=this.fieldItemUnlocked('development')?'development':'combination'){
    if(!this.fieldItemsAvailable)throw new Error('Original field items require a stable unlocked field');
    this.selectFieldItemMode(mode,true);
  }
  selectFieldItemMode(mode:OriginalFieldItemMode,opening=false){
    if(this.phaseValue!=='field'||this.cursor||this.chna||this.combat||this.itemTutorial||this.recoveryItemId!==undefined||
       !this.fieldItemUnlocked(mode)||(!this.itemMode&&(!opening||!this.fieldItemsAvailable)))
      throw new Error('No available original field item menu');
    const flag=mode==='equipment'?46:mode==='development'?53:mode==='combination'?49:54,
      reference=mode==='equipment'?0x1fe:mode==='development'?0x202:mode==='combination'?0x201:0x203;
    if(this.script.flags.includes(flag)){this.itemMode=mode;return;}
    this.startFieldItemHelp(mode,flag,reference);
  }
  /** Original first-open presentation, separate from the existing
   * backing equipment/development transaction mode. @22DB1,
   * @25C32, @23FC5, @2948B and @29839. No arbitrary script IDs
   * accepted from the host. */
  openFieldPageHelp(page:'bag'|'status'|'records'|'map'|'system'){
    if(this.phaseValue!=='field'||!this.itemMode||this.itemTutorial||this.recoveryItemId!==undefined||this.cursor||this.chna||this.combat)
      throw Error('Original PDA help requires a completed field menu');
    const pair={bag:[43,507],status:[48,512],records:[47,511],map:[1596,531],system:[62,522]}[page];
    if(!pair)throw Error('Unknown original PDA help page');
    const [flag,reference]=pair;
    if(this.script.flags.includes(flag))return false;
    this.startFieldItemHelp(this.itemMode,flag,reference);
    return true;
  }
  private startFieldItemHelp(mode:OriginalFieldItemMode,flag:number,reference:number){
    // Native 24AA7 / 25180 / 265F3 / 271BC set the help flag and call the
    // real CHNA5 panel. Stage the flag until normal @@, not on click.
    const random=this.resources.runtime.scriptRandom(this.state);
    if(!random||!this.resources.chainFont)throw new Error('Original field item tutorial resources missing');
    const sceneChapter=this.state.world.entry(this.state.entryId).headerByte14;
    const script=cloneScriptState({...this.script,flags:[...this.script.flags,flag].sort((a,b)=>a-b)});
    const owner=new OriginalBattlePresentation(this.resources.chapters,reference,this.state.entryId,
      sceneChapter,this.state.activeChapter??sceneChapter,script,random,
      this.state.chnaPresentation?.screenTextStyle??this.resources.initialScreenTextStyle);
    const event=owner.run();
    this.itemMode=mode;this.itemTutorial={owner,reference,flag};this.phaseValue='script';
    if(event.kind==='end')this.finishFieldItemTutorial();
  }
  private finishFieldItemTutorial(){
    const q=this.itemTutorial!,result=q.owner.finish();
    if(result.randomCursor!==this.state.randomCursor||!result.script.flags.includes(q.flag))
      throw new Error('Original field item tutorial publication mismatch');
    this.state={...this.state,globals:{...this.state.globals,flags:result.script.flags.slice()},
      ...(this.state.chnaPresentation?{chnaPresentation:{...this.state.chnaPresentation,screenTextStyle:result.style}}:{})};
    this.script=result.script;this.done.push({scene:this.state.entryId,reference:q.reference,cause:'system'});
    this.itemTutorial=undefined;this.phaseValue='field';
  }
  closeFieldItems(){
    if(this.phaseValue!=='field'||!this.itemMode||this.itemTutorial)throw new Error('No completed original field item menu');
    this.itemMode=undefined;this.recoveryItemId=undefined;
  }
  private requireFieldItemMode(mode:OriginalFieldItemMode,flag:number){
    if(this.phaseValue!=='field'||this.itemMode!==mode||this.itemTutorial||this.recoveryItemId!==undefined||this.cursor||!this.fieldItemUnlocked(mode)||!this.script.flags.includes(flag))
      throw new Error('Original field item operation outside its menu owner');
  }
  allocateDevelopment(group:number,amount=1){
    this.requireFieldItemMode('development',53);
    const q=this.resources.developmentCatalog.allocate(this.development??this.resources.initialDevelopment(),this.state.chnaParty!.creativePoints,group,amount);
    this.state={...this.state,chnaParty:{...this.state.chnaParty!,creativePoints:q.creativePoints}};
    this.development=q.development;return structuredClone(q);
  }
  manufactureDevelopment(row:number,quantity=1){
    this.requireFieldItemMode('manufacture',54);
    const q=this.resources.developmentCatalog.manufacture(this.development??this.resources.initialDevelopment(),this.script.inventory,this.script.money,row,quantity);
    const script=cloneScriptState({...this.script,money:q.money,inventory:q.inventory});
    this.script=script;this.development=q.development;return structuredClone(q);
  }
  combineFieldItems(first:number,second:number){
    this.requireFieldItemMode('combination',49);
    const q=this.resources.combinationCatalog.combine(this.script.inventory,first,second,this.state.chnaParty!.slots[4].level);
    // The original 25463..2549D exchanges two units and output.
    // No CP, money, time or random draw in this transaction.
    const script=cloneScriptState({...this.script,inventory:q.inventory});
    this.script=script;return structuredClone(q);
  }
  equipFieldItem(partySlot:number,equipmentSlot:number,id:number){
    this.requireFieldItemMode('equipment',46);
    const party=structuredClone(this.state.chnaParty!);
    if(!Number.isInteger(partySlot)||!(partySlot===4||partySlot>=0&&partySlot<party.count))
      throw new Error('Original equipment selection requires an active party slot');
    const actor=party.slots[partySlot],q=projectEquipmentExchange(this.resources.battleResources.items,
      this.script.inventory,actor.base as StatTriplet,actor.equipment.slice(0,4),actor.field6D8AD,equipmentSlot,id);
    if(!q.changed)return structuredClone(q);
    actor.equipment=[...q.equipment,actor.equipment[4]];
    actor.calculated=q.after.stats.slice();actor.actionId=q.after.actionId;actor.effectMask=q.after.effectMask;
    const script=cloneScriptState({...this.script,inventory:q.inventory});
    this.state={...this.state,chnaParty:party};this.script=script;return structuredClone(q);
  }
  /** Explicit recovery sub-owner of the already-open field PDA.
   * Viewing a quote is pure; the original 44/508 tutorial is only
   * entered on a request to use a supported item, not bag browsing. */
  private bagOperationReady(){
    return this.phaseValue==='field'&&!!this.itemMode&&!this.itemTutorial&&this.recoveryItemId===undefined&&!this.cursor&&!this.chna&&!this.combat;
  }
  get fieldMapTravelUnlocked(){return originalMapTravelUnlocked(this.script.flags);}
  fieldMapTravelOffer(region:number){
    if(!this.bagOperationReady()||!this.fieldMapTravelUnlocked||!this.resources.runtime.pdaMapTravelAvailable(this.state))return undefined;
    const raw=originalMapTravelDestination(this.resources.pdaMap.destinations,region);
    if(raw===undefined)return undefined;
    const row=this.resources.pdaMap.regions[region],entry=this.state.world.entry(raw/2);
    return {region,raw,entryId:entry.id,name:this.resources.battleResources.items.definition(row.itemId).description,sceneName:entry.name};
  }
  /** Complete the existing ordinary transition atomically before
   * leaving the PDA. An invalid destination leaves the menu and
   * committed checkpoint untouched. No extra world clock tick. */
  travelFieldMap(region:number,emitSample=true){
    const offer=this.fieldMapTravelOffer(region);
    if(!offer)throw Error('Original map travel is unavailable');
    const q=this.resources.runtime.pdaMapTravel(this.state,region);
    if(q.kind!=='advanced')throw Error(q.kind==='blocked'?q.reason:'Unexpected original map travel result');
    const audio=this.captureAudio&&emitSample?this.resources.mapTravelCue:undefined;
    const script=cloneScriptState({...this.script,flags:q.state.globals.flags.slice(),variables:q.state.globals.variables.slice(),
      ...(q.state.chnaAudio?{audio:q.state.chnaAudio}:{})});
    this.state=q.state;this.script=script;this.itemMode=undefined;this.recoveryItemId=undefined;this.recent=q.events;
    if(audio)this.audioQueue.push(audio);
    this.collectAudio(q.events,true);
    return offer;
  }
  /** The original SM initializes @6DF89 to 1 (daylight disabled).
   * Keep absent registers as the historical disabled state. The
   * optional setting is committed only at the ordinary PDA owner. */
  get fieldDaylight(){
    const state=this.state.chnaPresentation?.daylight,block=fieldDaylightBlock(this.state);
    return {enabled:!!state,current:state?.current.slice(),counter:state?.counter,
      target:this.state.globals.palette.target.slice(),interval:this.state.globals.palette.transition,
      applied:!!state&&!block&&this.fieldInputReady,block:block??(this.fieldInputReady?undefined:'menu-or-script')};
  }
  setFieldDaylight(enabled:boolean){
    if(typeof enabled!=='boolean'||!this.bagOperationReady()||!this.state.chnaPresentation)
      throw Error('Daylight setting requires a completed field menu');
    const p={...this.state.chnaPresentation};
    if(enabled)p.daylight??=createOriginalDaylight();else delete p.daylight;
    this.state={...this.state,chnaPresentation:p};
    return this.fieldDaylight;
  }
  get fieldSystemSettings(){
    return fieldSystemSettings(this.state.chnaControls?.control??0);
  }
  setFieldSystemSetting(key:FieldSystemSetting,enabled:boolean){
    if(!this.bagOperationReady()||!this.state.chnaControls)throw Error('Original system setting requires a completed field menu');
    const c=this.state.chnaControls,control=setFieldSystemControl(c.control,key,enabled);
    this.state={...this.state,chnaControls:{...c,control}};
    return this.fieldSystemSettings;
  }
  fieldDiscardOffer(id:number){
    if(!this.bagOperationReady())return undefined;
    return fieldDiscardOffer(this.resources.battleResources.items,this.script.inventory,id);
  }
  organizeFieldInventory(){
    if(!this.bagOperationReady())throw Error('Original bag organization requires a completed field menu');
    const inventory=organizeFieldBag(this.resources.battleResources.items,this.script.inventory);
    this.script=cloneScriptState({...this.script,inventory});
    return inventory.map(s=>({...s}));
  }
  discardFieldItem(id:number){
    if(!this.bagOperationReady())throw Error('Original discard requires a completed field menu');
    const q=discardFieldBag(this.resources.battleResources.items,this.script.inventory,id);
    this.script=cloneScriptState({...this.script,inventory:q.inventory});
    return structuredClone(q);
  }
  fieldRecoveryOffer(id:number){
    if(this.phaseValue!=='field'||!this.itemMode||this.itemTutorial||this.cursor||this.chna||this.combat)return undefined;
    const {items,catalog}=this.resources.battleResources;
    const def=fieldRecoveryDefinition(items,catalog,id)??fieldAreaRecoveryDefinition(items,catalog,id);
    if(!def||!(this.script.inventory.find(s=>s.id===id)?.count??0))return undefined;
    const r=this.resources.runtime.scriptRandom(this.state),party=this.state.chnaParty;
    if(!r||!party)return undefined;
    const random=new OriginalRandom(r.stream,r.cursor);
    return {...def,targets:[4,...Array.from({length:party.count},(_,i)=>i)].map(slot=>quoteFieldRecovery(def,this.script.inventory,party,slot,random))};
  }
  beginFieldRecovery(id:number){
    const offer=this.fieldRecoveryOffer(id);
    if(this.recoveryItemId!==undefined||!offer)throw Error('No supported owned field recovery item');
    // Native 23A36..23A66: flag44 and reference508. The tutorial
    // commits on normal @@, never on the initial click.
    if(!this.script.flags.includes(44))this.startFieldItemHelp(this.itemMode!,44,508);
    this.recoveryItemId=id;
  }
  cancelFieldRecovery(){
    if(this.phaseValue!=='field'||!this.itemMode||this.itemTutorial||this.recoveryItemId===undefined)
      throw Error('No active field recovery selection');
    this.recoveryItemId=undefined;
  }
  useFieldRecovery(slot:number){
    const id=this.recoveryItemId;
    if(id===undefined||!this.script.flags.includes(44))throw Error('Field recovery confirmation requires its completed owner');
    const offer=this.fieldRecoveryOffer(id),r=this.resources.runtime.scriptRandom(this.state);
    if(!offer||!r)throw Error('No supported field recovery target owner');
    const q=projectFieldRecovery(offer,this.script.inventory,this.state.chnaParty!,slot,new OriginalRandom(r.stream,r.cursor));
    const script=cloneScriptState({...this.script,inventory:q.inventory});
    // @23C8E tests the last callback EBP before both the native sound
    // and decrement branch. An area use with a full final slot is
    // deliberately silent even if another party member recovered.
    const cue=this.captureAudio&&q.quote.area?.stockConsumed!==0?this.resources.fieldRecoveryCue:undefined;
    this.state={...this.state,chnaParty:q.party,randomCursor:q.randomCursor};this.script=script;this.recoveryItemId=undefined;
    if(cue)this.audioQueue.push(cue);
    return structuredClone(q.quote);
  }
  /** Host-only modern checkpoint, never an original SM/MA file.
   * No active interpreter, battle or suspended field callback may
   * be serialized as if it had already committed. */
  get checkpointAvailable(){
    const s=this.state;
    return this.fieldInputReady&&!this.chna&&!this.combat&&!s.pendingScript&&!s.fieldRegion&&!s.resumeProximity&&!s.interactionFacing&&!s.chnaLoads&&
      !s.chnaTemporaryLead&&!s.chnaLeadHidden&&!!s.leader&&!!s.chnaLead&&!s.chnaInput?.mouseButtons&&s.chnaPresentation?.mapImageIndex===undefined;
  }
  exportCheckpoint(){
    if(!this.checkpointAvailable)throw new Error('Engine checkpoint requires a completed ordinary field frame');
    return saveEngineCheckpoint({mode:this.mode,world:this.state,script:this.script,frames:this.frames,completed:this.done,
       ...(this.development!==undefined?{development:this.development}:{})},
      this.resources.engineCheckpointIdentity,this.resources);
  }
  get reason(){return this.failure;}
  get event(){return this.itemTutorial?.owner.event??this.combat?.battlePresentationEvent??this.combat?.timedCallbackEvent??this.chna?.event;}
  get battle(){return this.combat;}
  get completedScripts(){return structuredClone(this.done);}
  get frameCount(){return this.frames;}
  get events(){return structuredClone(this.recent);}
  get committedWorld(){return this.resources.runtime.seedChna(this.state,undefined,undefined);}
  get committedScript(){return cloneScriptState(this.script);}
  get displayWorld(){
    const w=this.chna?.worldDraft??this.committedWorld;
    return this.fieldInputReady&&!this.chna&&!this.combat?displayFieldDaylight(w):w;
  }
  get displayScript(){return this.chna?.scriptDraft??this.committedScript;}
  get screenText(){return this.itemTutorial?.owner.screenText??(this.combat?this.combat.battleScreenText:this.chna?.screenText??[]);}
  get resultBattleFrame(){return this.chna?.resultBattleFrame;}
  get preparedVictory(){return this.chna?.preparedVictory;}
  advanceVictoryCreative(skip=false){if(!this.chna)throw Error('No original 48 transaction');return this.chna.advanceVictoryCreative(skip);}
  beginVictoryGrowth(){if(!this.chna)throw Error('No original 48 growth transaction');this.chna.beginVictoryGrowth();}
  advanceVictoryGrowth(){if(!this.chna)throw Error('No original 48 growth transaction');return this.chna.advanceVictoryGrowth();}
  enterVictoryGrowthPage(slot:number,id:number,from:number,to:number){if(!this.chna)throw Error('No original 48 growth transaction');this.chna.enterVictoryGrowthPage(slot,id,from,to);}
  finishVictoryGrowth(){if(!this.chna)throw Error('No original 48 growth transaction');this.chna.finishVictoryGrowth();}

  get restoredVictory(){return this.chna?.restoredVictory;}
  get postRestoreUpdateResult(){return this.postRestoreResult?{...this.postRestoreResult}:undefined;}
  get victoryReturnPreview(){return this.chna?.victoryReturnPreview;}
  get postRestoreUpdatesAvailable(){return this.chna?.postRestoreUpdatesAvailable??false;}
  projectPostRestoreUpdates(){
    if(!this.chna)throw Error('Original post-restore preview has no script owner');
    return this.chna.projectPostRestoreUpdates();
  }
  get preparedDefeat(){return this.chna?.preparedDefeat;}
  get resultPresentationPending(){
    const e=this.chna?.event;return e?.kind==='wait'&&(e.resultPresentation===0x46||e.resultPresentation===0x48||!!e.resultMapRestored);
  }
  get scrollFrame(){return this.chna?.currentScrollFrame;}
  get movieFrame(){return this.chna?.currentMovieFrame;}
  get trace(){return this.itemTutorial?.owner.status.trace??this.chna?.trace??[];}
  get titleMenu(){return this.phaseValue==='menu'&&this.title?structuredClone(this.title):undefined;}
  selectTitle(index:number){
    if(this.phaseValue!=='menu'||!this.title)throw new Error('Original title menu is not active');
    if(index!==0)throw new Error(index===1?'Original save selection not migrated':'Invalid original title choice');
    this.resources.newGameMedia();
    this.startingNewGame=true;this.startBoot();
  }
  private stop(reason:unknown){this.failure=String(reason);this.phaseValue='stopped';}
  private startBoot(){
    const scripts=[...ORIGINAL_BOOT.scripts,...ORIGINAL_BOOT.newGame];
    if(this.bootIndex===ORIGINAL_BOOT.scripts.length&&!this.startingNewGame){
      if(!this.title){this.stop('Original title text was not produced');return;}
      this.phaseValue='menu';return;
    }
    if(this.bootIndex>=scripts.length){this.phaseValue='field';return;}
    this.state={...this.state,pendingScript:{scene:this.state.entryId,slot:0,reference:scripts[this.bootIndex],cause:'system'}};
    this.openScript();
  }
  private openScript(){
    if(this.immediateDepth>=64){this.stop('Original immediate script chain exceeds budget');return;}
    this.immediateDepth++;
    try{
      this.chna=new ChnaWorldSession(this.resources.runtime,this.state,this.resources.chapters,this.script,
        {captureFieldIndices:state=>composeOriginalFieldFrame(this.resources,state).indexed,
         loadMovie:id=>this.resources.loadMovie(id),validateMoviePortrait:(id,index)=>{this.resources.frame(id,index);},loadMapImages:id=>this.resources.loadMapImages(id),
         loadPcx:id=>this.resources.loadPcx(id),loadDemoImages:()=>this.resources.loadDemoImages(),
         resetDisplayResources:()=>this.resources.resetDisplayResources(),
         ...(this.resources.chainFont?{screenTextStyle:this.resources.initialScreenTextStyle}:{}),
         // This resource-only host has no MSCDEX drive. Original
         // mode0 is explicit across every formal script, not just
         // the new-game prefix. Never fake a successful disc probe.
         mediaState:this.resources.newGameMedia(),cdProbe:()=>({kind:'no-drive'}),
         ...(this.mode==='boot'&&this.startingNewGame&&this.bootIndex<4?{instructionLimit:20000}:{})});
      this.chnaAudioCursor=0;
      this.phaseValue=this.mode==='boot'&&this.bootIndex<4?'boot':'script';
      this.accept(this.chna.run());
    }catch(e){this.stop(e);}finally{this.immediateDepth--;}
  }
  private accept(event:VMEvent){
    this.collectScriptAudio();
    if(event.kind==='stopped'){this.stop(event.reason);return;}
    // 145F5 calls ref2; 14680..1477C owns the external menu.
    // The unnumbered 35 text is rendered, not a CHNA 20 choice.
    if(this.mode==='boot'&&this.bootIndex===1&&event.kind==='dialogue'&&event.instruction.opcode===0x35){
      const position=event.instruction.screenPosition,labels=event.text.split('\n').map(s=>s.trim());
      if(!position||labels.length!==2||labels.some(s=>!s)||this.displayWorld.chnaPresentation?.mapImageIndex===undefined){
        this.stop('Unsupported original title menu layout');return;
      }
      this.title={labels,position};
      this.accept(this.chna!.advance());return;
    }
    if(event.kind!=='end')return;
    if(event.returnMode==='main-loop'&&this.mode==='boot'&&this.bootIndex<4){
      this.stop('Original boot main-loop escape not migrated');return;
    }
    const source=this.state,req=source.pendingScript!;
    const result=this.chna!.finish();
    if(result.world.kind==='blocked'||!result.script){this.stop(result.world.reason??'Original transaction did not commit');return;}
    this.recent=[...((req.cause==='region'||req.cause==='interaction'||this.cursor?.beforeSweep)?this.recent:[]),...this.chna!.events,...result.world.events];
    this.done.push({scene:req.scene,reference:req.reference,cause:req.cause});
    this.collectAudio(result.world.events,true);
    this.state=result.world.state;this.script=result.script;
    this.chna=undefined;this.combat=undefined;
    if(event.returnMode==='main-loop'){
      this.cursor=undefined;this.phaseValue='field';return;
    }
    if(this.state.pendingScript){this.openScript();return;}
    if(this.state.fieldRegion){
      const q=this.resources.runtime.continueFieldRegion(this.state);
      if(q.kind==='blocked'){this.stop(q.reason);return;}
      this.collectAudio(q.events,true);
      this.state=q.state;this.recent.push(...q.events);
      if(q.events.some(e=>e.kind==='scene-load')&&q.state.chnaAudio)
        this.script=cloneScriptState({...this.script,audio:q.state.chnaAudio});
      if(q.kind==='script'){this.openScript();return;}
    }
    if(this.mode==='boot'&&this.bootIndex<4){this.bootIndex++;this.startBoot();return;}
    this.phaseValue='field';
    if(this.cursor?.beforeSweep){
      // Region input was dispatched before ANY actor was swept.
      // A new map is safe to start at slot zero; the input is not repeated.
      this.cursor={entry:this.state.entryId,next:0,beforeSweep:true};
    }else if(this.cursor&&(this.cursor.entry!==this.state.entryId||this.recent.some(e=>e.kind==='scene-load'))){
      // @1CEA2 saves ECX (original slot count) and EBX around
      // each MAPW dispatch; @1CF52 reads the reloaded slot's
      // type, then @1CF79 increments EBX and resumes the loop.
      // For one same-header reload with unchanged roster/count
      // and a caller needing no post-dispatch type2/5 GF draw,
      // the next numeric slot remains valid. Cross-header
      // loads/changed counts require separate native evidence.
      const c=this.cursor,loads=this.recent.filter(e=>e.kind==='scene-load'),
        old=source.world.entry(c.entry),next=this.state.world.entry(this.state.entryId),
        prior=old.entities.records[req.slot],returned=next.entities.records[req.slot];
      if(req.cause==='instruction'&&req.scene===c.entry&&source.entryId===c.entry&&
         req.slot>=5&&c.next===req.slot+1&&loads.length===1&&
         loads[0].from===c.entry&&loads[0].to===next.id&&
         loads[0].sourceHeader===old.headerOffset&&loads[0].destinationHeader===old.headerOffset&&
         next.headerOffset===old.headerOffset&&next.entities.records.length===old.entities.records.length&&
         (source.chnaParty?.count??0)===(this.state.chnaParty?.count??0)&&
         prior?.field00===returned?.field00&&prior?.field00!==undefined&&returned&&![2,5].includes(returned.field08)){
        this.cursor={entry:next.id,next:c.next};
      }else{
        this.cursor=undefined;this.stop('Original field sweep continuation across scene load not migrated');
      }
    }
  }
  pointerTarget(x:number,y:number){
    if(!this.fieldInputReady)return undefined;
    return this.resources.runtime.pointerTarget(this.state,x,y);
  }
  private acceptFieldContact(q:ReturnType<MapwWorldRuntime['playerTalk']>){
    if(q.kind==='blocked'){this.stop(q.reason);return;}
    if(q.kind!=='script')return;
    this.collectAudio(q.events,true);
    this.state=q.state;this.recent=q.events;
    this.cursor={entry:this.state.entryId,next:0,beforeSweep:true};this.openScript();
  }
  interact(x:number,y:number){
    if(!this.fieldInputReady)throw new Error('Original interaction requires idle field input');
    this.acceptFieldContact(this.resources.runtime.playerInteract(this.state,x,y));
  }
  talk(){
    if(!this.fieldInputReady)throw new Error('Original keyboard interaction requires idle field input');
    this.acceptFieldContact(this.resources.runtime.playerTalk(this.state));
  }
  mouseMove(x:number,y:number,avoidResidents=false){
    if(!this.fieldInputReady)throw new Error('Original mouse movement requires idle field input');
    const dir=this.resources.runtime.mouseDirection(this.state,x,y);
    if(dir!==undefined)this.tick(dir,avoidResidents);
  }
  /** Input is not replayed on resuming the remainder of a sweep.
   * No clock increment until its final actor has completed. */
  tick(direction?:PathDirection,avoidResidents=false){
    if(this.phaseValue!=='field'||this.itemMode)throw new Error('Field input requires idle field phase without item menu');
    this.recent=[];
    try{
      let state=this.state;const prior:MapwWorldEvent[]=[];
      if(!this.cursor){
        const q=direction===undefined?this.resources.runtime.playerIdle(state):this.resources.runtime.playerStep(state,direction,avoidResidents);
        if(q.kind==='blocked'){this.stop(q.reason);return;}
        this.collectAudio(q.events,true);
        state=q.state;prior.push(...q.events);
        if(q.kind==='script'){
          this.state=state;this.recent=prior;
          this.cursor={entry:state.entryId,next:0,beforeSweep:true};
          this.openScript();return;
        }
      }
      const q=this.resources.runtime.fieldFrame(state,this.cursor?.next??0);
      if(q.kind==='blocked'){this.stop(q.reason);return;}
      this.collectAudio(q.events,true);
      this.state=q.state;this.script=cloneScriptState({...this.script,flags:q.state.globals.flags.slice(),variables:q.state.globals.variables.slice(),
        ...(prior.some(e=>e.kind==='scene-load')&&q.state.chnaAudio?{audio:q.state.chnaAudio}:{})});
      this.recent=[...prior,...q.events];
      if(q.kind==='script'){
        this.cursor={entry:state.entryId,next:q.nextSlot!};
        this.openScript();return;
      }
      this.cursor=undefined;this.frames++;
    }catch(e){this.stop(e);}
  }
  sampleMouseButtons(buttons:number){
    if(!Number.isInteger(buttons)||buttons<0||buttons>65535||!this.state.chnaInput)
      throw new Error('Invalid original mouse-button sample');
    this.state={...this.state,chnaInput:{...this.state.chnaInput,mouseButtons:buttons}};
    if(this.chna)this.chna.sampleMouseButtons(buttons);
  }
  private applyRestoredWait(capture=false){
    const chna=this.chna,e=chna?.event,restored=chna?.restoredVictory;
    if(!chna||e?.kind!=='wait'||!e.resultMapRestored||!restored||chna.postRestoreUpdatesApplied)
      throw Error('Original post-restore acknowledgment has no fresh victory owner');
    const identity={scene:restored.scene,encounter:restored.encounter};
    let candidateFallback:string|undefined;
    if(chna.hasReturnRestoreCandidate)try{
      const receipt=chna.applyReturnRestoreContinuation(capture);
      this.postRestoreResult={kind:'applied',...identity,returnCandidate:'applied'};return receipt;
    }catch(error){
      if(chna.postRestoreUpdatesApplied||chna.event!==e)throw error;
      candidateFallback=String(error);
    }
    const selection=candidateFallback?{returnCandidate:'fallback' as const,returnCandidateReason:candidateFallback}:{};
    try{
      const receipt=chna.applyPostRestoreUpdates(capture);
      this.postRestoreResult={kind:'applied',...identity,...selection};return receipt;
    }catch(error){
      // Never retry a transaction which already published its state.
      if(chna.postRestoreUpdatesApplied||chna.event!==e)throw error;
      this.postRestoreResult={kind:'fallback',...identity,...selection,reason:String(error)};
    }
  }
  /** Confirm once, keep the 48 script suspended, and transfer the exact
   * committed sound suffix to its rendered frame clock. No speculative
   * preview can consume the journal. If raster preparation fails, keep
   * the valid transaction and use the existing immediate audio path. */
  beginPostRestorePlayback(markers:'native'|'subtle'='native',depth:FieldDepthMode='legacy',includeReturn=false,skipUnshown=false):
    {kind:'playback';frames:PostRestorePlaybackFrame[];returnReason?:string}|{kind:'continued';reason?:string}{
    const chna=this.chna,e=chna?.event;
    if(!chna||this.phaseValue==='stopped'||e?.kind!=='wait'||!e.resultMapRestored||chna.postRestoreUpdatesApplied)
      throw Error('No fresh original post-restore playback owner');
    this.collectScriptAudio(); // Earlier cues remain on the ordinary queue.
    // An intentional presentation skip still runs the identical atomic
    // restoration, but needs neither captured frames nor a raster. Suppress
    // only plays from its new committed journal, not prior or subsequent
    // script cues. Preserve stops even when no return visual bank exists.
    if(skipUnshown){
      this.applyRestoredWait();
      if(this.captureAudio){
        const q=chna.presentationEventsSince(this.chnaAudioCursor);
        this.collectAudio(q.events.filter(e=>e.kind!=='sound'||e.sound.kind==='stop'));
        this.chnaAudioCursor=q.next;
      }
      this.accept(chna.advance());return {kind:'continued'};
    }
    let returning:ReturnType<ChnaWorldSession['captureReturnPlayback']>|undefined,returnReason:string|undefined;
    const returnSource=includeReturn?this.displayWorld:undefined;
    if(includeReturn)try{returning=chna.captureReturnPlayback();}catch(error){returnReason=String(error);}
    const receipt=this.applyRestoredWait(true);
    let reason:string|undefined;
    if(receipt)try{
      let frames=assemblePostRestorePlayback(receipt,state=>{
        const f=renderOriginalGameFrame(this.resources,state,undefined,[],true,undefined,undefined,markers,depth);
        if(f.mode!=='map'||f.fieldRasterPartial?.length||f.rejectedFrames?.length)
          throw Error('Post-restore playback has unsupported raster');
        return f.rgba;
      },this.captureAudio);
      const q=this.captureAudio?chna.presentationEventsSince(this.chnaAudioCursor):{next:this.chnaAudioCursor,events:[]};
      const expected=receipt.flatMap(({summary})=>[{kind:'post-restore-map-sweep',summary},...summary.events.filter(e=>e.kind==='sound')]);
      const applied=this.postRestoreResult?.returnCandidate==='applied';
      const prefixLength=applied?q.events.length-expected.length:0;
      const prefix=q.events.slice(0,prefixLength);
      // Audio-disabled sessions do not maintain the incremental cursor.
      if(this.captureAudio&&(prefixLength<0||prefix.some(e=>e.kind!=='sound')||JSON.stringify(q.events.slice(prefixLength))!==JSON.stringify(expected)))
        throw Error('Original post-restore playback journal mismatch');
      let transferredReturn=false;
      if(returning&&returnSource&&applied)try{
        if(this.captureAudio&&JSON.stringify(prefix)!==JSON.stringify(returning.requests.map(r=>r.event)))
          throw Error('Original committed return journal mismatch');
        frames=assembleCommittedVictoryPlayback(returning.frames,returning.sweeps,returning.requests,frames,view=>{
          const f=renderOriginalBattleFrame(this.resources,returnSource,view,[]);
          if(f.partial.length)throw Error(f.partial.join('; '));return f.rgba;
        },this.captureAudio);
        transferredReturn=true;
      }catch(error){returnReason=String(error);}
      else if(includeReturn&&!returnReason)returnReason='Original committed return candidate not applied';
      if(this.captureAudio){
        // Only suppress the ordinary prefix when the entire return+restore
        // raster and exact journal binding succeeded. Otherwise preserve
        // the old immediate audio path, with no second simulation.
        if(!transferredReturn)this.collectAudio(prefix);
        this.chnaAudioCursor=q.next;
      }
      return {kind:'playback',frames,...(returnReason?{returnReason}:{})};
    }catch(error){reason=String(error);}
    // Failure here is either an uncommitted compatibility fallback, or
    // a committed state with no playable raster. Advance exactly once;
    // in particular do not retry the failed projection via advance().
    this.accept(chna.advance());return {kind:'continued',reason};
  }
  advance(choice?:number){
    if(this.itemTutorial&&this.phaseValue==='script'){
      if(choice!==undefined)throw new Error('Original field tutorial is not a choice');
      try{const e=this.itemTutorial.owner.advance();if(e.kind==='end')this.finishFieldItemTutorial();}
      catch(error){this.stop(error);}
      return;
    }
    if(!this.chna||this.phaseValue==='stopped')throw new Error('No active original script');
    try{
      if(this.combat?.battlePresentationEvent){this.combat.advanceBattlePresentation();return;}
      if(this.combat?.timedCallbackEvent){this.combat.advanceTimedInterlude();return;}
      const e=this.chna.event;
      if(e?.kind==='movie')this.accept(this.chna.advanceMovieFrame());
      else if(e?.kind==='map-image')this.accept(this.chna.advanceMapImageFrame());
      else if(e?.kind==='choice'){
        if(choice===undefined)throw new Error('Original choice required');
        this.accept(this.chna.choose(choice));
      }else if(e?.kind==='wait'&&e.requiresWorldUpdate)this.accept(this.chna.advanceWorldFrame());
      else if(e?.kind==='dialogue'||e?.kind==='wait'){
        if(e.kind==='wait'&&e.resultMapRestored&&!this.chna.postRestoreUpdatesApplied)this.applyRestoredWait();
        this.accept(this.chna.advance());
      }
      else throw new Error('Original script is not awaiting input');
    }catch(e){this.stop(e);}
  }
  beginBattle(){
    if(!this.chna||this.combat||this.phaseValue==='stopped')throw new Error('No fresh battle request');
    this.postRestoreResult=undefined;
    const request=this.chna.event;
    const timed=request?.kind==='battle'&&request.interlude?.counter?{kind:'serial-host' as const}:undefined;
    this.combat=this.chna.beginBattle(this.resources.battleResources,timed,
      this.displayWorld.chnaPresentation?.screenTextStyle??this.resources.initialScreenTextStyle);this.battleAudioCursor=0;this.streamedBattleAudio=[];return this.combat;
  }
  resumeBattle(presentVictory=false,presentDefeat=false,presentReward=false,presentRestore=false){
    if(!this.chna||!this.combat||this.phaseValue==='stopped')throw new Error('No owned battle');
    if(this.combat.battlePresentationEvent)throw new Error('Original battle presentation still owns battle continuation');
    if(this.combat.battleCallbackPending)throw new Error('Original timed callback still owns battle continuation');
    this.collectBattleAudio();
    const e=this.chna.resumeBattle(presentVictory,presentDefeat,presentReward,presentRestore);this.combat=undefined;this.accept(e);
  }
}
