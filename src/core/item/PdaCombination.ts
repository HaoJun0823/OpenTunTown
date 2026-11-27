import {findDomo} from '../scene/SceneCatalog.js';
import type {ItemCatalog,ItemDefinition} from './ItemCatalog.js';
import {exchangeInventory,validateInventory,type ItemStack} from './InventoryExchange.js';

export interface CombinationRow {offset:number;first:number;second:number;result:number}
export interface CombinationRecipe extends CombinationRow {
 firstName:string;secondName:string;resultName:string;requiredLevel:number;selectable:boolean;
}
/** MAPZ DOMO-base +10h: original ordered 3-word entries, FFFF end.
 * @25853..258AE scans in disk order, tests both input orders and
 * takes the first match. Conflicting later rows must not overwrite it. */
export class PdaCombinationCatalog {
 private readonly rows:CombinationRow[]=[];
 private readonly firstMatches=new Map<string,CombinationRow>();
 readonly tableOffset:number;
 readonly terminatorOffset:number;
 constructor(executable:Uint8Array,private readonly items:ItemCatalog){
   const bytes=findDomo(executable,4),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   if(bytes.length<20)throw new Error('Truncated MAPZ header');
   const start=v.getUint32(16,true),end=v.getUint32(8,true);
   if(start<20||start>=end||end>bytes.length||end-start>6*65535+2)throw new Error('Invalid original combination table bounds');
   this.tableOffset=start;
   let p=start;
   while(p+2<=end&&v.getUint16(p,true)!==65535){
     if(p+6>end)throw new Error('Truncated original combination row');
     const row={offset:p,first:v.getUint16(p,true),second:v.getUint16(p+2,true),result:v.getUint16(p+4,true)};
     for(const id of [row.first,row.second,row.result])if(id===0||id>=items.count)throw new Error('Original combination item ID outside catalog');
     this.rows.push(row);const key=this.key(row.first,row.second);
     if(!this.firstMatches.has(key))this.firstMatches.set(key,row);
     p+=6;
   }
   if(p+2!==end||v.getUint16(p,true)!==65535||!this.rows.length)throw new Error('Original combination terminator mismatch');
   this.terminatorOffset=p;
 }
 private key(a:number,b:number){return a<=b?`${a}/${b}`:`${b}/${a}`;}
 get rawRows(){return this.rows.map(r=>({...r}));}
 get uniqueCount(){return this.firstMatches.size;}
 get conflictingRows(){return this.rows.filter(r=>this.firstMatches.get(this.key(r.first,r.second))!.result!==r.result).length;}
 private selectable(d:ItemDefinition){return d.kind==='definition'&&!!(d.fields[3]&0x100)&&d.id!==6;}
 isMaterial(id:number){return this.selectable(this.items.definition(id));}
 private describe(r:CombinationRow):CombinationRecipe{
   const a=this.items.definition(r.first),b=this.items.definition(r.second),out=this.items.definition(r.result);
   return {...r,firstName:a.name,secondName:b.name,resultName:out.name,requiredLevel:out.fields[12],
     selectable:this.selectable(a)&&this.selectable(b)&&r.result!==6};
 }
 recipes(){return [...this.firstMatches.values()].map(r=>this.describe(r));}
 match(first:number,second:number){
   this.items.definition(first);this.items.definition(second);
   const row=this.firstMatches.get(this.key(first,second));return row?this.describe(row):undefined;
 }
 /** @2531A low word of 64F29 is the lead's level, not 6CA1A
  * creative points. @25463..2549D consumes both inputs and adds the
  * output through 2006A. The original does not spend creative points
  * in this branch. This is a pure native inventory projection. */
 combine(inventory:readonly ItemStack[],first:number,second:number,leadLevel:number){
   validateInventory(inventory);
   if(!Number.isSafeInteger(leadLevel)||leadLevel<1||leadLevel>65535)throw new Error('Invalid original lead level');
   const recipe=this.match(first,second);
   if(!recipe||!recipe.selectable)throw new Error('No selectable original combination');
   if(leadLevel<recipe.requiredLevel)throw new Error('Lead level below original recipe requirement');
   const count=(id:number)=>inventory.find(s=>s.id===id)?.count??0;
   if(count(first)<(first===second?2:1)||count(second)<1)throw new Error('Missing original material quantity');
   const a=exchangeInventory(inventory,first,0),b=a&&exchangeInventory(a,second,0);
   if(!b)throw new Error('Original material consumption failed');
   const atCap=(b.find(s=>s.id===recipe.result)?.count??0)===99;
   const next=exchangeInventory(b,0,recipe.result);
   if(!next)throw new Error('Original output insertion failed');
   return {recipe,inventory:next,leadLevel,atCap,creativePointsSpent:0 as const};
 }
}
