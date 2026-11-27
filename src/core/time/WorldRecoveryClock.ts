export interface WorldRecoveryClock {hour:number;minute:number;subtick:number;elapsedHours:number;elapsedMinutes:number;elapsedSubtick:number;control:number}
export interface RecoverySlot {hp:number;maxHp:number;mp:number;maxMp:number}
export interface RecoveryPulse {kind:'day-recovery'|'evening-drain'|'night-idle';hour:number;minute:number;amount:number;slotAmounts?:number[]}
const integer=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
/** @11C57..11E7F. These are the world-time counters at 6CA23..6CA37,
 * distinct from the centisecond play-duration clock. A call is one
 * original counter update, not an inferred number of real seconds.
 * Retain original hour 24 until its next rollover. */
export function tickWorldRecovery(clock:Readonly<WorldRecoveryClock>,slots:readonly RecoverySlot[],leadLevel:number){
 return updateWorldRecovery(clock,slots,leadLevel,false);
}
function updateWorldRecovery(clock:Readonly<WorldRecoveryClock>,slots:readonly RecoverySlot[],leadLevel:number,forcedHour:boolean){
 if(!integer(clock.hour,0xffffffff)||!integer(clock.minute,forcedHour?60:59)||!integer(clock.subtick,forcedHour?20:17)||
   !integer(clock.elapsedHours,0xffffffff)||!integer(clock.elapsedMinutes,59)||!integer(clock.elapsedSubtick,17)||
   !integer(clock.control,255)||!integer(leadLevel,65535)||leadLevel===0||slots.length!==5||
   slots.some(s=>!integer(s.maxHp,65535)||!integer(s.hp,s.maxHp)||!integer(s.maxMp,65535)||!integer(s.mp,s.maxMp)))
   throw new Error('Invalid original world recovery projection');
 const c={...clock},party=slots.map(s=>({...s}));
 const [step,minutes]=c.hour<6?[6,3]:c.hour<19?[1,1]:c.hour<21?[2,1]:c.hour<22?[4,1]:[6,2];
 // @11DCE changes EDX, and the five-slot HP/MP loops also change
 // EAX. @11D8D uses those actual registers for elapsed counters.
 let elapsedStep=step,elapsedMinutes=minutes;
 let pulse:RecoveryPulse|undefined;
 c.subtick+=step;
 if(c.subtick>=18){
   c.subtick=0;c.minute+=minutes;
   if([10,20,30,40,50,60].includes(c.minute)){
     let amount=(leadLevel+1)>>>1;
     elapsedMinutes=amount;
     if(c.control&4){
       for(const s of party){s.hp=Math.min(s.maxHp,s.hp+amount);s.mp=Math.min(s.maxMp,s.mp+amount);}
       elapsedStep=party[4].mp;
       pulse={kind:'day-recovery',hour:c.hour,minute:c.minute,amount};
     }else if(c.hour<=20){
       const slotAmounts:number[]=[];
       // @11E51 is INSIDE the loop. The drain is halved again
       // per successive slot, with a floor of one.
       for(const s of party){
         amount=Math.max(1,amount>>>1);slotAmounts.push(amount);
         s.hp=Math.max(0,s.hp-amount);
       }
       elapsedStep=party[4].hp;elapsedMinutes=amount;
       pulse={kind:'evening-drain',hour:c.hour,minute:c.minute,amount:slotAmounts[0],slotAmounts};
     }else pulse={kind:'night-idle',hour:c.hour,minute:c.minute,amount:0};
   }
   if(c.minute>=60){
     c.minute=0;c.hour=(c.hour+1)>>>0;
     if(c.hour>=6){c.control|=4;if(c.hour>=21){c.control&=0xfb;if(c.hour>24)c.hour=0;}}
   }
 }
 c.elapsedSubtick=(c.elapsedSubtick+elapsedStep)>>>0;
 if(c.elapsedSubtick>=18){c.elapsedSubtick=0;c.elapsedMinutes=(c.elapsedMinutes+elapsedMinutes)>>>0;if(c.elapsedMinutes>=60){c.elapsedMinutes=0;c.elapsedHours=(c.elapsedHours+1)>>>0;}}
 return {clock:c,party,pulse};
}
/** @29406..29429: numeric part of the original hour-advance loop.
 * 293BD also packs/unpacks entities and invokes @1E80A per entity.
 * Those effects are not modeled. Do not use as a playable rest button.
 * The first iteration is unconditional; the loop stops on bit 4.
 * Minute=60 plus the rate advances the hour without a recovery pulse. */
export function projectHourAdvanceLoop(clock:Readonly<WorldRecoveryClock>,slots:readonly RecoverySlot[],leadLevel:number){
 // Validate the public input without using the result.
 tickWorldRecovery(clock,slots,leadLevel);
 let c={...clock},party=slots.map(s=>({...s}));
 const hours:number[]=[];
 do{
   const r=updateWorldRecovery({...c,minute:60,subtick:20},party,leadLevel,true);
   if(r.pulse)throw new Error('Unexpected forced-hour recovery pulse');
   c=r.clock;party=r.party;hours.push(c.hour);
   if(hours.length>26)throw new Error('Original hour advance loop failed to converge');
 }while(!(c.control&4));
 return {clock:c,party,hours,complete:false as const};
}
/** Read only the exact original clock fields, retaining the full control
 * byte. No save mutation or implicit migration into historical V3. */
export function readWorldRecoveryClock(bytes:Uint8Array){
 const base=0x5a71c,v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length!==0x13a2d||v.getUint32(0x6e141-base,true)!==0x24242424)throw new Error('Invalid original SM span');
 const w=(a:number)=>v.getUint32(a-base,true);
 return {hour:w(0x6ca23),minute:w(0x6ca27),subtick:w(0x6ca2b),elapsedHours:w(0x6ca2f),
   elapsedMinutes:w(0x6ca33),elapsedSubtick:w(0x6ca37),control:v.getUint8(0x6ca22-base)};
}

/** @2060B captures the original control byte and ORs 0x14 at battle
 * entry; @2061D restores ONLY these two captured bits. Other runtime
 * changes in the current byte must survive. This is not a clock seed. */
export function enterBattleClockControl(control:number){
 if(!integer(control,255))throw new Error('Invalid world control byte');
 return {captured:control,control:control|0x14};
}
export function restoreBattleClockControl(current:number,captured:number){
 if(!integer(current,255)||!integer(captured,255))throw new Error('Invalid captured world control byte');
 return (current&0xeb)|(captured&0x14);
}
/** Step the exact numeric update to its next original ten-minute
 * recovery/drain/idle pulse. Calls are not real elapsed seconds.
 * World/entity update scheduling is not simulated by this helper. */
export function advanceToRecoveryPulse(clock:Readonly<WorldRecoveryClock>,slots:readonly RecoverySlot[],leadLevel:number){
 let c={...clock},party=slots.map(s=>({...s}));
 for(let calls=1;calls<=3000;calls++){
   const r=tickWorldRecovery(c,party,leadLevel);c=r.clock;party=r.party;
   if(r.pulse)return {clock:c,party,pulse:r.pulse,calls};
 }
 throw new Error('Original numeric recovery pulse not reached within budget');
}
