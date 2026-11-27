import { decodeRaw, decodeYj3, isCompressed, parseYjHeader, type YjBlock } from '../YjDecode.js';
import { decodeYj2, type Yj2Options } from './Yj2Decode.js';

export interface LskDecodeOptions extends Yj2Options {
  /** 兼容批次 01；显式 false 可以关闭 YJ_2。 */
  experimentalYj2?: boolean;
}

/**
 * LSK = 小端 u32 偏移表 + 连续块。末项为 EOF，允许相邻偏移相等。
 * 证据：docs/formats/LSK.md §1。无 DOM / 文件系统依赖。
 */
export class LskArchive {
  private readonly offsets: number[];

  constructor(private readonly bytes: Uint8Array) {
    if (bytes.length < 4) throw new Error('Truncated LSK offset table');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tableSize = view.getUint32(0, true);
    if (tableSize < 8 || tableSize % 4 !== 0 || tableSize > bytes.length) {
      throw new Error('Invalid LSK first offset');
    }
    const offsets: number[] = [];
    for (let i = 0; i < tableSize; i += 4) {
      const offset = view.getUint32(i, true);
      if (offset < tableSize || offset > bytes.length ||
          (offsets.length > 0 && offset < offsets[offsets.length - 1])) {
        throw new Error(`Invalid LSK offset at index ${i / 4}`);
      }
      offsets.push(offset);
    }
    if (offsets[offsets.length - 1] !== bytes.length) throw new Error('Missing LSK EOF offset');
    this.offsets = offsets;
  }

  get count(): number { return this.offsets.length - 1; }

  block(index: number): Uint8Array {
    if (!Number.isInteger(index) || index < 0 || index >= this.count) {
      throw new RangeError(`LSK block index out of range: ${index}`);
    }
    return this.bytes.subarray(this.offsets[index], this.offsets[index + 1]);
  }

  header(index: number): YjBlock | null {
    const bytes = this.block(index);
    const header = parseYjHeader(bytes, 0, bytes.length);
    if (header && (header.packedSize < 12 || header.packedSize > bytes.length || bytes.length - header.packedSize > 1)) {
      throw new Error(`LSK block ${index}: YJ packed size does not match block length`);
    }
    if (!header && bytes.length >= 3 && bytes[0] === 0x59 && bytes[1] === 0x4a && bytes[2] === 0x5f) {
      throw new Error(`LSK block ${index}: incomplete YJ header`);
    }
    return header ? { ...header, payload: bytes.subarray(12, header.packedSize) } : null;
  }

  /** 非 YJ 数据（如 RIFF/FORM）按原字节返回，不猜测其内部结构。 */
  decode(index: number, options: LskDecodeOptions = {}): Uint8Array {
    const header = this.header(index);
    if (!header) return this.block(index).slice();
    if (!isCompressed(header)) return decodeRaw(header, options.maxRawSize);
    if (header.magic === 'YJ_3') return decodeYj3(header, options.maxRawSize);
    if (header.magic === 'YJ_2' && options.experimentalYj2 !== false) {
      return decodeYj2(header, options);
    }
    throw new Error(`LSK block ${index}: unsupported or unverified compression ${header.magic}`);
  }
}
