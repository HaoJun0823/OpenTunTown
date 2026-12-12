import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {ChnaWorldSession} from '../.lsk-check/src/core/scene/ChnaWorldSession.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);


const s=res.restoreCheckpoint(fs.readFileSync(process.argv[3],'utf8'));
const exe=files.get('TUNTOWN.EXE');
const code=(a,n)=>Buffer.from(exe.subarray(0x19e00+a-0x10000,0x19e00+a-0x10000+n));
const expected=[
 [0x23c68,'b905000000bb0000000052e88d0000005a83c304e2f4'],
 [0x23d05,'bd00000000'],
 [0x23c8e,'83fd000f849afdffff']
];
for(const [address,hex] of expected)assert.equal(code(address,hex.length/2).toString('hex'),hex);
s.openFieldItems('manufacture');
const menu=s.fieldItemMenu;
const defs=[244,262].map(id=>{
 const d=res.battleResources.items.definition(id),a=res.battleResources.catalog.action(d.fields[4]);
 assert.equal(a.flags>>>0,0xf2000000);
 assert.equal(d.fields[3],128);
 assert.equal(a.animation,11);
 return {id,name:d.name,description:d.description,actionId:a.id,flags:a.flags>>>0,power:a.basePower};
});
const recipes=res.developmentCatalog.products().filter(x=>[244,262].includes(x.id));
assert.equal(recipes.length,2);
const unlocked=menu.products.filter(x=>[244,262].includes(x.product.id));
const report={scope:'Static native area recovery loop byte checks and actual original item/action/recipe audit. No group transaction or DOS execution.',defs,recipes,unlocked,checkedBytes:expected.map(([address,hex])=>({address:'0x'+address.toString(16),bytes:hex.length/2})),areaRecoveryEnabled:false};
fs.writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
