/** ORC growth directory @3452C: word at +2 points to (entityId, offset)
 * u16 pairs, terminated by FFFF. A level is one 16-byte record.
 * Preserve even descending thresholds and shared table offsets. */
export interface GrowthRow {
  level:number;experience:number;hp:number;mp:number;attack:number;defense:number;rate:number;field0c:number;learnItem:number;
}
export class GrowthCatalog {
  private readonly idsToOffset=new Map<number,number>();
  private readonly tables=new Map<number,GrowthRow[]>();
  constructor(exe:Uint8Array){
    if(exe.length<1028||exe[0]!==77||exe[1]!==90||exe[8]!==64||exe[9]!==0)throw new Error('Invalid ORC header');
    const v=new DataView(exe.buffer,exe.byteOffset+1024,exe.length-1024);
    const word=(p:number)=>v.getUint16(p,true);
    const start=word(2),end=v.byteLength-2;
    if(word(end)!==65535||start<word(0)||start>=end)throw new Error('Invalid growth directory');
    let p=start;
    for(;p+2<=end;p+=4){
      const id=word(p);if(id===65535)break;
      if(p+4>end||this.idsToOffset.has(id)||this.idsToOffset.size>=512)throw new Error('Invalid growth directory entry');
      this.idsToOffset.set(id,word(p+2));
    }
    if(p+4>end||word(p)!==65535)throw new Error('Missing growth directory terminator');
    const starts=[...new Set(this.idsToOffset.values())].sort((a,b)=>a-b);
    for(const [i,offset] of starts.entries()){
      const stop=starts[i+1]??end;
      if(offset<p+4||stop>end||stop<=offset||(stop-offset)%16)throw new Error('Invalid growth table span');
      const rows:GrowthRow[]=[];
      for(let at=offset;at<stop;at+=16){
        rows.push({level:rows.length+1,experience:word(at),hp:word(at+2),mp:word(at+4),attack:word(at+6),defense:word(at+8),rate:word(at+10),field0c:word(at+12),learnItem:word(at+14)});
      }
      if(rows.at(-1)?.experience!==59999)throw new Error('Missing terminal growth row');
      this.tables.set(offset,rows);
    }
  }
  get ids(){return [...this.idsToOffset.keys()];}
  get tableCount(){return this.tables.size;}
  get rowCount(){return [...this.tables.values()].reduce((n,r)=>n+r.length,0);}
  rows(entityId:number):GrowthRow[]|undefined{
    const offset=this.idsToOffset.get(entityId);
    return offset===undefined?undefined:this.tables.get(offset)?.map(row=>({...row}));
  }
}
export interface GrowthProjection{
  levelBefore:number;levelAfter:number;experienceBefore:number;experienceAfter:number;
  hpIncrease:number;mpIncrease:number;attackIncrease:number;defenseIncrease:number;rateIncrease:number;
  learning: {level:number;itemId:number}[];complete:boolean;
}
/** Numeric projection of @341D4..34469 only. The original also mutates
 * skills, full HP/MP, equipment, names, and animation/UI; none are
 * committed by this helper. Missing/invalid levels are explicit. */
export function projectGrowth(rows:readonly GrowthRow[]|undefined,level:number,xp:number,award:number):GrowthProjection{
  if(!Number.isSafeInteger(level)||level<1||level>65535||
    !Number.isSafeInteger(xp)||xp<0||xp>65535||
    !Number.isSafeInteger(award)||award<0||award>0xffffffff)throw new Error('Invalid growth inputs');
  const out:GrowthProjection={levelBefore:level,levelAfter:level,experienceBefore:xp,experienceAfter:(xp+award)>>>0,
    hpIncrease:0,mpIncrease:0,attackIncrease:0,defenseIncrease:0,rateIncrease:0,learning:[],complete:!!rows&&level<=rows.length};
  if(!rows||!out.complete)return out;
  // Compare AX (low word), preserve original order of nonmonotonic tables.
  while((out.experienceAfter&65535)<=20000){
    const current=rows[out.levelAfter-1],next=rows[out.levelAfter];
    if(!current||!next){out.complete=false;break;}
    if((out.experienceAfter&65535)<next.experience)break;
    out.levelAfter++;
    out.hpIncrease+=(next.hp-current.hp)&65535;
    out.mpIncrease+=(next.mp-current.mp)&65535;
    out.attackIncrease+=(next.attack-current.attack)&65535;
    out.defenseIncrease+=(next.defense-current.defense)&65535;
    out.rateIncrease+=(next.rate-current.rate)&65535;
    if(next.learnItem!==6)out.learning.push({level:out.levelAfter,itemId:next.learnItem});
  }
  return out;
}
