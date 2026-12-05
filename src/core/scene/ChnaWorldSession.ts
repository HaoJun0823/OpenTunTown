import {originalMapLoadRenderControl} from './ChnaPalette.js';
import {OriginalIndexedScroll,type OriginalScrollFrame} from '../graphics/OriginalIndexedScroll.js';
import {projectMoviePortrait,projectScreenText,validMovieDialogueAnchor,type ScreenTextLayer,type ScreenTextStyle} from '../graphics/ScreenText.js';
import type {MapImageArchive} from '../graphics/MapImageArchive.js';
import {MovieArchive,type IndexedMovieFrame} from '../graphics/MovieArchive.js';
import {ChnaBattleSession,type SharedBattleResources,type OrdinaryVictoryPlan,type OrdinaryDefeatPlan} from './ChnaBattleSession.js';
import type {OriginalCdProbe,OriginalMediaState} from '../script/OriginalCdMedia.js';
import {ScriptVM,cloneScriptState,type ScriptState,type VMEvent,type ChnaWorldService} from '../script/ScriptVM.js';
import {resolveScriptId,type ChapterScripts} from '../script/ChapterScripts.js';
import {MapwWorldRuntime,type MapwWorldState,type MapwWorldEvent,type MapwWorldResult,type ChnaLeadPose} from './MapwWorldRuntime.js';
export const CHNA_SHARED_OPS=Object.freeze([1,10,0x15,0x17,0x1c,0x56,0x24,0x29,0x55,0x12,0x13,0x0e,0x0f,0x1e,0x38,0x39,0x3a,0x3b,0x52,0x53,0x36,0x37,0x3c,0x3d,0x3e,0x42,0x2f,2,3,4,5,6,0x58,0x59,0x43,0x6b,0x6a,0x66,7,8,0x44,0x45,0x4d,0x4e,0x26,0x2c,0x2d,0x2e,0x49,0x5f,0x60,0x22,0x65,0x67,0x68,0x73]);
/** One isolated world draft through all supported CHNA operations.
 * No legacy SceneScriptDraft fallback. The complete original script
 * must terminate before the host obtains a committed world. */
export class ChnaWorldSession{
  private staged:MapwWorldState;
  private readonly machine:ScriptVM;
  private readonly history:MapwWorldEvent[]=[];
  private committed=false;
  private combat?:ChnaBattleSession;
  private combatPhase?:'running'|'resolved'|'prepared';
  private victory?:OrdinaryVictoryPlan;
  private defeat?:OrdinaryDefeatPlan;
  private movie?:{id:number;decoder:MovieArchive;next:number;end:number;black:boolean};
  private movieImage?:IndexedMovieFrame;
  private demo?:{images:{frame:IndexedMovieFrame;delayTicks:number}[];next:number};
  private screenLayers:ScreenTextLayer[]=[];
  private lastFieldDraw?:MapwWorldState;
  private indexedScroll?:OriginalIndexedScroll;
  private shiftedFrame?:OriginalScrollFrame;
  private invalidateScroll(){this.lastFieldDraw=undefined;this.indexedScroll=undefined;this.shiftedFrame=undefined;}

