import {parseTileSet,parseTileGrids,renderTileGrid,type TileSet,type TileGrid} from './MapGraphics.js';

/** CHNA 4A/4B image banks use SMMAP tile and grid blocks.
 * Native 20B25 reads height/width from the indexed grid, draws it,
 * advances the image cursor and repeats. Only verified 320x200,
 * unflagged grids with nonzero tiles are accepted; ordinary layered maps are separate. */
export class MapImageArchive{
  private readonly tiles:TileSet;
  private readonly grids:TileGrid[];
  constructor(tiles:Uint8Array,grids:Uint8Array){
    this.tiles=parseTileSet(tiles);
    this.grids=parseTileGrids(grids);
    if(this.grids.some(g=>g.width!==40||g.height!==25||g.heightFlags||
      g.cells.some(c=>c===0||c>=this.tiles.count)))throw new Error('Unsupported original map image grid');
  }
  get count(){return this.grids.length;}
  get palette6(){return this.tiles.palette6.slice();}
  range(start:number,count:number){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(count)||start<0||count<1||start+count>this.count)
      throw new Error('Original map image range outside archive');
  }
  frame(index:number){
    this.range(index,1);
    return renderTileGrid(this.tiles,this.grids[index]).indices;
  }
}
