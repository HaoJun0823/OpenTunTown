/** @1F244 subtracts from consecutive VGA DAC bytes with saturation
 * at zero. The errand uses all 768 bytes and a step of three. */
export function subtractVgaPalette(palette:Uint8Array,amount:number):Uint8Array{
 if(palette.length!==768||!Number.isSafeInteger(amount)||amount<0||amount>63)
   throw new Error('Invalid original palette subtraction');
 const result=palette.slice();
 for(let i=0;i<result.length;i++){
   if(result[i]>63)throw new Error('Expected six-bit VGA palette');
   result[i]=Math.max(0,result[i]-amount);
 }
 return result;
}
