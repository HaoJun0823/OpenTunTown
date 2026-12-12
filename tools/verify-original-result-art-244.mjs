import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {OriginalGameResources} from '../.lsk-check/src/core/scene/OriginalGame.js';
import {selectOriginalInstall} from '../.lsk-check/src/core/resource/OriginalInstall.js';
import {renderOriginalBattleFrame} from '../.lsk-check/src/core/scene/OriginalGameFrame.js';
const dir=process.argv[2];if(!dir)throw Error('Original TunTown directory required');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const selected=selectOriginalInstall(walk(dir).map(p=>({path:path.relative(dir,p),value:p})),{allMovies:true,excludeSaves:true});
const files=new Map(selected.files.map(f=>[f.name,new Uint8Array(fs.readFileSync(f.value))]));
const res=new OriginalGameResources(files);


import {readOriginalResultTexts,originalRewardPage,originalGrowthPage,originalResultPages} from '../.lsk-check/src/core/graphics/OriginalResultUi.js';
import {paintIndexedScreenText} from '../.lsk-check/src/core/graphics/ScreenText.js';
import {blitIndexedFrame} from '../.lsk-check/src/core/graphics/SpriteArchive.js';
const texts=readOriginalResultTexts(files.get('TUNTOWN.EXE')),growth=res.battleResources.catalog.growth(),items=res.battleResources.items;
assert(texts.reward.text.includes('戰鬥勝利'));assert(texts.reward.text.includes('經驗值各得'));assert(texts.growth.text.includes('升級'));
const reward={money:70,experiencePerSurvivor:14,totalExperience:44,creativePoints:0,survivors:3};
const rows=growth.rows(1),p=originalGrowthPage(texts,1,4,rows[24],rows[25],[]);
assert.deepEqual(p.stats, ['hp','mp','attack','defense','rate'].map(k=>({before:rows[24][k],after:rows[25][k]})));
const r=originalRewardPage(texts,reward);
assert.deepEqual(r.panel,{x:88,y:52,width:144,height:80});
assert.deepEqual(p.panel,{x:88,y:28,width:144,height:144});
assert.deepEqual(r.sprites,[{frameIndex:59,x:200,y:76},{frameIndex:52,x:208,y:76},{frameIndex:53,x:200,y:92},{frameIndex:56,x:208,y:92},{frameIndex:52,x:208,y:108}]);
const seed=res.restoreCheckpoint(fs.readFileSync(process.argv[3],'utf8')),w=seed.committedWorld,map=res.loadMap(w.world.entry(w.entryId)),pal=Uint8Array.from(w.chnaPalette.current);
const menu=res.menuSprites,font=res.chainFont;
const pages=[r,p],results=[];
let learning;
for(const id of growth.ids){
 const rows=growth.rows(id);
 for(let i=1;i<rows.length;i++){
  const after=rows[i];if(after.learnItem===6||!texts.names.some(n=>n.id===id))continue;
  const item=items.definition(after.learnItem);
  if(item.kind!=='definition'||!item.rawName.length)continue;
  try{const q=originalGrowthPage(texts,id,4,rows[i-1],after,item.rawName);if(q.textLayers.every(l=>l.glyphs.every(g=>font.glyph(g.code,false)))){learning=q;break;}}catch{}
 }
 if(learning)break;
}
assert(learning);pages.push(learning);
for(const page of pages){
 const pixels=Uint8Array.from({length:64000},(_,i)=>i%256);
 for(const layer of page.textLayers)for(const g of layer.glyphs)assert(font.glyph(g.code,false),'Missing original glyph '+g.code.toString(16));
 const panel=paintIndexedScreenText(pixels,pal,font,page.textLayers,menu,map.lookup);
 assert.deepEqual(panel.partial,[]);assert.equal(panel.borderTiles,panel.expectedBorderTiles);
 for(const g of page.sprites){const f=menu.frame(g.frameIndex);assert(g.x+f.width<=320&&g.y+f.height<=200);blitIndexedFrame(pixels,320,200,f,g.x,g.y,map.lookup.subarray(0,256));}
 results.push({kind:page.kind,slot:page.slot,id:page.id,from:page.from,to:page.to,learned:page.learned,rect:page.panel,stats:page.stats,border:panel,textGlyphs:page.textLayers.reduce((n,l)=>n+l.glyphs.length,0),sprites:page.sprites.length,indexedSha256:createHash('sha256').update(pixels).digest('hex')});
}
assert.deepEqual(originalResultPages(texts,{outcome:1},growth,items),[]);
const result={scope:'Actual local LE text, original menu frames and ORC growth table rendered on a synthetic indexed background. Reward/growth values are explicit presentation fixtures, not real new battle outcomes. Browser natural battle is separate.',rewardText:texts.reward.text,growthText:texts.growth.text,results};
fs.writeFileSync(process.argv[4],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
