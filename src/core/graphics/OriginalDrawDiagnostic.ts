import {readOriginalLeData} from '../resource/OriginalLeData.js';
import {readDialogue,type DialogueText} from '../script/ChapterScripts.js';
import {projectScreenText,paintOriginalGlyphMask,originalScreenTextStyle} from './ScreenText.js';
import type {ChainFont} from './ChainFont.js';
export type OriginalDrawDiagnosticEntry=0x21541|0x215e6;
export interface OriginalDrawDiagnosticData {
 debugByte:number;
 messages:Record<OriginalDrawDiagnosticEntry,DialogueText>;
 startupStyle:{ink:number;shadow:number;flags:number};
}
/** 143BE copies SETUP.SAV byte13 minus '0' to DS:210C.
 * No other setup fields are interpreted here. If the setup file is
 * not supplied, the initial LE data byte is the only known value. */
export function readOriginalDrawDiagnostic(exe:Uint8Array,setup?:Uint8Array):OriginalDrawDiagnosticData{
 const text=(addr:number,length:number)=>readDialogue(readOriginalLeData(exe,addr,length),0,length,'direct');
 const initial=readOriginalLeData(exe,0x5210c,1)[0],style=readOriginalLeData(exe,0x58120,3);
 if(setup&&(setup.length<14||setup[13]<48||setup[13]>57))throw new Error('Invalid original diagnostic SETUP byte');
 return {debugByte:setup?setup[13]-48:initial,messages:{0x21541:text(0x5229b,14),0x215e6:text(0x52283,10)},
   startupStyle:{ink:style[0],shadow:style[1],flags:style[2]}};
}
/** 215F0..21646: the numeric diagnostic (if any) is BEFORE this
 * gate. DS:235D exactly 1 suppresses the text/wait. Debug bit0
 * enables the text at (68,100), present, clear 63F7, wait for 1.
 * Return an explicit request; never mistake a completed framebuffer
 * for a suspended mid-draw DOS continuation. */
export function planOriginalDrawDiagnostic(data:OriginalDrawDiagnosticData,entry:OriginalDrawDiagnosticEntry,suppression=0){
 if(!Number.isInteger(suppression)||suppression<0||suppression>255||!Number.isInteger(data.debugByte)||data.debugByte<0||data.debugByte>255)
   throw new Error('Invalid original diagnostic gate');
 const message=data.messages[entry];
 if(!message)throw new Error('Unknown original draw diagnostic entry');
 const enabled=suppression!==1&&!!(data.debugByte&1);
 return {entry,message:message.text,enabled,requiresInput:enabled,origin:{x:68,y:100},inputRegister:0x63f7,resetValue:0,acceptedValue:1};
}
/** Raster of the explicit diagnostic request, not a general text
 * engine rewrite. 2DE72/2DED6: flags0 uses the three shadow neighbors
 * and ink in the same per-bit order; flags2 (bit1) ink only.
 * Bit0 uses the shared bounded full-glyph outline service.
 * No invented text, and no writes beyond framebuffer. */
export function paintOriginalDrawDiagnosticText(pixels:Uint8Array,font:ChainFont,data:OriginalDrawDiagnosticData,
 entry:OriginalDrawDiagnosticEntry,suppression=0,style=data.startupStyle){
 const request=planOriginalDrawDiagnostic(data,entry,suppression);
 if(pixels.length!==320*200)throw new Error('Invalid diagnostic text framebuffer');
 if(!request.enabled)return request;
 const q=projectScreenText({opcode:0x5e,x:68,y:100,dialogue:data.messages[entry]},
   originalScreenTextStyle(style.ink,style.shadow,style.flags));
 const put=(x:number,y:number,c:number)=>{if(x>=0&&x<320&&y>=0&&y<200)pixels[y*320+x]=c;};
 for(const g of q.layer.glyphs)paintOriginalGlyphMask(font,g,put);
 return request;
}
