import {describe,it,expect} from 'vitest';
import {originalFieldCursorFrame,originalUiHit,projectOriginalFieldUi,type OriginalFieldUiTables} from '../src/core/graphics/OriginalFieldUi.js';
import {projectOriginalSpeechBubble} from '../src/core/graphics/OriginalSpeechBubble.js';
import {selectOriginalInstall} from '../src/core/resource/OriginalInstall.js';
import {readDialogue,type DialogueInstruction} from '../src/core/script/ChapterScripts.js';
const tables:OriginalFieldUiTables={clock:{x:9,y:152},pda:{x:0,y:0},creative:{x:274,y:0},
 minuteFrames:Array.from({length:60},(_,i)=>i<=30?69+i:129-i),hourFrames:Array.from({length:25},(_,i)=>i%12<=6?100+i%12:128+112-i%12)};
describe('Original presentation UI projections',()=>{
 it('selects all eight original direction sprites without modifying movement',()=>{
   expect([[160,40],[160,180],[40,100],[280,100],[40,40],[280,40],[280,180],[40,180]].map(([x,y])=>originalFieldCursorFrame(x,y,160,100))).toEqual([22,23,24,25,26,27,28,29]);
 });
 it('projects native clock and mirrored minute/hour hands, honoring the clock hide bit',()=>{
   const q=projectOriginalFieldUi(tables,{hour:19,minute:45,control:0,creativePoints:12,flags:[40,42]});
   expect(q.slice(0,3)).toEqual([{frameIndex:68,x:9,y:152},{frameIndex:84,x:17,y:166,flipX:true},{frameIndex:105,x:17,y:166,flipX:true}]);
   expect(q.some(g=>g.frameIndex===65)).toBe(true);
   expect(q.slice(-2).map(g=>g.frameIndex)).toEqual([307,308]);
   expect(projectOriginalFieldUi(tables,{hour:19,minute:45,control:16,creativePoints:0,flags:[]})).toEqual([]);
 });
 it('uses the visible half-open PDA hit extent',()=>{
   const r={x:0,y:0,width:32,height:24};expect(originalUiHit(31,23,r)).toBe(true);expect(originalUiHit(32,23,r)).toBe(false);
 });
 it('keeps native 11/16 pixel bubble tiles bounded and rejects unsupported token owners',()=>{
   const i={opcode:0x1b,offset:0,speaker:'player',width:4,lines:2,flags:0,portraitWords:[],dialogue:{text:'測試',tokens:[{kind:'text',value:'測',raw:[0xb4,0xfa]},{kind:'text',value:'試',raw:[0xb8,0xd5]}],autoClose:false,nextOffset:0}} as DialogueInstruction;
   const q=projectOriginalSpeechBubble(i,{x:310,y:180,player:true},{ink:0,shadow:0,plain:true})!;
   expect(q.rectangle).toEqual({x:234,y:138,width:86,height:39});
   expect(q.glyphs.length).toBe(18);expect(q.text.glyphs.length).toBe(2);
   expect(projectOriginalSpeechBubble({...i,portraitWords:[1,0,0,0]},{x:50,y:50,player:true},{ink:0,shadow:0,plain:true})).toBe(undefined);
 });
 it('wraps the original single-page full-width stream without mutating its dialogue',()=>{
   const tokens=Array.from({length:30},()=>({kind:'text' as const,value:'字',raw:[0xa6,0x72]}));
   const i:DialogueInstruction={opcode:0,offset:51180,speaker:'current-entity',width:8,lines:4,flags:0,portraitWords:[],dialogue:{text:'字'.repeat(30),tokens,autoClose:false,nextOffset:51264}};
   const before=structuredClone(i);
   const q=projectOriginalSpeechBubble(i,{x:160,y:120,player:false},{ink:0,shadow:0,plain:true})!;
   expect(q.rectangle).toEqual({x:96,y:46,width:150,height:71});
   expect(q.text.glyphs.map(g=>[g.x,g.y])).toEqual(tokens.map((_,n)=>[106+(n%8)*16,50+Math.floor(n/8)*16]));
   expect(q.text.text).toBe(i.dialogue.text);
   expect(i).toEqual(before);
 });
 it('keeps the last full row and rejects a stream requiring another page',()=>{
   const make=(n:number):DialogueInstruction=>({opcode:0x1b,offset:0,speaker:'player',width:2,lines:2,flags:0,portraitWords:[],dialogue:{text:'字'.repeat(n),tokens:Array.from({length:n},()=>({kind:'text',value:'字',raw:[0xa6,0x72]})),autoClose:false,nextOffset:100}});
   const anchor={x:50,y:50,player:true},style={ink:0,shadow:0,plain:true};
   expect(projectOriginalSpeechBubble(make(4),anchor,style)!.text.glyphs.map(g=>[g.x,g.y])).toEqual([[44,54],[60,54],[44,70],[60,70]]);
   expect(projectOriginalSpeechBubble(make(5),anchor,style)).toBe(undefined);
 });
 it('keeps direct owners on fallback while allowing bounded space and color wrapping',()=>{
   const tokens=[{kind:'text' as const,value:'字',raw:[0xa6,0x72]},{kind:'text' as const,value:'字',raw:[0xa6,0x72]},{kind:'text' as const,value:'字',raw:[0xa6,0x72]}];
   const i:DialogueInstruction={opcode:0,offset:0,speaker:'current-entity',width:2,lines:2,flags:0,portraitWords:[],dialogue:{text:'字字字',tokens,autoClose:false,nextOffset:20}};
   const anchor={x:50,y:50,player:false},style={ink:0,shadow:0,plain:true};
   expect(projectOriginalSpeechBubble({...i,opcode:0x5e},anchor,style)).toBe(undefined);
   expect(projectOriginalSpeechBubble({...i,dialogue:{...i.dialogue,tokens:[...tokens,{kind:'text',value:' '}]}},anchor,style)!.text.glyphs.map(g=>[g.x,g.y])).toEqual([[44,54],[60,54],[44,70]]);
   expect(projectOriginalSpeechBubble({...i,dialogue:{...i.dialogue,tokens:[...tokens,{kind:'format',value:'',raw:[67,1]}],nextOffset:16}},anchor,style)!.text.glyphs.map(g=>[g.x,g.y])).toEqual([[44,54],[60,54],[44,70]]);
 });
 it('wraps half-width ASCII spaces using the original independent counter',()=>{
   const glyph={kind:'text' as const,value:'字',raw:[0xa6,0x72]},space={kind:'text' as const,value:' '};
   const tokens=[space,glyph,space,glyph,glyph,space,glyph];
   const i:DialogueInstruction={opcode:0,offset:0,speaker:'current-entity',width:3,lines:2,flags:0,portraitWords:[],dialogue:{text:tokens.map(t=>t.value).join(''),tokens,autoClose:false,nextOffset:80}};
   const before=structuredClone(i),q=projectOriginalSpeechBubble(i,{x:100,y:50,player:false},{ink:0,shadow:0,plain:true})!;
   // The separated spaces consume one column; the second glyph wraps.
   // The following row starts with its own zeroed half-space counter.
   expect(q.text.glyphs.map(g=>[g.x,g.y])).toEqual([[94,54],[118,54],[86,70],[110,70]]);
   expect(q.text.text).toBe(i.dialogue.text);expect(i).toEqual(before);
 });
 it('keeps native half-space exhaustion and off-panel writes on the safe fallback',()=>{
   const glyph={kind:'text' as const,value:'字',raw:[0xa6,0x72]},space={kind:'text' as const,value:' '};
   const make=(tokens:DialogueInstruction['dialogue']['tokens']):DialogueInstruction=>({opcode:0,offset:0,speaker:'current-entity',width:2,lines:2,flags:0,portraitWords:[],dialogue:{text:'',tokens,autoClose:false,nextOffset:80}});
   const show=(tokens:DialogueInstruction['dialogue']['tokens'])=>projectOriginalSpeechBubble(make(tokens),{x:100,y:50,player:false},{ink:0,shadow:0,plain:true});
   expect(show([glyph,space,space,glyph])).toBe(undefined); // space path does not wrap on zero
   expect(show([space,glyph,glyph])).toBe(undefined); // odd half-space beyond panel
   expect(show([space,space,glyph,glyph,glyph,glyph])).toBe(undefined); // extra page
   expect(show([space,space,glyph,glyph,glyph])!.text.glyphs.length).toBe(3);
 });
 it('consumes one adjacent explicit break after either kind of native row advance',()=>{
   const g=[0xa6,0x72],br=[35,35];
   const show=(raw:number[])=>{const dialogue=readDialogue(Uint8Array.from([...Array(6).fill(0),...raw,36,36]),6,8192,'panel');
     const i:DialogueInstruction={opcode:0,offset:0,speaker:'current-entity',width:2,lines:3,flags:0,portraitWords:[],dialogue};
     const before=structuredClone(i),q=projectOriginalSpeechBubble(i,{x:50,y:50,player:false},{ink:0,shadow:0,plain:true});
     expect(i).toEqual(before);expect(q?.text.text).toBe(dialogue.text);return q!.text.glyphs.map(t=>[t.x,t.y]);};
   expect(show([...g,...g,...br,...g])).toEqual([[44,54],[60,54],[44,70]]);
   expect(show([...g,...br,...br,...g])).toEqual([[44,54],[44,70]]);
   expect(show([...g,...br,...br,...br,...g])).toEqual([[44,54],[44,86]]);
   expect(show([...g,...g,...br,...br,...g])).toEqual([[44,54],[60,54],[44,86]]);
 });
 it('resets the half-space counter at an explicit break and carries C/M colors across it',()=>{
   const g=[0xa6,0x72],raw=[32,...g,67,7,35,35,32,77,9,...g,32,...g,...g];
   const dialogue=readDialogue(Uint8Array.from([...Array(6).fill(0),...raw,36,36]),6,8192,'panel');
   const i:DialogueInstruction={opcode:0,offset:0,speaker:'current-entity',width:3,lines:3,flags:0,portraitWords:[],dialogue};
   const style={ink:1,shadow:2,plain:true};
   const q=projectOriginalSpeechBubble(i,{x:100,y:50,player:false},style)!;
   expect(q.text.glyphs.map(g=>[g.x,g.y,g.ink,g.shadow])).toEqual([[94,54,1,2],[94,70,7,9],[118,70,7,9],[86,86,7,9]]);
   expect(style).toEqual({ink:1,shadow:2,plain:true});
 });
 it('permits a space-exhausted row to end explicitly but does not auto-wrap it',()=>{
   const g=[0xa6,0x72],show=(raw:number[])=>projectOriginalSpeechBubble({opcode:0,offset:0,speaker:'current-entity',width:2,lines:2,flags:0,portraitWords:[],dialogue:readDialogue(Uint8Array.from([...Array(6).fill(0),...raw,36,36]),6,8192,'panel')},{x:50,y:50,player:false},{ink:0,shadow:0,plain:true});
   expect(show([...g,32,32,35,35,...g])!.text.glyphs.map(g=>[g.x,g.y])).toEqual([[44,54],[44,70]]);
   expect(show([...g,32,32,...g])).toBe(undefined);
 });
 it('refuses ambiguous discarded-byte adjacency and final-row page transitions',()=>{
   const g=[0xa6,0x72],show=(raw:number[])=>projectOriginalSpeechBubble({opcode:0,offset:0,speaker:'current-entity',width:2,lines:1,flags:0,portraitWords:[],dialogue:readDialogue(Uint8Array.from([...Array(6).fill(0),...raw,36,36]),6,8192,'panel')},{x:50,y:50,player:false},{ink:0,shadow:0,plain:true});
   expect(show([...g,...g,35,35])).toBe(undefined);
   expect(show([...g,35,35,...g])).toBe(undefined);
   expect(show([...g,37,37,...g])).toBe(undefined);
   const i:DialogueInstruction={opcode:0,offset:0,speaker:'current-entity',width:2,lines:3,flags:0,portraitWords:[],dialogue:readDialogue(Uint8Array.from([...Array(6).fill(0),...g,...g,1,35,35,...g,36,36]),6,8192,'panel')};
   expect(projectOriginalSpeechBubble(i,{x:50,y:50,player:false},{ink:0,shadow:0,plain:true})).toBe(undefined);
 });
 it('selects MENU2 only on explicit presentation opt-in, leaving legacy resource identity inputs unchanged',()=>{
   const paths=['MAPA.EXE','MAPZ.EXE','MAP/SMMAP.LSK','WSK/WSK.LSK','WSK/MENU.WSK','WSK/MENU2.WSK'].map(path=>({path,value:path}));
   expect(selectOriginalInstall(paths).files.some(f=>f.name==='MENU2.WSK')).toBe(false);
   expect(selectOriginalInstall(paths,{includeMenu2:true}).files.some(f=>f.name==='MENU2.WSK')).toBe(true);
 });
});
