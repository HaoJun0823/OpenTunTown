/**
 * YJ 块头、直通路径和 YJ_3 RLE。
 * 依据：res_decompress @0x1002C–0x10109。
 * 对不完整输入主动报错，而不是模拟 DOS 的越界内存访问。
 */
export interface YjBlock {
  magic: string;
  rawSize: number;
  packedSize: number;
  payload: Uint8Array;
}

/** Web 端默认解压上限；这是安全策略，不是原游戏的格式限制。 */
export const DEFAULT_MAX_RAW_SIZE = 64 * 1024 * 1024;

export function parseYjHeader(buf: Uint8Array, offset: number, end: number): YjBlock | null {
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(end) ||
      offset < 0 || end > buf.length || end < offset) {
    throw new RangeError('Invalid YJ block bounds');
  }
  if (end - offset < 12) return null;
  if (buf[offset] !== 0x59 || buf[offset + 1] !== 0x4a || buf[offset + 2] !== 0x5f) {
    return null;
  }
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return {
    magic: String.fromCharCode(...buf.subarray(offset, offset + 4)),
    rawSize: view.getUint32(offset + 4, true),
    packedSize: view.getUint32(offset + 8, true),
    payload: buf.subarray(offset + 12, end),
  };
}

export function isCompressed(block: YjBlock): boolean {
  return block.rawSize >= block.packedSize;
}

export function checkOutputSize(size: number, maxRawSize = DEFAULT_MAX_RAW_SIZE): void {
  if (!Number.isSafeInteger(size) || size < 0 ||
      !Number.isSafeInteger(maxRawSize) || maxRawSize < 0 || size > maxRawSize) {
    throw new RangeError(`Invalid or excessive YJ output size: ${size}`);
  }
}

export function decodeRaw(block: YjBlock, maxRawSize = DEFAULT_MAX_RAW_SIZE): Uint8Array {
  checkOutputSize(block.rawSize, maxRawSize);
  if (block.rawSize > block.payload.length) throw new Error('Truncated raw YJ block');
  return block.payload.slice(0, block.rawSize);
}

/**
 * 首字节是转义标记。遇到标记后，控制字决定输出数量与内容。
 * 原版遇 ctrl=0 结束；Web 版也允许恰好达到声明长度时结束，
 * 以兼容已有的合成测试向量。真实 YJ_3 样本仍待验证。
 */
export function decodeYj3(block: YjBlock, maxRawSize = DEFAULT_MAX_RAW_SIZE): Uint8Array {
  checkOutputSize(block.rawSize, maxRawSize);
  const output = new Uint8Array(block.rawSize);
  if (output.length === 0) return output;
  const input = block.payload;
  if (input.length < 1) throw new Error('Missing YJ_3 escape byte');
  const escape = input[0];
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  let read = 1;
  let written = 0;

  function need(count: number): void {
    if (read + count > input.length) throw new Error('Truncated YJ_3 command');
  }

  function emit(value: number, count: number): void {
    if (count > output.length - written) throw new Error('YJ_3 output overflow');
    output.fill(value, written, written + count);
    written += count;
  }

  while (written < output.length) {
    need(1);
    const value = input[read++];
    if (value !== escape) {
      emit(value, 1);
      continue;
    }
    need(1);
    const control = input[read++];
    if (control === 0) throw new Error('YJ_3 ended before declared output size');
    if (control === 1) {
      emit(escape, 1);
    } else if (control === 2) {
      need(5);
      const count = view.getUint32(read, true);
      emit(input[read + 4], count);
      read += 5;
    } else if (control === 3) {
      need(3);
      // @0x100DC: [escape + 2]，不是旧文档写的 +1。
      const count = view.getUint16(read, true);
      emit(input[read + 2], count);
      read += 3;
    } else {
      need(1);
      emit(input[read++], control);
    }
  }
  return output;
}
