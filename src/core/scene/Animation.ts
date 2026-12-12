import {findDomo} from './SceneCatalog.js';
export interface AnimationFrame{
  spriteId:number;frameIndex:number;flipX:boolean;frameWord:number;
  offsetX:number;offsetY:number;tileOffsetX:number;tileOffsetY:number;
  footprintWidth:number;footprintHeight:number;
}
export interface AnimationOverlay{frameIndex:number;flipX:boolean;offsetX:number;offsetY:number}
export interface AnimationSequence{frames:AnimationFrame[];loopStart:number}
export type AnimationSound={kind:'play';id:number;parameter:number}|{kind:'stop';id:number};
export interface AnimationCursor{
  id:number;direction:number;party:boolean;start:number;nextOffset:number;
  frame:AnimationFrame;steps:number;flags:number;cycleEnd:boolean;
}
export type BattleTintRegisters=[number,number,number,number,number,number];
export interface BattleAnimationRegisters{phaseWord:number;movementWord:number;tint?:BattleTintRegisters;renderFlags?:number;
  linkedScreen?:{axis:'x'|'y';copyTarget:boolean}[];videoFills?:number[];
  /** 10A59 pending F159; FFFF restores it in the same draw. */
  savedAnimation?:number;restoredAnimation?:number}
export interface FieldAnimationPresentation{tint?:BattleTintRegisters;renderFlags?:number}
export interface AnimationStep{cursor:AnimationCursor;sounds:AnimationSound[];skippedBattleWords:number[];commands:number[];battleRegisters?:BattleAnimationRegisters;fieldPresentation?:FieldAnimationPresentation}
/** 31E42: AL reload, AH remaining, upper word battle phase. */
export function battleAnimationGate(word:number):{word:number;ready:boolean}{
  if(!Number.isInteger(word)||word<0||word>0xffffffff)throw new Error('Invalid native battle phase word');
  const remaining=(word>>>8)&255;
  return {word:remaining?(word-0x100)>>>0:((word&0xffff00ff)|((word&255)<<8))>>>0,ready:remaining===0};
}


/**
 * Graphics subset shared by @27F48 and @1C756. FD selects WSK,
 * FE low-byte records are skipped by the GF stepper but read by the field renderer.
 * EFFF jumps to an absolute MAPZ-relative address, FFFF loops to start.
 * NPC FC/FB/F9/... have runtime effects, so the graphics reader rejects them.
 * Party FC/FB are skipped by @28037. Timing and other side effects not modeled.
 */
