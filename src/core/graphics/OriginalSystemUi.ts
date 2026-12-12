import type {EquipmentGlyph,EquipmentRect,EquipmentUiTables} from './OriginalEquipmentUi.js';
import type {PdaPagePlan} from './OriginalPdaUi.js';
export type OriginalSystemCommand='load'|'effects'|'music'|'save'|'settings'|'exit';
export type OriginalSystemState={effectsEnabled:boolean;musicEnabled:boolean;settings:boolean};
export interface OriginalSystemControl{command:OriginalSystemCommand;rect:EquipmentRect}
export const systemCommands:readonly OriginalSystemCommand[]=['load','effects','music','save','settings','exit'];
/** @298BE..298E4 original hit grid: 3 columns at step78, y96 split.
 * @2A258 original six MENU2 glyphs and disabled audio variants.
 * Host save/restore, gain controls and title navigation are adapters,
 * not DOS disk I/O or the original tutorial flag. */
export function originalSystemLayout(tables:EquipmentUiTables,money:number,state:OriginalSystemState):PdaPagePlan{
 const glyphs:EquipmentGlyph[]=[],add=(bank:EquipmentGlyph['bank'],frame:number,x:number,y:number)=>glyphs.push({bank,frame,x,y});
 add('menu2',50,0,0);add('menu2',2,0,0);
 const toolbar=tables.toolbar.map((q,i)=>{
  const y=q.y-(i===7?3:0);add('menu',q.frame,q.x,y);
  return {index:i,rect:{x:q.x,y,width:24,height:21}};
 });
 add('menu',64,234,16);
 const amount=String(money);if(/^\d{1,7}$/.test(amount))for(let i=0;i<amount.length;i++)add('menu',52+Number(amount[i]),244+i*8,16);
 const controls=systemCommands.map((command,i)=>({command,rect:{x:50+(i%3)*78,y:i<3?34:96,width:78,height:62}}));
 if(!state.settings){
  const frames=[25,state.effectsEnabled?29:31,state.musicEnabled?32:34,27,35,37];
  for(let i=0;i<6;i++)add('menu2',frames[i],[49,128,207][i%3],i<3?34:96);
 }
 return {view:'system',glyphs,textLayers:[],toolbar,rows:[],page:0,pages:1,system:{...state,controls}};
}
