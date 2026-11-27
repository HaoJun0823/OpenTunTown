import type {EncounterDefinition} from './BattleCatalog.js';
export interface FieldEncounterScope{
 id:15|16|17|18;scene:number;header:number;reference:number;contactSlots:readonly number[];slots:readonly number[];ids:readonly number[];flags:readonly number[];
 entry:number;request:number;failure:number;reward:number;restore:number;end:number;
 prior:string;
}
const base='202/1,202/2,202/2@517,222/4';
export const FIELD_ENCOUNTERS:readonly FieldEncounterScope[]=[
 {id:15,scene:300,header:115382,reference:905,contactSlots:[57],slots:[56,57,58],ids:[6000,6001,6002],flags:[0,0x01000000,0x01000000],
  entry:0xfc4,request:0xfe6,failure:0xdf0,reward:0xfec,restore:0xfee,end:0xff0,prior:base},
 {id:16,scene:300,header:115382,reference:906,contactSlots:[59,60],slots:[59,60],ids:[6003,6004],flags:[0,0],
  entry:0x1086,request:0x10a2,failure:0xdf0,reward:0x10a8,restore:0x10aa,end:0x10ac,prior:base+',300/15'},
 {id:17,scene:300,header:115382,reference:907,contactSlots:[63],slots:[61,62,63],ids:[6005,6006,6007],flags:[0,0x01000000,0x01000000],
  entry:0x1102,request:0x111e,failure:0x112a,reward:0x1124,restore:0x1126,end:0x1128,prior:base+',300/15,300/16'},
 {id:18,scene:306,header:117892,reference:910,contactSlots:[36],slots:[35,36,37,38,39],ids:[6000,6001,6002,6003,6004],flags:[0,0,0x01000000,0x01000000,0x01000000],
  entry:0x11a2,request:0x11be,failure:0xdf0,reward:0x11c4,restore:0x11c6,end:0x11c8,prior:base+',300/15,300/16,300/17'}
];
export function fieldScope(id:number){return FIELD_ENCOUNTERS.find(s=>s.id===id);}
export function isReviewedFieldEncounter(sceneId:number,enc:EncounterDefinition,header?:number){
 const s=fieldScope(enc.id);
 return !!s&&sceneId===s.scene&&(header===undefined||header===s.header)&&
  enc.bindings.map(b=>b.entityId).join(',')===s.ids.join(',')&&enc.bindings.map(b=>b.flags).join(',')===s.flags.join(',');
}
