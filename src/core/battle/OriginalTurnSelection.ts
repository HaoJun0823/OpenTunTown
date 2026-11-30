export const NO_ORIGINAL_TURN=0xff;
export interface OriginalTurnRow{
 key:string;offset:number;type:number;flags:number;gauge:number;
 /** Host safety: an unbound row cannot be selected. Native empty rows
  * are initialized type3, but the host has a sparse roster. */
 bound:boolean;
}
export interface OriginalTurnSelection{
 /** 8B15/8B19/8B1E are byte offsets (slot*4), not ORC ordinals. */
 party:number;cursor:number;enemy:number;
}
export function initialOriginalTurnSelection():OriginalTurnSelection{
 return {party:NO_ORIGINAL_TURN,cursor:0,enemy:NO_ORIGINAL_TURN};
}
const offsetValid=(v:number)=>Number.isInteger(v)&&v>=0&&v<800&&v%4===0;
function validate(s:OriginalTurnSelection,party:readonly OriginalTurnRow[],enemy:readonly OriginalTurnRow[]){
 if(!offsetValid(s.cursor)||s.cursor>=20||
    s.party!==NO_ORIGINAL_TURN&&(!offsetValid(s.party)||s.party>=20)||
    s.enemy!==NO_ORIGINAL_TURN&&(!offsetValid(s.enemy)||s.enemy<20))
   throw new Error('Invalid original selection registers');
 for(const [rows,isParty] of [[party,true],[enemy,false]] as const){
   if(new Set(rows.map(a=>a.offset)).size!==rows.length||new Set(rows.map(a=>a.key)).size!==rows.length||
     rows.some(a=>!offsetValid(a.offset)||(a.offset<20)!==isParty||
       !Number.isInteger(a.flags)||a.flags<0||a.flags>0xffffffff||
       !Number.isInteger(a.gauge)||a.gauge<0||a.gauge>0xffffffff))
     throw new Error('Invalid original selection roster');
 }
}
/** 304EA/35318 do NOT inspect phase at acquisition. The selected
 * slot is retained across scans, then 30583/35367 gate dispatch.
 * Do not skip a selected actor merely because its GF is busy. */
export function originalTurnEligible(a:OriginalTurnRow|undefined):a is OriginalTurnRow{
 return !!a&&a.bound&&a.type!==3&&!(a.flags&0x200004);
}
export function releaseOriginalTurn(s:OriginalTurnSelection,side:'party'|'enemy'):OriginalTurnSelection{
 if(s[side]===NO_ORIGINAL_TURN)return {...s};
 return side==='party'?{...s,party:NO_ORIGINAL_TURN,cursor:(s.party+4)%20}:{...s,enemy:NO_ORIGINAL_TURN};
}
/** Bounded outer-loop selection boundary. The known selected-party
 * lethal release 32359..3236F advances 8B19; vanished enemies are
 * discarded by the host rather than dispatching a dead roster row.
 * Unready or busy but otherwise valid latches remain owned. */
export function acquireOriginalTurns(s:OriginalTurnSelection,party:readonly OriginalTurnRow[],enemy:readonly OriginalTurnRow[]):OriginalTurnSelection{
 validate(s,party,enemy);
 let q={...s};
 if(q.party!==NO_ORIGINAL_TURN&&!originalTurnEligible(party.find(a=>a.offset===q.party)))q=releaseOriginalTurn(q,'party');
 if(q.enemy!==NO_ORIGINAL_TURN&&!originalTurnEligible(enemy.find(a=>a.offset===q.enemy)))q=releaseOriginalTurn(q,'enemy');
 if(q.party===NO_ORIGINAL_TURN){
   for(let i=0;i<5;i++){
     const offset=(q.cursor+i*4)%20,a=party.find(a=>a.offset===offset);
     if(originalTurnEligible(a)&&a.gauge>=999){q.party=offset;break;}
   }
 }
 if(q.enemy===NO_ORIGINAL_TURN){
   // The caller supplies the original encounter binding order,
   // equivalent to the ordered 8ABC list, not sorted scene slots.
   const a=enemy.find(a=>originalTurnEligible(a)&&a.gauge>=999);
   if(a)q.enemy=a.offset;
 }
 return q;
}
/** Forward cycle 30A4C..30A82, bounded to actually bound
 * ready rows. 8B19 is untouched until 32B9F consumes a turn.
 * The host may restrict choices to executable rows; it must
 * never use the unbounded backward loop or invent an actor. */
export function cycleOriginalParty(s:OriginalTurnSelection,party:readonly OriginalTurnRow[]):OriginalTurnSelection{
 if(s.party===NO_ORIGINAL_TURN)return {...s};
 for(let i=1;i<5;i++){
   const offset=(s.party+i*4)%20,a=party.find(a=>a.offset===offset);
   if(originalTurnEligible(a)&&a.gauge>=999)return {...s,party:offset};
 }
 return {...s};
}
