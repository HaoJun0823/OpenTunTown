import {readOriginalLeData} from '../resource/OriginalLeData.js';
import {readDialogue,type DialogueText} from '../script/ChapterScripts.js';
import {projectScreenText,type ScreenTextLayer} from './ScreenText.js';
import {readOriginalPartyNames} from './OriginalPartyUi.js';
import type {OriginalTextPanel} from './OriginalTextPanel.js';
import type {BattleSettlement} from '../battle/BattleSettlement.js';
import type {GrowthCatalog,GrowthRow} from '../battle/GrowthCatalog.js';
import type {ChnaPartyState} from '../scene/ChnaParty.js';
import type {ItemCatalog} from '../item/ItemCatalog.js';

export interface ResultGlyph{frameIndex:number;x:number;y:number}
export interface OriginalResultPage{
 kind:'reward'|'growth';
 panel:OriginalTextPanel;
 textLayers:ScreenTextLayer[];
 sprites:ResultGlyph[];
 slot?:number;id?:number;from?:number;to?:number;
 // The growth panel displays adjacent ORC base table values,
 // not current equipped attack or effective battle HP.
 stats?:{before:number;after:number}[];
 learned?:number;
}
export function readOriginalResultTexts(exe:Uint8Array){
 const read=(at:number,size:number)=>readDialogue(readOriginalLeData(exe,at,size),0,size,'direct');
 return {reward:read(0x588bc,55),growth:read(0x588f3,100),names:readOriginalPartyNames(exe)};
}
export type OriginalResultTexts=ReturnType<typeof readOriginalResultTexts>;
const style={ink:170,shadow:161,plain:false};
function textLayer(dialogue:DialogueText,x:number,y:number):ScreenTextLayer{
 return projectScreenText({opcode:0x5e,x,y,dialogue},style).layer;
}
function rawText(raw:readonly number[]){return readDialogue(Uint8Array.from([...raw,36,36]),0);}
function panelText(dialogue:DialogueText,panel:OriginalTextPanel){
 const layer=textLayer(dialogue,panel.x+8,panel.y+8);
 return {...layer,opcode:0x6c as const,panel:{...panel}};
}
/** @24F64 right edge and @24E7F left edge, eight-pixel digit
 * advance. Reject overlong numbers rather than overwrite labels. */
export function originalResultDigits(value:number,x:number,y:number,base:number,right:boolean,maxDigits:number):ResultGlyph[]{
 if(!Number.isSafeInteger(value)||value<0||String(value).length>maxDigits)throw Error('Result number exceeds bounded panel');
 const digits=String(value),left=right?x-(digits.length-1)*8:x;
 return [...digits].map((c,i)=>({frameIndex:base+Number(c),x:left+8*i,y}));
}
export function originalRewardPage(texts:OriginalResultTexts,reward:NonNullable<BattleSettlement['reward']>):OriginalResultPage{
 const panel={x:88,y:52,width:144,height:80};
 const sprites=[reward.money,reward.experiencePerSurvivor,reward.creativePoints].flatMap((value,i)=>originalResultDigits(value,208,76+16*i,52,true,4));
 return {kind:'reward',panel,textLayers:[panelText(texts.reward,panel)],sprites};
}
/** @34271..3447B: one original level step per panel. Read only
 * adjacent ORC rows and the actual accepted victory plan. */
export function originalGrowthPage(texts:OriginalResultTexts,id:number,slot:number,before:GrowthRow,after:GrowthRow,learned:readonly number[]):OriginalResultPage{
 if(after.level!==before.level+1||!Number.isInteger(slot)||slot<0||slot>4)throw Error('Invalid original growth panel step');
 const name=texts.names.find(n=>n.id===id);
 if(!name)throw Error('Original growth name missing');
 const panel={x:88,y:28,width:144,height:144},textLayers=[panelText(texts.growth,panel),textLayer(rawText(name.raw),96,34)];
 const sprites=[...originalResultDigits(before.level,152,52,112,true,3),{frameIndex:166,x:168,y:52},...originalResultDigits(after.level,192,52,112,true,3)];
 const stats=(['hp','mp','attack','defense','rate'] as const).map((k,i)=>{
   const a=before[k],b=after[k],y=68+16*i;
   sprites.push(...originalResultDigits(a,152,y,180,true,3),{frameIndex:b>a?166:167,x:168,y},
      ...originalResultDigits(b,192,y,b>a?112:180,false,4));
   return {before:a,after:b};
 });
 const skill=after.learnItem!==6?after.learnItem:undefined;
 if(skill!==undefined&&learned.length)textLayers.push(textLayer(rawText(learned),144,148));
 return {kind:'growth',panel,textLayers,sprites,slot,id,from:before.level,to:after.level,stats,...(skill!==undefined&&learned.length?{learned:skill}:{})};
}
/** Preview ONLY. A missing/unsupported growth table or glyph must
 * not block normal CHNA settlement. Do not publish pending rewards. */
export function originalResultPages(texts:OriginalResultTexts,settlement:BattleSettlement,growth:Pick<GrowthCatalog,'rows'>,items:Pick<ItemCatalog,'definition'>,planned?:ChnaPartyState){
 if(settlement.outcome!==2||!settlement.reward)return [];
 const pages=[originalRewardPage(texts,settlement.reward)];
 if(!planned)return pages;
 for(const p of settlement.party){
   const g=p.growth,slot=p.sourceSlot,a=planned.slots[slot];
   if(!p.eligible||!g?.complete||g.levelAfter<=g.levelBefore||a?.id!==p.entityId||a.level!==g.levelAfter)continue;
   const rows=growth.rows(p.entityId);
   if(!rows||g.levelAfter>rows.length)continue;
   for(let level=g.levelBefore;level<g.levelAfter;level++){
     if(pages.length>=64)return pages;
     const before=rows[level-1],after=rows[level],skill=after.learnItem;
     try{
       const raw=skill!==6&&a.skills.includes(skill)?items.definition(skill).rawName:[];
       pages.push(originalGrowthPage(texts,p.entityId,slot,before,after,raw));
     }catch{/* preserve modern complete numeric summary */}
   }
 }
 return pages;
}
