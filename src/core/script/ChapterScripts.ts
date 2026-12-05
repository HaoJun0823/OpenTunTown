/**
 * Original CHNA*.EXE files are read as data, never executed.
 * @0x1F043 loads at scriptBase-0x200; @0x1EFD7 indexes u16 offsets.
 * All 15 supplied chapter files have a 1700-word directory after the MZ header.
 */
export const CHAPTER_HEADER_SIZE=0x200;
export const CHAPTER_ENTRY_COUNT=1700;
export const SCRIPT_END=0x4040;
export class ChapterScripts{
  readonly data:Uint8Array;
  readonly view:DataView;
  constructor(exe:Uint8Array){
    if(exe.length<CHAPTER_HEADER_SIZE+CHAPTER_ENTRY_COUNT*2||exe[0]!==0x4d||exe[1]!==0x5a)
      throw new Error('Invalid CHNA data file');
    this.data=exe.subarray(CHAPTER_HEADER_SIZE);
    this.view=new DataView(this.data.buffer,this.data.byteOffset,this.data.byteLength);
    if(this.data.length>65536||this.view.getUint16(this.data.length-2,true)!==0xffff)
      throw new Error('Invalid CHNA payload boundary');
    for(let i=0;i<CHAPTER_ENTRY_COUNT;i++)this.entryOffset(i);
  }
  entryOffset(index:number):number{
    if(!Number.isSafeInteger(index)||index<0||index>=CHAPTER_ENTRY_COUNT)throw new RangeError('Chapter script index out of range');
    const offset=this.view.getUint16(index*2,true);
    if(offset<CHAPTER_ENTRY_COUNT*2||offset+2>this.data.length)throw new Error(`Invalid script offset ${offset}`);
    return offset;
  }
  word(offset:number):number{
    if(!Number.isSafeInteger(offset)||offset<CHAPTER_ENTRY_COUNT*2||offset+2>this.data.length)throw new RangeError('Script cursor outside bytecode');
    return this.view.getUint16(offset,true);
  }
}

/** Original resolver @0x1EFD7.
 * IDs >= 2200 are direct byte addresses in the already-loaded chapter.
 * activeChapter must be supplied for those IDs; a scene chapter alone is insufficient.
 */
export type ScriptAddress={chapter:number;kind:'index'|'offset';value:number};
export function resolveScriptId(id:number,sceneChapter:number,activeChapter?:number):ScriptAddress{
  if(!Number.isSafeInteger(id)||id<0||id>0xffff)throw new RangeError('Invalid script ID');
  if(id>=0x898){
    if(activeChapter===undefined)throw new Error('Direct script offset requires the active chapter');
    return {chapter:activeChapter,kind:'offset',value:id};
  }
  if(id<400)return {chapter:sceneChapter,kind:'index',value:id};
  return {chapter:4+Math.floor((id-400)/100),kind:'index',value:(id-400)%100};
}
export function chapterFilename(chapter:number):string{
  if(!Number.isSafeInteger(chapter)||chapter<0||chapter>35)throw new Error('Invalid chapter number');
  return `CHNA${chapter.toString(36).toUpperCase()}.EXE`;
}

export interface TextToken{kind:'text'|'newline'|'page'|'format'|'variable'|'choice'|'unknown';value:string;raw?:number[]}
export interface DialogueText{tokens:TextToken[];text:string;nextOffset:number;autoClose:boolean}
const decoder=new TextDecoder('big5');
/** @0x2DF85 and @0x2E2C0–0x2E575:
 * Space is single-byte; otherwise the reader initially fetches two bytes.
 * Direct word readers keep both. Formatted panels at @2E43D instead
 * DEC ESI for an unrecognized low lead, discarding only that lead.
 * $$ terminates; ## line break; %%/&& page controls; Cx/Mx formatting.
 * 01..09 mark menu selection positions; 0A etc are runtime substitutions.
 */