export class AnimationCatalog{
  private readonly data:Uint8Array;
  private readonly v:DataView;
  private battleDescriptorDirectory?:{end:number;starts:number[]};
  constructor(exe:Uint8Array){this.data=findDomo(exe,4);this.v=new DataView(this.data.buffer,this.data.byteOffset,this.data.byteLength);}
  sequence(id:number,direction:number,initialSprite=0,party=false):AnimationSequence{
    if(!Number.isSafeInteger(id)||id<1||id>0x7fff||![0,2,4,6].includes(direction))throw new Error('Invalid animation ID or direction');
    const v=this.v;
    const table=v.getUint32(0,true),address=v.getUint32(table+4*(id-1),true);
    if(v.getUint16(address,true)===0x4647)throw new Error('GF remapping not migrated');
    let pos=v.getUint32(address+2*direction,true),spriteId=initialSprite;
    const start=pos;
    let ox=0,oy=0,tx=0,ty=0,fw=1,fh=1;
    const result:AnimationFrame[]=[];
    const visited=new Map<string,number>();
    for(let steps=0;steps<2048;steps++){
      // A repeated full decoder state yields a stable loop, even if the first
      // iteration changed the inherited resource or frame geometry.
      const key=[pos,spriteId,ox,oy,tx,ty,fw,fh].join('/');
      const prior=visited.get(key);
      if(prior!==undefined){
        if(result.length===prior)throw new Error('Animation loop contains no image frame');
        return {frames:result,loopStart:prior};
      }
      visited.set(key,result.length);
      const word=v.getUint16(pos,true);
      if(word===0xffff){
        // For ordinary sequences beginning with explicit state, the first
        // pass suffices; retain earlier walkCycle test/count behavior.
        if(result.length)return {frames:result,loopStart:0};
        pos=start;continue;
      }
      if(word===0xefff){pos=v.getUint32(pos+2,true);continue;}
      if(word===0xfd){spriteId=v.getUint16(pos+2,true);pos+=4;continue;}
      if((word&255)===0xfe||(party&&(word===0xfc||word===0xfb))){pos+=4;continue;}
      if(word>=0xf0&&word<=0xfc)throw new Error(`Unsupported animation opcode 0x${word.toString(16)}`);
      const parameter=v.getUint16(pos+2,true);
      if(parameter===0x444f)pos+=4;
      else{
        fw=parameter>>>8;fh=parameter&255;
        tx=v.getInt8(pos+4);ty=v.getInt8(pos+5);
        ox=v.getInt8(pos+6);oy=v.getInt8(pos+7);
        pos+=8;
      }
      if(!spriteId)throw new Error('Animation has no WSK resource');
      if(result.length>=512)throw new Error('Animation frame budget exceeded');
      result.push({spriteId,frameIndex:word&0x3ff,frameWord:word,flipX:!!(word&0x8000),
        offsetX:ox,offsetY:oy,tileOffsetX:tx,tileOffsetY:ty,footprintWidth:fw,footprintHeight:fh});
    }
    throw new Error('Animation cycle has no supported terminator');
  }
  /** One call to @1C756/@27F48. Ordinary, noncombat NPC GF remap uses
   * high word zero; combat-dependent GF variants stay outside this API.
   * F9/F8 emit local audio requests, not original AIL channel allocation. */
  startCursor(id:number,direction:number,initial:AnimationFrame,party=false):AnimationCursor{
    if(!Number.isSafeInteger(id)||id<1||id>0xffff||!(id&0x7fff)||![0,2,4,6].includes(direction))
      throw new Error('Invalid explicit animation ID or direction');
    const v=this.v,table=v.getUint32(0,true),address=(n:number)=>v.getUint32(table+4*(n-1),true);
    let resolved=id&0x7fff,p=address(resolved);
    if(!party&&v.getUint16(p,true)===0x4647){
      // @1CBD9, EDX high word 0, first GF entry. The remap target
      // may have FC/FB prefix and EFFF short redirect at descriptor level.
      resolved=v.getUint16(p+2,true);p=address(resolved);
      if([0xfc,0xfb,0xefff].includes(v.getUint16(p,true)))
        throw new Error('GF descriptor prefix/redirect requires original runtime state');
    }
    if(v.getUint16(p,true)===0x4647)throw new Error('Unsupported explicit GF animation');
    const start=v.getUint32(p+2*direction,true);
    return {id,direction,party,start,nextOffset:start,frame:{...initial},steps:0,flags:0,cycleEnd:false};
  }
  /** @1D8DF/@31E85 set high word, @1CBD9 indexes GF[highWord].
   * Explicitly supported contact variant 2 and retreat variant 4; do not
   * guess battle-dependent variants 3/7 or descriptor effects. */
  startContactCursor(id:number,direction:number,initial:AnimationFrame,variant:0|2|4):AnimationCursor{
    if(variant===0)return this.startCursor(id,direction,initial);
    if(![2,4].includes(variant)||!Number.isSafeInteger(id)||id<1||id>0x7fff||![0,2,4,6].includes(direction))
      throw new Error('Unsupported contact animation variant');
    const v=this.v,table=v.getUint32(0,true),addr=(n:number)=>v.getUint32(table+4*(n-1),true);
    const a=addr(id);
    if(v.getUint16(a,true)!==0x4647)throw new Error('Contact variant requires original GF descriptor');
    const resolved=v.getUint16(a+2+variant*2,true),p=addr(resolved);
    if([0x4647,0xfc,0xfb,0xefff].includes(v.getUint16(p,true)))throw new Error('Unreviewed GF variant descriptor');
    const start=v.getUint32(p+2*direction,true);
    return {id,direction,party:false,start,nextOffset:start,frame:{...initial},steps:0,flags:0,cycleEnd:false};
  }
  /** @1CBD9/@1CCF2: a direct GF descriptor ignores the high word.
   * Preserve the map actor's variant register; only remaps index it.
   * The existing bounded contact decoder still rejects unknown prefixes. */
  startMapVariantCursor(id:number,direction:number,initial:AnimationFrame,variant:0|2|4):AnimationCursor{
    if(![0,2,4].includes(variant)||!Number.isInteger(id)||id<1||id>65535||!(id&0x7fff))
      throw new Error('Unsupported map animation variant');
    if(variant===0||!this.isBattleRemap(id))return this.startCursor(id,direction,initial);
    return this.startContactCursor(id,direction,initial,variant);
  }
  /** @2FEF7 selects GF highword2. A direct descriptor ignores
   * that high word; a remapped descriptor uses its second variant.
   * Other combat prefixes still require the full battle callback. */
  startBattleMapCursor(id:number,direction:number,initial:AnimationFrame):AnimationCursor{
    const n=id&0x7fff;
    if(!n||id<1||id>65535||!Number.isInteger(id))throw new Error('Invalid battle map GF');
    const address=this.v.getUint32(this.v.getUint32(0,true)+4*(n-1),true);
    if(this.v.getUint16(address,true)===0x4647)
      return {...this.startContactCursor(n,direction,initial,2),id};
    return this.startCursor(id,direction,initial);
  }
  isBattleRemap(id:number){
    const p=this.v.getUint32(this.v.getUint32(0,true)+4*((id&0x7fff)-1),true);
    return this.v.getUint16(p,true)===0x4647;
  }
  /** MAPZ stores the GF pointer directory before its first
   * descriptor. Zero entries are holes, and physical descriptor
   * order differs from ID order. Use the next distinct pointer
   * to bound extended variant reads, not a fixed eleven-word table. */
  private descriptorDirectory(){
    if(this.battleDescriptorDirectory)return this.battleDescriptorDirectory;
    const v=this.v,start=v.getUint32(0,true),starts=new Set<number>();
    let end=v.byteLength;
    for(let p=start;p+4<=end;p+=4){
      const a=v.getUint32(p,true);
      if(a===0)continue;
      if(a<p+4||a+2>v.byteLength)throw new Error('Invalid original GF directory pointer');
      end=Math.min(end,a);starts.add(a);
    }
    if(end<=start||(end-start)%4!==0||!starts.size)
      throw new Error('Invalid original GF directory boundary');
    return this.battleDescriptorDirectory={end,starts:[...starts].sort((a,b)=>a-b)};
  }
  /** 1CBD9 + 1C756 in combat mode. The variant is the live GF
   * highword, NOT the highword phase of D539. Descriptor FC writes
   * AL without clearing AH; sequence FC clears AH only on change.
   * The caller supplies the already-resolved health variant 2/7.
   * No guessed pending GF switch, linked screen writes or sound mixing. */
  battleStep(id:number,variant:number,direction:number,initial:AnimationFrame,registers:BattleAnimationRegisters,
    previous?:AnimationCursor,normalizeRestoredVariant?:(id:number,variant:number)=>number):AnimationStep{
    if(!Number.isInteger(id)||id<1||id>65535||!(id&0x7fff)||!Number.isInteger(variant)||variant<0||variant>255||![0,2,4,6].includes(direction))
      throw new Error('Invalid native battle GF selector');
    battleAnimationGate(registers.phaseWord);
    if(!Number.isInteger(registers.movementWord)||registers.movementWord<0||registers.movementWord>0xffffffff)
      throw new Error('Invalid native movement word');
    const v=this.v,table=v.getUint32(0,true);
    const address=(n:number)=>{
      if(n<1||n>0x7fff||table+4*n>v.byteLength)throw new Error('Original battle GF index outside data');
      const p=v.getUint32(table+4*(n-1),true);
      if(p<0||p+2>v.byteLength)throw new Error('Original battle GF descriptor outside data');
      return p;
    };
    const r:BattleAnimationRegisters={phaseWord:registers.phaseWord,movementWord:registers.movementWord,
      ...(registers.tint?{tint:registers.tint.slice() as BattleTintRegisters}:{})};
    const resolve=(id:number,variant:number,r:BattleAnimationRegisters)=>{
    let p=address(id&0x7fff);
    if(v.getUint16(p,true)===0x4647){
      // Ordinary actors often have eleven entries; equipment
      // attacks can use extended 11..16 in the same descriptor.
      if(p+24>v.byteLength)throw new Error('Truncated original GF remap');
      if(variant>10){
        const directory=this.descriptorDirectory(),next=directory.starts.find(a=>a>p);
        if(!next||p+2+2*(variant+1)>next)
          throw new Error('Original extended GF variant outside descriptor');
        const selected=v.getUint16(p+2+variant*2,true);
        if(!selected||table+4*selected>directory.end)throw new Error('Original extended GF variant points outside directory');
      }
      let resolved=v.getUint16(p+2+variant*2,true);p=address(resolved);
      for(let n=0;n<32;n++){
        const w=v.getUint16(p,true);
        if(w===0xfc){r.phaseWord=((r.phaseWord&0xffffff00)|(v.getUint16(p+2,true)&255))>>>0;p+=4;continue;}
        if(w===0xfb){r.movementWord=((r.movementWord&0xffff0000)|v.getUint16(p+2,true))>>>0;p+=4;continue;}
        if(w===0xefff){resolved=v.getUint16(p+2,true);p=address(resolved);}
        break;
      }
    }
    if([0x4647,0xfc,0xfb,0xefff].includes(v.getUint16(p,true)))
      throw new Error('Unreviewed original battle GF descriptor prefix');
    const start=v.getUint32(p+2*direction,true);
    if(start+2>v.byteLength)throw new Error('Original battle GF frame pointer outside data');
    return start;
    };
    if(registers.savedAnimation!==undefined){
      if(!Number.isInteger(registers.savedAnimation)||registers.savedAnimation<0||registers.savedAnimation>0xffffffff)
        throw new Error('Invalid original saved animation word');
      r.savedAnimation=registers.savedAnimation;
    }
    const start=resolve(id,variant,r);
    const relative=previous&&previous.id===id&&previous.direction===direction?((previous.nextOffset-previous.start)<<16)>>16:0;
    const cursor:AnimationCursor={id,direction,party:false,start,nextOffset:start+relative,
      frame:{...initial},steps:previous?.steps??0,flags:0,cycleEnd:false};
    return this.step(cursor,r,(word,regs,prior)=>{
      const nextId=word&65535,rawVariant=word>>>16;
      if(!nextId||!(nextId&0x7fff)||rawVariant>255)throw new Error('Invalid restored native GF selector');
      // 1CBD9 re-evaluates 2/7 from HP in the same draw, after
      // FFFF changes F159 and jumps back to 1C77F.
      const nextVariant=normalizeRestoredVariant?.(nextId,rawVariant)??rawVariant;
      const nextStart=resolve(nextId,nextVariant,regs);
      regs.savedAnimation=0;regs.restoredAnimation=(nextId|(nextVariant<<16))>>>0;
      return {...prior,id:nextId,start:nextStart,nextOffset:nextStart};
    });
  }
  begin(id:number,direction:number,initial:AnimationFrame,party=false):AnimationStep{
    return this.step(this.startCursor(id,direction,initial,party));
  }
  /** Restore a saved, noncombat direct-sequence cursor at an image boundary.
   * @1C7D2/27FCC sign-extend the low u16 of the relative byte offset.
   * Replay only for validation; never dispatch reconstructed sound events.
   * The current frame must agree with the saved pose. Step count is local
   * to the validated path, not a lifetime DOS frame counter. */
  restoreSaved(id:number,direction:number,previousDirection:number,relative:number,pose:AnimationFrame,party=false):AnimationCursor{
    if(direction!==previousDirection||!Number.isSafeInteger(relative)||relative<0||relative>65535)
      throw new Error('Saved animation direction/cursor is not a stable word');
    const seed=this.startCursor(id,direction,pose,party);
    // This saved-cursor subset requires the initial resource and full pose
    // to be independently determined from bytecode, not inherited from
    // the very save data that is being validated.
    const v=this.v,first=v.getUint16(seed.start+4,true);
    if(v.getUint16(seed.start,true)!==0xfd||first===0xfd||first===0xffff||first===0xefff||
      (first&255)===0xfe||(first>=0xf0&&first<=0xfc)||v.getUint16(seed.start+6,true)===0x444f)
      throw new Error('Saved animation requires initial FD and full geometry record');
    const target=seed.start+((relative<<16)>>16);
    if(target<0||target+2>this.v.byteLength||target===seed.start)
      throw new Error('Unsupported saved animation restart/bounds');
    let cursor=seed;const seen=new Set<number>();
    for(let i=0;i<512;i++){
      if(seen.has(cursor.nextOffset))break;
      seen.add(cursor.nextOffset);
      cursor=this.step(cursor).cursor;
      if(cursor.nextOffset!==target)continue;
      const fields: (keyof AnimationFrame)[]=['spriteId','frameWord','offsetX','offsetY','footprintWidth','footprintHeight','tileOffsetX','tileOffsetY'];
      if(fields.some(k=>cursor.frame[k]!==pose[k]))throw new Error('Saved animation pose disagrees with cursor');
      return {...cursor,frame:{...pose}};
    }
    throw new Error('Saved animation cursor is not a supported image boundary');
  }
  /** Check address bounds without advancing GF or replaying audio.
   * Engine checkpoints retain exact live cursors, not reconstructed
   * DOS saved offsets. This is a bounds check, not proof of reachability. */
  validateCheckpointCursor(cursor:AnimationCursor){
    for(const p of [cursor.start,cursor.nextOffset])
      if(!Number.isSafeInteger(p)||p<0||p+2>this.v.byteLength)throw new Error('Engine checkpoint GF cursor outside MAPZ');
  }
  step(previous:AnimationCursor,battle?:BattleAnimationRegisters,restart?:(word:number,regs:BattleAnimationRegisters,prior:AnimationCursor)=>AnimationCursor,fieldPresentation=false):AnimationStep{
    const v=this.v,frame={...previous.frame};
    const sounds:AnimationSound[]=[],skippedBattleWords:number[]=[],commands:number[]=[];
    let p=previous.nextOffset,flags=previous.flags,cycleEnd=false;const regs=battle?{...battle}:undefined;
    const field:FieldAnimationPresentation|undefined=fieldPresentation&&!previous.party&&!regs?{}:undefined;
    const finish=():AnimationStep=>{
      if(!frame.spriteId)throw new Error('Explicit animation has no WSK resource');
      return {cursor:{...previous,nextOffset:p,frame,steps:previous.steps+1,flags,cycleEnd},sounds,skippedBattleWords,commands,
        ...(regs?{battleRegisters:regs}:{}),...(field?{fieldPresentation:field}:{})};
    };
    for(let i=0;i<128;i++){
      const word=v.getUint16(p,true);commands.push(word);
      if((word&255)===0xfe){p+=4;continue;}
      if(word===0xfd){frame.spriteId=v.getUint16(p+2,true);p+=4;continue;}
      if(word===0xfc||word===0xfb){
        const value=v.getUint16(p+2,true);
        if(regs){
          if(word===0xfc){
            const low=value&255;
            if(low!==(regs.phaseWord&255))regs.phaseWord=((regs.phaseWord&0xffff0000)|low)>>>0;
          }else regs.movementWord=((regs.movementWord&0xffff0000)|value)>>>0;
        }else skippedBattleWords.push(word,value);
        p+=4;continue;
      }
      if(word===0xffff){
        if(regs?.savedAnimation){
          if(!restart)throw new Error('Original FFFF saved animation needs descriptor owner');
          previous=restart(regs.savedAnimation,regs,previous);
        }
        p=previous.start;continue;
      }
      if(word===0xefff){p=v.getUint32(p+2,true);continue;}
      if(!previous.party&&word===0xfa){flags=(flags|0x20000000)>>>0;p+=2;continue;}
      if((regs||field)&&word===0xf6){
        // @1C916 writes three byte limits and three zero-extended
        // dword factors. These are global tint registers, not RGB
        // pixel values; the renderer is a distinct consumer.
        (regs??field)!.tint=Array.from({length:6},(_,i)=>v.getUint8(p+2+i)) as BattleTintRegisters;
        p+=8;continue;
      }
      if((regs||field)&&word===0xf5){(regs??field)!.renderFlags=0x20000;p+=2;continue;}
      // 1C96E..1C989: fill the entire 320x200 VGA aperture with
      // palette index 15. The separate renderer owns the write.
      if(regs&&word===0xf4){(regs.videoFills??=[]).push(15);p+=2;continue;}
      if(!previous.party&&word===0xf9){
        sounds.push({kind:'play',id:v.getUint16(p+2,true),parameter:v.getUint16(p+4,true)});p+=6;continue;
      }
      if(!previous.party&&word===0xf8){sounds.push({kind:'stop',id:v.getUint16(p+2,true)});p+=4;continue;}
      if(word>=0xf0&&word<=0xfc)throw new Error(`Unsupported explicit animation opcode 0x${word.toString(16)}`);
      const geometry=v.getUint16(p+2,true);
      frame.frameWord=word;frame.frameIndex=word&1023;frame.flipX=!!(word&0x8000);
      if(geometry===0x444f)p+=4;
      else{
        frame.footprintWidth=geometry>>>8;frame.footprintHeight=geometry&255;
        frame.tileOffsetX=v.getInt8(p+4);frame.tileOffsetY=v.getInt8(p+5);
        frame.offsetX=v.getInt8(p+6);frame.offsetY=v.getInt8(p+7);
        p+=8;
        // F3/F2 trailing controls change linked positioning in DOS.
        // Do not silently ignore their effect.
        for(let n=0;;n++){
          const next=v.getUint16(p,true);
          if(next!==0xf3&&next!==0xf2)break;
          if(!regs){
            if(!previous.party)throw new Error('Linked animation position control not migrated');
            break;
          }
          if(n>=128)throw new Error('Original linked-screen control budget exceeded');
          // @1CB29 / @1CB70: zero clears that screen register,
          // any nonzero word copies it from the actor's target slot.
          (regs.linkedScreen??=[]).push({axis:next===0xf3?'x':'y',copyTarget:v.getUint16(p+2,true)!==0});
          commands.push(next);p+=4;
        }
      }
      cycleEnd=v.getUint16(p,true)===0xffff;
      return finish();
    }
    throw new Error('Explicit animation instruction budget exceeded');
  }
  /** 13561/13670..136D0: in non-battle mode the renderer reads
   * consecutive FE records at the current relative PC. They select
   * another image in the same WSK, with signed screen-base offsets.
   * No GF step, sound, random draw or cursor write is performed. */
  fieldOverlays(cursor:AnimationCursor):AnimationOverlay[]{
    const out:AnimationOverlay[]=[];
    let p=cursor.nextOffset;
    if(!Number.isInteger(p)||p<0||p+1>=this.data.length)throw new Error('Invalid original GF overlay PC');
    while(this.data[p]===0xfe){
      if(out.length>=128||p+4>this.data.length)throw new Error('Truncated or excessive original GF overlays');
      const word=this.data[p+1];
      out.push({frameIndex:word&127,flipX:!!(word&128),offsetX:this.v.getInt8(p+2),offsetY:this.v.getInt8(p+3)});
      p+=4;
    }
    return out;
  }
  walkCycle(id:number,direction:0|2|4|6,initialSprite=0):AnimationFrame[]{
    return this.sequence(id,direction,initialSprite,true).frames;
  }
}
export function sequenceFrame(sequence:AnimationSequence,step:number):AnimationFrame{
  if(!sequence.frames.length||sequence.loopStart<0||sequence.loopStart>=sequence.frames.length||!Number.isSafeInteger(step)||step<0)
    throw new Error('Invalid animation sequence');
  const index=step<sequence.frames.length?step:sequence.loopStart+(step-sequence.loopStart)%(sequence.frames.length-sequence.loopStart);
  return sequence.frames[index];
}
