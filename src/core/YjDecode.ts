/**
 * YJ 资源块解码 — 从 TunTown.EXE 的 `res_decompress`（0x1002C）逆向而来。
 * 纯 TypeScript，无 DOM/Node 依赖。字节证据见 docs/formats/LSK.md。
 *
 * 实现范围（已用真实字节验证）：
 *   - YJ 块头解析
 *   - 未压缩块直通（rawSize < packedSize）
 *   - YJ_3 简单 RLE 路径（汇编已还原；样本 LSK 里无此版本，无端到端验证）
 * Huffman 路径（YJ_2）尚未做端到端验证，不在此提供，见 docs/RE_MAP.md §6。
 */

export interface YjBlock {
  magic: string;
  rawSize: number;
  packedSize: number;
  payload: Uint8Array; // 块 +12 起
}

/** 解析块头；非 YJ_ magic 或长度不足返回 null */
export function parseYjHeader(buf: Uint8Array, offset: number, end: number): YjBlock | null {
  if (end - offset < 12) return null;
  if (buf[offset] !== 0x59 || buf[offset + 1] !== 0x4a || buf[offset + 2] !== 0x5f) return null; // "YJ_"
  const magic = String.fromCharCode(buf[offset], buf[offset + 1], buf[offset + 2], buf[offset + 3]);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return {
    magic,
    rawSize: view.getUint32(offset + 4, true),
    packedSize: view.getUint32(offset + 8, true),
    payload: buf.subarray(offset + 12, end),
  };
}

/** 判定是否压缩：rawSize >= packedSize 时走解压路径（0x1006c jnb） */
export function isCompressed(block: YjBlock): boolean {
  return block.rawSize >= block.packedSize;
}

/** 未压缩块直通：复制 payload 的前 rawSize 字节（0x1006e–0x10510 qmemcpy） */
export function decodeRaw(block: YjBlock): Uint8Array {
  const n = Math.min(block.rawSize, block.payload.length);
  return block.payload.slice(0, n);
}

/** 把单字节扩展成 dword 填充值（b | b<<8 | b<<16 | b<<24） */
function repeatByte(b: number): number {
  return (b | (b << 8) | (b << 16) | (b << 24)) >>> 0;
}

/**
 * YJ_3 简单 RLE 路径（0x10090–0x100ac）。
 * 入口：esi = src+13，edx(fill) = src[12]；payload 从 src+12 起，
 * 故 fill = payload[0]，扫描起点 = payload[1]。
 */
export function decodeYj3(block: YjBlock): Uint8Array {
  const out = new Uint8Array(block.rawSize);
  const p = block.payload;
  if (p.length < 2) return out;
  const fill = p[0];
  let i = 1;
  let o = 0;
  while (i < p.length && o < block.rawSize) {
    while (i < p.length && p[i] !== fill) {
      out[o++] = p[i++];
    }
    if (i >= p.length || o >= block.rawSize) break;
    const ctrl = p[i + 1];
    if (ctrl === 0) break;
    if (ctrl === 1) {
      out[o++] = fill;
      i += 2;
      continue;
    }
    let count: number;
    let fill2: number;
    if (ctrl === 2) {
      count = (p[i + 2] | (p[i + 3] << 8) | (p[i + 4] << 16) | (p[i + 5] << 24)) >>> 0;
      fill2 = p[i + 6];
      i += 7;
    } else if (ctrl === 3) {
      count = p[i + 2] | (p[i + 3] << 8);
      fill2 = p[i + 4];
      i += 5;
    } else {
      count = ctrl;
      fill2 = p[i + 2];
      i += 3;
    }
    const pattern = repeatByte(fill2);
    for (let w = 0; w < (count >>> 2); w++) {
      out[o++] = pattern & 0xff;
      out[o++] = (pattern >>> 8) & 0xff;
      out[o++] = (pattern >>> 16) & 0xff;
      out[o++] = (pattern >>> 24) & 0xff;
    }
    for (let b = 0; b < (count & 3); b++) out[o++] = fill2;
  }
  return out;
}