export function readDialogue(data:Uint8Array,start:number,maxBytes=8192,mode:'word'|'panel'|'direct'='word'):DialogueText{
  if(!Number.isSafeInteger(start)||start<0||start>=data.length)throw new RangeError('Invalid text offset');
  const tokens:TextToken[]=[];let p=start;
  const limit=Math.min(data.length,start+maxBytes);
  const add=(kind:TextToken['kind'],value:string,raw?:number[])=>tokens.push({kind,value,raw});
  while(p<limit){
    const a=data[p++];
    if(a===32){add('text',' ');continue;}
    if(p>=limit)throw new Error('Truncated text token');
    const b=data[p++];
    if(a===36&&b===36){
      const autoClose=mode!=='direct'&&data[p]===42&&data[p+1]===42;
      if(autoClose)p+=2;
      return {tokens,text:tokens.filter(t=>t.kind!=='format').map(t=>t.value).join(''),nextOffset:p,autoClose};
    }
    if(a===35&&b===35)add('newline','\n');
    else if(mode==='direct'){
      // 2DF85 forwards every non-##/$$ pair to 2DD40.
      // C/M are handled there; other pairs (even missing Big5
      // codes) select the CHAIN glyph or its index-zero fallback.
      if(a===67||a===77)add('format','',[a,b]);
      else add('text',decoder.decode(Uint8Array.of(a,b)),[a,b]);
    }
    else if((a===37&&b===37)||(a===38&&b===38))add('page','\n\n');
    else if(a===67||a===77)add('format','',[a,b]);
    else if(a===48&&b>=49&&b<=57)add('choice',`${b-48}. `,[a,b]);
    else if(a===48&&b>=65)add('variable',`[变量 ${String.fromCharCode(b)}]`,[a,b]);
    else if(a&128){
      const text=decoder.decode(Uint8Array.of(a,b));
      add(text.includes('\uFFFD')?'unknown':'text',text,[a,b]);
    }else if(mode==='panel'){
      // @2E43D applies only to non-C/M/0 low lead bytes.
      // 0x30 with an unreviewed operand would index native registers
      // outside our bounded choice/variable projection.
      if(a===48)throw new Error('Unreviewed original panel 0x30 operand');
      --p;
    }else {add('unknown',`[${a.toString(16).padStart(2,'0')} ${b.toString(16).padStart(2,'0')}]`,[a,b]);}
  }
  throw new Error('No dialogue terminator within read limit');
}

export interface DialogueInstruction{
  opcode:number;offset:number;speaker:'current-entity'|'player'|'selected-entity'|'screen';
  screenPosition?:{x:number;y:number};
  panelSize?:{width:number;height:number};
  movieDelay?:number;
  entitySelector?:number;width:number;lines:number;flags:number;portraitWords:number[];
  dialogue:DialogueText;
}
export type ScriptInstruction =
  | {kind:'dialogue';value:DialogueInstruction;nextOffset:number}
  | {kind:'command';opcode:number;offset:number;operands:number[];name:string;nextOffset:number;caption?:{dx:number;dy:number;text:DialogueText}}
  | {kind:'choice';offset:number;targets:number[];nextOffset:number}
  | {kind:'jump';offset:number;target:number;nextOffset:number}
  | {kind:'random';opcode:13;offset:number;count:number;targets:number[];nextOffset:number}
  | {kind:'end';offset:number;nextOffset:number}
  | {kind:'unsupported';offset:number;opcode:number;reason:string};
/**
 * Read-only disassembler: does not execute mutations, evaluate conditionals, or follow jumps.
 * Exact opcode targets are retained in docs/validation/script-dispatch-05.json.
 * Stop at any unknown operand length instead of scanning for text-looking bytes.
 */
