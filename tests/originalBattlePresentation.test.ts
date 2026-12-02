import {describe,it,expect} from 'vitest';
import {OriginalBattlePresentation} from '../src/core/battle/OriginalBattlePresentation.js';
import {ChapterScripts} from '../src/core/script/ChapterScripts.js';
import {createScriptState} from '../src/core/script/ScriptVM.js';
function owner(words:number[]){
 const bytes=new Uint8Array(512+3400+2*words.length+2),v=new DataView(bytes.buffer);
 v.setUint16(0,0x5a4d,true);
 for(let i=0;i<1700;i++)v.setUint16(512+i*2,3400,true);
 words.forEach((w,i)=>v.setUint16(512+3400+i*2,w,true));v.setUint16(bytes.length-2,65535,true);
 const script=createScriptState(7);script.flags=[56];
 return {script,session:new OriginalBattlePresentation(new Map([[1,new ChapterScripts(bytes)]]),0,4,1,1,script,
   {stream:new Uint8Array(8192),cursor:0},{ink:49,shadow:129,plain:false})};
}
const panel=(y:number)=>[0x6c,16,y,40,40,0x40a4,0x2424];
describe('Original nested battle presentation',()=>{
 it('executes two raw panels and only the explicitly requested draw continuation',()=>{
   const {session,script}=owner([...panel(12),0x14,600,0x41,55555,0x0f,...panel(32),0x41,55555,0x4040]);
   expect(session.run()).toEqual({kind:'wait',ticks:600});
   expect(session.screenText[0].panel).toEqual({x:16,y:12,width:40,height:40});
   expect(session.screenText[0].glyphs.length).toBe(1);
   expect(()=>session.finish()).toThrow();
   expect(session.advance()).toEqual({kind:'wait',ticks:55555,inputInterruptible:true});
   const draw=session.advance();expect(draw).toEqual({kind:'wait',ticks:0,frame:'draw',requiresWorldUpdate:true});
   expect(session.screenText[0].panel?.y).toBe(12);
   expect(session.status.redraws).toBe(0);
   expect(session.advance()).toEqual({kind:'wait',ticks:55555,inputInterruptible:true});
   expect(session.screenText.length).toBe(1);expect(session.screenText[0].panel?.y).toBe(32);
   expect(session.status.redraws).toBe(1);
   expect(session.advance().kind).toBe('end');
   expect(session.finish()).toEqual({script,style:{ink:49,shadow:129,plain:false},randomCursor:0,redraws:1});
 });
 it('rejects field update and actor writes without completing the nested transaction',()=>{
   for(const words of [[0x1e,0x4040],[0x15,0x8000,0x8008,9,3,0x4040]]){
     const {session,script}=owner(words);
     expect(()=>session.run()).toThrow();expect(()=>session.finish()).toThrow();
     expect(script.flags).toEqual([56]);expect(session.status.redraws).toBe(0);
   }
 });
 it('rejects unrelated flag changes and disallows treating an incomplete wait as @@',()=>{
   const {session,script}=owner([0x0b,9,1,0x4040]);
   expect(()=>session.run()).toThrow();expect(()=>session.finish()).toThrow();
   expect(script.flags).toEqual([56]);
   const pending=owner([0x14,1,0x4040]).session;
   pending.run();expect(()=>pending.finish()).toThrow();
 });
 it('rejects panel geometry outside the framebuffer and retains the source script',()=>{
   const {session,script}=owner([0x6c,319,10,40,40,0x40a4,0x2424,0x4040]);
   expect(()=>session.run()).toThrow();expect(session.screenText).toEqual([]);
   expect(script.flags).toEqual([56]);
 });
});
