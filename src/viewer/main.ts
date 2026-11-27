import { LskArchive } from '../core/resource/LskArchive.js';
import { SpriteArchive, PixelKind, type IndexedFrame } from '../core/graphics/SpriteArchive.js';
import { parseTileSet, parseTileGrids, renderTileGrid, expandVgaPalette, type TileSet } from '../core/graphics/MapGraphics.js';

const get = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const canvas=get<HTMLCanvasElement>('preview');
const ctx=canvas.getContext('2d')!;
const mapInput=get<HTMLInputElement>('map-file'), spriteInput=get<HTMLInputElement>('sprite-file');
const blockInput=get<HTMLInputElement>('block'),frameInput=get<HTMLInputElement>('frame');
const groupInput=get<HTMLInputElement>('group'), layerInput=get<HTMLSelectElement>('layer');
const mode=get<HTMLSelectElement>('mode'),zoom=get<HTMLSelectElement>('zoom');
const status=get('status'), details=get('details'), play=get<HTMLButtonElement>('play');
const paletteView=get<HTMLCanvasElement>('palette');
let sprites:LskArchive|undefined, maps:LskArchive|undefined, tiles:TileSet|undefined;
let sprite:SpriteArchive|undefined, palette:Uint8Array|undefined, activeBlock=-1;
let timer:number|undefined, lastFrame:IndexedFrame|undefined;
let spriteLoad=0,mapLoad=0;

