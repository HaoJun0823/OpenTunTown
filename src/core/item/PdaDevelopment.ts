import {readOriginalLeData} from '../resource/OriginalLeData.js';
import type {ItemCatalog} from './ItemCatalog.js';
import {exchangeInventory,validateInventory,type ItemStack} from './InventoryExchange.js';

export interface DevelopmentState {version:1;groups:{stage:number;progress:number}[];produced:number[];repeats?:{row:number;count:number}[]}
export interface DevelopmentProduct {row:number;group:number;stage:number;id:number;name:string;priceRaw:number;price:number;materials:ItemStack[]}
// Modern cumulative audit metadata, independent of the native per-stack 99 cap.
const MAX_REPEAT_HISTORY=0xffffffff;
const int=(v:number,min:number,max:number)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function newDevelopment():DevelopmentState{return {version:1,groups:Array.from({length:12},()=>({stage:0,progress:0})),produced:[]};}
/** Initialized original 6E111 (12 stage/progress dwords) and
 * 6E0F5 (216 MSB-first production bits, @2788D). An older engine
 * checkpoint with no development extension uses this pristine bank,
 * never an invented already-researched product. */
export function readInitialDevelopment(exe:Uint8Array):DevelopmentState{
 const a=readOriginalLeData(exe,0x6e111,48),b=readOriginalLeData(exe,0x6e0f5,28);
 const av=new DataView(a.buffer),bv=new DataView(b.buffer);
 return {version:1,groups:Array.from({length:12},(_,i)=>{const v=av.getUint32(i*4,true);return {stage:v>>>16,progress:v&65535};}),
   produced:Array.from({length:216},(_,i)=>i).filter(i=>!!(bv.getUint32((i>>>5)*4,true)&(0x80000000>>>(i&31))))};
}
/** Original 53146 threshold table and 5340E product rows. 27162 reads
 * thresholds; 26E47 enumerates up to the confirmed stage; 277B5 reads
 * the first matching product and its material stream. */
