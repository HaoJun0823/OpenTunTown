/** Scale2x: exact four-neighbor edge rule, not xBR/xBRZ.
 * This operates only on a presentation copy of opaque RGBA pixels. */
export function scale2xRgba(input:Uint8ClampedArray,width:number,height:number,output?:Uint8ClampedArray){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||input.length!==width*height*4)
   throw new Error('Invalid Scale2x source dimensions');
 const result=output??new Uint8ClampedArray(width*height*16);
 if(result.length!==width*height*16)throw new Error('Invalid Scale2x destination');
 // Typed word equality is endian-independent for identical RGBA.
 const src=new Uint32Array(input.buffer,input.byteOffset,input.length/4);
 const dst=new Uint32Array(result.buffer,result.byteOffset,result.length/4),stride=width*2;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=y*width+x,e=src[i],b=src[y?i-width:i],d=src[x?i-1:i],
     f=src[x+1<width?i+1:i],h=src[y+1<height?i+width:i];
   const j=y*2*stride+x*2;
   if(b!==h&&d!==f){
     dst[j]=d===b?d:e;dst[j+1]=b===f?f:e;
     dst[j+stride]=d===h?d:e;dst[j+stride+1]=h===f?f:e;
   }else dst[j]=dst[j+1]=dst[j+stride]=dst[j+stride+1]=e;
 }
 return result;
}
