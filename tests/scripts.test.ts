import {describe,expect,it} from 'vitest';
import {classifyTrigger,containsTile,enteredTriggers,type TriggerRegion} from '../src/core/scene/SceneTriggers.js';
import {ChapterScripts,readDialogue,resolveScriptId,chapterFilename,inspectScript} from '../src/core/script/ChapterScripts.js';
import {ChainFont} from '../src/core/graphics/ChainFont.js';

const bytes=(...n:number[])=>Uint8Array.from(n);
function chapter(body:Uint8Array){
  const b=new Uint8Array(512+3400+body.length+2);
  b.set(bytes(77,90));const v=new DataView(b.buffer);
  for(let i=0;i<1700;i++)v.setUint16(512+i*2,3400,true);
  b.set(body,512+3400);v.setUint16(b.length-2,65535,true);
  return new ChapterScripts(b);
}
describe('original region action dispatch',()=>{
  it('decodes even word-index portal target, not a sequential map ID',()=>{
    expect(classifyTrigger(12)).toEqual({kind:'portal',entryId:6});
    expect(()=>classifyTrigger(13)).toThrow();
  });
  it('keeps original flag priority',()=>{
    expect(classifyTrigger(0x08000015)).toEqual({kind:'script',scriptId:21});
    expect(classifyTrigger(0x4c000015)).toEqual({kind:'cameraY',tileY:21});
    expect(classifyTrigger(0x40000002)).toEqual({kind:'actor',entityIndex:2});
  });
  it('includes rectangle boundaries and triggers only on entry',()=>{
    const r:TriggerRegion={index:0,left:1,top:2,right:3,bottom:4,word:12,action:{kind:'portal',entryId:6}};
    expect(containsTile(r,3,4)).toBe(true);
    expect(enteredTriggers([r],{x:0,y:3},{x:1,y:3})).toEqual([r]);
    expect(enteredTriggers([r],{x:1,y:3},{x:2,y:3})).toEqual([]);
  });
});
describe('CHNA original script addressing and inspection',()=>{
  it('resolves scene-local, cross-chapter and direct-offset references',()=>{
    expect(resolveScriptId(21,1)).toEqual({chapter:1,kind:'index',value:21});
    expect(resolveScriptId(507,1)).toEqual({chapter:5,kind:'index',value:7});
    expect(resolveScriptId(3400,1,4)).toEqual({chapter:4,kind:'offset',value:3400});
    expect(()=>resolveScriptId(3400,1)).toThrow();
    expect(chapterFilename(10)).toBe('CHNAA.EXE');
  });
  it('preserves text and choice markers without evaluating variables',()=>{
    const t=readDialogue(bytes(0xa4,0x40,32,35,35,48,49,48,65,36,36,42,42),0);
    expect(t.text).toBe('一 \n1. [变量 A]');
    expect(t.nextOffset).toBe(13);expect(t.autoClose).toBe(true);
  });
  it('keeps unknown low-byte words intact instead of reinterpreting the second byte as a control',()=>{
    const t=readDialogue(bytes(0,0x43,0x01,0x20,0xa4,0x40,36,36),0);
    expect(t.tokens).toEqual([
      {kind:'unknown',value:'[00 43]',raw:[0,0x43]},
      {kind:'unknown',value:'[01 20]',raw:[1,0x20]},
      {kind:'text',value:'一',raw:[0xa4,0x40]}]);
    expect(t.nextOffset).toBe(8);
  });
  it('does not mistake an overlapping dollar pair for a native terminator',()=>{
    const t=readDialogue(bytes(0,36,36,36,42,42),0);
    expect(t.tokens).toEqual([{kind:'unknown',value:'[00 24]',raw:[0,36]}]);
    expect(t.nextOffset).toBe(6);expect(t.autoClose).toBe(true);
  });
  it('uses the native panel DEC ESI path before a valid format, glyph and terminator',()=>{
    const c=chapter(bytes(0x1b,0,8,0,2,0,0,0x43,0x12,0x02,0xa4,0x40,0,36,36,0x1c,0,1,0,14,0,64,64));
    const i=inspectScript(c,3400);
    expect(i.map(x=>x.kind)).toEqual(['dialogue','command','end']);
    if(i[0].kind!=='dialogue')throw new Error('Expected native panel dialogue');
    expect(i[0].nextOffset).toBe(3415);
    expect(i[0].value.dialogue.tokens.map(t=>t.raw)).toEqual([[0x43,0x12],[0xa4,0x40]]);
    expect(i[0].value.dialogue.text).toBe('一');
  });
  it('does not rescan low-lead bytes in direct word text',()=>{
    const t=readDialogue(bytes(0,0x43,0x12,0xa4,0x40,0x01,36,36),0);
    expect(t.tokens.map(t=>t.raw)).toEqual([[0,0x43],[0x12,0xa4],[0x40,0x01]]);
    expect(t.nextOffset).toBe(8);
  });
  it('resynchronizes the panel after ignored binary bytes without executing them',()=>{
    const t=readDialogue(bytes(0xa4,0x40,0x1c,0,0x56,0,0x07,0,0xa4,0x40,36,36,42,42),0,8192,'panel');
    expect(t.text).toBe('一一');
    expect(t.nextOffset).toBe(14);
    expect(t.autoClose).toBe(true);
  });
  it('keeps direct-word and panel terminator decisions separate',()=>{
    const input=bytes(0,36,36,36,42,42);
    expect(readDialogue(input,0,8192,'panel').nextOffset).toBe(3);
    expect(readDialogue(input,0).nextOffset).toBe(6);
  });
  it('keeps unsupported panel variable indices and truncated low-lead input bounded',()=>{
    expect(()=>readDialogue(bytes(48,0,36,36),0,8192,'panel')).toThrow('Unreviewed original panel');
    expect(()=>readDialogue(bytes(0,0),0,8192,'panel')).toThrow('Truncated text token');
  });
  it('does not silently resynchronize a truncated unknown word',()=>{
    expect(()=>readDialogue(bytes(0,36,36),0)).toThrow('Truncated text token');
  });
  it('rejects missing text terminator',()=>expect(()=>readDialogue(bytes(0xa4,0x40),0)).toThrow());
  it('reads a dialogue instruction then a six-byte state command and script end',()=>{
    const c=chapter(bytes(0x1b,0,8,0,2,0,0xa4,0x40,36,36,0x1c,0,1,0,14,0,64,64));
    const i=inspectScript(c,c.entryOffset(71));
    expect(i.map(x=>x.kind)).toEqual(['dialogue','command','end']);
    if(i[0].kind==='dialogue')expect(i[0].value.dialogue.text).toBe('一');
  });
  it('halts at actual choice table and exposes the targets',()=>{
    const c=chapter(bytes(32,0,2,0,0x60,0x0d,0x70,0x0d,64,64));
    const i=inspectScript(c,c.entryOffset(0));
    expect(i).toEqual([{kind:'choice',offset:3400,targets:[3424,3440],nextOffset:3408}]);
  });
  it('stops at unresolved opcode rather than searching for text',()=>{
    const c=chapter(bytes(0x77,0,0x1b,0,64,64));
    expect(inspectScript(c,c.entryOffset(0))[0].kind).toBe('unsupported');
  });
  it('stops on unconditional script reference',()=>{
    const c=chapter(bytes(16,0,42,0,64,64));
    expect(inspectScript(c,c.entryOffset(0))).toEqual([{kind:'jump',offset:3400,target:42,nextOffset:3404}]);
  });
});
describe('CHAIN bitmap font',()=>{
  it('uses the big-endian character index and 16-bit MSB-first glyph rows',()=>{
    const b=new Uint8Array(34);b.set(bytes(1,0,0xa4,0x40,0x81,1));
    const font=new ChainFont(b);const glyph=font.glyph(0xa440)!;
    expect(font.count).toBe(1);expect(glyph.length).toBe(240);
    expect([...glyph.subarray(0,16)]).toEqual([1,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1]);
    expect(font.glyph(0,false)).toBe(undefined);
    expect([...font.glyph(0)!]).toEqual([...glyph]);
  });
  it('validates exact file size',()=>expect(()=>new ChainFont(bytes(1,0,0,0))).toThrow());
});
