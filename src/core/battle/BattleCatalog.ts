import {GrowthCatalog} from './GrowthCatalog.js';
import {readDialogue} from '../script/ChapterScripts.js';
import type {SceneEntry} from '../scene/SceneCatalog.js';

export interface EnemyDefinition{
  offset:number;definitionId:number;name:string;animation:number;
  attack:number;defense:number;gaugeRate:number;normalAction:number;
  actionParameter:number;effectMask:number;hp:number;maxHp:number;
  rawDwords:number[];field36:number;field38:number;
}
export interface EncounterBinding{
  entityId:number;definition:EnemyDefinition;
  targetOffset:number;initialOffset?:number;flags:number;
}
export interface EncounterDefinition{
  id:number;offset:number;partyDirection:number;enemyDirection:number;
  rawHeader:number[];partyPositions:number[];alternatePartyPositions:number[];
  bindings:EncounterBinding[];
}
export interface ActionDefinition{
  id:number;offset:number;animation:number;basePower:number;
  field04:number;field06:number;flags:number;field0e:number;
  field10:number;field14:number;
}
/** ORC.EXE is data. @1FB01 loads at base-400h.
 * @2F3E2 reads encounter offset at 14h+2*id.
 * @31133 reads action offset from the directory pointed to by word 0.
 * The supplied build has one irregular entry (0); do not guess its missing fields.
 */
export class BattleCatalog{
  private readonly data:Uint8Array;
  private growthData?:GrowthCatalog;
  private readonly executable:Uint8Array;
  private readonly v:DataView;
  private readonly encounterOffsets:number[]=[];
  private readonly actionOffsets:number[]=[];
  constructor(exe:Uint8Array){
    if(exe.length<1024+24||exe[0]!==77||exe[1]!==90||exe[8]!==64||exe[9]!==0)
      throw new Error('Invalid ORC data header');
    this.executable=exe;this.data=exe.subarray(1024);
    this.v=new DataView(this.data.buffer,this.data.byteOffset,this.data.byteLength);
    const first=this.v.getUint16(20,true),actions=this.v.getUint16(0,true),actionEnd=this.v.getUint16(2,true);
    if(first<=20||(first-20)%2||actions<=first||actionEnd<=actions||actionEnd>this.data.length||
      this.v.getUint16(this.data.length-2,true)!==65535)throw new Error('Invalid ORC directory bounds');
    let last=first-1;
    for(let p=20;p<first;p+=2){
      const off=this.v.getUint16(p,true);
      if(off<=last||off>=actions)throw new Error('Invalid encounter offset');
      this.encounterOffsets.push(off);last=off;
    }
    const firstAction=this.v.getUint32(actions,true);
    if(firstAction<=actions||firstAction>actionEnd||(firstAction-actions)%4)throw new Error('Invalid action directory');
    for(let p=actions;p<firstAction;p+=4){
      const off=this.v.getUint32(p,true);
      if(off!==firstAction+22*this.actionOffsets.length||off+22>actionEnd)throw new Error('Invalid action record offset');
      this.actionOffsets.push(off);
    }
    if(firstAction+22*this.actionOffsets.length!==actionEnd)throw new Error('Invalid action record boundary');
    for(let id=1;id<this.encounterCount;id++)this.encounter(id);
  }
  growth():GrowthCatalog{return this.growthData??=new GrowthCatalog(this.executable);}
  get encounterCount(){return this.encounterOffsets.length;}
  get actionCount(){return this.actionOffsets.length;}
  private word(p:number){return this.v.getUint16(p,true);}
  private dword(p:number){return this.v.getUint32(p,true);}
  private enemy(offset:number):EnemyDefinition{
    if(offset<20||offset+60>this.word(0))throw new Error('Enemy definition outside ORC region');
    let end=offset+58;
    while(end<Math.min(this.word(0),offset+314)&&this.data[end]!==36)end++;
    if(this.data[end]!==36||this.data[end+1]!==36)throw new Error('Enemy name lacks terminator');
    const name=readDialogue(this.data.subarray(0,end+2),offset+58,258).text.trim();
    return {offset,definitionId:this.word(offset),name,animation:this.word(offset+2),
      attack:this.word(offset+4),defense:this.word(offset+6),gaugeRate:this.word(offset+8),
      normalAction:this.word(offset+10),actionParameter:this.word(offset+12),effectMask:this.dword(offset+14),
      hp:this.word(offset+18),maxHp:this.word(offset+20),
      rawDwords:Array.from({length:8},(_,i)=>this.dword(offset+22+4*i)),
      field36:this.word(offset+54),field38:this.word(offset+56)};
  }
  encounter(id:number):EncounterDefinition{
    if(!Number.isSafeInteger(id)||id<0||id>=this.encounterCount)throw new RangeError('Encounter ID out of range');
    if(id===0)throw new Error('Encounter 0 uses an irregular legacy layout; not migrated');
    const offset=this.encounterOffsets[id],limit=this.encounterOffsets[id+1]??this.word(0);
    let p=offset;
    const read=()=>{if(p+4>limit)throw new Error('Truncated encounter');const n=this.dword(p);p+=4;return n;};
    const rawHeader=Array.from({length:21},read),bindings:EncounterBinding[]=[];
    for(let i=0;i<=200;i++){
      const entityId=read();
      if(entityId===65535){
        if(id+1<this.encounterCount&&p!==limit)throw new Error('Unexpected encounter trailer');
        return {id,offset,partyDirection:rawHeader[0],enemyDirection:rawHeader[1],rawHeader,
          partyPositions:rawHeader.slice(11,16).map(n=>n&0xfffffffc).map(n=>n>>>0),
          alternatePartyPositions:rawHeader.slice(16,21).map(n=>(n&0xfffffffc)>>>0),bindings};
      }
      if(entityId>65534||i===200)throw new Error('Invalid encounter entity ID or count');
      const definition=this.enemy(read());
      let targetOffset=read(),initialOffset:number|undefined;
      if(targetOffset&0x80000000){initialOffset=targetOffset&0x7fffffff;targetOffset=read();}
      bindings.push({entityId,definition,targetOffset,initialOffset,flags:read()});
    }
    throw new Error('Missing encounter terminator');
  }
  action(id:number):ActionDefinition{
    if(!Number.isSafeInteger(id)||id<0||id>=this.actionCount)throw new RangeError('Action ID out of range');
    const p=this.actionOffsets[id];
    // @31133 reads the first 20 bytes. The trailing word is consumed by
    // the normal attack path at @310A8; keep the raw value for other callers.
    return {id,offset:p,animation:this.word(p),basePower:this.word(p+2),field04:this.word(p+4),
      field06:this.dword(p+6),flags:this.dword(p+10),field0e:this.word(p+14),
      field10:this.dword(p+16),field14:this.word(p+20)};
  }
}
/** @1FEC2 finds the first matching runtime entity ID. Missing entities
 * are intentionally reported, not spawned. Dynamic allocation is unmigrated. */
export function matchEncounter(encounter:EncounterDefinition,entry:SceneEntry){
  return encounter.bindings.map(binding=>({binding,index:entry.entities.records.findIndex(r=>r.field00===binding.entityId)}));
}
