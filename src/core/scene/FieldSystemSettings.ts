export type FieldSystemSetting='running'|'vitalNumbers';
export function fieldSystemSettings(control:number){
 if(!Number.isInteger(control)||control<0||control>255)throw Error('Invalid original field control byte');
 return {running:!!(control&2),vitalNumbers:!(control&0x80)};
}
/** @29FF2 and @29FBD, preserve every unrelated control bit. */
export function setFieldSystemControl(control:number,key:FieldSystemSetting,enabled:boolean){
 fieldSystemSettings(control);
 if(typeof enabled!=='boolean')throw Error('Invalid field setting value');
 if(key==='running')return enabled?control|2:control&~2;
 if(key==='vitalNumbers')return enabled?control&~0x80:control|0x80;
 throw Error('Unknown original field setting');
}
/** Host held-input cadence adapter for @11831: standard walking
 * samples on alternate updates, running GF on every update.
 * Explicit one-step API and first key/touch intent are unchanged.
 * Frame parity is a host approximation, not the native bit0 clock. */
export function heldFieldMovement(control:number,animation:number,frame:number){
 return (fieldSystemSettings(control).running&&animation!==23)||frame%2===0;
}
/** Native @34D8A / @34DDE bar length is integer floor(value*30/max).
 * Read-only display projection, never modifies combat numeric state. */
export function vitalBarPixels(value:number,max:number){
 if(!Number.isSafeInteger(value)||!Number.isSafeInteger(max)||value<0||max<0)throw Error('Invalid original vital value');
 return max?Math.min(30,Math.floor(value*30/max)):0;
}
