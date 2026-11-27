import { checkOutputSize, DEFAULT_MAX_RAW_SIZE, type YjBlock } from '../YjDecode.js';

/**
 * Huffman + 历史窗口回拷解码。
 * 依据：0x1010E–0x1050A，已从原版 EXE 提取三项 off_10020 跳转表。
 */
export type BackReferenceMode = 'single' | 'one-bit-count' | 'variable-count';

export interface Yj2Options {
  maxRawSize?: number;
  /** 可选调试覆盖；正常解码使用原版跳转表。 */
  backReferenceMode?: BackReferenceMode;
}

type HuffmanEntry = { kind: 'literal'; value: number } | { kind: 'branch'; node: number };

export interface Yj2Header {
  literalTable: readonly (number | undefined)[];
  countTable: readonly (number | undefined)[];
  lengthTable: readonly (number | undefined)[];
  distanceBits: readonly (number | undefined)[];
  selector: number;
  skippedBytes: number;
  tree: readonly HuffmanEntry[];
  streamOffset: number;
}

/** @0x10518/@0x10538：组数取控制字的高 3 bit。 */
export function parseYj2Payload(payload: Uint8Array): Yj2Header {
  if (payload.length < 4) throw new Error('Truncated YJ_2 table header');
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const control = view.getUint32(0, true);
  let cursor = 4;
  function need(n: number): void {
    if (cursor + n > payload.length) throw new Error('Truncated YJ_2 tables');
  }
  function group(index: number, width: 1 | 2, maxEntries: number): (number | undefined)[] {
    const count = (control >>> (29 - index * 3)) & 7;
    if (count > maxEntries) throw new Error(`Unexpected YJ_2 table group ${index}: ${count}`);
    const result: (number | undefined)[] = Array(maxEntries).fill(undefined);
    need(count * width);
    for (let i = 0; i < count; i++) {
      result[i] = width === 1 ? payload[cursor] : view.getUint16(cursor, true);
      cursor += width;
    }
    return result;
  }

  // 表的边界来自连续 dword 数组的地址差；缺失槽不补成虚构的 0。
  const literalTable = [...group(0, 2, 4), ...group(1, 1, 4)];
  const countTable = [...group(2, 2, 3), ...group(3, 1, 2)];
  const lengthTable = [...group(4, 2, 4), ...group(5, 1, 4)];
  const distanceBits = group(6, 1, 4);

  const selector = (control >>> 9) & 3;
  const skippedBytes = (control >>> 7) & 3;
  need(skippedBytes + 1);
  cursor += skippedBytes;
  const groups = payload[cursor++];
  // 0x6F4A8 到 0x6FCA8 的间隔为 512 个 dword。
  if (groups === 0 || groups > 64) throw new Error('Invalid YJ_2 tree group count');
  need(groups);
  const flags = payload.subarray(cursor, cursor + groups);
  cursor += groups;

  // @0x101A0：每个控制位定义树中的一个槽，1=叶子，0=新内部节点。
  // 内部节点编号跨组连续，而不是简单等于槽下标。
  const tree: HuffmanEntry[] = [];
  let nextNode = 1;
  for (const flag of flags) {
    for (let bit = 7; bit >= 0; bit--) {
      if ((flag & (1 << bit)) !== 0) {
        need(1);
        tree.push({ kind: 'literal', value: payload[cursor++] });
      } else {
        tree.push({ kind: 'branch', node: nextNode++ });
      }
    }
  }
  return { literalTable, countTable, lengthTable, distanceBits, selector, skippedBytes, tree,
    streamOffset: cursor };
}

/** 32 位小端装载，每个 dword 从最高位开始消费。 */
class WordBitReader {
  private word = 0;
  private remaining = 0;
  private readonly view: DataView;

  constructor(input: Uint8Array, private cursor: number) {
    this.view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  }

  read(count: number): number {
    if (!Number.isInteger(count) || count < 0 || count > 32) {
      throw new Error(`Invalid YJ_2 bit count: ${count}`);
    }
    let result = 0;
    for (let i = 0; i < count; i++) {
      if (this.remaining === 0) {
        if (this.cursor + 4 > this.view.byteLength) throw new Error('Truncated YJ_2 bitstream');
        this.word = this.view.getUint32(this.cursor, true);
        this.cursor += 4;
        this.remaining = 32;
      }
      result = result * 2 + (this.word >>> 31);
      this.word = (this.word << 1) >>> 0;
      this.remaining--;
    }
    return result;
  }
}

