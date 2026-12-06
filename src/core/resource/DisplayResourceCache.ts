/** Host resource cache. Values are decoded read-only source projections,
 * not owned game state. Bounds apply to cached payload estimates, not
 * total process memory. Oversized values are returned without retention. */
export class DisplayResourceCache<K,V>{
 private readonly entries=new Map<K,{value:V;bytes:number}>();
 private bytes=0;
 private evictions=0;
 constructor(private readonly maxEntries:number,private readonly maxBytes:number){
   if(!Number.isSafeInteger(maxEntries)||maxEntries<1||!Number.isSafeInteger(maxBytes)||maxBytes<1)
     throw new Error('Invalid display resource cache budget');
 }
 get(key:K){
   const row=this.entries.get(key);if(!row)return undefined;
   this.entries.delete(key);this.entries.set(key,row);return row.value;
 }
 getOrCreate(key:K,load:()=>{value:V;bytes:number}):V{
   const old=this.get(key);if(old!==undefined)return old;
   const row=load();
   if(!Number.isSafeInteger(row.bytes)||row.bytes<0)throw new Error('Invalid display cache payload size');
   if(row.bytes>this.maxBytes)return row.value;
   while(this.entries.size>=this.maxEntries||this.bytes+row.bytes>this.maxBytes){
     const first=this.entries.keys().next().value!;
     this.bytes-=this.entries.get(first)!.bytes;this.entries.delete(first);this.evictions++;
   }
   this.entries.set(key,row);this.bytes+=row.bytes;return row.value;
 }
 clear(){this.entries.clear();this.bytes=0;}
 snapshot(){return {entries:this.entries.size,bytes:this.bytes,evictions:this.evictions,maxEntries:this.maxEntries,maxBytes:this.maxBytes};}
}
