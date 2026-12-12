import type {OriginalSystemState,OriginalSystemControl} from './OriginalSystemUi.js';
import type {originalPdaMapMarker} from './OriginalJournalUi.js';
import {originalRecordWindow,originalPdaMapOffset} from './OriginalJournalUi.js';
import type {FieldRecoveryDefinition,FieldRecoveryQuote} from '../item/FieldRecovery.js';
import {readOriginalLeData} from '../resource/OriginalLeData.js';
import {readDialogue} from '../script/ChapterScripts.js';
import type {EquipmentGlyph,EquipmentRect,EquipmentUiTables} from './OriginalEquipmentUi.js';
import type {ScreenTextLayer} from './ScreenText.js';
export type PdaView='bag'|'development'|'manufacture'|'combination'|'status'|'skills'|'records'|'map'|'system';
export interface PdaGroupLabel{name:string;raw:number[]}
export interface PdaPagePlan{
 view:PdaView;glyphs:EquipmentGlyph[];textLayers:ScreenTextLayer[];
 toolbar:{index:number;rect:EquipmentRect}[];
 rows:{index:number;rect:EquipmentRect}[];
 page:number;pages:number;
 records?:{offset:number;last:number;count:number;ids:number[]};
 map?:{x:number;y:number;region?:number;name?:string;marker?:NonNullable<ReturnType<typeof originalPdaMapMarker>>};
 system?:(OriginalSystemState&{controls:OriginalSystemControl[]});
 recovery?:(FieldRecoveryDefinition&{targets:FieldRecoveryQuote[]});
 party?:{slot:number;id:number;level:number;hp:number;maxHp:number;mp:number;maxMp:number;experience:number;remainingExperience?:number;skillIds:number[]};
}
export function readPdaGroupLabels(exe:Uint8Array):PdaGroupLabel[]{
 const a=readOriginalLeData(exe,0x52f13,96);
 return Array.from({length:12},(_,i)=>{
  const bytes=[...a.slice(i*8,(i+1)*8)];
  if(bytes[6]!==36||bytes[7]!==36)throw Error('Invalid original research label');
  return {name:readDialogue(Uint8Array.from(bytes),0).text.trim(),raw:bytes.slice(0,4)};
 });
}
export function pdaPage(count:number,requested:number,size:number){
 if(!Number.isSafeInteger(count)||count<0||![6,7,14].includes(size))throw Error('Invalid PDA page');
 const pages=Math.max(1,Math.ceil(count/size)),page=Math.max(0,Math.min(pages-1,Number.isInteger(requested)?requested:0));
 return {page,pages,indices:Array.from({length:Math.min(size,Math.max(0,count-page*size))},(_,i)=>page*size+i)};
}
/** @23451 bag: two columns of seven rows, @269DE research:
 * two original panels and six research / seven product rows.
 * The modern list page controls are not the original scroll registers. */