export class PdaDevelopmentCatalog{
 private readonly costs:number[][];
 private readonly rows:DevelopmentProduct[]=[];
 constructor(exe:Uint8Array,items:ItemCatalog){
   const a=readOriginalLeData(exe,0x53146,12*24),b=readOriginalLeData(exe,0x5340e,12*0x120);
   const av=new DataView(a.buffer),bv=new DataView(b.buffer);
   this.costs=Array.from({length:12},(_,g)=>Array.from({length:6},(_,s)=>av.getUint32((g*6+s)*4,true)));
   if(this.costs.flat().some(n=>!int(n,1,65535)))throw new Error('Invalid development threshold');
   for(let row=0;row<216;row++){
     const w=Array.from({length:8},(_,i)=>bv.getUint16(row*16+i*2,true)),id=w[0];
     if(!id)continue;
     const item=items.definition(id);
     if(!item.name||id===6)throw new Error('Invalid original development product');
     const materials:ItemStack[]=[];
     for(let p=2;p<8&&w[p];){
       const mat=w[p++];items.definition(mat);
       const count=p<8&&w[p]>=1&&w[p]<=20?w[p++]:1;
       if(mat===6)throw new Error('Unsupported empty material');
       materials.push({id:mat,count});
     }
     this.rows.push({row,group:Math.floor(row/18),stage:Math.floor(row%18/3)+1,id,name:item.name,priceRaw:w[1],price:w[1]&0x7fff,materials});
   }
 }
 thresholds(){return this.costs.map(a=>a.slice());}
 products(){return structuredClone(this.rows);}
 product(row:number){const r=this.rows.find(x=>x.row===row);if(!r)throw new Error('Unknown development product');return structuredClone(r);}
 validate(state:DevelopmentState){
   if(!state||state.version!==1||!Array.isArray(state.groups)||state.groups.length!==12||!Array.isArray(state.produced)||
      state.produced.some((r,i)=>!int(r,0,215)||(i>0&&r<=state.produced[i-1])))throw new Error('Invalid development state');
   state.groups.forEach((g,i)=>{if(!g||!int(g.stage,0,6)||!int(g.progress,0,g.stage===6?0:this.costs[i][g.stage]-1))throw new Error('Invalid development progress');});
   if(state.repeats!==undefined&&(!Array.isArray(state.repeats)||!state.repeats.length||
     state.repeats.some((r,i)=>!r||!state.produced.includes(r.row)||!int(r.count,1,MAX_REPEAT_HISTORY)||
       i>0&&r.row<=state.repeats![i-1].row)))throw new Error('Invalid repeat production history');
   for(const row of state.produced){const p=this.product(row);if(p.stage>state.groups[p.group].stage)throw new Error('Product not researched');}
 }
 spent(state:DevelopmentState){this.validate(state);return state.groups.reduce((sum,g,i)=>sum+this.costs[i].slice(0,g.stage).reduce((a,b)=>a+b,0)+g.progress,0);}
 unlocked(state:DevelopmentState){this.validate(state);return this.products().filter(p=>p.stage<=state.groups[p.group].stage);}
 /** 26704..26755 reserves available CP; 26862..268A0 confirms
  * progress, increments the stage at its exact threshold, clears progress.
  * The Web UI confirms one bounded allocation at a time. */
 allocate(state:DevelopmentState,creativePoints:number,group:number,amount:number){
   this.validate(state);
   if(!int(creativePoints,0,65535)||!int(group,0,11)||!int(amount,1,creativePoints))throw new Error('Insufficient creative points or invalid allocation');
   const next=structuredClone(state),g=next.groups[group];
   if(g.stage===6||amount>this.costs[group][g.stage]-g.progress)throw new Error('Allocation crosses original stage boundary');
   g.progress+=amount;if(g.progress===this.costs[group][g.stage]){g.stage++;g.progress=0;}
   return {development:next,creativePoints:creativePoints-amount};
 }
 /** @277FB..27882: history bit skips all initial material
  * requirements; if the raw fee has bit15, the repeat fee is zero.
  * Quantity is a Web batch of individually equivalent confirmations. */
 quote(state:DevelopmentState,row:number){
   this.validate(state);
   const product=this.product(row);
   if(product.stage>state.groups[product.group].stage||this.rows.find(r=>r.id===product.id)!.row!==row)
     throw new Error('Product locked or ambiguous');
   const repeated=state.produced.includes(row);
   return {product,repeated,price:repeated&&(product.priceRaw&0x8000)?0:product.price,
     materials:repeated?[]:structuredClone(product.materials)};
 }
 manufacture(state:DevelopmentState,inventory:readonly ItemStack[],money:number,row:number,quantity=1){
   this.validate(state);validateInventory(inventory);
   if(!int(quantity,1,99))throw new Error('Invalid production quantity');
   let development=structuredClone(state),bag=inventory.map(x=>({...x})),balance=money,totalPrice=0;
   if(!int(balance,0,99999))throw new Error('Invalid production balance');
   for(let i=0;i<quantity;i++){
     const q=this.quote(development,row);
     if(!q.repeated){
       const a=this.manufactureFirst(development,bag,balance,row);
       development=a.development;bag=a.inventory;balance=a.money;
     }else{
       if(balance<q.price||(bag.find(x=>x.id===q.product.id)?.count??0)>=99)throw new Error('Repeat production balance or inventory cap');
       const next=exchangeInventory(bag,0,q.product.id);if(!next)throw new Error('Repeat insertion failed');
       const repeats=development.repeats??(development.repeats=[]),prior=repeats.find(r=>r.row===row);
       if(prior){if(prior.count>=MAX_REPEAT_HISTORY)throw new Error('Repeat production audit counter overflow');prior.count++;}
       else {repeats.push({row,count:1});repeats.sort((a,b)=>a.row-b.row);}
       bag=next;balance-=q.price;
     }
     totalPrice+=q.price;
   }
   this.validate(development);return {development,inventory:bag,money:balance,product:this.product(row),quantity,totalPrice};
 }
 /** First manufacture only. 27491 checks balance, 27507 consumes
  * materials, 27536 debits money, 27541 inserts item, 2758B sets history.
  * Full quantity preflight makes the native operation atomic. */
 manufactureFirst(state:DevelopmentState,inventory:readonly ItemStack[],money:number,row:number){
   this.validate(state);validateInventory(inventory);
   const p=this.product(row);
   if(p.stage>state.groups[p.group].stage||state.produced.includes(row)||this.rows.find(r=>r.id===p.id)!.row!==row)
     throw new Error('Product locked, repeated or ambiguous');
   if(!int(money,p.price,99999))throw new Error('Insufficient funds');
   let bag=inventory.map(x=>({...x}));
   for(const m of p.materials){
     if((bag.find(x=>x.id===m.id)?.count??0)<m.count)throw new Error('Insufficient original materials');
     for(let i=0;i<m.count;i++){const n=exchangeInventory(bag,m.id,0);if(!n)throw new Error('Material removal failed');bag=n;}
   }
   if((bag.find(x=>x.id===p.id)?.count??0)>=99)throw new Error('Inventory cap');
   const next=exchangeInventory(bag,0,p.id);if(!next)throw new Error('Product insertion failed');
   const development=structuredClone(state);development.produced.push(row);development.produced.sort((a,b)=>a-b);
   return {development,inventory:next,money:money-p.price,product:p};
 }
}
