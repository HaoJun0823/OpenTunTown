/**
 * CEF9 is a dword live column, not the MAPA record's field08 byte.
 * @1F75D MOVZX from CHNA word; @1F81C writes the entire dword.
 * @15212/15218 serializes AL only. Do not apply this conversion
 * when reading the live type for a scan, GF or occupancy predicate.
 */
export function validateOriginalLiveType(type:number){
 if(!Number.isInteger(type)||type<0||type>0xffffffff)throw new Error('Invalid original live type dword');
 return type;
}
export function originalChnaTypeWord(word:number){
 if(!Number.isInteger(word)||word<0||word>0xffff)throw new Error('Invalid original CHNA type word');
 return word;
}
export function originalPackedTypeByte(type:number){
 return validateOriginalLiveType(type)&255;
}
/** @1CD4C: type-specific occupancy skips compare whole dwords.
 * Party slots are separately excluded by the native physical scan. */
export function originalOccupancyType(type:number){
 validateOriginalLiveType(type);
 return [3,8,9,13,14].includes(type)?'none':type===23?'hard':
   [16,19,22].includes(type)?'restricted':'ordinary';
}