export function inspectScript(chapter:ChapterScripts,start:number,maxInstructions=100):ScriptInstruction[]{
  const out:ScriptInstruction[]=[];let p=start;
  for(let i=0;i<maxInstructions;i++){
    const offset=p,opcode=chapter.word(p);p+=2;
    if(opcode===SCRIPT_END){out.push({kind:'end',offset,nextOffset:p});break;}
    // @211A0: original menu help panel, pixel rectangle then raw text.
    // The panel is presented as a Web text event, not DOS palette/UI drawing.
    // @20BCD -> @1F106: anchor X/Y, dialogue delay, width, lines.
    if(opcode===0x4f){
      const x=chapter.word(p),y=chapter.word(p+2),delay=chapter.word(p+4);p+=6;
      const flags=chapter.word(p)===255?2:0;if(flags)p+=2;
      const width=chapter.word(p),lines=chapter.word(p+2);p+=4;
      const portraitWords:number[]=[];
      if(chapter.word(p)===0x4641){p+=2;for(let k=0;k<4;k++,p+=2)portraitWords.push(chapter.word(p));}
      const dialogue=readDialogue(chapter.data,p,8192,'panel');p=dialogue.nextOffset;
      out.push({kind:'dialogue',value:{opcode,offset,speaker:'screen',screenPosition:{x,y},movieDelay:delay,
        width,lines:lines&0x7fff,flags:flags|(lines&0x8000),portraitWords,dialogue},nextOffset:p});continue;
    }
    if(opcode===0x6c){
      const x=chapter.word(p),y=chapter.word(p+2),w=chapter.word(p+4),h=chapter.word(p+6);
      p+=8;
      const dialogue=readDialogue(chapter.data,p,8192,'direct');p=dialogue.nextOffset;
      out.push({kind:'dialogue',value:{opcode,offset,speaker:'screen',screenPosition:{x,y},panelSize:{width:w,height:h},
        width:w,lines:h,flags:0,portraitWords:[],dialogue},nextOffset:p});continue;
    }
    if(opcode===0||opcode===0x1b||opcode===0x1d||opcode===0x35){
      let entitySelector:number|undefined;
      if(opcode===0x1d){entitySelector=chapter.word(p);p+=2;}
      let screenPosition:{x:number;y:number}|undefined;
      if(opcode===0x35){screenPosition={x:chapter.word(p),y:chapter.word(p+2)};p+=4;}
      const width=chapter.word(p),lines=chapter.word(p+2);p+=4;
      const portraitWords:number[]=[];
      if(chapter.word(p)===0x4641){p+=2;for(let k=0;k<4;k++,p+=2)portraitWords.push(chapter.word(p));}
      const dialogue=readDialogue(chapter.data,p,8192,'panel');p=dialogue.nextOffset;
      out.push({kind:'dialogue',value:{opcode,offset,speaker:opcode===0?'current-entity':opcode===0x1b?'player':opcode===0x35?'screen':'selected-entity',
        ...(screenPosition?{screenPosition}:{}),
        entitySelector,width,lines:lines&0x7fff,flags:lines&0x8000,portraitWords,dialogue},nextOffset:p});continue;
    }
    // @1F406..1F41E: draw remainder in [0,count), skip that
    // many words, then FALL THROUGH into the ordinary reference
    // resolver @1F414. The window contains CHNA references.
    if(opcode===0x0d){
      const count=chapter.word(p);p+=2;
      if(!count||p+2*count>chapter.data.length)throw new Error('Invalid random word selection window');
      out.push({kind:'random',opcode:13,offset,count,targets:Array.from({length:count},(_,k)=>chapter.word(p+2*k)),nextOffset:p+2*count});
      return out;
    }
    // @2100C -> @2DF85: direct positioned text with raw $$ terminator.
    // This renderer consumes single-byte spaces and two-byte glyphs;
    // no dialogue portrait or ** auto-close suffix is read.
    if(opcode===0x5e){
      const x=chapter.word(p),y=chapter.word(p+2);p+=4;
      const dialogue=readDialogue(chapter.data,p,8192,'direct');
      p=dialogue.nextOffset;
      out.push({kind:'command',opcode,offset,operands:[x,y],name:'Draw direct positioned text',caption:{dx:x,dy:y,text:dialogue},nextOffset:p});
      continue;
    }
    // @1FE46 stores a pointer to signed x/y and inline formatted text.
    // The command itself consumes the raw $$ terminator (not **).
    if(opcode===0x23){
      const selector=chapter.word(p),dx=chapter.view.getInt16(p+2,true),dy=chapter.view.getInt16(p+4,true);
      const start=p+6;let end=start;
      while(end+1<chapter.data.length&&end-start<8192&&(chapter.data[end]!==36||chapter.data[end+1]!==36))end++;
      if(end+1>=chapter.data.length||end-start>=8192)throw new Error('Caption terminator missing');
      const text=readDialogue(chapter.data.subarray(0,end+2),start,8192,'direct');
      p=end+2;out.push({kind:'command',opcode,offset,operands:[selector],caption:{dx,dy,text},name:'Set entity caption',nextOffset:p});continue;
    }
    // @0x1FB52 and @0x1FD83: menu count, then N u16 script addresses.
    // Selecting a branch requires the live VM; inspection stops at the menu.
    if(opcode===0x20){
      const count=chapter.word(p);p+=2;
      if(count<1||count>10)throw new Error('Unsupported menu option count');
      const targets:number[]=[];
      for(let k=0;k<count;k++,p+=2)targets.push(chapter.word(p));
      out.push({kind:'choice',offset,targets,nextOffset:p});return out;
    }
    // @0x1F414: unconditional script address resolution.
    if(opcode===0x10){
      const target=chapter.word(p);p+=2;out.push({kind:'jump',offset,target,nextOffset:p});return out;
    }
    // These operand counts come directly from LODSW sequences of the handlers.
    // Entity selector bit15 adds an explicit entity index word on opcodes 01/09/0A.
    let count:number|undefined,name:string;
    switch(opcode){
      case 1:count=1+(chapter.word(p)&0x8000?1:0);name='Set entity type';break;
      case 2:count=3;name='Palette subtract';break;
      case 3:count=3;name='Palette add';break;
      case 4:count=3;name='Palette restore upward';break;
      case 5:count=3;name='Palette restore downward';break;
      case 6:count=0;name='Apply palette';break;
      case 7:count=1;name='Set runtime value 575F1';break;
      case 8:count=3;name='Set runtime values 57601/57605/5760D';break;
      case 9:count=2+(chapter.word(p)&0x8000?1:0);name='Set independent screen-base registers';break;
      case 10:count=1+(chapter.word(p)&0x8000?1:0);name='Set entity conversation script';break;
      case 0x0f:count=0;name='Draw current frame';break;
      case 0x12:count=1;name='Queue camera Y target';break;
      case 0x13:count=1;name='Queue camera X target';break;
      case 0x1e:count=0;name='Advance scene and camera frame';break;
      case 0x26:count=0;name='Fade / reload display';break;
      case 0x3d:count=0;name='Save and set party mode bits';break;
      case 0x58:count=0;name='Save movie palette';break;
      case 0x59:count=0;name='Restore movie palette';break;
      case 0x49:count=2;name='Play sample on available channel';break;
      case 0x4d:count=0;name='Restore prepared display';break;
      case 0x4e:count=0;name='Prepare display palette';break;
      case 0x57:count=3+(chapter.word(p+6)===0x544d?1:0);name='Play original movie archive';break;
      case 0x2c:count=0;name='Conditional music release';break;
      case 0x2d:count=4;name='Load and play direct sample';break;
      case 0x2e:count=1;name='Stop direct sample channel';break;
      case 0x0b:count=2;name='Set event flag';break;
      case 0x0c:count=2;name='Jump if event flag set';break;
      case 0x11:count=3;name='Jump if variable equals value';break;
      case 0x18:count=1;name='Increment variable';break;
      case 0x19:count=1;name='Decrement variable';break;
      case 0x1a:count=2;name='Assign variable';break;
      case 0x15:{
        const selector=chapter.word(p),field=chapter.word(p+2);
        count=selector!==0x8000&&field===0x270f?4:field===0xffff?5:4;
        name='Patch scene/entity record';break;
      }
      case 0x1c:count=2;name='Set entity animation';break;
      case 0x1f:count=chapter.word(p+2)===0x5354?3:2;name='Enter battle and resolve outcome script';break;
      case 0x21:count=2;name='Jump if NPC reaches path target';break;
      case 0x52:count=3;name='Initialize scripted NPC path';break;
      case 0x53:count=1;name='Advance scripted NPC path';break;
      case 0x56:count=1;name='Advance selected entity animation once';break;
      case 0x29:count=1;name='Set party direction';break;
      case 0x55:count=2;name='Face entity horizontally';break;
      case 0x61:count=4;name='Replace matching equipped item or jump';break;
      case 0x6a:count=2;name='Insert skill into first empty actor slot';break;
      case 0x2f:count=0;name='Reset elapsed task clock';break;
      case 0x30:count=3;name='Jump if elapsed task clock at least threshold';break;
      case 0x2a:count=10;name='Save and replace audio configuration';break;
      case 0x2b:count=0;name='Restore audio configuration';break;
      case 0x27:{
        // @1FF86: raw word-addressed map entry; optional BN/TS/MT/GO suffix.
        const suffix=chapter.word(p+2);
        count=suffix===0x544d?5:suffix===0x474f?3:(suffix===0x4e42||suffix===0x5354)?2:1;
        name='Scene transition';break;
      }
      case 0x3f:case 0x40:{
        const n=chapter.word(p+2);
        if(n<1||n>1600)throw new Error('Invalid group flag count');
        count=2+n;name=opcode===0x3f?'Jump if all flags set':'Jump if any flag set';break;
      }
      case 0x24:count=1;name='Clear entity caption';break;
      case 0x25:count=0;name='Restore battle/map state';break;
      case 0x46:count=0;name='Collect battle rewards and postbattle entities';break;
      case 0x47:count=0;name='Prepare defeated party for restoration';break;
      case 0x48:count=0;name='Apply battle rewards and restore map';break;
      case 0x41:count=1;name='Wait for timer/input';break;
      case 0x28:count=3;name='Transfer one stackable item; jump on success';break;
      case 0x31:count=2;name='Spend money or jump';break;
      case 0x32:count=1;name='Add money';break;
      case 0x0e:count=2;name='Relative camera offset';break;
      case 0x3c:count=0;name='Set dialogue mode flag';break;
      case 0x14:count=1;name='Original presentation delay';break;
      case 0x38:count=2;name='Prepare temporary lead actor path';break;
      case 0x39:count=0;name='Advance temporary lead actor';break;
      case 0x3a:count=0;name='Restore controllable lead actor';break;
      case 0x3b:count=0;name='Place temporary lead at path target';break;
      case 0x3e:count=0;name='Restore party mode bits';break;
      case 0x42:count=1;name='Configure dialogue timer';break;
      case 0x43:count=2;name='Recruit scene actor into party';break;
      case 0x34:count=3;name='Replace unique record ID without branching';break;
      case 0x33:count=3;name='Exchange counted inventory item; jump on failure';break;
      case 0x16:count=3;name='Jump if world time reached';break;
      case 0x17:count=4;name='Transfer entity between map headers';break;
      case 0x22:count=1;name='Restore palette target parameters';break;
      case 0x36:count=2;name='Set camera/scroll bounds and clear mode bit';break;
      case 0x37:count=0;name='Set camera mode bit';break;
      case 0x44:count=3;name='Set immediate palette parameters';break;
      case 0x45:count=4;name='Set palette target and transition';break;
      case 0x4a:count=1;name='Load map image archive';break;
      case 0x4b:count=1;name='Draw consecutive map images';break;
      case 0x4c:count=1;name='Set map image cursor';break;
      case 0x50:count=0;name='Set display control bit 1';break;
      case 0x51:count=0;name='Set display control bit 2 and reset entities';break;
      case 0x54:count=1;name='Remove party member';break;
      case 0x5a:count=1;name='Battle actor relative move';break;
      case 0x5b:count=0;name='Battle actor action loop';break;
      case 0x5c:count=0;name='Battle frame update';break;
      case 0x5d:count=0;name='Battle actor movement loop';break;
      case 0x5f:count=1;name='Stop sample by original ID';break;
      case 0x60:count=0;name='Frame delta';break;
      case 0x62:count=1;name='Battle actor target approach';break;
      case 0x63:count=2;name='Battle actor position relative to target';break;
      case 0x64:count=10;name='Replace audio configuration without saving';break;
      case 0x65:count=1;name='Set saved direction register';break;
      case 0x66:count=1;name='Increment original creative point register';break;
      case 0x67:count=0;name='Set input mode bit';break;
      case 0x68:count=0;name='Clear input mode bit';break;
      case 0x69:count=1;name='Jump on original runtime input state';break;
      case 0x6b:count=0;name='Copy party combat registers';break;
      case 0x6d:count=0;name='Set battle actor status bit';break;
      case 0x6e:count=0;name='Exit script stack to main loop';break;
      case 0x6f:count=0;name='Display demo image sequence';break;
      case 0x71:count=0;name='Copy indexed framebuffer and present';break;
      case 0x72:count=1;name='Load numbered movie image';break;
      case 0x73:count=2;name='Remove actor skill';break;
      case 0x74:count=2;name='Validate original CD track count or jump';break;
      case 0x75:count=1;name='Jump on original mode byte';break;
      case 0x76:count=2;name='Conditional original mode return selection';break;
      case 0x70:count=chapter.word(p+6)===0x5354?5:4;name='Enter battle with two extra registers';break;
      default:out.push({kind:'unsupported',offset,opcode,reason:'Operand/control-flow semantics not migrated'});return out;
    }
    const operands:number[]=[];for(let k=0;k<count;k++,p+=2)operands.push(chapter.word(p));
    out.push({kind:'command',opcode,offset,operands,name,nextOffset:p});
    if([0x0c,0x11,0x1f,0x21,0x27,0x28,0x30,0x31,0x33,0x3f,0x40,0x16,0x69,0x6e,0x70,0x74,0x75,0x76].includes(opcode))return out;
  }
  return out;
}
