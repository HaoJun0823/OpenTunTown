import {readOriginalLeData} from '../resource/OriginalLeData.js';
import {readDialogue} from '../script/ChapterScripts.js';
import type {ChnaPartyState} from '../scene/ChnaParty.js';
import type {EquipmentUiTables,EquipmentRect,EquipmentGlyph} from './OriginalEquipmentUi.js';
import {originalPdaLayout} from './OriginalPdaUi.js';
export interface PartyName{id:number;name:string;raw:number[]}
/** @26166..261A8, data records at 52C68. Bounded 16-byte
 * entries: original entity ID, ten name bytes, $$ terminator. */
export function readOriginalPartyNames(exe:Uint8Array):PartyName[]{
 const out:PartyName[]=[];
 for(let i=0;i<128;i++){
  const r=readOriginalLeData(exe,0x52c68+i*16,16);
  const id=new DataView(r.buffer,r.byteOffset,r.byteLength).getUint32(0,true);
  if(id===65535)return out;
  if(id<1||id>65534||out.some(q=>q.id===id)||r[14]!==36||r[15]!==36)throw Error('Invalid original character name table');
  const raw=[...r.slice(4,14)];while(raw.at(-1)===32)raw.pop();
  const name=readDialogue(Uint8Array.from([...raw,36,36]),0).text;
  if(!name)throw Error('Empty original character name');
  out.push({id,name,raw});
 }
 throw Error('Unterminated original character name table');
}
/** @26294 scans until the first zero. Item 6 is the established
 * empty skill marker; retain order and duplicates of learned skills. */
export function visiblePartySkills(slots:readonly number[]){
 const end=slots.indexOf(0);
 return slots.slice(0,end<0?slots.length:end).filter(id=>id!==6);
}
export function partyRemainingExperience(experience:number,next?:number){
 if(next===undefined||!Number.isSafeInteger(next)||next<0||next<experience||next-experience>=20000)return undefined;
 return Math.max(0,next-experience);
}
export function originalPartyLayout(party:ChnaPartyState,slot:number,view:'status'|'skills',page:number,tables:EquipmentUiTables,money:number,nextExperience?:(id:number,level:number)=>number|undefined){
 const active=[4,...Array.from({length:party.count},(_,i)=>i)];
 const selected=active.includes(slot)?slot:4,a=party.slots[selected],skills=visiblePartySkills(a.skills);
 const plan=originalPdaLayout(view,view==='skills'?skills.length:0,page,tables,money,party.creativePoints);
 const add=(bank:EquipmentGlyph['bank'],frame:number,x:number,y:number)=>plan.glyphs.push({bank,frame,x,y});
 const digits=(value:number,x:number,y:number,base:number,step=8,right=false,max=3)=>{
  const str=String(value);
  if(/^\d+$/.test(str)&&str.length<=max)for(let i=0;i<str.length;i++)add('menu',base+Number(str[i]),x+(i-(right?str.length-1:0))*step,y);
 };
 // @25E19..25F00: leader-first portraits, selected raised four pixels.
 const portraits=active.map((slot,i)=>{
  const x=48+24*i,y=slot===selected?32:36;
  add('menu',slot===selected?159:160,x,y);add('menu',party.slots[slot].field6D871,x-1,32);
  return {slot,rect:{x:x-2,y:30,width:25,height:25} as EquipmentRect};
 });
 const remainingExperience=partyRemainingExperience(a.experience,nextExperience?.(a.id,a.level));
 if(view==='status'){
 add('menu',305,87,118);add('menu',304,96,88);add('menu',304,96,104);
 for(let i=0;i<3;i++){
  const x=55+68*i;add('menu',161+i,x,137);add('menu',167,x+19,137);
  digits(a.calculated[i],x+37,137,180,8,false,3);
 }
 digits(a.hp,88,88,180,8,true);digits(a.maxHp,104,88,180);
 digits(a.mp,88,104,180,8,true);digits(a.maxMp,104,104,180);
 digits(a.level&65535,79,122,260,8,true,2);
 if(remainingExperience!==undefined)digits(remainingExperience,99,125,238,4,false,5);
 }
 if(view==='skills'){
  // @261FC..26335: seven-row list overlay on status, not a field
  // skill-use owner. Page navigation is modern host selection.
  add('menu2',0,120,36);add('menu',48,222,43);
 }
 plan.party={slot:selected,id:a.id,level:a.level,hp:a.hp,maxHp:a.maxHp,mp:a.mp,maxMp:a.maxMp,experience:a.experience,remainingExperience,skillIds:skills};
 return {...plan,portraits,actor:structuredClone(a)};
}