function stop() { if(timer!==undefined)window.clearInterval(timer);timer=undefined;play.textContent='播放帧'; }
function say(text:string,error=false) { status.textContent=text;status.classList.toggle('error',error); }
function number(input:HTMLInputElement,max:number):number {
  const value=Number(input.value);
  if(!Number.isInteger(value)||value<0||value>max) throw new Error(`索引必须在 0–${max} 之间`);
  return value;
}
function clear() {canvas.width=320;canvas.height=200;ctx.clearRect(0,0,320,200);details.textContent='';lastFrame=undefined;sizeCanvas();}
function sizeCanvas(){canvas.style.width=`${canvas.width*Number(zoom.value)}px`;canvas.style.height=`${canvas.height*Number(zoom.value)}px`;}
function currentPalette():Uint8Array {
  if(palette)return palette;
  return Uint8Array.from({length:768},(_,i)=>Math.floor(i/3));
}
function showPalette() {
  const p=currentPalette(),pc=paletteView.getContext('2d')!;
  for(let i=0;i<256;i++){pc.fillStyle=`rgb(${p[i*3]},${p[i*3+1]},${p[i*3+2]})`;pc.fillRect(i%16*12,Math.floor(i/16)*12,12,12);}
  get('palette-note').textContent=palette?'SMMAP 图块调色板 · 场景索引 '+groupInput.value:'灰度占位 · 请加载 SMMAP.LSK';
}
function draw(frame:{width:number;height:number;indices:Uint8Array;kinds:Uint8Array},spritePreview=false) {
  canvas.width=frame.width;canvas.height=frame.height;
  const rgba=ctx.createImageData(frame.width,frame.height),p=currentPalette();
  for(let i=0;i<frame.indices.length;i++) {
    const k=frame.kinds[i],d=i*4,j=frame.indices[i]*3;
    if(k===PixelKind.Color) {rgba.data[d]=p[j];rgba.data[d+1]=p[j+1];rgba.data[d+2]=p[j+2];rgba.data[d+3]=255;}
    else if(k===PixelKind.BackgroundLookup && spritePreview) {
      // 独立精灵没有背景；仅可视化查表掩码，不伪造实际场景颜色。
      rgba.data[d]=20;rgba.data[d+1]=20;rgba.data[d+2]=20;rgba.data[d+3]=110;
    }
  }
  ctx.putImageData(rgba,0,0);sizeCanvas();
}
function loadPalette() {
  if(!maps)return;
  const group=number(groupInput,Math.floor((maps.count-1)/4));
  tiles=parseTileSet(maps.decode(group*4));
  palette=expandVgaPalette(tiles.palette6);showPalette();
  try {
    const grids=parseTileGrids(maps.decode(group*4+1));layerInput.replaceChildren();
    grids.forEach((g,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=`网格 ${i} · ${g.width}×${g.height} tiles`;layerInput.append(o);});
  } catch {layerInput.replaceChildren();} // palette can still be valid even if grid is unsupported
}
function drawSprite() {
  if(!sprites){clear();say('请选择 WSK.LSK 或 ITEM.LSK。');return;}
  const block=number(blockInput,sprites.count-1);
  if(activeBlock!==block || !sprite) {
    sprite=new SpriteArchive(sprites.decode(block));activeBlock=block;
    frameInput.value='0';frameInput.max=String(Math.max(0,sprite.count-1));
  }
  if(!sprite.count){clear();say(`资源块 ${block} 为空。`);return;}
  const index=number(frameInput,sprite.count-1);
  const rawKey=get<HTMLInputElement>('raw-key').checked?0xfe:null;
  const f=sprite.frame(index,{rawColorKey:rawKey});lastFrame=f;draw(f,true);
  details.textContent=`Block ${block} / ${sprites.count-1}  ·  Frame ${index} / ${sprite.count-1}  ·  ${f.width}×${f.height} px  ·  ${f.format}${f.trailingBytes?'  ·  尾部未解释字节 '+f.trailingBytes:''}`;
  say('帧已解码。独立预览中的半透明灰色表示背景查表操作；颜色取决于所选场景调色板。');
}
function drawMap() {
  if(!maps||!tiles){clear();say('请选择 SMMAP.LSK。');return;}
  const group=number(groupInput,Math.floor((maps.count-1)/4));
  const grids=parseTileGrids(maps.decode(group*4+1));
  const grid=grids[Number(layerInput.value||0)];
  if(!grid)throw new Error('无可预览网格');
  const pass=get<HTMLSelectElement>('pass').value as 'all'|'first'|'second';
  const f=renderTileGrid(tiles,grid,pass);lastFrame=undefined;draw(f);
  details.textContent=`SMMAP block ${group*4+1}  ·  ${grid.width}×${grid.height} tiles  ·  ${f.width}×${f.height} px  ·  ${tiles.count} 个图块`;
  say('静态图块网格预览；尚未叠加角色、动态物体、滚动背景或光影。');
}
function render() {
  get('sprite-controls').hidden=mode.value!=='sprite';get('map-controls').hidden=mode.value!=='map';
  try{if(mode.value==='sprite')drawSprite();else drawMap();}catch(e){clear();stop();say(String(e),true);}
}
spriteInput.addEventListener('change',async()=>{
  stop();const file=spriteInput.files?.[0];if(!file)return;
  const ticket=++spriteLoad;say('读取精灵资源…');
  try{const a=new LskArchive(new Uint8Array(await file.arrayBuffer()));if(ticket!==spriteLoad)return;
    sprites=a;activeBlock=-1;blockInput.max=String(a.count-1);blockInput.value='0';mode.value='sprite';render();
  }catch(e){if(ticket===spriteLoad)say(String(e),true);}
});
mapInput.addEventListener('change',async()=>{
  stop();const file=mapInput.files?.[0];if(!file)return;const ticket=++mapLoad;say('读取地图资源…');
  try{const a=new LskArchive(new Uint8Array(await file.arrayBuffer()));if(ticket!==mapLoad)return;
    maps=a;groupInput.max=String(Math.floor((a.count-1)/4));groupInput.value='0';loadPalette();render();
  }catch(e){if(ticket===mapLoad)say(String(e),true);}
});
groupInput.addEventListener('change',()=>{
  stop();try{loadPalette();render();}catch(e){tiles=undefined;palette=undefined;showPalette();clear();say(String(e),true);}
});
for(const el of [mode,blockInput,frameInput,layerInput,get('raw-key'),get('pass')]) el.addEventListener('change',()=>{stop();render();});
zoom.addEventListener('change',sizeCanvas);
function step(delta:number) {
  stop();if(!sprite?.count)return;
  frameInput.value=String((Number(frameInput.value)+delta+sprite.count)%sprite.count);render();
}
get('prev').addEventListener('click',()=>step(-1));get('next').addEventListener('click',()=>step(1));
play.addEventListener('click',()=>{
  if(timer!==undefined){stop();return;}if(!sprite||sprite.count<2)return;
  const ms=Math.round(1000/Number(get<HTMLSelectElement>('fps').value));
  play.textContent='暂停';timer=window.setInterval(()=>{if(!sprite?.count){stop();return;}
    frameInput.value=String((Number(frameInput.value)+1)%sprite.count);render();},ms);
});
get('fps').addEventListener('change',stop);
get('export').addEventListener('click',()=>{
  const link=document.createElement('a');link.download=`tuntown-${mode.value}-${mode.value==='sprite'?`${blockInput.value}-${frameInput.value}`:`${groupInput.value}-${layerInput.value}`}.png`;
  canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);link.href=url;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');
});
showPalette();clear();render();
