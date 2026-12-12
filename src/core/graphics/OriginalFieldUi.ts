import {readOriginalLeData} from '../resource/OriginalLeData.js';
export interface FieldUiGlyph{frameIndex:number;x:number;y:number;flipX?:boolean}
export interface OriginalFieldUiTables{
 clock:{x:number;y:number};pda:{x:number;y:number};creative:{x:number;y:number};
 minuteFrames:number[];hourFrames:number[];
}
/** Original EXE @11FBE..12076, @12110..12137, @124A8..12522.
 * Read initial coordinates and minute/hour frame tables, not artwork. */
export function readOriginalFieldUiTables(exe:Uint8Array):OriginalFieldUiTables{
 const word=(a:number)=>new DataView(readOriginalLeData(exe,a,4).buffer).getUint32(0,true);
 const pos=(x:number,y:number)=>({x:word(x),y:word(y)});
 return {clock:pos(0x5ac01,0x5ac09),pda:pos(0x52206,0x5220a),creative:pos(0x521f9,0x521fd),
  minuteFrames:Array.from(readOriginalLeData(exe,0x5213f,60)),
  hourFrames:Array.from(readOriginalLeData(exe,0x5217b,25))};
}
export interface FieldUiInput{hour:number;minute:number;control:number;creativePoints:number;flags:readonly number[];blink?:boolean}
export function projectOriginalFieldUi(t:OriginalFieldUiTables,s:FieldUiInput){
 const glyphs:FieldUiGlyph[]=[],add=(frameIndex:number,x:number,y:number,flipX=false)=>glyphs.push({frameIndex,x,y,...(flipX?{flipX:true}:{})});
 if(!(s.control&16)&&s.hour>=0&&s.hour<=24&&s.minute>=0&&s.minute<60){
  const {x,y}=t.clock;add(s.hour<12?67:68,x,y);
  add(t.minuteFrames[s.minute],x+8,y+14,s.minute>=31);add(t.hourFrames[s.hour]&127,x+8,y+14,!!(t.hourFrames[s.hour]&128));
 }
 // @121BD draws frame65 when flag40 and the relevant menu
 // registers permit it. The host's supported menu gate is separate.
 if(s.flags.includes(40))add(65,t.pda.x,t.pda.y);
 if(s.flags.includes(42)){
  const {x,y}=t.creative;add(327,x,y);
  const digits=String(s.creativePoints);
  for(let i=0;i<digits.length;i++)add(306+Number(digits[i]),x+30-(digits.length-1-i)*4,y+9);
 }
 return glyphs;
}
/** Original @2D6E8..2D7D0 cursor direction frames. Coordinates are
 * in the original 320x200 screen. Only the visual direction is
 * projected; diagonal native movement is still a separate boundary. */
export function originalFieldCursorFrame(x:number,y:number,leadX:number,leadY:number){
 const vertical=y>leadY+8?1:y<=leadY-45?-1:0,
  horizontal=x>leadX+20?1:x<=leadX-25?-1:0;
 return horizontal<0?(vertical<0?26:vertical>0?29:24):
  horizontal>0?(vertical<0?27:vertical>0?28:25):
  vertical<0?22:vertical>0?23:22;
}
export function originalUiHit(x:number,y:number,r:{x:number;y:number;width:number;height:number}){
 return x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height;
}
