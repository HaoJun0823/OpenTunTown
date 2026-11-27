/**
 * SMMAP 的图块/调色板与网格。依据 @0x156E0、0x137AA、0x13AE1。
 * 本模块只表达已确认的图形数据；不实现视口、碰撞、图层滚动或事件。
 */
export interface TileSet {
  count: number;
  pixels: Uint8Array;
  palette6: Uint8Array;
  metadata: Uint8Array;
}
export interface TileGrid {
  width: number;
  height: number;
  cells: Uint32Array;
  /** Offset of the first cell within the decoded grid block. */
  dataOffset: number;
  heightFlags?: number;
}
export const TILE_FLIP_X = 0x04000000;
export const TILE_PASS = 0x40000000;

export function parseTileSet(bytes: Uint8Array): TileSet {
  if(bytes.length<4+864) throw new Error('Truncated tile set');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const count=v.getUint32(0,true);
  const end=4+count*64;
  if(count<1 || end+864!==bytes.length) throw new Error('Unexpected tile-set size');
  const palette6=bytes.slice(end,end+768);
  if(palette6.some(x=>x>63)) throw new Error('Palette is not VGA 6-bit RGB');
  return {count,pixels:bytes.subarray(4,end),palette6,metadata:bytes.slice(end+768)};
}
/** 将 VGA DAC 的 0..63 扩展到浏览器的 0..255。 */
export function expandVgaPalette(palette6: Uint8Array): Uint8Array {
  if(palette6.length!==768 || palette6.some(x=>x>63)) throw new Error('Expected 256 VGA RGB colors');
  return Uint8Array.from(palette6,x=>Math.round(x*255/63));
}
export function parseTileGrids(bytes: Uint8Array): TileGrid[] {
  if(bytes.length<14+8) throw new Error('Truncated tile grid');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const terminal=bytes.length-14;
  if(v.getUint32(terminal,true)!==0xffffffff) throw new Error('Missing map grid sentinel');
  const offsets:number[]=[];
  let tableEnd=0;
  for(let p=0;p+4<=terminal;p+=4){
    const offset=v.getUint32(p,true);
    if(offset===terminal){tableEnd=p+4;break;}
    if(offset>=terminal)throw new Error('Invalid grid offset');
    offsets.push(offset);
  }
  if(!tableEnd||!offsets.length||offsets.some(x=>x<tableEnd))throw new Error('Unsupported map grid table');
  const sorted=[...new Set(offsets)].sort((a,b)=>a-b);
  const ends=new Map(sorted.map((x,i)=>[x,sorted[i+1]??terminal]));
  const grids:TileGrid[]=[];
  for(const [index,start] of offsets.entries()) {
    const end=ends.get(start)!;
    if(end-start<8)throw new Error('Invalid grid bounds');
    const rawHeight=v.getUint32(start,true),width=v.getUint32(start+4,true);
    const heightFlags=rawHeight&0xffff0000;
    if(heightFlags&&(index!==2||heightFlags!==0x08000000))throw new Error('Unsupported grid height flags');
    const height=rawHeight&0xffff;
    if(!width || !height || width*height>(end-start-8)/4 || start+8+width*height*4!==end) {
      throw new Error('Unsupported grid dimensions or layout');
    }
    const cells=new Uint32Array(width*height);
    for(let i=0;i<cells.length;i++) cells[i]=v.getUint32(start+8+i*4,true);
    grids.push({width,height,cells,dataOffset:start+8,...(heightFlags?{heightFlags}:{} )});
  }
  return grids;
}
/** 图块静态预览。原版首/次 pass 根据 bit30 区分；这里可分别看或看全部。 */
export function renderTileGrid(tiles:TileSet,grid:TileGrid,pass:'all'|'first'|'second'='all') {
  const width=grid.width*8,height=grid.height*8;
  if(width*height>32*1024*1024) throw new Error('Grid exceeds preview size limit');
  const indices=new Uint8Array(width*height);
  const kinds=new Uint8Array(width*height);
  for(let y=0;y<grid.height;y++) for(let x=0;x<grid.width;x++) {
    const cell=grid.cells[y*grid.width+x];
    const index=cell&0xffff;
    if(index>=tiles.count) throw new Error(`Tile index ${index} out of range`);
    if(!index || (pass==='first' && (cell&TILE_PASS)) || (pass==='second' && !(cell&TILE_PASS))) continue;
    for(let py=0;py<8;py++) for(let px=0;px<8;px++) {
      const dst=(y*8+py)*width+x*8+px;
      indices[dst]=tiles.pixels[index*64+py*8+((cell&TILE_FLIP_X)?7-px:px)];
      kinds[dst]=1;
    }
  }
  return {width,height,indices,kinds};
}
