/** Read an immutable numeric span from the original LE data object.
 * No saved pointers, relocation-dependent fields or executable code are used. */
export function readOriginalLeData(exe:Uint8Array,address:number,length:number){
 const v=new DataView(exe.buffer,exe.byteOffset,exe.byteLength);
 const u=(p:number)=>v.getUint32(p,true);
 if(exe.length<64||v.getUint16(0,true)!==0x5a4d)throw new Error('Missing MZ');
 const le=u(0x3c);
 if(le+0x84>exe.length||v.getUint16(le,true)!==0x454c||u(le+0x28)!==4096||u(le+0x44)!==2||u(le+0x14)!==83)throw new Error('Unsupported original LE layout');
 const obj=le+u(le+0x40),map=le+u(le+0x48),data=u(le+0x80);
 if(obj+48>exe.length||map+83*4>exe.length||u(obj+4)!==0x10000||u(obj+28)!==0x50000||u(obj+36)!==52||u(obj+40)!==32)
   throw new Error('Original data object mismatch');
 let rel=address-0x50000;
 if(!Number.isSafeInteger(rel)||!Number.isSafeInteger(length)||rel<0||length<1||rel+length>u(obj+24)||rel+length>32*4096)
   throw new Error('Invalid LE data span');
 const out=new Uint8Array(length);
 for(let p=0;p<length;){
   const page=Math.floor(rel/4096),off=rel%4096,m=map+(51+page)*4;
   const n=exe[m]*65536+exe[m+1]*256+exe[m+2],take=Math.min(length-p,4096-off),src=data+(n-1)*4096+off;
   if(!n||n>83||exe[m+3]!==0||src+take>exe.length)throw new Error('Unsupported LE data page');
   out.set(exe.subarray(src,src+take),p);p+=take;rel+=take;
 }
 return out;
}
