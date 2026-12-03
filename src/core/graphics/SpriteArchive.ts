/**
 * WSK/ITEM 解压后的帧组。原版 @0x2B333 通过 frameIndex*4
 * 查找帧偏移；@0x2B349 读取高度、宽度，@0x2B37D 识别 MT。
 * 真实帧表以指向末尾 FFFFFFFF 的偏移结束；允许乱序、共享帧和空隙。
 */
export const enum PixelKind {
  Transparent = 0, Color = 1, BackgroundLookup = 2,
}
export interface IndexedFrame {
  width: number;
  height: number;
  format: 'raw' | 'MT';
  indices: Uint8Array;
  kinds: Uint8Array;
  trailingBytes: number;
}
export interface FrameOptions {
  /** Raw 存在不透明及色键两种绘制路径；默认按色键 FE 预览。 */
  rawColorKey?: number | null;
}

export class SpriteArchive {
  private readonly offsets: number[] = [];
  private readonly ends = new Map<number, number>();

  constructor(private readonly bytes: Uint8Array, private readonly label = 'sprite archive') {
    if (bytes.length === 0) return;
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const sentinel = bytes.length - 4;
    if (bytes.length < 8 || v.getUint32(sentinel, true) !== 0xffffffff) {
      throw new Error('Missing sprite frame sentinel');
    }
    let found = false;
    for (let pos = 0; pos + 4 <= sentinel; pos += 4) {
      const offset = v.getUint32(pos, true);
      if (offset === sentinel) {
        if (this.offsets.some(x => x < pos + 4)) throw new Error('Frame overlaps offset table');
        found = true;
        break;
      }
      if (offset >= sentinel) throw new Error(`Invalid frame offset at ${pos}`);
      this.offsets.push(offset);
    }
    if (!found) throw new Error('Missing terminal frame offset');
    const sorted = [...new Set(this.offsets)].sort((a,b) => a-b);
    sorted.forEach((offset,i) => this.ends.set(offset, sorted[i+1] ?? sentinel));
  }
  get count(): number { return this.offsets.length; }

  frame(index: number, options: FrameOptions = {}): IndexedFrame {
    if (!Number.isInteger(index) || index < 0 || index >= this.count) throw new RangeError(`Frame index out of range: ${this.label}, requested ${index}, frame count ${this.count}`);
    const offset = this.offsets[index];
    const end = this.ends.get(offset)!;
    return decodeSpriteFrame(this.bytes.subarray(offset,end), options);
  }
}

export function decodeSpriteFrame(bytes: Uint8Array, options: FrameOptions = {}): IndexedFrame {
  if (bytes.length < 4) throw new Error('Truncated sprite frame header');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const height = view.getUint16(0,true), width = view.getUint16(2,true);
  if (width < 1 || width > 320 || height < 1 || height > 200) {
    throw new Error(`Unsupported frame dimensions ${width} × ${height}`);
  }
  const size = width*height;
  const indices = new Uint8Array(size);
  const kinds = new Uint8Array(size);
  const mt = bytes[4] === 0x4d && bytes[5] === 0x54;
  let read = mt ? 6 : 4;
  if (!mt) {
    if (bytes.length-read < size) throw new Error('Truncated raw pixels');
    indices.set(bytes.subarray(read,read+size));
    const key = options.rawColorKey === undefined ? 0xfe : options.rawColorKey;
    for (let i=0;i<size;i++) kinds[i] = indices[i] === key ? PixelKind.Transparent : PixelKind.Color;
    read += size;
  } else {
    // @0x2B6C4–0x2B725: FF 行结束；高位为 1 时直接复制字面量。
    // 重复色 FE 跳过背景；FD 对背景执行 XLAT，其余写色号。
    for (let y=0;y<height;y++) {
      let x = 0;
      while (true) {
        if (read >= bytes.length) throw new Error(`Truncated MT row ${y}`);
        const command = bytes[read++];
        if (command === 0xff) {
          if (x !== width) throw new Error(`MT row ${y}: expected ${width}, got ${x}`);
          break;
        }
        const count = command & 0x7f;
        if (!count || x+count > width) throw new Error(`Invalid MT run at row ${y}, x=${x}`);
        const dest = y*width+x;
        if (command & 0x80) {
          if (read+count > bytes.length) throw new Error('Truncated MT literals');
          // 字面量即使包含 FE/FD，原版 rep movsb 也直接复制。
          indices.set(bytes.subarray(read,read+count),dest);
          kinds.fill(PixelKind.Color,dest,dest+count);
          read += count;
        } else {
          if (read >= bytes.length) throw new Error('Truncated MT repeat');
          const color = bytes[read++];
          if (color === 0xfd) kinds.fill(PixelKind.BackgroundLookup,dest,dest+count);
          else if (color !== 0xfe) {
            indices.fill(color,dest,dest+count);
            kinds.fill(PixelKind.Color,dest,dest+count);
          }
        }
        x += count;
      }
    }
  }
  return {width,height,format:mt?'MT':'raw',indices,kinds,trailingBytes:bytes.length-read};
}

/** 在索引色帧缓冲中绘制，保留真正的背景查表语义；支持裁剪及水平翻转。 */
export function blitIndexedFrame(
  target: Uint8Array, targetWidth: number, targetHeight: number,
  frame: IndexedFrame, left: number, top: number,
  lookup?: Uint8Array, flipX = false, right = targetWidth,
): void {
  if (![targetWidth,targetHeight,left,top,right].every(Number.isSafeInteger) ||
      targetWidth < 1 || targetHeight < 1 || target.length !== targetWidth*targetHeight) {
    throw new Error('Invalid target dimensions or origin');
  }
  if (lookup && lookup.length !== 256) throw new Error('Expected 256-entry background lookup');
  for (let y=0;y<frame.height;y++) {
    const dy=top+y;if (dy<0 || dy>=targetHeight) continue;
    for (let x=0;x<frame.width;x++) {
      const dx=left+x;if(dx<0 || dx>=targetWidth || dx>=right) continue;
      const src=y*frame.width+(flipX?frame.width-1-x:x);
      const dst=dy*targetWidth+dx;
      if(frame.kinds[src]===PixelKind.Color) target[dst]=frame.indices[src];
      else if(frame.kinds[src]===PixelKind.BackgroundLookup && lookup) target[dst]=lookup[target[dst]];
    }
  }
}