export function originalPdaLayout(view:PdaView,count:number,requested:number,tables:EquipmentUiTables,money:number,cp:number):PdaPagePlan{
 const glyphs:EquipmentGlyph[]=[],add=(bank:EquipmentGlyph['bank'],frame:number,x:number,y:number)=>glyphs.push({bank,frame,x,y});
 add('menu2',50,0,0);add('menu2',2,0,0);
 const toolbar=tables.toolbar.map((q,i)=>{
  const y=q.y-(i===(view==='bag'?0:view==='status'||view==='skills'?1:view==='combination'?4:3)?3:0);add('menu',q.frame,q.x,y);
  return {index:i,rect:{x:q.x,y,width:24,height:21}};
 });
 const digits=(value:number,x:number,y:number,base=52,step=8,max=7)=>{
  const str=String(value);if(/^\d+$/.test(str)&&str.length<=max)for(let i=0;i<str.length;i++)add('menu',base+Number(str[i]),x+i*step,y);
 };
 add('menu',64,234,16);digits(money,244,16);
 const size=view==='bag'?14:view==='development'?6:7,p=pdaPage(count,requested,size);
 if(view==='bag'){
  add('menu2',47,44,34);add('menu',48,263,41);
 }else if(view==='status'||view==='skills'){
  add('menu2',49,47,50);add('menu2',6,52,58);
 }else if(view==='combination'){
  // @2554E..255DB: MENU2 7 right and 0 left.
  add('menu2',7,169,36);add('menu2',0,40,36);
  add('menu',48,150,43);
 }else{
  add('menu2',0,36,36);add('menu2',0,164,36);
  add('menu2',15,92,38);digits(cp,118,46,306,4,6);
  add('menu',48,146,43);add('menu',48,274,43);
 }
 const rows=p.indices.map((index,i)=>({index,rect:view==='bag'?
  {x:i%2?159:53,y:42+16*Math.floor(i/2),width:103,height:16}:
  view==='development'?{x:44,y:58+i*16,width:100,height:16}:
  view==='combination'?{x:48,y:41+i*16,width:101,height:16}:
  view==='skills'?{x:130,y:41+i*16,width:100,height:16}:
  {x:174,y:42+i*16,width:100,height:16}}));
 return {view,glyphs,textLayers:[],toolbar,rows,page:p.page,pages:p.pages};
}

/** A bounded modern count column uses the original small digit sprites
 * rather than allowing the original large digit image to cross a row. */
export function pdaBagCountGlyphs(count:number,rect:EquipmentRect):EquipmentGlyph[]{
 if(!Number.isInteger(count)||count<0||count>99)throw Error('Invalid PDA stack count');
 const digits=String(count);
 return [...digits].map((digit,i)=>({bank:'menu',frame:112+Number(digit),x:rect.x+rect.width-4-8*(digits.length-i),y:rect.y+2}));
}

/** @235D6..23689: original target chooser appears opposite the
 * selected bag column, and lists leader plus active followers. */
export function originalRecoveryPanel(selectedColumn:0|1,slots:readonly number[]){
 if(!slots.length||slots.length>5||slots[0]!==4||new Set(slots).size!==slots.length||
   slots.slice(1).some((n,i)=>n!==i))throw Error('Invalid field recovery target roster');
 const x=selectedColumn===0?153:33;
 return {coveredColumn:(selectedColumn===0?1:0) as 0|1,rect:{x,y:28,width:118,height:139},
   rows:slots.map((slot,i)=>({slot,rect:{x:x+14,y:34+24*i,width:93,height:23}}))};
}

/** Native record owner @23FA2..241AF, toolbar slot5.
 * The modern accessible controls scroll one original row at a time. */
export function originalJournalLayout(view:'records'|'map',tables:EquipmentUiTables,money:number,ids:readonly number[]=[],offset=0,x=0,y=0):PdaPagePlan{
 const glyphs:EquipmentGlyph[]=[],add=(bank:EquipmentGlyph['bank'],frame:number,x:number,y:number)=>glyphs.push({bank,frame,x,y});
 if(view==='records')add('menu2',50,0,0);
 add('menu2',2,0,0);
 const toolbar=tables.toolbar.map((q,i)=>{
  const y=q.y-(i===(view==='records'?5:6)?3:0);add('menu',q.frame,q.x,y);
  return {index:i,rect:{x:q.x,y,width:24,height:21}};
 });
 add('menu',64,234,16);
 const amount=String(money);if(/^\\d{1,7}$/.test(amount))for(let i=0;i<amount.length;i++)add('menu',52+Number(amount[i]),244+i*8,16);
 const plan:PdaPagePlan={view,glyphs,textLayers:[],toolbar,rows:[],page:0,pages:1};
 if(view==='records'){
  const w=originalRecordWindow(ids,offset);
  add('menu2',47,44,34);add('menu',48,263,41);
  plan.rows=w.rows.map(r=>({index:r.index,rect:r.rect}));
  plan.page=w.offset;plan.pages=w.last+1;plan.records={offset:w.offset,last:w.last,count:ids.length,ids:w.rows.map(r=>r.id)};
 }else plan.map=originalPdaMapOffset(x,y);
 return plan;
}