  constructor(private readonly runtime:MapwWorldRuntime,private readonly source:MapwWorldState,
    private readonly chapters:ReadonlyMap<number,ChapterScripts>,script:ScriptState,seed:{player?:ChnaLeadPose;camera?:{x:number;y:number};sweepPhase?:number;packedSweeps?:true;controls?:MapwWorldState['chnaControls'];elapsedSubtick?:number;worldSubtick?:number;paletteEffects?:true;party?:MapwWorldState['chnaParty'];presentation?:MapwWorldState['chnaPresentation'];mediaState?:OriginalMediaState;cdProbe?:()=>OriginalCdProbe;loadMovie?:(id:number)=>Uint8Array;validateMoviePortrait?:(spriteId:number,frameIndex:number)=>void;loadPcx?:(id:number)=>IndexedMovieFrame;loadDemoImages?:()=>{frame:IndexedMovieFrame;delayTicks:number}[];loadMapImages?:(id:number)=>MapImageArchive;resetDisplayResources?:()=>void;screenTextStyle?:ScreenTextStyle;captureFieldIndices?:(state:MapwWorldState)=>Uint8Array;framebufferTail?:Uint8Array;instructionLimit?:number}={}){
    const request=source.pendingScript;if(!request||request.scene!==source.entryId||request.slot<5&&request.cause!=='system'&&request.cause!=='region')
      throw new Error('Original CHNA request required');
    const initial=cloneScriptState(script);
    if(initial.flags.length!==source.globals.flags.length||initial.flags.some(f=>!source.globals.flags.includes(f))||
      initial.variables.some((v,i)=>v!==source.globals.variables[i]))throw new Error('CHNA shared state mismatch');
    this.staged=runtime.seedChna(source,seed.player,seed.camera,seed.sweepPhase,{packedSweeps:seed.packedSweeps,controls:seed.controls,elapsedSubtick:seed.elapsedSubtick,worldSubtick:seed.worldSubtick,paletteEffects:seed.paletteEffects,party:seed.party,presentation:seed.presentation});
    if(initial.audio)this.staged={...this.staged,chnaAudio:structuredClone(initial.audio)};
    const sync=(s:ScriptState,rng?:number):MapwWorldState=>({...this.staged,
      globals:{...this.staged.globals,flags:s.flags.slice(),variables:s.variables.slice()},
      ...(rng===undefined?{}:{randomCursor:rng})});
    let followerAliasPending=runtime.hasFollowerIdentityAlias(this.staged);
    const accept=(q:MapwWorldResult)=>{
      if(q.kind==='blocked')throw new Error(q.reason);
      this.staged=q.state;this.history.push(...q.events);
      if(followerAliasPending||q.events.some(e=>e.kind==='edit'&&(e.field&0x7fff)===0))
        followerAliasPending=runtime.hasFollowerIdentityAlias(this.staged);
    };
    const requireRestored=()=>{
      if(this.combatPhase)throw new Error('Original battle restoration must finish before world services');
    };
    const current=()=>this.staged.world.entry(this.staged.entryId);
    const stillImage=(frame:IndexedMovieFrame,demo=false)=>{
      requireRestored();
      const p=this.staged.chnaPalette,present=this.staged.chnaPresentation;
      if(!p||!present)throw new Error('Original still image palette/presentation seed required');
      if(present.mapImageIndex!==undefined&&!present.mapImageReleased)throw new Error('Original still image needs map image release');
      if(frame.indices.length!==64000||frame.palette6.length!==768||frame.palette6.some(v=>v>63))
        throw new Error('Invalid original still image frame');
      const colors=Array.from(frame.palette6);
      // 15EA8 loads 69AE and DAC. Only 6F copies to 6CAE.
      // Do not overwrite the numbered PCX's unrelated fade reference.
      this.staged={...this.staged,chnaPalette:{...p,current:colors.slice(),...(demo?{reference:colors.slice()}: {})},
        chnaPresentation:{...present,mapImageArchive:undefined,mapImageNext:undefined,mapImageIndex:undefined,mapImageReleased:undefined,
          ...(demo?{frameDelay:5,fadeStep:1}:{})}};
      this.invalidateScroll();this.movie=undefined;this.movieImage=structuredClone(frame);this.screenLayers=[];
    };
    const service:ChnaWorldService={
      beforeInstruction:i=>{
        if(followerAliasPending&&!(i.kind==='command'&&runtime.canContinueFollowerIdentityAlias(this.staged,i.opcode,i.operands)))
          throw new Error('Original temporary follower identity alias must be restored before leaving the identity/recruitment transaction');
      },
      chapterChanged:()=>{this.staged={...this.staged,chnaCaptions:undefined};},
      ...(seed.screenTextStyle?{
        setActorCaption:(selector,caption,s,rng)=>{
          requireRestored();
          accept(runtime.chnaSetActorCaption(sync(s,rng),request.slot,selector,caption,
            this.staged.chnaPresentation?.screenTextStyle??seed.screenTextStyle!));
        }
      }:{}),
      ...(seed.screenTextStyle?{
        drawScreenText:request=>{
          requireRestored();
          const p=this.staged.chnaPresentation;
          if(!p)throw new Error('Original screen text presentation seed required');
          if(this.screenLayers.length>=128)throw new Error('Original screen text layer budget exceeded');
          const q=projectScreenText(request,p.screenTextStyle??seed.screenTextStyle!);
          this.lastFieldDraw=undefined;this.indexedScroll=undefined;this.screenLayers.push(q.layer);
          this.staged={...this.staged,chnaPresentation:{...p,screenTextStyle:q.style}};
        }
      }:{}),
      ...(seed.loadDemoImages?{
        beginDemoImages:()=>{
          requireRestored();
          const images=seed.loadDemoImages!();
          if(images.length!==21||images.some(i=>!Number.isInteger(i.delayTicks)||i.delayTicks<1||i.delayTicks>65535))
            throw new Error('Invalid original demo sequence');
          this.demo={images,next:0};return images.length;
        },
        demoImage:index=>{
          const d=this.demo;
          if(!d||d.next!==index||index>=d.images.length)throw new Error('Original demo image ownership mismatch');
          const q=d.images[index];stillImage(q.frame,true);d.next++;
          return q.delayTicks;
        },
        finishDemoImages:()=>{
          const d=this.demo,p=this.staged.chnaPresentation;
          if(!d||d.next!==d.images.length||!p||!this.movieImage)throw new Error('Original demo completion mismatch');
          // 2DAAD clears visible framebuffer then restores saved
          // palette. This host projects the endpoints of the fade;
          // intermediate DOS DAC ticks are not yet reproduced.
          this.movieImage={...this.movieImage,indices:new Uint8Array(64000)};
          this.staged={...this.staged,chnaPresentation:{...p,fadeStep:5}};
          this.demo=undefined;
        }
      }:{}),
      ...(seed.loadMovie?{
        movieDialogue:i=>{
          if(!this.movieImage||!validMovieDialogueAnchor(i))return false;
          if(i.portraitWords.length){
            if(!seed.validateMoviePortrait)return false;
            const portrait=projectMoviePortrait(i);
            seed.validateMoviePortrait(portrait.spriteId,portrait.frameIndex);
          }
          return true;
        },
        beginMovie:(args:number[])=>{
          requireRestored();
          const [id,start,count,mt]=args;
          const p=this.staged.chnaPresentation;
          if(p?.mapImageIndex!==undefined&&(!p.mapImageReleased||start!==0))
            throw new Error('Original map image to movie display release not migrated');
          if(![id,start,count].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=65535)||!count||
             args.length!==3&&!(args.length===4&&mt===0x544d&&start===0))
            throw new Error('Unsupported original movie range');
          if(start===0){
            const decoder=new MovieArchive(seed.loadMovie!(id));
            if(count>decoder.count)throw new Error('Original movie range outside archive');
            this.movie={id,decoder,next:0,end:count,black:mt===0x544d};
          }else{
            const m=this.movie;
            if(!m||m.id!==id||m.next!==m.end||start+count>m.decoder.count)
              throw new Error('Original movie range lacks matching archive/palette');
            // Original 214DB reads only the requested frames, not gap frames.
            m.next=start;m.end=start+count;
          }
        },
        movieFrame:(id:number,index:number)=>{
          const m=this.movie;
          if(!m||m.id!==id||m.next!==index||index>=m.end)throw new Error('Original movie ownership mismatch');
          if(index===0&&!this.staged.chnaPalette)throw new Error('Original movie palette seed required');
          const frame=m.decoder.applyRequested(index);
          if(index===0){
            if(frame.skipped!==0)throw new Error('Original first movie frame needs previous indexed framebuffer');
            const present=this.staged.chnaPresentation;
            if(present?.mapImageIndex!==undefined){
              this.staged={...this.staged,chnaPresentation:{...present,mapImageArchive:undefined,
                mapImageNext:undefined,mapImageIndex:undefined,mapImageReleased:undefined}};
            }
            const p=this.staged.chnaPalette;
            if(!p)throw new Error('Original movie palette seed required');
            const colors=Array.from(frame.palette6);
            this.staged={...this.staged,chnaPalette:{...p,current:m.black?colors.map(()=>0):colors.slice(),
              reference:colors.slice(),fadeBase:colors.slice()}};
          }
          this.invalidateScroll();this.movieImage=frame;this.screenLayers=[];m.next++;
        }
      }:{}),
      ...(seed.loadMapImages?{
        beginMapImages:(count:number)=>{
          requireRestored();
          const p=this.staged.chnaPresentation;
          if(p?.mapImageArchive===undefined||p.mapImageNext===undefined)throw new Error('Original 4A image bank required');
          seed.loadMapImages!(p.mapImageArchive).range(p.mapImageNext,count);
          return {archive:p.mapImageArchive,start:p.mapImageNext};
        },
        mapImageFrame:(archive:number,index:number)=>{
          requireRestored();
          const p=this.staged.chnaPresentation;
          if(p?.mapImageArchive!==archive||p.mapImageNext!==index)throw new Error('Original map image ownership mismatch');
          seed.loadMapImages!(archive).range(index,1);
          this.staged={...this.staged,chnaPresentation:{...p,mapImageIndex:index,mapImageNext:index+1,mapImageReleased:false}};
          this.invalidateScroll();this.movieImage=undefined;this.screenLayers=[];
        }
      }:{}),
      get sceneId(){return current().id;},
      get sceneChapter(){return current().headerByte14;},
      transition:(args,s,rng)=>{
        requireRestored();
        const image=this.staged.chnaPresentation;
        if(seed.loadMapImages&&image?.mapImageIndex!==undefined&&!image.mapImageReleased)
          throw new Error('Original map image display release not migrated');
        accept(runtime.chnaTransition(sync(s,rng),args));
        // @20C66 releases image resource ownership before @1FF86
        // reloads a map through 1537A. The old full-screen image
        // must not survive the destination palette and geometry load.
        // TS controls music, not image ownership.
        if(image?.mapImageIndex!==undefined){
          this.staged={...this.staged,chnaPresentation:{...this.staged.chnaPresentation,
            mapImageArchive:undefined,mapImageNext:undefined,mapImageIndex:undefined,mapImageReleased:undefined}};
        }
        this.invalidateScroll();this.movieImage=undefined;this.screenLayers=[];
        const entry=current();
        if(args[1]===0x5354)return {};
        const audio=[...entry.musicIds,...entry.musicParameters];
        // The scene loader owns both banks. Keep the same native
        // load result in the VM and the shared world, not the old save.
        this.staged={...this.staged,chnaAudio:{current:audio.slice(),saved:audio.slice()}};
        this.history.push({kind:'presentation-request',opcode:0x27,words:audio.slice(),service:'music-configure'});
        return {audio};
      },
      command:(op,args,s,rng)=>{
        if(op===0x71){
          requireRestored();
          const p=this.staged.chnaPalette;
          if(args.length||!p||(p.renderControl&1)||!seed.captureFieldIndices||this.movieImage||this.screenLayers.length||
             this.staged.chnaPresentation?.mapImageIndex!==undefined||(!this.lastFieldDraw&&!this.indexedScroll))
            throw new Error('Original 71 requires an owned indexed field draw');
          if(this.lastFieldDraw){
            const visible=seed.captureFieldIndices(this.lastFieldDraw);
            if(this.indexedScroll)this.indexedScroll.redraw(visible);
            else this.indexedScroll=new OriginalIndexedScroll(visible,seed.framebufferTail);
            this.lastFieldDraw=undefined;
          }
          this.shiftedFrame=this.indexedScroll!.shift();
          this.history.push({kind:'control',opcode:op,words:[]});
          return 'Original indexed scroll · '+this.shiftedFrame.unknownIndices.length+' unknown arena pixels';
        }
        if(op===0x72&&seed.loadPcx){
          stillImage(seed.loadPcx(args[0]));
          this.history.push({kind:'control',opcode:op,words:args.slice()});
          return 'Original numbered PCX '+args[0];
        }
        if(seed.loadMapImages&&[0x50,0x51,0x4a,0x4c].includes(op)){
          requireRestored();
          const p=this.staged.chnaPresentation,palette=this.staged.chnaPalette;
          if(!p||!palette)throw new Error('Original display register and VGA palette required');
          if(op===0x50){
            // 20C5E: OR byte [5234D], 1. Separate from party control.
            this.staged={...this.staged,chnaPalette:{...palette,renderControl:palette.renderControl|1},
              chnaPresentation:{...p,mapImageControl:(p.mapImageControl??0)|1}};
          }else if(op===0x51){
            // 20C66 ORs [5234D] with 2, writes FFFF to the resource
            // usage list and calls 14C27. Reloading immutable resource
            // caches is the Web projection, not an entity/flag reset.
            // The original OR 2 / resource refresh is unconditional
            // with respect to bit0. 156E0 may have cleared bits0/1
            // when replacing a previously released image bank.
            if(p.mapImageIndex===undefined||!seed.resetDisplayResources)
              throw new Error('Original 51 outside owned image display not migrated');
            seed.resetDisplayResources();
            this.staged={...this.staged,chnaPalette:{...palette,renderControl:palette.renderControl|2},
              chnaPresentation:{...p,mapImageControl:(p.mapImageControl??0)|2,mapImageReleased:true}};
          }else if(op===0x4a){
            // 20ACB: load bank and reset native image cursor.
            const a=seed.loadMapImages(args[0]),colors=Array.from(a.palette6);
            this.staged={...this.staged,chnaPalette:{...palette,current:colors.slice(),reference:colors.slice(),fadeBase:colors.slice(),renderControl:originalMapLoadRenderControl(palette.renderControl)},
              chnaPresentation:{...p,mapImageControl:originalMapLoadRenderControl(p.mapImageControl??0),mapImageArchive:args[0],mapImageNext:0,mapImageIndex:undefined,mapImageReleased:false}};
            this.invalidateScroll();this.movieImage=undefined;
          }else{
            if(p.mapImageArchive===undefined)throw new Error('Original 4C image bank required');
            seed.loadMapImages(p.mapImageArchive).range(args[0],1);
            this.staged={...this.staged,chnaPresentation:{...p,mapImageNext:args[0]}};
          }
          this.history.push({kind:'control',opcode:op,words:args.slice()});
          return 'Original map image control 0x'+op.toString(16);
        }
        // 20A19/2103C use the original sample owner independently of
        // 20F8F movie playback. The runtime validates the WAV resource.
        if(!CHNA_SHARED_OPS.includes(op))return undefined;
        if(this.combatPhase==='resolved'||this.combatPhase==='prepared'){
          // 1F5F2/1F75D: numeric header selectors that resolve to the
          // active header use the same live columns as selector 8000.
          // A genuinely remote header is not a live actor selector.
          if(op===0x15&&args[0]!==0x8000&&
             this.staged.world.catalog.headerForSelector(args[0])===current().headerOffset)
            args=[0x8000,...args.slice(1)];
          if(op===0x1c||op===0x56){
            const q=this.combat!.presentation(op,args,request.slot,(slot,dir,gf,prior,evacuated)=>
              runtime.battleMapActorFrame(this.staged,slot,dir,gf,prior,evacuated));
            if(q){
              const {resultSounds,mapEvents,...presentation}=q;
              this.history.push({kind:'battle-presentation',opcode:op,...presentation});
              if(mapEvents)this.history.push(...mapEvents);
              if(resultSounds)for(const sound of resultSounds)this.history.push({kind:'sound',slot:-1,sound});
            }
            return 'Original battle actor GF presentation request';
          }
          if(op===0x15&&args[0]===0x8000&&args[1]===12){
            const q=this.combat!.resultFollowerBehavior(args);
            this.history.push({kind:'battle-result-behavior',...q});
            return 'Original result follower behavior write';
          }
          if(op===0x15&&args[0]===0x8000&&(args[1]&0x7fff)===10){
            const {frames,sounds,...edit}=this.combat!.resultActorDirection(args);
            this.history.push({kind:'battle-result-direction',...edit});
            for(const frame of frames)this.history.push({kind:'frame',slot:edit.slot,frame});
            for(const sound of sounds)this.history.push({kind:'sound',slot:edit.slot,sound});
            return 'Original result actor direction write';
          }
          if(op===0x15&&args[0]===0x8000&&(args[1]&0x7fff)===8){
            const {frames,sounds,mapEvents,...edit}=this.combat!.resultActorType(args);
            this.history.push({kind:'battle-result-type',...edit});
            if(mapEvents)this.history.push(...mapEvents);
            for(const frame of frames)this.history.push({kind:'frame',slot:edit.slot,frame});
            for(const sound of sounds)this.history.push({kind:'sound',slot:edit.slot,sound});
            return 'Original result actor type write';
          }
          if(op===0x15&&args[0]===0x8000&&args[1]===65535){
            const q=this.combat!.resultMapPlacement(args);
            this.history.push(...q.events);
            return 'Original result map actor placement';
          }
          if(op===0x55){
            const q=this.combat!.resultMapFacing(args);
            this.history.push(...q.events);
            return 'Original result map actor horizontal facing';
          }
          if(op===2){
            this.combat!.resultPaletteSubtract(args);
            this.history.push({kind:'palette',opcode:op,words:args.slice()});
            return 'Original result palette subtract';
          }
          if(op===7){
            // 1F317 writes the independent presentation delay word.
            // Preserve the same staged register through 48/25, not
            // the live combat numeric or field actor bank.
            if(args.length!==1||!Number.isInteger(args[0])||args[0]<0||args[0]>65535||!this.staged.chnaPresentation)
              throw new Error('Original result frame delay needs presentation register');
            this.staged={...this.staged,chnaPresentation:{...this.staged.chnaPresentation,frameDelay:args[0]}};
            this.history.push({kind:'control',opcode:op,words:args.slice()});
            return 'Original result presentation delay write';
          }
          if(op===0x52||op===0x53){
            const q=this.combat!.resultPathCommand(op,args);
            const {frames,sounds,mapEvents,...path}=q;
            this.history.push({kind:'battle-result-path',opcode:op,...path});
            if(mapEvents)this.history.push(...mapEvents);
            for(const frame of frames)this.history.push({kind:'frame',slot:q.slot,frame});
            for(const sound of sounds)this.history.push({kind:'sound',slot:q.slot,sound});
            return 'Original result battle actor path';
          }
          if(op===0x0f&&this.combat!.resultDrawAvailable){
            this.combat!.prepareResultDraw();return 'Original result battle draw';
          }
          // The known music/sample release registers are independent
          // of battle actor geometry. Other world operations stay blocked.
          if(op!==0x2c&&op!==0x2d&&op!==0x2e)requireRestored();
        }else requireRestored();
        if(op!==0x0f&&op!==0x1e)accept(runtime.chnaCommand(sync(s,rng),request.slot,op,args));
        return 'Original shared CHNA 0x'+op.toString(16);
      },
      frame:(update,s,rng)=>{
        if(!update&&(this.combatPhase==='resolved'||this.combatPhase==='prepared')&&this.combat?.resultDrawAvailable){
          this.combat.drawResultFrame();
          return {flags:s.flags.slice(),variables:s.variables.slice(),randomCursor:rng};
        }
        requireRestored();
        const p=this.staged.chnaPresentation;
        if(p?.mapImageIndex!==undefined&&!p.mapImageReleased)
          throw new Error('Original map-image release requires display refresh');
        accept(runtime.chnaFrame(sync(s,rng),update));
        if(p?.mapImageIndex!==undefined){
          this.staged={...this.staged,chnaPresentation:{...this.staged.chnaPresentation,
            mapImageArchive:undefined,mapImageNext:undefined,mapImageIndex:undefined,mapImageReleased:undefined}};
        }
        this.movieImage=undefined;this.screenLayers=[];
        // 11E84 bit7 suppresses drawing; bit0 chooses the image-only
        // pass. Never infer an indexed field draw from either mode.
        const control=this.staged.chnaPalette?.renderControl;
        if(seed.captureFieldIndices&&control!==undefined&&!(control&0x81)){
          this.lastFieldDraw=this.staged;this.shiftedFrame=undefined;
        }else if(control===undefined||!(control&0x80))this.invalidateScroll();
        return {flags:this.staged.globals.flags.slice(),variables:this.staged.globals.variables.slice(),randomCursor:this.staged.randomCursor};
      },
      completedBattle:req=>{
        const b=this.combat;
        if(!b||this.combatPhase!=='running'||JSON.stringify(b.request)!==JSON.stringify(req))
          throw new Error('Original battle owner/request mismatch');
        const r=b.result();
        if(!r.inventoryAfter)throw new Error('Original carried inventory result missing');
        this.combatPhase='resolved';
        const globals=b.mapActorGlobals();
        for(const summary of b.mapActorSweeps)this.history.push({kind:'battle-map-sweep',summary});
        this.staged={...this.staged,randomCursor:r.rngCursor,
          ...(b.battleTint?{chnaTint:b.battleTint}:{}),          ...(globals?{globals:{...this.staged.globals,...globals}}:{}),
          ...(b.battleScreenTextStyle&&this.staged.chnaPresentation?{chnaPresentation:{...this.staged.chnaPresentation,screenTextStyle:b.battleScreenTextStyle}}:{}),
          chnaControls:{...this.staged.chnaControls!,control:this.staged.chnaControls!.control|0x14}};
        this.history.push({kind:'battle-result',encounter:r.encounterId,outcome:r.outcome,phase:'resolved',actions:r.actions,rngCursor:r.rngCursor});
        return {outcome:r.outcome,inventory:r.inventoryAfter,rngCursor:r.rngCursor,...globals};
      },
      battleReward:(op,s,rng)=>{
        const b=this.combat;
        if(!b)throw new Error('Original shared victory required');
        if(op===0x46){
          if(this.combatPhase!=='resolved')throw new Error('Original reward preparation must occur once');
          this.victory=b.victoryPlan();this.combatPhase='prepared';
          const r=this.victory.settlement;
          this.history.push({kind:'battle-result',encounter:r.encounterId,outcome:2,phase:'prepared',actions:r.actions,rngCursor:r.rngCursor});
          return {money:s.money};
        }
        if(this.combatPhase!=='prepared'||!this.victory)throw new Error('Original 48 requires 46');
        const money=s.money+this.victory.settlement.reward!.money;
        if(money>99999)throw new Error('Original monetary reward exceeds supported Web range');
        const returning=b.mapEvacuationReturn(this.staged);
        const restored=runtime.restoreOrdinaryBattle(sync(s,rng),{...this.victory,followerBehaviorEdits:b.resultFollowerBehaviors},b.mapPresentationRestores(),b.mapActorOverlays(),b.battleEntryGeometry,b.request.special);
        // 34183 returns the registered actors BEFORE 34587 restores.
        // Publish neither event if the isolated restore was blocked.
        accept(returning?{...restored,events:[{kind:'battle-map-return',encounter:this.victory.encounterId,geometry:returning},...restored.events]}:restored);
        this.combat=undefined;this.combatPhase=undefined;this.victory=undefined;
        return {money,audio:this.staged.chnaAudio};
      },
      battleDefeat:(op,s,rng)=>{
        const b=this.combat;
        if(!b)throw new Error('Original shared defeat required');
        if(op===0x47){
          if(this.combatPhase!=='resolved')throw new Error('Original 47 must occur once after defeat');
          this.defeat=runtime.prepareOrdinaryDefeat(this.staged,grid=>b.defeatPlan(grid));
          this.combatPhase='prepared';
          const r=this.defeat.settlement;
          this.history.push({kind:'battle-retreat',encounter:r.encounterId,...structuredClone(this.defeat.retreat)});
          this.history.push({kind:'battle-result',encounter:r.encounterId,outcome:1,phase:'prepared',actions:r.actions,rngCursor:r.rngCursor});
          return;
        }
        if(this.combatPhase!=='prepared'||!this.defeat)throw new Error('Original defeat 25 requires 47');
        accept(runtime.restoreOrdinaryBattle(sync(s,rng),{...this.defeat,followerBehaviorEdits:b.resultFollowerBehaviors},b.mapPresentationRestores(),b.mapActorOverlays(),b.battleEntryGeometry,b.request.special));
        this.combat=undefined;this.combatPhase=undefined;this.defeat=undefined;
        return this.staged.chnaAudio;
      },
      worldTime:()=>({...this.staged.globals.worldTime}),
      elapsedTime:()=>({...this.staged.globals.elapsedTime}),
      dialoguePresentation:()=>{
        const c=this.staged.chnaControls;
        return {...(c?.dialogueTimer?{timer:c.dialogueTimer}:{}),...(c?.skipDialoguePause?{skipPause:true}:{})};
      },
      dialogueAcknowledged:i=>{
        const c=this.staged.chnaControls;
        if(c?.skipDialoguePause&&(!i.dialogue.autoClose||i.dialogue.tokens.some(t=>t.kind==='page')))
          this.staged={...this.staged,chnaControls:{...c,skipDialoguePause:false}};
      },
      audioChanged:(op,s)=>{
        if(!s.audio)throw new Error('Original audio configuration missing');
        this.staged={...this.staged,chnaAudio:structuredClone(s.audio)};
        this.history.push({kind:'presentation-request',opcode:op,words:s.audio.current.slice(),service:'music-configure'});
      },
      dismissFollower:(id,s,rng)=>{
        requireRestored();
        const q=runtime.chnaDismiss(sync(s,rng),id,s.inventory);accept(q.result);return q.inventory;
      },
      replaceEquipment:(args,s,rng)=>{
        requireRestored();
        const q=runtime.chnaReplaceEquipment(sync(s,rng),args);accept(q.result);return q.matched;
      },
      pathReached:id=>this.combatPhase?this.combat!.resultPathReached(id):runtime.chnaPathReached(this.staged,id),
      inputBranch:()=>{requireRestored();return runtime.chnaInputBranch(this.staged);},
      exitMainLoop:()=>{requireRestored();if(this.staged.chnaTemporaryLead)throw new Error('Original main-loop escape with mounted temporary lead not migrated');},
      cameraValue:axis=>{if(!this.staged.chnaCamera)throw new Error('CHNA camera seed required');return this.staged.chnaCamera[axis];}
    };
    const entry=source.world.entry(source.entryId),address=resolveScriptId(request.reference,entry.headerByte14,source.activeChapter);
    if(address.chapter!==source.activeChapter)this.staged={...this.staged,chnaCaptions:undefined};
    this.machine=new ScriptVM(chapters,address,initial,{sceneChapter:entry.headerByte14,previewOnly:true,
      // Long finite CHNA loops (including draw/update and palette work)
      // can exceed the old 4096-instruction preview budget. The shared
      // transaction owns a larger, still finite, script-independent cap.
      worldTime:{...source.globals.worldTime},instructionLimit:seed.instructionLimit??8192,mediaState:seed.mediaState,cdProbe:seed.cdProbe,random:runtime.scriptRandom(source),worldService:service});
  }
  beginBattle(resources:SharedBattleResources,timedDiagnostic?:import('./OriginalTimedBattleOwner.js').TimedBattleConfig,presentationStyle?:ScreenTextStyle){
    const e=this.machine.event;
    if(this.committed||e?.kind!=='battle'||this.combatPhase)
      throw new Error('Original fresh battle request required');
    const s=this.machine.snapshot,state={...this.staged,
      globals:{...this.staged.globals,flags:s.flags.slice(),variables:s.variables.slice()},
      randomCursor:this.machine.randomCursor};
    const random=this.runtime.scriptRandom(state);
    if(!random)throw new Error('Original battle RNG required');
    const b=new ChnaBattleSession(e,state,s,random.stream,resources,this.runtime,this.chapters,timedDiagnostic,presentationStyle);
    this.invalidateScroll();this.staged=state;this.combat=b;this.combatPhase='running';
    const geometry=b.battleEntryGeometry;
    if(geometry?.evacuated.length)this.history.push({kind:'battle-entry-geometry',encounter:e.encounterId,geometry});
    return b;
  }
  resumeBattle(){
    if(this.combat?.battlePresentationEvent)throw new Error('Original battle presentation still owns battle continuation');
    if(this.combat?.battleCallbackPending)throw new Error('Original timed callback still owns battle continuation');
    return this.machine.resumeSharedBattle();
  }
  /** Explicit host sample: BIOS mouse-button word, not a dialogue
   * acknowledgment or a synthetic result. Menu latch remains the
   * initialized/explicit native register until its UI owner migrates. */
  sampleMouseButtons(buttons:number){
    if(this.committed||!Number.isInteger(buttons)||buttons<0||buttons>65535||!this.staged.chnaInput)
      throw new Error('Invalid original script mouse-button sample');
    this.staged={...this.staged,chnaInput:{...this.staged.chnaInput,mouseButtons:buttons}};
  }
  run(){return this.machine.run();}
  advance(){return this.machine.advance();}
  choose(index:number){return this.machine.choose(index);}
  advanceWorldFrame(){return this.machine.advanceWorldFrame();}
  advanceMovieFrame(){return this.machine.advanceMovieFrame();}
  advanceMapImageFrame(){return this.machine.advanceMapImageFrame();}
  get screenText(){return structuredClone(this.screenLayers);}
  get resultBattleFrame(){return this.combat?.resultVisualFrame;}
  get currentScrollFrame(){return this.shiftedFrame?structuredClone(this.shiftedFrame):undefined;}
  get currentMovieFrame(){return this.movieImage?structuredClone(this.movieImage):undefined;}
  get event(){return this.machine.event;}
  get trace(){return this.machine.trace;}
  get events(){return structuredClone(this.history);}
  /** Incremental presentation read: the caller owns its cursor.
   * Reading a suspended draft or committing it never replays events. */
  presentationEventsSince(cursor:number){
    if(!Number.isInteger(cursor)||cursor<0||cursor>this.history.length)throw new Error('Invalid presentation event cursor');
    return {next:this.history.length,events:structuredClone(this.history.slice(cursor))};
  }
  get scriptDraft(){return this.machine.snapshot;}
  get worldDraft(){return this.runtime.seedChna(this.staged,undefined,undefined);}
  finish():{world:MapwWorldResult;script?:ScriptState}{
    if(this.committed||this.combatPhase||this.machine.event?.kind!=='end')throw new Error('CHNA transaction not at fresh @@');
    // Commit original registers and world state; queued presentation requests
    // do not assert audio driver playback or renderer completion.
    const s=this.machine.snapshot;
    const q=this.runtime.completeChna({...this.staged,globals:{...this.staged.globals,flags:s.flags.slice(),variables:s.variables.slice()},
      ...(this.machine.randomCursor===undefined?{}:{randomCursor:this.machine.randomCursor})},this.machine.activeChapter,this.machine.event.returnMode??'normal');
    if(q.kind==='blocked')return {world:{...q,state:this.source}};
    this.committed=true;return {world:q,script:s};
  }
}
