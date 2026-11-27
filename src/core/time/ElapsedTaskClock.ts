/** 6CA2F/33/37: elapsed task clock, not the absolute world clock.
 * @2026B zeroes all three; @2028A compares hours first, then minutes.
 * The clock must be supplied by an explicit scheduler; V3/V4 before
 * this batch do not contain an absolute DOS time seed. */
export interface ElapsedTaskClock {hours:number;minutes:number;subtick:number}
const uint=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function cloneElapsedTaskClock(c:ElapsedTaskClock):ElapsedTaskClock{
 if(!c||!uint(c.hours,0xffffffff)||!uint(c.minutes,59)||!uint(c.subtick,17))throw new Error('Invalid elapsed task clock');
 return {...c};
}
export function resetElapsedTaskClock():ElapsedTaskClock{return {hours:0,minutes:0,subtick:0};}
export function elapsedTaskAtLeast(c:ElapsedTaskClock,hours:number,minutes:number){
 cloneElapsedTaskClock(c);if(!uint(hours,65535)||!uint(minutes,65535))throw new Error('Invalid elapsed task threshold');
 return c.hours>hours||c.hours===hours&&c.minutes>=minutes;
}
