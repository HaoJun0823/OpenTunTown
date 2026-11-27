/** @20E80..20F28 compares screen anchor X + signed sprite X offset,
 * clamping unsigned values >=8FFFFFFFh to zero. Equal faces right.
 * This helper does not itself advance party or GF animation. */
export function originalHorizontalFacingX(tileX:number,offsetX:number,viewportX:number):number{
  if(![tileX,offsetX,viewportX].every(Number.isSafeInteger))throw new Error('Invalid original facing coordinates');
  const x=(tileX*8+offsetX-viewportX)>>>0;
  return x>=0x8fffffff?0:x;
}
export function originalHorizontalFacing(from:number,to:number):4|6{
  return from>to?4:6;
}