function tableValue(table: readonly (number | undefined)[], index: number, name: string): number {
  const value = table[index];
  if (value === undefined) throw new Error(`Missing YJ_2 ${name} table entry ${index}`);
  return value;
}

function readLiteral(bits: WordBitReader, tree: readonly HuffmanEntry[]): number {
  let node = 0;
  // 原版用 8-bit 查找表加速。直接走树更易读，且不改变有效码字的语义。
  for (let depth = 0; depth < tree.length; depth++) {
    const entry = tree[2 * node + bits.read(1)];
    if (!entry) throw new Error('Invalid YJ_2 Huffman node');
    if (entry.kind === 'literal') return entry.value;
    node = entry.node;
  }
  throw new Error('Invalid YJ_2 Huffman path');
}

function readReferenceCount(bits: WordBitReader, header: Yj2Header, mode: BackReferenceMode): number {
  if (mode === 'single') return 1; // 0x10385
  if (mode === 'one-bit-count') { // 0x1036A
    return tableValue(header.countTable, bits.read(1), 'reference count');
  }
  // 0x1038C：先读一位。1 直接使用首项；0 读取两位扩展前缀（ADD 后 JB 检查 CF）。
  if (bits.read(1) === 1) return tableValue(header.countTable, 0, 'reference count');
  const prefix = bits.read(2);
  const value = tableValue(header.countTable, 1 + prefix, 'reference count');
  return prefix >= 2 ? bits.read(value & 0xff) + 1 : value;
}

export function decodeYj2(block: YjBlock, options: Yj2Options = {}): Uint8Array {
  if (block.magic !== 'YJ_2') throw new Error('Expected YJ_2 block');
  checkOutputSize(block.rawSize, options.maxRawSize ?? DEFAULT_MAX_RAW_SIZE);
  if (block.rawSize === 0) return new Uint8Array();
  const header = parseYj2Payload(block.payload);
  const modes: readonly BackReferenceMode[] = ['variable-count', 'one-bit-count', 'single'];
  const mode = options.backReferenceMode ?? modes[header.selector];
  if (!mode) throw new Error(`Unsupported YJ_2 selector ${header.selector}`);
  const bits = new WordBitReader(block.payload, header.streamOffset);
  const output = new Uint8Array(block.rawSize);
  let written = 0;

  while (written < output.length) {
    // @0x102A1：每轮先输出一组 Huffman 字面量。
    const prefix = bits.read(3);
    const value = tableValue(header.literalTable, prefix, 'literal length');
    const literalCount = prefix >= 4 ? bits.read(value & 0xff) + 1 : value;
    if (literalCount < 1 || literalCount > output.length - written) {
      throw new Error('Invalid YJ_2 literal run length');
    }
    for (let i = 0; i < literalCount; i++) output[written++] = readLiteral(bits, header.tree);
    if (written === output.length) break;

    // @0x10364：原版 EXE 中三项跳转表，selector=3 无已定义表项。
    const references = readReferenceCount(bits, header, mode);
    if (references < 1 || references > output.length - written) {
      throw new Error('Invalid YJ_2 reference count');
    }
    for (let i = 0; i < references; i++) {
      const lengthPrefix = bits.read(3);
      const lengthValue = tableValue(header.lengthTable, lengthPrefix, 'reference length');
      const length = lengthPrefix >= 4 ? bits.read(lengthValue & 0xff) + 6 : lengthValue;
      const distancePrefix = bits.read(2);
      const distance = bits.read(tableValue(header.distanceBits, distancePrefix, 'distance bits') & 0xff) + 1;
      if (distance > written || length < 1 || length > output.length - written) {
        throw new Error('Invalid YJ_2 back-reference bounds');
      }
      // 逐字节向前复制，保留距离小于长度时的重叠回拷语义。
      for (let j = 0; j < length; j++) {
        output[written] = output[written - distance];
        written++;
      }
    }
  }
  return output;
}

/** 批次 01 的兼容名称。 */
export const decodeYj2Experimental = decodeYj2;
