import {readDialogue} from '../script/ChapterScripts.js';
import {projectScreenText,type ScreenTextStyle} from './ScreenText.js';
import type {ChainFont} from './ChainFont.js';
import {readOriginalLeData} from '../resource/OriginalLeData.js';
export type EquipmentRect={x:number;y:number;width:number;height:number};
export type EquipmentGlyph={bank:'menu'|'menu2';frame:number;x:number;y:number;clipWidth?:number};
export interface EquipmentUiTables{statFrames:number[];digitBases:number[];toolbar:{frame:number;x:number;y:number}[]}
export interface EquipmentUiActor{slot:number;portrait:number;calculated:readonly number[]}
export interface EquipmentSelection{slot:number;equipmentSlot:number;page:number;candidate?:number}
export const EQUIPMENT_PAGE_SIZE=5;
/** @2456C..24650: immutable stat icon and number-bank selectors. */
export function readOriginalEquipmentUiTables(exe:Uint8Array):EquipmentUiTables{
 const words=(a:number,n:number)=>{
  const v=new DataView(readOriginalLeData(exe,a,n*4).buffer);
  return Array.from({length:n},(_,i)=>v.getUint32(i*4,true));
 };
 const x=words(0x547a3,8),y=words(0x547c3,8),frames=words(0x547e3,8);
 if(frames.some(n=>n>=400)||x.some(n=>n>296)||y.some(n=>n>180))throw Error('Invalid original equipment toolbar');
 // The initial table's 112 bases are overwritten when the
 // equipment owner enters @241FC..24217.
 return {statFrames:[167,167,167],digitBases:[180,180,180],toolbar:frames.map((frame,i)=>({frame,x:x[i],y:y[i]}))};
}
export function equipmentPage(count:number,requested:number){
 if(!Number.isInteger(count)||count<0)throw Error('Invalid equipment candidate count');
 const pages=Math.max(1,Math.ceil(count/EQUIPMENT_PAGE_SIZE));
 const page=Math.min(pages-1,Math.max(0,Number.isInteger(requested)?requested:0));
 return {page,pages,start:page*EQUIPMENT_PAGE_SIZE,end:Math.min(count,(page+1)*EQUIPMENT_PAGE_SIZE)};
}
/** Original party strip starts at (48,36) in 24px steps,
 * selected portrait at y32. Left four item rows @24655;
 * right five candidate rows @2478B..24836. Modern page controls
 * and explicit commit buttons are intentionally separate. */
export function originalEquipmentLayout(actors:readonly EquipmentUiActor[],selection:EquipmentSelection,candidateCount:number,tables:EquipmentUiTables,money?:number){
 if(!actors.length||actors.length>5||new Set(actors.map(a=>a.slot)).size!==actors.length)throw Error('Invalid equipment UI roster');
 const ordered=[...actors].sort((a,b)=>(a.slot===4?-1:a.slot)-(b.slot===4?-1:b.slot));
 const chosen=ordered.find(a=>a.slot===selection.slot)??ordered[0];
 const equipmentSlot=Math.min(3,Math.max(0,Number.isInteger(selection.equipmentSlot)?selection.equipmentSlot:0));
 const page=equipmentPage(candidateCount,selection.page),glyphs:EquipmentGlyph[]=[];
 const add=(bank:EquipmentGlyph['bank'],frame:number,x:number,y:number)=>glyphs.push({bank,frame,x,y});
 add('menu2',50,0,0);
 add('menu2',2,0,0);
 const toolbar=tables.toolbar.map((a,i)=>{
  const y=a.y-(i===2?3:0);add('menu',a.frame,a.x,y);
  return {index:i,rect:{x:a.x,y,width:24,height:21}};
 });
 add('menu',64,234,16);
 const amount=String(money??0);
 if(/^\d{1,7}$/.test(amount))for(let i=0;i<amount.length;i++)add('menu',52+Number(amount[i]),244+i*8,16);

 add('menu2',49,47,50);
 const party=ordered.map((a,i)=>{
  const x=48+24*i,selected=a.slot===chosen.slot;
  if(!selected){add('menu',160,x,36);add('menu',a.portrait,x-1,32);}
  return {slot:a.slot,selected,rect:{x:x-2,y:30,width:25,height:25}};
 });
 const x=48+24*ordered.indexOf(chosen);
 add('menu',159,x,32);add('menu',chosen.portrait,x-1,32);
 for(let i=0;i<3;i++){
  const x=[51,123,187][i];add('menu',161+i,x,56);add('menu',tables.statFrames[i],x+19,56);
  // Use native sprite digits. Bounded display width avoids painting
  // an overflow value across the next stat's original icon.
  const value=String(chosen.calculated[i]);
  if(/^\d{1,4}$/.test(value))for(let j=0;j<value.length;j++)add('menu',tables.digitBases[i]+Number(value[j]),x+36+j*4,56);
 }
 add('menu2',23,52,73);add('menu2',22,156,73);
 add('menu',47,56,74+equipmentSlot*16);
 const equipment=Array.from({length:4},(_,i)=>({index:i,selected:i===equipmentSlot,rect:{x:76,y:78+i*16,width:80,height:16}}));
 const candidates=Array.from({length:page.end-page.start},(_,i)=>({index:page.start+i,rect:{x:161,y:80+i*16,width:108,height:16}}));
 return {slot:chosen.slot,equipmentSlot,...page,glyphs,toolbar,party,equipment,candidates};
}

/** Original raw item names are kept in their Big5 byte form.
 * Unsupported or overlong rows must fall back to the host text:
 * do not silently clip or replace item identity. */
export function projectEquipmentItemName(raw:readonly number[],rect:EquipmentRect,font:ChainFont,style:ScreenTextStyle){
 try{
  const dialogue=readDialogue(Uint8Array.from([...raw,36,36]),0,raw.length+2,'direct');
  if(!dialogue.tokens.length||dialogue.tokens.some(t=>t.kind!=='text'))return undefined;
  const width=dialogue.tokens.reduce((n,t)=>n+(t.value===' '&&!t.raw?8:16),0);
  if(width>rect.width)return undefined;
  const {layer}=projectScreenText({opcode:0x5e,x:rect.x,y:rect.y,dialogue},style);
  if(layer.glyphs.length===0||layer.glyphs.some(g=>g.x+16>rect.x+rect.width||!font.glyph(g.code,false)))return undefined;
  return layer;
 }catch{return undefined;}
}
