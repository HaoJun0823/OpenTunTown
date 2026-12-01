import {parseYjHeader,decodeRaw,isCompressed} from '../YjDecode.js';
import {decodeYj2} from '../resource/Yj2Decode.js';
import {SpriteArchive} from './SpriteArchive.js';
/** 14551 loads WSK/MENU.WSK directly through 1562C; it is
 * a standalone YJ2 block containing a sprite directory. */
export function decodeOriginalMenuSprites(bytes:Uint8Array):SpriteArchive{
 const h=parseYjHeader(bytes,0,bytes.length);
 if(!h)return new SpriteArchive(bytes);
 if(h.packedSize<12||h.packedSize>bytes.length||bytes.length-h.packedSize>1)
   throw new Error('Invalid original MENU.WSK packed length');
 const block={...h,payload:bytes.subarray(12,h.packedSize)};
 if(h.magic!=='YJ_2')throw new Error('Unsupported original MENU.WSK compression');
 return new SpriteArchive(isCompressed(block)?decodeYj2(block):decodeRaw(block));
}
